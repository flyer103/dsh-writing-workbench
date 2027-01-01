/**
 * File-backed workbench state.
 *
 * The state file is an index, not the text of the writing: BRIEF.md,
 * sources/, OUTLINE.md, article.md and reviews/ stay plain files the user and
 * the normal DSH file tools can edit. This module owns the canonical state
 * shape, atomic writes, rule candidate decisions, and path-safe project ids.
 */
import { mkdir, readdir, readFile, realpath, rename, stat, writeFile } from 'node:fs/promises'
import { existsSync, renameSync } from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createHash, randomUUID } from 'node:crypto'

export const SCHEMA = 1
export const STAGES = ['brief', 'research', 'outline', 'draft', 'review', 'revise', 'wechat', 'x-articles', 'done']
export const RULE_CATEGORIES = ['writing', 'review', 'workflow', 'template']
export const RULE_SCOPES = ['workbench', 'project']
export const SOURCE_KINDS = ['article', 'official', 'paper', 'book', 'data', 'interview', 'other']
export const MATERIAL_FORMS = ['fact', 'quote', 'data', 'example', 'counterexample', 'definition', 'question', 'idea', 'experience']
export const MATERIAL_STATUSES = ['inbox', 'processed', 'used', 'archived']
export const MATERIAL_CONFIDENCES = ['verified', 'supported', 'single-source', 'unverified', 'disputed']
export const MATERIAL_LINK_KINDS = ['supports', 'contradicts', 'qualifies', 'example-of', 'defines', 'causes', 'part-of', 'related', 'responds-to']
export const STYLE_DIMENSIONS = ['structure', 'paragraph', 'sentence', 'tone', 'evidence', 'rhythm', 'other']
export const VOICE_REGISTERS = ['conversational', 'reflective', 'explaining', 'argumentative', 'narrative', 'other']
export const DRAFT_RECORD_TYPES = ['source', 'material', 'link', 'styleCard', 'voiceSample']
export const REVIEW_COMMENT_TARGETS = ['selection', 'article']
export const REVIEW_COMMENT_AUTHORS = ['user', 'ai']
export const REVIEW_COMMENT_STATUSES = ['open', 'resolved']

const PROJECT_ID = /^[a-z0-9][a-z0-9-]{0,63}$/
const MAX_TITLE = 120
const MAX_TEXT = 2000
const MAX_DRAFTS_PER_PROJECT = 100
const MAX_REVIEW_COMMENTS = 500
const MAX_REVIEW_REPLIES = 100
const MAX_COMMENT_ID = 100
const MAX_COMMENT_NOTE = 4000
const MAX_COMMENT_QUOTE = 4000
const MAX_COMMENT_CONTEXT = 200
const MAX_ARTICLE_ASSET_BYTES = 20 * 1024 * 1024

/** Thrown for malformed input, missing records, and unusable state files. */
export class WorkbenchError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'WorkbenchError'
    this.code = code
  }
}

function now() {
  return new Date().toISOString()
}

function eventId() {
  return 'evt-' + Date.now().toString(36) + '-' + randomUUID().slice(0, 8)
}

function recordId(prefix) {
  return prefix + '-' + Date.now().toString(36) + '-' + randomUUID().slice(0, 8)
}

function emptyState() {
  return {
    schema: SCHEMA,
    revision: 0,
    updatedAt: null,
    projects: [],
    rules: [],
    candidates: [],
    history: [],
    extractionDrafts: [],
    library: emptyLibrary(),
  }
}

function emptyLibrary() {
  return { sources: [], materials: [], links: [], styleCards: [], voiceSamples: [] }
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isString(value) {
  return typeof value === 'string'
}

function requireText(value, field, max = MAX_TEXT) {
  if (typeof value !== 'string') throw new WorkbenchError('invalid-input', field + ' must be a string')
  const text = value.trim()
  if (text.length === 0) throw new WorkbenchError('invalid-input', field + ' must not be empty')
  if (text.length > max) throw new WorkbenchError('invalid-input', field + ' is too long (max ' + max + ')')
  return text
}

function optionalText(value, field, max = MAX_TEXT) {
  if (value === undefined || value === null) return ''
  if (typeof value !== 'string') throw new WorkbenchError('invalid-input', field + ' must be a string')
  const text = value.trim()
  if (text.length > max) throw new WorkbenchError('invalid-input', field + ' is too long (max ' + max + ')')
  return text
}

function optionalRawText(value, field, max = MAX_TEXT) {
  if (value === undefined || value === null) return ''
  if (typeof value !== 'string') throw new WorkbenchError('invalid-input', field + ' must be a string')
  if (value.length > max) throw new WorkbenchError('invalid-input', field + ' is too long (max ' + max + ')')
  return value
}

function oneOf(value, field, values, fallback) {
  const selected = value === undefined || value === null ? fallback : value
  if (typeof selected !== 'string' || !values.includes(selected)) {
    throw new WorkbenchError('invalid-input', field + ' must be one of: ' + values.join(', '))
  }
  return selected
}

function stringList(value, field, maxItems = 50, maxLength = 80) {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) throw new WorkbenchError('invalid-input', field + ' must be an array')
  const out = []
  for (const item of value) {
    if (typeof item !== 'string') throw new WorkbenchError('invalid-input', field + ' must contain only strings')
    const text = item.trim()
    if (text.length === 0) continue
    if (text.length > maxLength) throw new WorkbenchError('invalid-input', field + ' item is too long (max ' + maxLength + ')')
    if (!out.includes(text)) out.push(text)
  }
  if (out.length > maxItems) throw new WorkbenchError('invalid-input', field + ' has too many items (max ' + maxItems + ')')
  return out
}

