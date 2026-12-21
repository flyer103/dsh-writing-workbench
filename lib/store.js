/**
 * File-backed workbench state.
 *
 * The state file is an index, not the text of the writing: BRIEF.md,
 * sources/, OUTLINE.md, article.md and reviews/ stay plain files the user and
 * the normal DSH file tools can edit. This module owns the canonical state
 * shape, atomic writes, rule candidate decisions, and path-safe project ids.
 */
import { mkdir, readdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { existsSync, renameSync } from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createHash, randomUUID } from 'node:crypto'

export const SCHEMA = 1
export const STAGES = ['brief', 'research', 'outline', 'draft', 'review', 'revise', 'wechat', 'done']
export const RULE_CATEGORIES = ['writing', 'review', 'workflow', 'template']
export const RULE_SCOPES = ['workbench', 'project']

const PROJECT_ID = /^[a-z0-9][a-z0-9-]{0,63}$/
const MAX_TITLE = 120
const MAX_TEXT = 2000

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
  return { schema: SCHEMA, revision: 0, updatedAt: null, projects: [], rules: [], candidates: [], history: [] }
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
  return raw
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
  }
  const out = {}
  for (const [key, relative] of Object.entries(checks)) out[key] = await exists(path.join(projectDir, relative))
  return out
}

async function sha256File(file) {
  const bytes = await readFile(file)
  return createHash('sha256').update(bytes).digest('hex')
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
  const approvedAtMs = project.reviewApprovedAt ? Date.parse(project.reviewApprovedAt) : NaN
  const reportAfterApproval = Boolean(latest && Number.isFinite(approvedAtMs) && latest.mtimeMs > approvedAtMs)
  const approved = Boolean(article && project.reviewApprovedHash && project.reviewApprovedHash === article.hash && !reportAfterApproval)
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
  }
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