function isStringArray(value) {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function normalizeLibrary(raw) {
  if (raw === undefined) return emptyLibrary()
  if (!isObject(raw)) throw new WorkbenchError('state-invalid', 'workbench library must be an object')
  const library = emptyLibrary()
  for (const key of Object.keys(library)) {
    const value = raw[key]
    if (value === undefined) continue
    if (!Array.isArray(value)) throw new WorkbenchError('state-invalid', 'workbench library.' + key + ' must be an array')
    library[key] = value
  }
  const badSource = library.sources.some((item) => !isObject(item) || !isString(item.id) || !isString(item.title) || !isString(item.kind) || (item.projectIds !== undefined && !isStringArray(item.projectIds)))
  const badMaterial = library.materials.some((item) => !isObject(item) || !isString(item.id) || !isString(item.title) || !isString(item.form) || !isString(item.body) || !isStringArray(item.tags) || !isStringArray(item.projectIds))
  const badLink = library.links.some((item) => !isObject(item) || !isString(item.id) || !isString(item.fromMaterialId) || !isString(item.toMaterialId) || !isString(item.kind))
  const badStyle = library.styleCards.some((item) => !isObject(item) || !isString(item.id) || !isString(item.title) || !isStringArray(item.tags) || !isStringArray(item.projectIds) || (item.sourceLocator !== undefined && !isString(item.sourceLocator)))
  const badVoice = library.voiceSamples.some((item) => !isObject(item) || !isString(item.id) || !isString(item.title) || !isStringArray(item.tags) || !isStringArray(item.projectIds) || ['sourceTitle', 'sourceUrl', 'sourceLocator'].some((field) => item[field] !== undefined && !isString(item[field])) || (item.register !== undefined && !VOICE_REGISTERS.includes(item.register)))
  if (badSource || badMaterial || badLink || badStyle || badVoice) {
    throw new WorkbenchError('state-invalid', 'workbench library contains an invalid record')
  }
  library.sources = library.sources.map((item) => item.projectIds === undefined ? { ...item, projectIds: [] } : item)
  library.styleCards = library.styleCards.map((item) => item.sourceLocator === undefined ? { ...item, sourceLocator: '' } : item)
  library.voiceSamples = library.voiceSamples.map((item) => ({
    ...item,
    sourceTitle: item.sourceTitle ?? '',
    sourceUrl: item.sourceUrl ?? '',
    sourceLocator: item.sourceLocator ?? '',
    register: item.register ?? 'other',
  }))
  return library
}

function assertProjectId(value) {
  if (typeof value !== 'string' || !PROJECT_ID.test(value)) {
    throw new WorkbenchError('invalid-project-id', 'invalid project id')
  }
  return value
}

/** Resolve a configured root; a bare "~" means the user's home directory. */
export function resolveRoot(value, home = os.homedir()) {
  const fallback = defaultRoot(home)
  const raw = typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback
  if (raw === '~') return home
  if (raw.startsWith('~/')) return path.join(home, raw.slice(2))
  return path.resolve(raw)
}

export function defaultRoot(home = os.homedir()) {
  return path.join(home, 'writing-workbench')
}

export function legacyDefaultRoot(home = os.homedir()) {
  return path.join(home, 'git', 'src', 'github.com', 'flyer103', 'writing')
}

/**
 * Pick the root for a plugin activation. Without an explicit config root,
 * move a legacy-default workbench to the new default once so its projects
 * stay visible. A failed move falls back to the legacy path instead of hiding
 * the data.
 */
export function startupRoot(configuredRoot, home = os.homedir(), move = renameSync) {
  if (typeof configuredRoot === 'string' && configuredRoot.trim().length > 0) {
    return { root: resolveRoot(configuredRoot, home), source: 'config', migratedFrom: null }
  }
  const target = defaultRoot(home)
  const legacy = legacyDefaultRoot(home)
  if (existsSync(target) || !existsSync(path.join(legacy, 'state.json'))) {
    return { root: target, source: 'default', migratedFrom: null }
  }
  try {
    move(legacy, target)
    return { root: target, source: 'default', migratedFrom: legacy }
  } catch {
    return { root: legacy, source: 'legacy', migratedFrom: null }
  }
}

function asciiProjectBase(title) {
  const ascii = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  return ascii.length > 0 ? ascii : 'project'
}

function uniqueProjectId(state, title) {
  const base = asciiProjectBase(title)
  let id = base
  let suffix = 2
  while (state.projects.some((project) => project.id === id)) {
    id = base + '-' + suffix
    suffix += 1
  }
  return id
}

function validateRule(rule) {
  return isObject(rule)
    && isString(rule.id)
    && isString(rule.text)
    && RULE_CATEGORIES.includes(rule.category)
    && RULE_SCOPES.includes(rule.scope)
    && (rule.scope === 'workbench' || isString(rule.projectId))
}

function validateCandidate(candidate) {
  return isObject(candidate)
    && isString(candidate.id)
    && isString(candidate.text)
    && RULE_CATEGORIES.includes(candidate.category)
    && RULE_SCOPES.includes(candidate.scope)
    && (candidate.scope === 'workbench' || isString(candidate.projectId))
}

function validateState(raw) {
  if (!isObject(raw) || raw.schema !== SCHEMA) {
    throw new WorkbenchError('state-invalid', 'workbench state has an unsupported schema')
  }
  if (!Array.isArray(raw.projects) || !Array.isArray(raw.rules) || !Array.isArray(raw.candidates) || !Array.isArray(raw.history)) {
    throw new WorkbenchError('state-invalid', 'workbench state is missing arrays')
  }
  if (!raw.projects.every((project) => isObject(project) && isString(project.id) && isString(project.title))) {
    throw new WorkbenchError('state-invalid', 'workbench state contains an invalid project')
  }
  if (!raw.rules.every(validateRule) || !raw.candidates.every(validateCandidate)) {
    throw new WorkbenchError('state-invalid', 'workbench state contains invalid rules or candidates')
  }
  if (raw.extractionDrafts === undefined) raw.extractionDrafts = []
  if (!Array.isArray(raw.extractionDrafts) || !raw.extractionDrafts.every(validateExtractionDraft)) {
    throw new WorkbenchError('state-invalid', 'workbench state contains invalid extraction drafts')
  }
  raw.library = normalizeLibrary(raw.library)
  return raw
}

function validateExtractionDraft(draft) {
  return isObject(draft) &&
    isString(draft.id) &&
    (draft.projectId === null || isString(draft.projectId)) &&
    DRAFT_RECORD_TYPES.includes(draft.recordType) &&
    isObject(draft.payload) &&
    isString(draft.createdAt) &&
    isString(draft.updatedAt)
}

function sharedRuleView(rule) {
  return {
    id: rule.id,
    text: rule.text,
    category: rule.category,
    scope: rule.scope,
    createdAt: rule.createdAt,
  }
}

function sharedCandidateView(candidate) {
  return {
    id: candidate.id,
    text: candidate.text,
    category: candidate.category,
    scope: candidate.scope,
  }
}

async function exists(file) {
  try {
    await stat(file)
    return true
  } catch (error) {
    if (error && error.code === 'ENOENT') return false
    throw error
  }
}

async function artifactsOf(projectDir) {
  const checks = {
    brief: 'BRIEF.md',
    sources: 'sources',
    outline: 'OUTLINE.md',
    article: 'article.md',
    reviews: 'reviews',
    wechat: 'publish/wechat',
    xArticles: 'publish/x-articles',
  }
  const out = {}
  for (const [key, relative] of Object.entries(checks)) out[key] = await exists(path.join(projectDir, relative))
  return out
}

async function sha256File(file) {
  const bytes = await readFile(file)
  return createHash('sha256').update(bytes).digest('hex')
}

function reviewCommentsFile(projectDir) {
  return path.join(projectDir, 'reviews', 'comments.json')
}

function commentsInvalid(message) {
  return new WorkbenchError('comments-invalid', message)
}

function storedReply(raw, seen, commentId) {
  if (!isObject(raw)) throw commentsInvalid('review reply on ' + commentId + ' must be an object')
  if (!isString(raw.id) || raw.id.trim().length === 0 || raw.id.trim().length > MAX_COMMENT_ID) {
    throw commentsInvalid('review reply on ' + commentId + ' has an invalid id')
  }
  const id = raw.id.trim()
  if (seen.has(id)) throw commentsInvalid('duplicate review reply id on ' + commentId + ': ' + id)
  seen.add(id)
  if (!isString(raw.author) || !REVIEW_COMMENT_AUTHORS.includes(raw.author)) {
    throw commentsInvalid('review reply ' + id + ' has an invalid author')
  }
  if (!isString(raw.note) || raw.note.trim().length === 0 || raw.note.trim().length > MAX_COMMENT_NOTE) {
    throw commentsInvalid('review reply ' + id + ' has an invalid note')
  }
  if (!isString(raw.createdAt) || raw.createdAt.trim().length === 0) {
    throw commentsInvalid('review reply ' + id + ' has an invalid timestamp')
  }
  return {
    id,
    author: raw.author,
    note: raw.note.trim(),
    createdAt: raw.createdAt.trim(),
  }
}

function storedReviewComment(raw, seen, index) {
  if (!isObject(raw)) throw commentsInvalid('review comment ' + index + ' must be an object')
  if (!isString(raw.id) || raw.id.trim().length === 0 || raw.id.trim().length > MAX_COMMENT_ID) {
    throw commentsInvalid('review comment ' + index + ' has an invalid id')
  }
  const id = raw.id.trim()
  if (seen.has(id)) throw commentsInvalid('duplicate review comment id: ' + id)
  seen.add(id)
  if (!isString(raw.target) || !REVIEW_COMMENT_TARGETS.includes(raw.target)) {
    throw commentsInvalid('review comment ' + id + ' has an invalid target')
  }
  if (!isString(raw.author) || !REVIEW_COMMENT_AUTHORS.includes(raw.author)) {
    throw commentsInvalid('review comment ' + id + ' has an invalid author')
  }
  if (!isString(raw.note) || raw.note.trim().length === 0 || raw.note.trim().length > MAX_COMMENT_NOTE) {
    throw commentsInvalid('review comment ' + id + ' has an invalid note')
  }
  if (!isString(raw.status) || !REVIEW_COMMENT_STATUSES.includes(raw.status)) {
    throw commentsInvalid('review comment ' + id + ' has an invalid status')
  }
  if (!isString(raw.createdAt) || raw.createdAt.trim().length === 0 || !isString(raw.updatedAt) || raw.updatedAt.trim().length === 0) {
    throw commentsInvalid('review comment ' + id + ' has invalid timestamps')
  }
  if (raw.resolvedBy !== undefined && raw.resolvedBy !== null && (!isString(raw.resolvedBy) || !REVIEW_COMMENT_AUTHORS.includes(raw.resolvedBy))) {
    throw commentsInvalid('review comment ' + id + ' has an invalid resolvedBy')
  }
  if (raw.resolvedAt !== undefined && raw.resolvedAt !== null && (!isString(raw.resolvedAt) || raw.resolvedAt.trim().length === 0)) {
    throw commentsInvalid('review comment ' + id + ' has an invalid resolvedAt')
  }
  let replies = []
  if (raw.replies !== undefined) {
    if (!Array.isArray(raw.replies) || raw.replies.length > MAX_REVIEW_REPLIES) {
      throw commentsInvalid('review comment ' + id + ' has invalid replies')
    }
    const seenReplies = new Set()
    replies = raw.replies.map((reply) => storedReply(reply, seenReplies, id))
  }
  const comment = {
    id,
    target: raw.target,
    author: raw.author,
    note: raw.note.trim(),
    status: raw.status,
    resolvedBy: raw.status === 'resolved' && raw.resolvedBy ? raw.resolvedBy : null,
    resolvedAt: raw.status === 'resolved' && raw.resolvedAt ? raw.resolvedAt.trim() : null,
    replies,
    createdAt: raw.createdAt.trim(),
    updatedAt: raw.updatedAt.trim(),
  }
  if (raw.target === 'article') return comment
  if (!isString(raw.quote) || raw.quote.trim().length === 0 || raw.quote.trim().length > MAX_COMMENT_QUOTE) {
    throw commentsInvalid('review comment ' + id + ' has an invalid quote')
  }
  for (const field of ['prefix', 'suffix']) {
    if (raw[field] !== undefined && (!isString(raw[field]) || raw[field].length > MAX_COMMENT_CONTEXT)) {
      throw commentsInvalid('review comment ' + id + ' has an invalid ' + field)
    }
  }
  if (raw.start !== undefined && raw.start !== null && (!Number.isInteger(raw.start) || raw.start < 0)) {
    throw commentsInvalid('review comment ' + id + ' has an invalid start')
  }
  return {
    ...comment,
    quote: raw.quote.trim(),
    prefix: raw.prefix === undefined ? '' : raw.prefix,
    suffix: raw.suffix === undefined ? '' : raw.suffix,
    start: raw.start === undefined || raw.start === null ? null : raw.start,
  }
}

async function readReviewComments(projectDir) {
  let raw
  try {
    raw = await readFile(reviewCommentsFile(projectDir), 'utf8')
  } catch (error) {
    if (error && error.code === 'ENOENT') return { version: 1, comments: [] }
    throw commentsInvalid('review comments file could not be read')
  }
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw commentsInvalid('review comments file is not valid JSON')
  }
  if (!isObject(parsed)) throw commentsInvalid('review comments file must contain an object')
  if (parsed.version !== 1) throw commentsInvalid('review comments file has an unsupported version')
  if (!Array.isArray(parsed.comments)) throw commentsInvalid('review comments must be an array')
  if (parsed.comments.length > MAX_REVIEW_COMMENTS) throw commentsInvalid('review comments file has too many comments')
  const seen = new Set()
  const comments = parsed.comments.map((comment, index) => storedReviewComment(comment, seen, index))
  return { version: 1, comments }
}

async function writeReviewComments(projectDir, document) {
  const directory = path.join(projectDir, 'reviews')
  await mkdir(directory, { recursive: true })
  const temporary = path.join(directory, '.comments-' + process.pid + '-' + randomUUID() + '.tmp')
  await writeFile(temporary, JSON.stringify(document, null, 2) + '\n', 'utf8')
  await rename(temporary, reviewCommentsFile(projectDir))
}

async function reviewLoopOf(projectDir, project) {
  const articlePath = path.join(projectDir, 'article.md')
  let article = null
  try {
    const info = await stat(articlePath)
    if (info.isFile()) article = { mtimeMs: info.mtimeMs, hash: await sha256File(articlePath) }
  } catch (error) {
    if (!error || error.code !== 'ENOENT') throw error
  }
  const reports = []
  try {
    for (const entry of await readdir(path.join(projectDir, 'reviews'), { withFileTypes: true })) {
      if (!entry.isFile() || !/\.md$/i.test(entry.name)) continue
      const info = await stat(path.join(projectDir, 'reviews', entry.name))
      reports.push({ name: entry.name, mtimeMs: info.mtimeMs })
    }
  } catch (error) {
    if (!error || error.code !== 'ENOENT') throw error
  }
  reports.sort((left, right) => left.mtimeMs - right.mtimeMs || left.name.localeCompare(right.name))
  const latest = reports.length > 0 ? reports[reports.length - 1] : null
  let commentCounts = { open: 0, total: 0, available: true }
  try {
    const commentDocument = await readReviewComments(projectDir)
    commentCounts = {
      open: commentDocument.comments.filter((comment) => comment.status === 'open').length,
      total: commentDocument.comments.length,
      available: true,
    }
  } catch (error) {
    if (!(error instanceof WorkbenchError) || error.code !== 'comments-invalid') throw error
    commentCounts = { open: 0, total: 0, available: false }
  }
  const approvedAtMs = project.reviewApprovedAt ? Date.parse(project.reviewApprovedAt) : NaN
  const reportAfterApproval = Boolean(latest && Number.isFinite(approvedAtMs) && latest.mtimeMs > approvedAtMs)
  const approved = Boolean(article && project.reviewApprovedHash && project.reviewApprovedHash === article.hash && !reportAfterApproval && commentCounts.available && commentCounts.open === 0)
  const changedSinceApproval = Boolean(article && project.reviewApprovedHash && project.reviewApprovedHash !== article.hash)
  const stale = Boolean(article && latest && (article.mtimeMs > latest.mtimeMs || changedSinceApproval))
  const status = !article
    ? 'unavailable'
    : !latest
      ? 'unreviewed'
      : approved
        ? 'approved'
        : stale
          ? 'needs-re-review'
          : 'awaiting-confirmation'
  return {
    status,
    rounds: reports.length,
    latestReport: latest ? 'reviews/' + latest.name : null,
    reviewedAt: latest ? new Date(latest.mtimeMs).toISOString() : null,
    approvedAt: approved ? project.reviewApprovedAt || null : null,
    articleUpdatedAt: article ? new Date(article.mtimeMs).toISOString() : null,
    comments: commentCounts,
  }
}

function libraryForProject(state, projectId) {
  const materials = state.library.materials
    .filter((material) => material.projectIds.includes(projectId))
    .map((material) => ({
      ...material,
      tags: [...material.tags],
      projectIds: [projectId],
    }))
  const materialIds = new Set(materials.map((material) => material.id))
  const sourceIds = new Set(materials.map((material) => material.sourceId).filter(Boolean))
  return {
    sources: state.library.sources
      .filter((source) => sourceIds.has(source.id) || (source.projectIds || []).includes(projectId))
      .map((source) => ({
        ...source,
        projectIds: (source.projectIds || []).includes(projectId) ? [projectId] : [],
      })),
    materials,
    links: state.library.links
      .filter((link) => materialIds.has(link.fromMaterialId) && materialIds.has(link.toMaterialId))
      .map((link) => ({ ...link })),
    styleCards: state.library.styleCards
      .filter((card) => card.projectIds.includes(projectId))
      .map((card) => ({ ...card, tags: [...card.tags], projectIds: [projectId] })),
    voiceSamples: state.library.voiceSamples
      .filter((sample) => sample.projectIds.includes(projectId))
      .map((sample) => ({ ...sample, tags: [...sample.tags], projectIds: [projectId] })),
  }
}

function findLibraryRecord(state, collection, id, code, label) {
  const index = state.library[collection].findIndex((item) => item.id === id)
  if (index < 0) throw new WorkbenchError(code, label + ' not found: ' + id)
  return { index, record: state.library[collection][index] }
}

function requireProjectPinProject(state, projectId) {
  assertProjectWritable(findLiveProject(state, projectId))
  return projectId
}

function findLiveProject(state, projectId) {
  const project = state.projects.find((item) => item.id === projectId && !item.deletedAt)
  if (!project) throw new WorkbenchError('project-not-found', 'project not found: ' + projectId)
  return project
}

function assertProjectWritable(project) {
  if (project.archivedAt) {
    throw new WorkbenchError('project-archived', 'project is archived; restore it first: ' + project.id)
  }
  return project
}

function sourceVisibleToProject(state, projectId, sourceId) {
  const source = state.library.sources.find((item) => item.id === sourceId)
  if (!source) return false
  return (source.projectIds || []).includes(projectId) ||
    state.library.materials.some((material) => material.projectIds.includes(projectId) && material.sourceId === sourceId)
}

function materialPinnedToProject(state, projectId, materialId) {
  return state.library.materials.some((material) => material.id === materialId && material.projectIds.includes(projectId))
}

function sourceIsUnattached(state, sourceId) {
  const source = state.library.sources.find((item) => item.id === sourceId)
  return Boolean(source && (source.projectIds || []).length === 0)
}

function materialIsUnattached(state, materialId) {
  const material = state.library.materials.find((item) => item.id === materialId)
  return Boolean(material && (material.projectIds || []).length === 0)
}

function pendingDraft(state, projectId, draftId) {
  const draft = state.extractionDrafts.find((item) => item.id === draftId && item.projectId === projectId)
  if (!draft) throw new WorkbenchError('draft-not-found', 'extraction draft not found in project: ' + draftId)
  return draft
}

function mergedDraftInput(previous, input, fields) {
  const merged = { ...(previous || {}) }
  for (const field of fields) {
    if (input?.[field] !== undefined) merged[field] = input[field]
  }
  return merged
}

function normalizeExtractionDraftPayload(state, projectId, recordType, input, previous) {
  if (recordType === 'source') {
    const merged = mergedDraftInput(previous, input, ['title', 'author', 'url', 'kind', 'note'])
    return {
      title: requireText(merged.title, 'title', MAX_TITLE),
      author: optionalText(merged.author, 'author', 300),
      url: optionalText(merged.url, 'url', 2000),
      kind: oneOf(merged.kind, 'kind', SOURCE_KINDS, 'article'),
      note: optionalText(merged.note, 'note', 4000),
    }
  }
  if (recordType === 'material') {
    if (input?.sourceId && input?.sourceDraftId) {
      throw new WorkbenchError('invalid-input', 'provide either sourceId or sourceDraftId, not both')
    }
    const merged = mergedDraftInput(previous, input, ['title', 'form', 'body', 'sourceId', 'sourceDraftId', 'locator', 'note', 'tags'])
    if (input?.sourceDraftId !== undefined && input.sourceDraftId !== '') merged.sourceId = ''
    if (input?.sourceId !== undefined && input.sourceId !== '') merged.sourceDraftId = ''
    const sourceId = optionalText(merged.sourceId, 'sourceId', 100)
    const sourceDraftId = optionalText(merged.sourceDraftId, 'sourceDraftId', 100)
    if ((sourceId && sourceDraftId) || (!sourceId && !sourceDraftId)) {
      throw new WorkbenchError('invalid-input', 'a material draft needs exactly one of sourceId or sourceDraftId')
    }
    if (sourceId && (projectId === null ? !sourceIsUnattached(state, sourceId) : !sourceVisibleToProject(state, projectId, sourceId))) {
      throw new WorkbenchError('source-not-found', 'source not found in project: ' + sourceId)
    }
    if (sourceDraftId) {
      const sourceDraft = state.extractionDrafts.find((item) => item.id === sourceDraftId && item.projectId === projectId)
      if (!sourceDraft) throw new WorkbenchError('draft-not-found', 'extraction draft not found in project: ' + sourceDraftId)
      if (sourceDraft.recordType !== 'source') throw new WorkbenchError('invalid-input', 'sourceDraftId must reference a source draft')
    }
    return {
      title: requireText(merged.title, 'title', MAX_TITLE),
      form: oneOf(merged.form, 'form', MATERIAL_FORMS, 'fact'),
      body: requireText(merged.body, 'body', 12000),
      sourceId,
      sourceDraftId,
      locator: requireText(merged.locator, 'locator', 500),
      note: optionalText(merged.note, 'note', 4000),
      tags: stringList(merged.tags, 'tags'),
      confidence: 'unverified',
      status: 'inbox',
    }
  }
  if (recordType === 'link') {
    if (input?.fromMaterialId && input?.fromDraftId) {
      throw new WorkbenchError('invalid-input', 'provide either fromMaterialId or fromDraftId, not both')
    }
    if (input?.toMaterialId && input?.toDraftId) {
      throw new WorkbenchError('invalid-input', 'provide either toMaterialId or toDraftId, not both')
    }
    if (input?.linkKind !== undefined && input?.kind !== undefined && input.kind !== input.linkKind) {
      throw new WorkbenchError('invalid-input', 'linkKind and kind disagree')
    }
    const merged = mergedDraftInput(previous, input, ['fromMaterialId', 'fromDraftId', 'toMaterialId', 'toDraftId', 'linkKind', 'note'])
    if (input?.kind !== undefined && input?.linkKind === undefined) merged.linkKind = input.kind
    if (input?.fromDraftId !== undefined && input.fromDraftId !== '') merged.fromMaterialId = ''
    if (input?.fromMaterialId !== undefined && input.fromMaterialId !== '') merged.fromDraftId = ''
    if (input?.toDraftId !== undefined && input.toDraftId !== '') merged.toMaterialId = ''
    if (input?.toMaterialId !== undefined && input.toMaterialId !== '') merged.toDraftId = ''
    const fromMaterialId = optionalText(merged.fromMaterialId, 'fromMaterialId', 100)
    const fromDraftId = optionalText(merged.fromDraftId, 'fromDraftId', 100)
    const toMaterialId = optionalText(merged.toMaterialId, 'toMaterialId', 100)
    const toDraftId = optionalText(merged.toDraftId, 'toDraftId', 100)
    if ((fromMaterialId && fromDraftId) || (!fromMaterialId && !fromDraftId)) {
      throw new WorkbenchError('invalid-input', 'a link draft needs exactly one fromMaterialId or fromDraftId')
    }
    if ((toMaterialId && toDraftId) || (!toMaterialId && !toDraftId)) {
      throw new WorkbenchError('invalid-input', 'a link draft needs exactly one toMaterialId or toDraftId')
    }
    if ((fromMaterialId && fromMaterialId === toMaterialId) || (fromDraftId && fromDraftId === toDraftId)) {
      throw new WorkbenchError('invalid-input', 'a draft link cannot link a material to itself')
    }
    if (fromMaterialId && (projectId === null ? !materialIsUnattached(state, fromMaterialId) : !materialPinnedToProject(state, projectId, fromMaterialId))) {
      throw new WorkbenchError('material-not-found', 'material not found in project: ' + fromMaterialId)
    }
    if (toMaterialId && (projectId === null ? !materialIsUnattached(state, toMaterialId) : !materialPinnedToProject(state, projectId, toMaterialId))) {
      throw new WorkbenchError('material-not-found', 'material not found in project: ' + toMaterialId)
    }
    for (const draftRef of [fromDraftId, toDraftId].filter(Boolean)) {
      const materialDraft = state.extractionDrafts.find((item) => item.id === draftRef && item.projectId === projectId)
      if (!materialDraft) throw new WorkbenchError('draft-not-found', 'extraction draft not found in project: ' + draftRef)
      if (materialDraft.recordType !== 'material') throw new WorkbenchError('invalid-input', 'link draft endpoints must reference material drafts')
    }
    return {
      fromMaterialId,
      fromDraftId,
      toMaterialId,
      toDraftId,
      linkKind: oneOf(merged.linkKind, 'linkKind', MATERIAL_LINK_KINDS, 'related'),
      note: optionalText(merged.note, 'note', 2000),
    }
  }
  if (recordType === 'styleCard') {
    const merged = mergedDraftInput(previous, input, ['title', 'dimension', 'context', 'effect', 'excerpt', 'sourceTitle', 'sourceUrl', 'sourceLocator', 'annotation', 'move', 'avoid', 'whenNotToUse', 'beforeText', 'afterText', 'tags'])
    return {
      title: requireText(merged.title, 'title', MAX_TITLE),
      dimension: oneOf(merged.dimension, 'dimension', STYLE_DIMENSIONS, 'other'),
      context: optionalText(merged.context, 'context', 1000),
      effect: optionalText(merged.effect, 'effect', 1000),
      excerpt: requireText(merged.excerpt, 'excerpt', 6000),
      sourceTitle: requireText(merged.sourceTitle, 'sourceTitle', 300),
      sourceUrl: optionalText(merged.sourceUrl, 'sourceUrl', 2000),
      sourceLocator: requireText(merged.sourceLocator, 'sourceLocator', 500),
      annotation: optionalText(merged.annotation, 'annotation', 4000),
      move: optionalText(merged.move, 'move', 1000),
      avoid: optionalText(merged.avoid, 'avoid', 2000),
      whenNotToUse: optionalText(merged.whenNotToUse, 'whenNotToUse', 2000),
      beforeText: optionalText(merged.beforeText, 'beforeText', 6000),
      afterText: optionalText(merged.afterText, 'afterText', 6000),
      tags: stringList(merged.tags, 'tags'),
    }
  }
  const merged = mergedDraftInput(previous, input, ['title', 'excerpt', 'note', 'sourceTitle', 'sourceUrl', 'sourceLocator', 'tags', 'register'])
  return {
    title: requireText(merged.title, 'title', MAX_TITLE),
    excerpt: requireText(merged.excerpt, 'excerpt', 6000),
    note: optionalText(merged.note, 'note', 4000),
    sourceTitle: requireText(merged.sourceTitle, 'sourceTitle', 300),
    sourceUrl: optionalText(merged.sourceUrl, 'sourceUrl', 2000),
    sourceLocator: requireText(merged.sourceLocator, 'sourceLocator', 500),
    tags: stringList(merged.tags, 'tags'),
    register: oneOf(merged.register, 'register', VOICE_REGISTERS, 'other'),
  }
}

function acceptDraftRecord(state, projectId, draftId, created, stack) {
  if (stack.has(draftId)) throw new WorkbenchError('invalid-input', 'circular extraction draft dependency')
  stack.add(draftId)
  let draft = pendingDraft(state, projectId, draftId)
  if (draft.recordType === 'material' && draft.payload.sourceDraftId) {
    acceptDraftRecord(state, projectId, draft.payload.sourceDraftId, created, stack)
    draft = pendingDraft(state, projectId, draftId)
  }
  if (draft.recordType === 'link') {
    if (draft.payload.fromDraftId) {
      acceptDraftRecord(state, projectId, draft.payload.fromDraftId, created, stack)
      draft = pendingDraft(state, projectId, draftId)
    }
    if (draft.payload.toDraftId) {
      acceptDraftRecord(state, projectId, draft.payload.toDraftId, created, stack)
      draft = pendingDraft(state, projectId, draftId)
    }
  }
  const at = now()
  const payload = draft.payload
  let record
  if (draft.recordType === 'source') {
    record = {
      id: recordId('src'),
      title: payload.title,
      author: payload.author,
      url: payload.url,
      kind: payload.kind,
      note: payload.note,
      projectIds: projectId === null ? [] : [projectId],
      createdAt: at,
      updatedAt: at,
    }
    state.library.sources.push(record)
    for (const pending of state.extractionDrafts) {
      if (pending.projectId === projectId && pending.recordType === 'material' && pending.payload.sourceDraftId === draftId) {
        pending.payload = { ...pending.payload, sourceId: record.id }
        delete pending.payload.sourceDraftId
        pending.updatedAt = at
      }
    }
  } else if (draft.recordType === 'material') {
    if (!payload.sourceId || (projectId === null ? !sourceIsUnattached(state, payload.sourceId) : !sourceVisibleToProject(state, projectId, payload.sourceId))) {
      throw new WorkbenchError('source-not-found', 'source not found for material draft: ' + (payload.sourceId || ''))
    }
    record = {
      id: recordId('mat'),
      title: payload.title,
      form: payload.form,
      body: payload.body,
      sourceId: payload.sourceId,
      locator: payload.locator,
      note: payload.note,
      confidence: 'unverified',
      status: 'inbox',
      tags: [...payload.tags],
      projectIds: projectId === null ? [] : [projectId],
      createdAt: at,
      updatedAt: at,
    }
    state.library.materials.push(record)
    for (const pending of state.extractionDrafts) {
      if (pending.projectId !== projectId || pending.recordType !== 'link') continue
      let changed = false
      if (pending.payload.fromDraftId === draftId) {
        pending.payload = { ...pending.payload, fromMaterialId: record.id }
        delete pending.payload.fromDraftId
        changed = true
      }
      if (pending.payload.toDraftId === draftId) {
        pending.payload = { ...pending.payload, toMaterialId: record.id }
        delete pending.payload.toDraftId
        changed = true
      }
      if (changed) pending.updatedAt = at
    }
  } else if (draft.recordType === 'link') {
    const fromMaterialId = payload.fromMaterialId
    const toMaterialId = payload.toMaterialId
    if (projectId === null ? !materialIsUnattached(state, fromMaterialId) : !materialPinnedToProject(state, projectId, fromMaterialId)) {
      throw new WorkbenchError('material-not-found', 'material not found in project: ' + (fromMaterialId || ''))
    }
    if (projectId === null ? !materialIsUnattached(state, toMaterialId) : !materialPinnedToProject(state, projectId, toMaterialId)) {
      throw new WorkbenchError('material-not-found', 'material not found in project: ' + (toMaterialId || ''))
    }
    if (fromMaterialId === toMaterialId) throw new WorkbenchError('invalid-input', 'a material cannot link to itself')
    if (state.library.links.some((link) => link.fromMaterialId === fromMaterialId && link.toMaterialId === toMaterialId && link.kind === payload.linkKind)) {
      throw new WorkbenchError('duplicate-link', 'this material link already exists')
    }
    record = {
      id: recordId('link'),
      fromMaterialId,
      toMaterialId,
      kind: payload.linkKind,
      note: payload.note,
      createdAt: at,
    }
    state.library.links.push(record)
  } else if (draft.recordType === 'styleCard') {
    record = {
      id: recordId('style'),
      title: payload.title,
      dimension: payload.dimension,
      context: payload.context,
      effect: payload.effect,
      excerpt: payload.excerpt,
      sourceTitle: payload.sourceTitle,
      sourceUrl: payload.sourceUrl,
      sourceLocator: payload.sourceLocator,
      annotation: payload.annotation,
      move: payload.move,
      avoid: payload.avoid,
      whenNotToUse: payload.whenNotToUse,
      beforeText: payload.beforeText,
      afterText: payload.afterText,
      tags: [...payload.tags],
      projectIds: projectId === null ? [] : [projectId],
      createdAt: at,
      updatedAt: at,
    }
    state.library.styleCards.push(record)
  } else {
    record = {
      id: recordId('voice'),
      title: payload.title,
      excerpt: payload.excerpt,
      note: payload.note,
      sourceTitle: payload.sourceTitle,
      sourceUrl: payload.sourceUrl,
      sourceLocator: payload.sourceLocator,
      register: VOICE_REGISTERS.includes(payload.register) ? payload.register : 'other',
      tags: [...payload.tags],
      projectIds: projectId === null ? [] : [projectId],
      createdAt: at,
      updatedAt: at,
    }
    state.library.voiceSamples.push(record)
  }
  const index = state.extractionDrafts.findIndex((item) => item.id === draftId && item.projectId === projectId)
  if (index >= 0) state.extractionDrafts.splice(index, 1)
  created.push({ recordType: draft.recordType, record })
  stack.delete(draftId)
  return record
}

function dependentDraftIds(state, projectId, rootId) {
  const remove = new Set([rootId])
  let changed = true
  while (changed) {
    changed = false
    for (const draft of state.extractionDrafts) {
      if (draft.projectId !== projectId || remove.has(draft.id)) continue
      const payload = draft.payload || {}
      const dependent = (draft.recordType === 'material' && payload.sourceDraftId && remove.has(payload.sourceDraftId)) ||
        (draft.recordType === 'link' && ((payload.fromDraftId && remove.has(payload.fromDraftId)) || (payload.toDraftId && remove.has(payload.toDraftId))))
      if (dependent) {
        remove.add(draft.id)
        changed = true
      }
    }
  }
  return remove
}

async function uniqueTrashDirectory(trashRoot, projectId, at) {
  const stamp = at.replace(/[-:.]/g, '')
  let candidate = path.join(trashRoot, projectId + '-' + stamp)
  let suffix = 2
  while (await exists(candidate)) {
    candidate = path.join(trashRoot, projectId + '-' + stamp + '-' + suffix)
    suffix += 1
  }
  return candidate
}

export class WorkbenchStore {
  constructor(root = defaultRoot()) {
    this.root = resolveRoot(root)
    this.stateFile = path.join(this.root, 'state.json')
    this._queue = Promise.resolve()
  }

  projectDir(projectId) {
    return path.join(this.root, 'projects', assertProjectId(projectId))
  }

  async read() {
    let raw
    try {
      raw = await readFile(this.stateFile, 'utf8')
    } catch (error) {
      if (error && error.code === 'ENOENT') return emptyState()
      throw error
    }
    let parsed
    try {
      parsed = JSON.parse(raw)
    } catch {
      throw new WorkbenchError('state-invalid', 'workbench state is not valid JSON')
    }
    return validateState(parsed)
  }

  async write(state) {
    await mkdir(this.root, { recursive: true })
    const tmp = path.join(this.root, '.state-' + process.pid + '-' + randomUUID() + '.tmp')
    await writeFile(tmp, JSON.stringify(state, null, 2) + '\n', 'utf8')
    await rename(tmp, this.stateFile)
  }

  /** Serialize mutations. A failed mutation leaves the previous state in place. */
  mutate(change) {
    const run = this._queue.then(async () => {
      const state = await this.read()
      const result = await change(state)
      state.revision = (Number.isInteger(state.revision) ? state.revision : 0) + 1
      state.updatedAt = now()
      if (state.history.length > 500) state.history = state.history.slice(-500)
      await this.write(state)
      return { state, result }
    })
    this._queue = run.catch(() => {})
    return run
  }

  async overview(projectId) {
    const state = await this.read()
    if (projectId !== undefined && projectId !== null) {
      const id = assertProjectId(projectId)
      const project = findLiveProject(state, id)
      const dir = this.projectDir(id)
      return {
        root: this.root,
        defaultRoot: defaultRoot(),
        schema: state.schema,
        revision: state.revision,
        updatedAt: state.updatedAt,
        scope: 'project',
        projectId: id,
        projects: [{ ...project, artifacts: await artifactsOf(dir), review: await reviewLoopOf(dir, project) }],
        rules: [
          ...state.rules.filter((rule) => rule.scope === 'workbench').map(sharedRuleView),
          ...state.rules.filter((rule) => rule.scope === 'project' && rule.projectId === id),
        ],
        candidates: [
          ...state.candidates.filter((candidate) => candidate.scope === 'workbench').map(sharedCandidateView),
          ...state.candidates.filter((candidate) => candidate.scope === 'project' && candidate.projectId === id),
        ],
        history: state.history.filter((entry) => entry.projectId === id).slice(-80),
        library: libraryForProject(state, id),
        extractionDrafts: state.extractionDrafts.filter((draft) => draft.projectId === id),
      }
    }
    const projects = []
    for (const project of state.projects) {
      if (project.deletedAt) continue
      const dir = this.projectDir(project.id)
      projects.push({ ...project, artifacts: await artifactsOf(dir), review: await reviewLoopOf(dir, project) })
    }
    projects.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
    return {
      root: this.root,
      defaultRoot: defaultRoot(),
      schema: state.schema,
      revision: state.revision,
      updatedAt: state.updatedAt,
      projects,
      rules: state.rules,
      candidates: state.candidates,
      history: state.history.slice(-80),
      library: state.library,
      extractionDrafts: state.extractionDrafts,
    }
  }

  async createProject(input) {
    const title = requireText(input?.title, 'title', MAX_TITLE)
    const description = optionalText(input?.description, 'description')
    const { state, result } = await this.mutate(async (state) => {
      const at = now()
      const project = {
        id: uniqueProjectId(state, title),
        title,
        description,
        stage: 'brief',
        nextAction: '完成立项：读者、目标、一句话结论',
        createdAt: at,
        updatedAt: at,
      }
      await mkdir(path.join(this.root, 'projects', project.id), { recursive: true })
      state.projects.push(project)
      state.history.push({ id: eventId(), at, kind: 'project-created', projectId: project.id, summary: '创建项目：' + title })
      return project
    })
    return { state, project: result }
  }

  async archiveProject(input) {
    const projectId = assertProjectId(input?.projectId)
    const { state, result } = await this.mutate((state) => {
      const project = findLiveProject(state, projectId)
      if (project.archivedAt) return project
      const at = now()
      project.archivedAt = at
      project.updatedAt = at
      state.history.push({ id: eventId(), at, kind: 'project-archived', projectId, summary: '归档项目：' + project.title })
      return project
    })
    return { state, project: result }
  }

  async unarchiveProject(input) {
    const projectId = assertProjectId(input?.projectId)
    const { state, result } = await this.mutate((state) => {
      const project = findLiveProject(state, projectId)
      if (!project.archivedAt) return project
      const at = now()
      delete project.archivedAt
      project.updatedAt = at
      state.history.push({ id: eventId(), at, kind: 'project-unarchived', projectId, summary: '恢复项目：' + project.title })
      return project
    })
    return { state, project: result }
  }

  async deleteProject(input) {
    const projectId = assertProjectId(input?.projectId)
    const run = this._queue.then(async () => {
      const state = await this.read()
      const project = findLiveProject(state, projectId)
      if (!project.archivedAt) {
        throw new WorkbenchError('project-not-archived', 'archive the project before deleting: ' + projectId)
      }
      const at = now()
      const projectDir = this.projectDir(projectId)
      const trashRoot = path.join(this.root, '.trash')
      let trashDir = null
      if (await exists(projectDir)) {
        await mkdir(trashRoot, { recursive: true })
        trashDir = await uniqueTrashDirectory(trashRoot, projectId, at)
        await rename(projectDir, trashDir)
      }
      const removedRules = state.rules.filter((rule) => rule.scope === 'project' && rule.projectId === projectId)
      const removedCandidates = state.candidates.filter((candidate) => candidate.scope === 'project' && candidate.projectId === projectId)
      state.rules = state.rules.filter((rule) => !(rule.scope === 'project' && rule.projectId === projectId))
      state.candidates = state.candidates.filter((candidate) => !(candidate.scope === 'project' && candidate.projectId === projectId))
      state.extractionDrafts = state.extractionDrafts.filter((draft) => draft.projectId !== projectId)
      for (const key of ['sources', 'materials', 'styleCards', 'voiceSamples']) {
        for (const record of state.library[key]) {
          if (record.projectIds.includes(projectId)) {
            record.projectIds = record.projectIds.filter((item) => item !== projectId)
          }
        }
      }
      project.deletedAt = at
      project.updatedAt = at
      const trashRelative = trashDir === null ? null : path.relative(this.root, trashDir).split(path.sep).join('/')
      state.history.push({
        id: eventId(),
        at,
        kind: 'project-deleted',
        projectId,
        summary: '删除项目：' + project.title + (trashRelative ? '（已移入回收站）' : '（项目目录不存在）'),
        project: { id: project.id, title: project.title, archivedAt: project.archivedAt, deletedAt: at },
        trash: trashRelative,
        removedRules: removedRules.map((rule) => ({ id: rule.id, text: rule.text, category: rule.category, scope: rule.scope, projectId: rule.projectId })),
        removedCandidates: removedCandidates.map((candidate) => ({ id: candidate.id, text: candidate.text, category: candidate.category, scope: candidate.scope, projectId: candidate.projectId })),
      })
      state.revision = (Number.isInteger(state.revision) ? state.revision : 0) + 1
      state.updatedAt = at
      if (state.history.length > 500) state.history = state.history.slice(-500)
      try {
        await this.write(state)
      } catch (error) {
        if (trashDir !== null) {
          try { await rename(trashDir, projectDir) } catch { /* keep the files in trash and surface the write error */ }
        }
        throw error
      }
      return { state, project, trash: { directory: trashDir, relative: trashRelative, moved: trashDir !== null } }
    })
    this._queue = run.catch(() => {})
    return run
  }

  async setProjectStage(input) {
    const projectId = assertProjectId(input?.projectId)
    if (!STAGES.includes(input?.stage)) throw new WorkbenchError('invalid-input', 'unknown stage')
    const nextAction = input?.nextAction === undefined ? undefined : optionalText(input.nextAction, 'nextAction', 300)
    const { state, result } = await this.mutate((state) => {
      const project = assertProjectWritable(findLiveProject(state, projectId))
      const before = project.stage
      project.stage = input.stage
      if (nextAction !== undefined) project.nextAction = nextAction
      project.updatedAt = now()
      state.history.push({
        id: eventId(),
        at: now(),
        kind: 'stage-changed',
        projectId,
        from: before,
        to: project.stage,
        summary: '阶段：' + before + ' → ' + project.stage,
      })
      return project
    })
    return { state, project: result }
  }

  async approveReview(input) {
    const projectId = assertProjectId(input?.projectId)
    const { state, result } = await this.mutate(async (state) => {
      const project = assertProjectWritable(findLiveProject(state, projectId))
      const dir = this.projectDir(projectId)
      const loop = await reviewLoopOf(dir, project)
      if (loop.status === 'approved') return project
      if (!loop.comments.available) throw commentsInvalid('review comments file is invalid')
      if (loop.comments.open > 0) {
        throw new WorkbenchError('review-not-ready', 'resolve open review comments before approval')
      }
      if (loop.status !== 'awaiting-confirmation') {
        throw new WorkbenchError('review-not-ready', 'the current article is not ready for review approval')
      }
      const at = now()
      project.reviewApprovedAt = at
      project.reviewApprovedHash = await sha256File(path.join(dir, 'article.md'))
      project.updatedAt = at
      project.nextAction = '审稿已通过，可准备微信发布包或继续修订'
      state.history.push({ id: eventId(), at, kind: 'review-approved', projectId, summary: '审稿通过：' + project.title })
      return project
    })
    return { state, project: result }
  }

  reviewCommentTask(task) {
    const run = this._queue.then(task)
    this._queue = run.catch(() => {})
    return run
  }

  async articleDocument(input) {
    const projectId = assertProjectId(input?.projectId)
    const state = await this.read()
    findLiveProject(state, projectId)
    const dir = this.projectDir(projectId)
    let article
    try {
      article = await readFile(path.join(dir, 'article.md'), 'utf8')
    } catch (error) {
      if (error && error.code === 'ENOENT') {
        throw new WorkbenchError('article-not-found', 'article.md not found for project: ' + projectId)
      }
      throw error
    }
    let comments = []
    let commentsAvailable = true
    let commentsError = ''
    try {
      comments = (await readReviewComments(dir)).comments
    } catch (error) {
      if (!(error instanceof WorkbenchError) || error.code !== 'comments-invalid') throw error
      commentsAvailable = false
      commentsError = error.message
    }
    return {
      document: {
        projectId,
        article,
        comments,
        commentsAvailable,
        commentsError,
      },
    }
  }

  async articleAsset(input) {
    const projectId = assertProjectId(input?.projectId)
    const state = await this.read()
    findLiveProject(state, projectId)
    if (!isString(input?.path)) throw new WorkbenchError('invalid-input', 'path must be a string')
    const relative = input.path
    if (relative.length === 0 || relative.length > 1000 || relative.includes('\0')) {
      throw new WorkbenchError('invalid-input', 'invalid article asset path')
    }
    if (path.isAbsolute(relative) || /^[A-Za-z]:[\\/]/.test(relative)) {
      throw new WorkbenchError('invalid-input', 'article asset path must be relative')
    }
    const segments = relative.split(/[\\/]+/)
    if (segments.some((segment) => segment.length === 0 || segment === '.' || segment === '..')) {
      throw new WorkbenchError('invalid-input', 'invalid article asset path')
    }
    const contentTypes = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.avif': 'image/avif',
    }
    const contentType = contentTypes[path.extname(relative).toLowerCase()]
    if (!contentType) throw new WorkbenchError('invalid-input', 'unsupported article asset type')
    const dir = this.projectDir(projectId)
    let realDirectory
    let realFile
    try {
      realDirectory = await realpath(dir)
      realFile = await realpath(path.resolve(dir, relative))
    } catch (error) {
      if (error && error.code === 'ENOENT') throw new WorkbenchError('asset-not-found', 'article asset not found')
      throw error
    }
    if (realFile !== realDirectory && !realFile.startsWith(realDirectory + path.sep)) {
      throw new WorkbenchError('invalid-input', 'article asset is outside the project directory')
    }
    const info = await stat(realFile)
    if (!info.isFile()) throw new WorkbenchError('invalid-input', 'article asset is not a file')
    if (info.size > MAX_ARTICLE_ASSET_BYTES) throw new WorkbenchError('invalid-input', 'article asset is too large')
    return { bytes: await readFile(realFile), contentType }
  }

  async saveReviewComment(input, options = {}) {
    const projectId = assertProjectId(input?.projectId)
    const actor = options.actor === 'ai' ? 'ai' : 'user'
    const id = optionalText(input?.id, 'id', MAX_COMMENT_ID)
    const note = input?.note === undefined ? undefined : requireText(input.note, 'note', MAX_COMMENT_NOTE)
    const reply = input?.reply === undefined ? undefined : requireText(input.reply, 'reply', MAX_COMMENT_NOTE)
    const statusValue = input?.commentStatus !== undefined ? input.commentStatus : input?.status
    let status
    if (statusValue !== undefined) {
      status = oneOf(statusValue, 'status', REVIEW_COMMENT_STATUSES)
      if (actor === 'ai' && status !== 'resolved') {
        throw new WorkbenchError('invalid-input', 'the model tool can only resolve review comments, not reopen them')
      }
    }
    let target
    let quote
    let prefix
    let suffix
    let start
    if (id) {
      if (note === undefined && status === undefined && reply === undefined) {
        throw new WorkbenchError('invalid-input', 'note, reply or status is required to update a review comment')
      }
      for (const field of ['target', 'quote', 'prefix', 'suffix', 'start']) {
        if (input?.[field] !== undefined) {
          throw new WorkbenchError('invalid-input', 'the review comment anchor cannot be changed')
        }
      }
    } else {
      if (reply !== undefined) {
        throw new WorkbenchError('invalid-input', 'reply can only be added to an existing review comment')
      }
      target = oneOf(input?.target, 'target', REVIEW_COMMENT_TARGETS)
      if (note === undefined) throw new WorkbenchError('invalid-input', 'note is required for a new review comment')
      if (status !== undefined) {
        throw new WorkbenchError('invalid-input', 'status cannot be set when creating a review comment')
      }
      if (target === 'selection') {
        quote = requireText(input?.quote, 'quote', MAX_COMMENT_QUOTE)
        prefix = optionalRawText(input?.prefix, 'prefix', MAX_COMMENT_CONTEXT)
        suffix = optionalRawText(input?.suffix, 'suffix', MAX_COMMENT_CONTEXT)
        if (input?.start === undefined || input?.start === null) start = null
        else if (Number.isInteger(input.start) && input.start >= 0) start = input.start
        else throw new WorkbenchError('invalid-input', 'start must be a non-negative integer')
      } else {
        for (const field of ['quote', 'prefix', 'suffix', 'start']) {
          const value = input?.[field]
          if (value !== undefined && value !== null && value !== '') {
            throw new WorkbenchError('invalid-input', 'a whole-article comment cannot include ' + field)
          }
        }
      }
    }
    const saved = await this.reviewCommentTask(async () => {
      const state = await this.read()
      assertProjectWritable(findLiveProject(state, projectId))
      const dir = this.projectDir(projectId)
      const document = await readReviewComments(dir)
      const at = now()
      if (id) {
        const existing = document.comments.find((comment) => comment.id === id)
        if (!existing) throw new WorkbenchError('comment-not-found', 'review comment not found: ' + id)
        if (actor === 'ai' && note !== undefined && existing.author !== 'ai') {
          throw new WorkbenchError('invalid-input', 'the model tool can only update the note of its own AI review comments')
        }
        const updated = { ...existing, updatedAt: at }
        if (note !== undefined) updated.note = note
        if (reply !== undefined) {
          if (updated.replies.length >= MAX_REVIEW_REPLIES) {
            throw new WorkbenchError('invalid-input', 'too many replies on this review comment')
          }
          updated.replies = updated.replies.concat([{ id: recordId('reply'), author: actor, note: reply, createdAt: at }])
        }
        if (status !== undefined) {
          if (status === 'resolved') {
            if (updated.status !== 'resolved') {
              updated.status = 'resolved'
              updated.resolvedBy = actor
              updated.resolvedAt = at
            }
          } else {
            updated.status = 'open'
            updated.resolvedBy = null
            updated.resolvedAt = null
          }
        }
        document.comments = document.comments.map((comment) => comment.id === id ? updated : comment)
        await writeReviewComments(dir, document)
        return updated
      }
      if (document.comments.length >= MAX_REVIEW_COMMENTS) {
        throw new WorkbenchError('invalid-input', 'too many review comments')
      }
      const comment = target === 'selection'
        ? { id: recordId('comment'), target, author: actor, quote, prefix, suffix, start, note, status: 'open', resolvedBy: null, resolvedAt: null, replies: [], createdAt: at, updatedAt: at }
        : { id: recordId('comment'), target, author: actor, note, status: 'open', resolvedBy: null, resolvedAt: null, replies: [], createdAt: at, updatedAt: at }
      document.comments.push(comment)
      await writeReviewComments(dir, document)
      return comment
    })
    return { comment: saved }
  }

  async deleteReviewComment(input, options = {}) {
    const projectId = assertProjectId(input?.projectId)
    const id = requireText(input?.id, 'id', MAX_COMMENT_ID)
    if (options.actor === 'ai') {
      throw new WorkbenchError('invalid-input', 'the model tool cannot delete review comments')
    }
    const removed = await this.reviewCommentTask(async () => {
      const state = await this.read()
      assertProjectWritable(findLiveProject(state, projectId))
      const dir = this.projectDir(projectId)
      const document = await readReviewComments(dir)
      const existing = document.comments.find((comment) => comment.id === id)
      if (!existing) throw new WorkbenchError('comment-not-found', 'review comment not found: ' + id)
      document.comments = document.comments.filter((comment) => comment.id !== id)
      await writeReviewComments(dir, document)
      return existing
    })
    return { comment: removed }
  }

  async saveSource(input, options = {}) {
    const id = optionalText(input?.id, 'id', 100)
    const { state, result } = await this.mutate((state) => {
      const at = now()
      const projectId = input?.projectId === undefined || input.projectId === null || input.projectId === ''
        ? null
        : assertProjectId(input.projectId)
      if (options.projectScoped && projectId === null) {
        throw new WorkbenchError('invalid-input', 'projectId is required for library writes through the model tool')
      }
      if (projectId !== null) {
        requireProjectPinProject(state, projectId)
      }
      let existing = null
      if (id) existing = findLibraryRecord(state, 'sources', id, 'source-not-found', 'source').record
      if (id && options.projectScoped) {
        const directlyPinned = (existing.projectIds || []).includes(projectId)
        const referenced = state.library.materials.some((material) => material.projectIds.includes(projectId) && material.sourceId === id)
        if (!directlyPinned && !referenced) {
          throw new WorkbenchError('source-not-found', 'source not found in project: ' + id)
        }
      }
      const source = id
        ? existing
        : {
            id: recordId('src'),
            title: '',
            author: '',
            url: '',
            kind: 'article',
            note: '',
            projectIds: [],
            createdAt: at,
            updatedAt: at,
          }
      if (!id) {
        source.title = requireText(input?.title, 'title', MAX_TITLE)
        state.library.sources.push(source)
      } else if (input?.title !== undefined) {
        source.title = requireText(input.title, 'title', MAX_TITLE)
      }
      if (input?.author !== undefined) source.author = optionalText(input.author, 'author', 300)
      if (input?.url !== undefined) source.url = optionalText(input.url, 'url', 2000)
      if (input?.kind !== undefined) source.kind = oneOf(input.kind, 'kind', SOURCE_KINDS, 'article')
      if (input?.note !== undefined) source.note = optionalText(input.note, 'note', 4000)
      if (projectId !== null && !source.projectIds.includes(projectId)) source.projectIds.push(projectId)
      source.updatedAt = at
      return source
    })
    return { state, source: result }
  }

  async saveMaterial(input, options = {}) {
    const id = optionalText(input?.id, 'id', 100)
    const tags = input?.tags === undefined ? undefined : stringList(input.tags, 'tags')
    const { state, result } = await this.mutate((state) => {
      const at = now()
      const projectId = input?.projectId === undefined || input.projectId === null || input.projectId === ''
        ? null
        : assertProjectId(input.projectId)
      if (options.projectScoped && projectId === null) {
        throw new WorkbenchError('invalid-input', 'projectId is required for library writes through the model tool')
      }
      if (projectId !== null) requireProjectPinProject(state, projectId)
      let material
      if (id) {
        material = findLibraryRecord(state, 'materials', id, 'material-not-found', 'material').record
        if (options.projectScoped && !material.projectIds.includes(projectId)) {
          throw new WorkbenchError('material-not-found', 'material not found in project: ' + id)
        }
        if (input?.title !== undefined) material.title = requireText(input.title, 'title', MAX_TITLE)
        if (input?.form !== undefined) material.form = oneOf(input.form, 'form', MATERIAL_FORMS, 'fact')
        if (input?.body !== undefined) material.body = optionalText(input.body, 'body', 12000)
        if (input?.locator !== undefined) material.locator = optionalText(input.locator, 'locator', 500)
        if (input?.note !== undefined) material.note = optionalText(input.note, 'note', 4000)
        if (input?.confidence !== undefined) material.confidence = oneOf(input.confidence, 'confidence', MATERIAL_CONFIDENCES, 'unverified')
        if (input?.status !== undefined) material.status = oneOf(input.status, 'status', MATERIAL_STATUSES, 'inbox')
        if (tags !== undefined) material.tags = [...tags]
      } else {
        material = {
          id: recordId('mat'),
          title: requireText(input?.title, 'title', MAX_TITLE),
          form: oneOf(input?.form, 'form', MATERIAL_FORMS, 'fact'),
          body: optionalText(input?.body, 'body', 12000),
          sourceId: '',
          locator: optionalText(input?.locator, 'locator', 500),
          note: optionalText(input?.note, 'note', 4000),
          confidence: oneOf(input?.confidence, 'confidence', MATERIAL_CONFIDENCES, 'unverified'),
          status: oneOf(input?.status, 'status', MATERIAL_STATUSES, 'inbox'),
          tags: tags ? [...tags] : [],
          projectIds: [],
          createdAt: at,
          updatedAt: at,
        }
        state.library.materials.push(material)
      }
      if (input?.sourceId !== undefined) {
        const sourceId = optionalText(input.sourceId, 'sourceId', 100)
        if (sourceId && !state.library.sources.some((source) => source.id === sourceId)) {
          throw new WorkbenchError('source-not-found', 'source not found: ' + sourceId)
        }
        material.sourceId = sourceId
      }
      if (projectId !== null && !material.projectIds.includes(projectId)) material.projectIds.push(projectId)
      material.updatedAt = at
      return material
    })
    return { state, material: result }
  }

  async linkMaterials(input) {
    const fromMaterialId = requireText(input?.fromMaterialId, 'fromMaterialId', 100)
    const toMaterialId = requireText(input?.toMaterialId, 'toMaterialId', 100)
    const kind = oneOf(input?.linkKind ?? input?.kind, 'linkKind', MATERIAL_LINK_KINDS, 'related')
    const note = optionalText(input?.note, 'note', 2000)
    const { state, result } = await this.mutate((state) => {
      findLibraryRecord(state, 'materials', fromMaterialId, 'material-not-found', 'material')
      findLibraryRecord(state, 'materials', toMaterialId, 'material-not-found', 'material')
      if (fromMaterialId === toMaterialId) throw new WorkbenchError('invalid-input', 'a material cannot link to itself')
      if (state.library.links.some((link) => link.fromMaterialId === fromMaterialId && link.toMaterialId === toMaterialId && link.kind === kind)) {
        throw new WorkbenchError('duplicate-link', 'this material link already exists')
      }
      const link = {
        id: recordId('link'),
        fromMaterialId,
        toMaterialId,
        kind,
        note,
        createdAt: now(),
      }
      state.library.links.push(link)
      return link
    })
    return { state, link: result }
  }

  async deleteMaterial(input) {
    const id = requireText(input?.id, 'id', 100)
    const { state, result } = await this.mutate((state) => {
      const { index, record } = findLibraryRecord(state, 'materials', id, 'material-not-found', 'material')
      const removedLinkIds = state.library.links
        .filter((link) => link.fromMaterialId === id || link.toMaterialId === id)
        .map((link) => link.id)
      state.library.links = state.library.links.filter((link) => link.fromMaterialId !== id && link.toMaterialId !== id)
      const removedDraftIds = state.extractionDrafts
        .filter((draft) => draft.recordType === 'link' && (draft.payload.fromMaterialId === id || draft.payload.toMaterialId === id))
        .map((draft) => draft.id)
      if (removedDraftIds.length > 0) state.extractionDrafts = state.extractionDrafts.filter((draft) => !removedDraftIds.includes(draft.id))
      state.library.materials.splice(index, 1)
      return { material: record, removedLinkIds, removedDraftIds }
    })
    return { state, material: result.material, removedLinkIds: result.removedLinkIds, removedDraftIds: result.removedDraftIds }
  }

  async deleteSource(input) {
    const id = requireText(input?.id, 'id', 100)
    const { state, result } = await this.mutate((state) => {
      const { index, record } = findLibraryRecord(state, 'sources', id, 'source-not-found', 'source')
      const at = now()
      const detachedMaterialIds = []
      for (const material of state.library.materials) {
        if (material.sourceId === id) {
          material.sourceId = ''
          material.updatedAt = at
          detachedMaterialIds.push(material.id)
        }
      }
      const removedDraftIds = new Set()
      for (const draft of state.extractionDrafts.filter((item) => item.recordType === 'material' && item.payload.sourceId === id)) {
        for (const dependentId of dependentDraftIds(state, draft.projectId, draft.id)) removedDraftIds.add(dependentId)
      }
      if (removedDraftIds.size > 0) state.extractionDrafts = state.extractionDrafts.filter((draft) => !removedDraftIds.has(draft.id))
      state.library.sources.splice(index, 1)
      return { source: record, detachedMaterialIds, removedDraftIds: [...removedDraftIds] }
    })
    return { state, source: result.source, detachedMaterialIds: result.detachedMaterialIds, removedDraftIds: result.removedDraftIds }
  }

  async deleteLink(input) {
    const id = requireText(input?.id, 'id', 100)
    const { state, result } = await this.mutate((state) => {
      const index = state.library.links.findIndex((link) => link.id === id)
      if (index < 0) throw new WorkbenchError('link-not-found', 'material link not found: ' + id)
      const [link] = state.library.links.splice(index, 1)
      return link
    })
    return { state, link: result }
  }

  async saveStyleCard(input, options = {}) {
    const id = optionalText(input?.id, 'id', 100)
    const tags = input?.tags === undefined ? undefined : stringList(input.tags, 'tags')
    const textFields = [
      ['context', 1000],
      ['effect', 1000],
      ['excerpt', 6000],
      ['sourceTitle', 300],
      ['sourceUrl', 2000],
      ['sourceLocator', 500],
      ['annotation', 4000],
      ['move', 1000],
      ['avoid', 2000],
      ['whenNotToUse', 2000],
      ['beforeText', 6000],
      ['afterText', 6000],
    ]
    const { state, result } = await this.mutate((state) => {
      const at = now()
      const projectId = input?.projectId === undefined || input.projectId === null || input.projectId === ''
        ? null
        : assertProjectId(input.projectId)
      if (options.projectScoped && projectId === null) {
        throw new WorkbenchError('invalid-input', 'projectId is required for library writes through the model tool')
      }
      if (projectId !== null) requireProjectPinProject(state, projectId)
      let card
      if (id) {
        card = findLibraryRecord(state, 'styleCards', id, 'style-not-found', 'style card').record
        if (options.projectScoped && !card.projectIds.includes(projectId)) {
          throw new WorkbenchError('style-not-found', 'style card not found in project: ' + id)
        }
        if (input?.title !== undefined) card.title = requireText(input.title, 'title', MAX_TITLE)
        if (input?.dimension !== undefined) card.dimension = oneOf(input.dimension, 'dimension', STYLE_DIMENSIONS, 'other')
      } else {
        card = {
          id: recordId('style'),
          title: requireText(input?.title, 'title', MAX_TITLE),
          dimension: oneOf(input?.dimension, 'dimension', STYLE_DIMENSIONS, 'other'),
          context: '',
          effect: '',
          excerpt: '',
          sourceTitle: '',
          sourceUrl: '',
          sourceLocator: '',
          annotation: '',
          move: '',
          avoid: '',
          whenNotToUse: '',
          beforeText: '',
          afterText: '',
          tags: [],
          projectIds: [],
          createdAt: at,
          updatedAt: at,
        }
        state.library.styleCards.push(card)
      }
      for (const [field, max] of textFields) {
        if (input?.[field] !== undefined) card[field] = optionalText(input[field], field, max)
      }
      if (tags !== undefined) card.tags = [...tags]
      if (projectId !== null && !card.projectIds.includes(projectId)) card.projectIds.push(projectId)
      card.updatedAt = at
      return card
    })
    return { state, styleCard: result }
  }

  async deleteStyleCard(input) {
    const id = requireText(input?.id, 'id', 100)
    const { state, result } = await this.mutate((state) => {
      const { index, record } = findLibraryRecord(state, 'styleCards', id, 'style-not-found', 'style card')
      state.library.styleCards.splice(index, 1)
      return record
    })
    return { state, styleCard: result }
  }

  async saveVoiceSample(input, options = {}) {
    const id = optionalText(input?.id, 'id', 100)
    const tags = input?.tags === undefined ? undefined : stringList(input.tags, 'tags')
    const register = input?.register === undefined ? undefined : oneOf(input.register, 'register', VOICE_REGISTERS)
    const { state, result } = await this.mutate((state) => {
      const at = now()
      const projectId = input?.projectId === undefined || input.projectId === null || input.projectId === ''
        ? null
        : assertProjectId(input.projectId)
      if (options.projectScoped && projectId === null) {
        throw new WorkbenchError('invalid-input', 'projectId is required for library writes through the model tool')
      }
      if (projectId !== null) requireProjectPinProject(state, projectId)
      let sample
      if (id) {
        sample = findLibraryRecord(state, 'voiceSamples', id, 'voice-not-found', 'voice sample').record
        if (options.projectScoped && !sample.projectIds.includes(projectId)) {
          throw new WorkbenchError('voice-not-found', 'voice sample not found in project: ' + id)
        }
        if (input?.title !== undefined) sample.title = requireText(input.title, 'title', MAX_TITLE)
        if (input?.excerpt !== undefined) sample.excerpt = requireText(input.excerpt, 'excerpt', 6000)
        if (input?.note !== undefined) sample.note = optionalText(input.note, 'note', 4000)
        if (input?.sourceTitle !== undefined) sample.sourceTitle = optionalText(input.sourceTitle, 'sourceTitle', 300)
        if (input?.sourceUrl !== undefined) sample.sourceUrl = optionalText(input.sourceUrl, 'sourceUrl', 2000)
        if (input?.sourceLocator !== undefined) sample.sourceLocator = optionalText(input.sourceLocator, 'sourceLocator', 500)
        if (register !== undefined) sample.register = register
        if (tags !== undefined) sample.tags = [...tags]
      } else {
        sample = {
          id: recordId('voice'),
          title: requireText(input?.title, 'title', MAX_TITLE),
          excerpt: requireText(input?.excerpt, 'excerpt', 6000),
          note: optionalText(input?.note, 'note', 4000),
          sourceTitle: optionalText(input?.sourceTitle, 'sourceTitle', 300),
          sourceUrl: optionalText(input?.sourceUrl, 'sourceUrl', 2000),
          sourceLocator: optionalText(input?.sourceLocator, 'sourceLocator', 500),
          register: register ?? 'other',
          tags: tags ? [...tags] : [],
          projectIds: [],
          createdAt: at,
          updatedAt: at,
        }
        state.library.voiceSamples.push(sample)
      }
      if (projectId !== null && !sample.projectIds.includes(projectId)) sample.projectIds.push(projectId)
      sample.updatedAt = at
      return sample
    })
    return { state, voiceSample: result }
  }

  async deleteVoiceSample(input) {
    const id = requireText(input?.id, 'id', 100)
    const { state, result } = await this.mutate((state) => {
      const { index, record } = findLibraryRecord(state, 'voiceSamples', id, 'voice-not-found', 'voice sample')
      state.library.voiceSamples.splice(index, 1)
      return record
    })
    return { state, voiceSample: result }
  }

  async pinLibraryItem(input) {
    const kind = oneOf(input?.kind, 'kind', ['source', 'material', 'style', 'voice'], 'material')
    const collection = kind === 'source' ? 'sources' : kind === 'material' ? 'materials' : kind === 'style' ? 'styleCards' : 'voiceSamples'
    const code = kind === 'source' ? 'source-not-found' : kind === 'material' ? 'material-not-found' : kind === 'style' ? 'style-not-found' : 'voice-not-found'
    const label = kind === 'source' ? 'source' : kind === 'material' ? 'material' : kind === 'style' ? 'style card' : 'voice sample'
    const id = requireText(input?.id, 'id', 100)
    const projectId = assertProjectId(input?.projectId)
    if (typeof input?.pinned !== 'boolean') throw new WorkbenchError('invalid-input', 'pinned must be a boolean')
    const { state, result } = await this.mutate((state) => {
      requireProjectPinProject(state, projectId)
      const { record } = findLibraryRecord(state, collection, id, code, label)
      if (input.pinned) {
        if (!record.projectIds.includes(projectId)) record.projectIds.push(projectId)
      } else {
        record.projectIds = record.projectIds.filter((item) => item !== projectId)
      }
      record.updatedAt = now()
      return record
    })
    const key = kind === 'source' ? 'source' : kind === 'material' ? 'material' : kind === 'style' ? 'styleCard' : 'voiceSample'
    return { state, [key]: result }
  }

  async saveExtractionDraft(input, options = {}) {
    const draftId = optionalText(input?.draftId, 'draftId', 100)
    const { state, result } = await this.mutate((state) => {
      const at = now()
      const projectId = input?.projectId === undefined || input.projectId === null || input.projectId === ''
        ? null
        : assertProjectId(input.projectId)
      if (projectId !== null) requireProjectPinProject(state, projectId)
      let existing = null
      if (draftId) existing = pendingDraft(state, projectId, draftId)
      let recordType
      if (existing) {
        if (input?.recordType !== undefined && input.recordType !== existing.recordType) {
          throw new WorkbenchError('invalid-input', 'recordType cannot change for an existing draft')
        }
        recordType = existing.recordType
      } else {
        recordType = oneOf(input?.recordType, 'recordType', DRAFT_RECORD_TYPES)
      }
      const payload = normalizeExtractionDraftPayload(state, projectId, recordType, input, existing?.payload)
      if (existing) {
        existing.payload = payload
        existing.updatedAt = at
        return existing
      }
      if (state.extractionDrafts.filter((draft) => draft.projectId === projectId).length >= MAX_DRAFTS_PER_PROJECT) {
        throw new WorkbenchError('invalid-input', 'too many pending extraction drafts for this project')
      }
      const draft = {
        id: recordId('draft'),
        projectId,
        recordType,
        payload,
        createdAt: at,
        updatedAt: at,
      }
      state.extractionDrafts.push(draft)
      return draft
    })
    return { state, extractionDraft: result }
  }

  async acceptExtractionDraft(input) {
    const draftId = requireText(input?.draftId, 'draftId', 100)
    const { state, result } = await this.mutate((state) => {
      const root = state.extractionDrafts.find((draft) => draft.id === draftId)
      if (!root) throw new WorkbenchError('draft-not-found', 'extraction draft not found: ' + draftId)
      if (input?.projectId !== undefined && input.projectId !== null && input.projectId !== '' && assertProjectId(input.projectId) !== root.projectId) {
        throw new WorkbenchError('draft-not-found', 'extraction draft not found in project: ' + draftId)
      }
      if (root.projectId !== null) requireProjectPinProject(state, root.projectId)
      const snapshot = { ...root, payload: JSON.parse(JSON.stringify(root.payload)) }
      const created = []
      const record = acceptDraftRecord(state, root.projectId, draftId, created, new Set())
      return { extractionDraft: snapshot, recordType: snapshot.recordType, record, created }
    })
    return {
      state,
      extractionDraft: result.extractionDraft,
      recordType: result.recordType,
      record: result.record,
      created: result.created,
    }
  }

  async rejectExtractionDraft(input) {
    const draftId = requireText(input?.draftId, 'draftId', 100)
    const { state, result } = await this.mutate((state) => {
      const root = state.extractionDrafts.find((draft) => draft.id === draftId)
      if (!root) throw new WorkbenchError('draft-not-found', 'extraction draft not found: ' + draftId)
      if (input?.projectId !== undefined && input.projectId !== null && input.projectId !== '' && assertProjectId(input.projectId) !== root.projectId) {
        throw new WorkbenchError('draft-not-found', 'extraction draft not found in project: ' + draftId)
      }
      if (root.projectId !== null) requireProjectPinProject(state, root.projectId)
      const remove = dependentDraftIds(state, root.projectId, draftId)
      const rejected = state.extractionDrafts.filter((draft) => draft.projectId === root.projectId && remove.has(draft.id))
      state.extractionDrafts = state.extractionDrafts.filter((draft) => draft.projectId !== root.projectId || !remove.has(draft.id))
      return rejected
    })
    return { state, rejectedDrafts: result }
  }

  async proposeCandidate(input) {
    const text = requireText(input?.text, 'text', 500)
    const category = input?.category === undefined ? 'writing' : input.category
    if (!RULE_CATEGORIES.includes(category)) throw new WorkbenchError('invalid-input', 'unknown rule category')
    const scope = input?.scope === undefined ? 'workbench' : input.scope
    if (!RULE_SCOPES.includes(scope)) throw new WorkbenchError('invalid-input', 'unknown rule scope')
    const sourceProjectId = input?.projectId === undefined || input?.projectId === null ? null : assertProjectId(input.projectId)
    const projectId = scope === 'project' ? assertProjectId(input?.projectId) : null
    const rationale = optionalText(input?.rationale, 'rationale', 1000)
    const evidence = optionalText(input?.evidence, 'evidence', 2000)
    const { state, result } = await this.mutate((state) => {
      if (sourceProjectId !== null || projectId !== null) assertProjectWritable(findLiveProject(state, projectId !== null ? projectId : sourceProjectId))
      if (state.rules.some((rule) => rule.text === text && rule.scope === scope && (rule.projectId || null) === projectId)) {
        throw new WorkbenchError('duplicate-rule', 'this rule already exists')
      }
      if (state.candidates.some((candidate) => candidate.text === text && candidate.scope === scope && (candidate.projectId || null) === projectId)) {
        throw new WorkbenchError('duplicate-candidate', 'this candidate is already pending')
      }
      const at = now()
      const candidate = {
        id: recordId('cand'),
        text,
        category,
        scope,
        projectId,
        rationale,
        evidence,
        createdAt: at,
      }
      state.candidates.push(candidate)
      state.history.push({ id: eventId(), at, kind: 'candidate-proposed', candidateId: candidate.id, projectId: projectId || undefined, summary: '规则候选：' + text })
      return candidate
    })
    return { state, candidate: result }
  }

  async confirmCandidate(input) {
    const candidateId = requireText(input?.candidateId, 'candidateId', 100)
    const { state, result } = await this.mutate((state) => {
      const index = state.candidates.findIndex((candidate) => candidate.id === candidateId)
      if (index < 0) throw new WorkbenchError('candidate-not-found', 'candidate not found: ' + candidateId)
      const candidate = state.candidates[index]
      const scope = input?.scope === undefined ? candidate.scope : input.scope
      if (!RULE_SCOPES.includes(scope)) throw new WorkbenchError('invalid-input', 'unknown rule scope')
      const projectId = scope === 'project' ? candidate.projectId : null
      if (scope === 'project' && !projectId) throw new WorkbenchError('invalid-input', 'a project scope needs a project')
      if (projectId !== null && !state.projects.some((project) => project.id === projectId && !project.deletedAt)) {
        throw new WorkbenchError('project-not-found', 'project not found: ' + projectId)
      }
      if (state.rules.some((rule) => rule.text === candidate.text && rule.scope === scope && (rule.projectId || null) === projectId)) {
        throw new WorkbenchError('duplicate-rule', 'this rule already exists')
      }
      const at = now()
      const rule = {
        id: 'rule-' + candidate.id.slice('cand-'.length),
        text: candidate.text,
        category: candidate.category,
        scope,
        projectId,
        createdAt: at,
        fromCandidate: candidate.id,
        rationale: candidate.rationale,
        evidence: candidate.evidence,
      }
      state.rules.push(rule)
      state.candidates.splice(index, 1)
      state.history.push({ id: eventId(), at, kind: 'candidate-accepted', candidateId, ruleId: rule.id, projectId: projectId || undefined, summary: '采纳规则：' + rule.text })
      return rule
    })
    return { state, rule: result }
  }

  async rejectCandidate(input) {
    const candidateId = requireText(input?.candidateId, 'candidateId', 100)
    const { state, result } = await this.mutate((state) => {
      const index = state.candidates.findIndex((candidate) => candidate.id === candidateId)
      if (index < 0) throw new WorkbenchError('candidate-not-found', 'candidate not found: ' + candidateId)
      const [candidate] = state.candidates.splice(index, 1)
      state.history.push({ id: eventId(), at: now(), kind: 'candidate-rejected', candidateId, summary: '忽略规则候选：' + candidate.text })
      return candidate
    })
    return { state, candidate: result }
  }

  async revokeRule(input) {
    const ruleId = requireText(input?.ruleId, 'ruleId', 100)
    const { state, result } = await this.mutate((state) => {
      const index = state.rules.findIndex((rule) => rule.id === ruleId)
      if (index < 0) throw new WorkbenchError('rule-not-found', 'rule not found: ' + ruleId)
      const [rule] = state.rules.splice(index, 1)
      state.history.push({ id: eventId(), at: now(), kind: 'rule-revoked', ruleId, rule, summary: '撤销规则：' + rule.text })
      return rule
    })
    return { state, rule: result }
  }
}

/** Public state shape for callers that only need a fresh, empty state. */
export function emptyWorkbenchState() {
  return emptyState()
}
