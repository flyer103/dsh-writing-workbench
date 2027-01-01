/**
 * Writing Workbench — Host half.
 *
 * Owns the file-backed workbench index, the model-facing writing skill and
 * tool, and the JSON endpoints the Client page reads and writes. The article
 * and research files stay ordinary files in the workspace.
 */
import { readFileSync } from 'node:fs'
import { stat } from 'node:fs/promises'
import { WorkbenchError, WorkbenchStore, REVIEW_COMMENT_TARGETS, VOICE_REGISTERS, defaultRoot, resolveRoot, startupRoot } from './store.js'
import { auditFile } from './audit.js'
import { optimizeWechatGifs, prepareWechatPack, readWechatPack } from './wechat.js'
import { prepareXArticlesPack, readXArticlesPack } from './x-articles.js'
import { readXAuthStatus, startXAuthorization, completeXAuthorization, disconnectXAuthorization } from './x-oauth.js'
import { createXArticleDraft } from './x-api.js'

const PACKAGE_NAME = '@flyer103/dsh-writing-workbench'
const SKILL_NAME = 'writing-workbench'
const TOOL_NAME = 'writing_workbench'
const AUDIT_TOOL_NAME = 'writing_audit'
const ROUTE_PREFIX = '/writing-workbench/api/'
const SKILL = readFileSync(new URL('./skill.md', import.meta.url), 'utf8').trim()

const SKILL_DESCRIPTION = 'Use for any work inside the DSH Writing Workbench: a long-form technical article project from brief through a linked material library, style references, evidence-aware review and revision with inline and whole-article comments, WeChat and X Articles publication packs, and review-triggered rule candidates that the user must confirm.'

/** Short log-safe error text. */
function errorMessage(error) {
  const text = error instanceof Error ? error.message : String(error)
  return text.length > 500 ? text.slice(0, 499) + '…' : text
}

function emptyLibraryView() {
  return { sources: [], materials: [], links: [], styleCards: [], voiceSamples: [] }
}

function json(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(body)
}

/** Read at most `limit` bytes from a request and parse as JSON. */
async function readJson(req, limit = 1024 * 1024) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += bytes.length
    if (size > limit) throw new WorkbenchError('payload-too-large', 'request body is too large')
    chunks.push(bytes)
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim()
  if (raw.length === 0) return {}
  try {
    return JSON.parse(raw)
  } catch {
    throw new WorkbenchError('invalid-json', 'request body is not valid JSON')
  }
}

/**
 * Run one workbench operation shared by the HTTP endpoint and the model tool.
 * @param {WorkbenchStore} store
 * @param {Record<string, unknown>} input
 */
export async function performAction(store, input, options = {}) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new WorkbenchError('invalid-input', 'input must be an object')
  }
  switch (input.action) {
    case 'state': {
      return { state: await store.overview(input.projectId) }
    }
    case 'create-project': {
      const created = await store.createProject({ title: input.title, description: input.description })
      return { state: await store.overview(), project: created.project }
    }
    case 'archive-project': {
      const archived = await store.archiveProject({ projectId: input.projectId })
      return { state: await store.overview(), project: archived.project }
    }
    case 'unarchive-project': {
      const restored = await store.unarchiveProject({ projectId: input.projectId })
      return { state: await store.overview(), project: restored.project }
    }
    case 'delete-project': {
      const deleted = await store.deleteProject({ projectId: input.projectId })
      return { state: await store.overview(), project: deleted.project, trash: deleted.trash }
    }
    case 'approve-review': {
      const approved = await store.approveReview({ projectId: input.projectId })
      return { state: await store.overview(), project: approved.project }
    }
    case 'save-review-comment': {
      const saved = await store.saveReviewComment(input, options)
      return { state: await store.overview(), comment: saved.comment }
    }
    case 'delete-review-comment': {
      const removed = await store.deleteReviewComment(input, options)
      return { state: await store.overview(), comment: removed.comment }
    }
    case 'set-stage': {
      const changed = await store.setProjectStage({
        projectId: input.projectId,
        stage: input.stage,
        nextAction: input.nextAction,
      })
      return { state: await store.overview(), project: changed.project }
    }
    case 'propose-rule': {
      const proposed = await store.proposeCandidate({
        text: input.text,
        category: input.category,
        scope: input.scope,
        projectId: input.projectId,
        rationale: input.rationale,
        evidence: input.evidence,
      })
      return { state: await store.overview(), candidate: proposed.candidate }
    }
    case 'confirm-rule': {
      const confirmed = await store.confirmCandidate({ candidateId: input.candidateId, scope: input.scope })
      return { state: await store.overview(), rule: confirmed.rule }
    }
    case 'reject-rule': {
      const rejected = await store.rejectCandidate({ candidateId: input.candidateId })
      return { state: await store.overview(), candidate: rejected.candidate }
    }
    case 'revoke-rule': {
      const revoked = await store.revokeRule({ ruleId: input.ruleId })
      return { state: await store.overview(), rule: revoked.rule }
    }
    case 'prepare-wechat': {
      const prepared = await prepareWechatPack(store, input)
      return { state: await store.overview(), project: prepared.project, pack: prepared.pack }
    }
    case 'prepare-x-articles': {
      const prepared = await prepareXArticlesPack(store, input)
      return { state: await store.overview(), project: prepared.project, pack: prepared.pack }
    }
    case 'optimize-wechat-gifs': {
      const optimized = await optimizeWechatGifs(store, input, options)
      return { state: await store.overview(), project: optimized.project, pack: optimized.pack, optimization: optimized.optimization }
    }
    case 'save-source': {
      const saved = await store.saveSource(input, options)
      return { state: await store.overview(), source: saved.source }
    }
    case 'save-material': {
      const saved = await store.saveMaterial(input, options)
      return { state: await store.overview(), material: saved.material }
    }
    case 'link-materials': {
      const saved = await store.linkMaterials(input)
      return { state: await store.overview(), link: saved.link }
    }
    case 'delete-material': {
      const removed = await store.deleteMaterial(input)
      return { state: await store.overview(), material: removed.material, removedLinkIds: removed.removedLinkIds, removedDraftIds: removed.removedDraftIds }
    }
    case 'delete-source': {
      const removed = await store.deleteSource(input)
      return { state: await store.overview(), source: removed.source, detachedMaterialIds: removed.detachedMaterialIds, removedDraftIds: removed.removedDraftIds }
    }
    case 'delete-link': {
      const removed = await store.deleteLink(input)
      return { state: await store.overview(), link: removed.link }
    }
    case 'save-style-card': {
      const saved = await store.saveStyleCard(input, options)
      return { state: await store.overview(), styleCard: saved.styleCard }
    }
    case 'delete-style-card': {
      const removed = await store.deleteStyleCard(input)
      return { state: await store.overview(), styleCard: removed.styleCard }
    }
    case 'save-voice-sample': {
      const saved = await store.saveVoiceSample(input, options)
      return { state: await store.overview(), voiceSample: saved.voiceSample }
    }
    case 'delete-voice-sample': {
      const removed = await store.deleteVoiceSample(input)
      return { state: await store.overview(), voiceSample: removed.voiceSample }
    }
    case 'pin-library-item': {
      const pinned = await store.pinLibraryItem(input)
      return { state: await store.overview(), item: pinned.source || pinned.material || pinned.styleCard || pinned.voiceSample }
    }
    case 'save-extraction-draft': {
      const saved = await store.saveExtractionDraft(input, options)
      return { state: await store.overview(), draft: saved.extractionDraft }
    }
    case 'accept-extraction-draft': {
      const accepted = await store.acceptExtractionDraft(input)
      return {
        state: await store.overview(),
        draft: accepted.extractionDraft,
        recordType: accepted.recordType,
        record: accepted.record,
        created: accepted.created,
      }
    }
    case 'reject-extraction-draft': {
      const rejected = await store.rejectExtractionDraft(input)
      return { state: await store.overview(), rejectedDrafts: rejected.rejectedDrafts }
    }
    default:
      throw new WorkbenchError('unknown-action', 'unknown workbench action')
  }
}

async function assertUsableRoot(resolved) {
  try {
    const info = await stat(resolved)
    if (!info.isDirectory()) throw new WorkbenchError('invalid-root', 'workbench root must be a directory')
  } catch (error) {
    if (error instanceof WorkbenchError) throw error
    if (!error || error.code !== 'ENOENT') throw error
  }
  await new WorkbenchStore(resolved).read()
}

export async function saveRootSettings(store, ctx, input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new WorkbenchError('invalid-input', 'input must be an object')
  }
  if (typeof input.root !== 'string') throw new WorkbenchError('invalid-input', 'root must be a string')
  const raw = input.root.trim()
  if (raw.length > 1000) throw new WorkbenchError('invalid-input', 'root is too long')
  if (raw.includes('\0')) throw new WorkbenchError('invalid-input', 'root contains an invalid character')
  const resolved = raw.length === 0 ? defaultRoot() : resolveRoot(raw)
  if (resolved === store.root) return { root: resolved, changed: false }
  await assertUsableRoot(resolved)
  const editor = ctx.get('configEditor')
  const entry = ctx.fiber?.entry
  if (editor === undefined || typeof editor.edit !== 'function' || entry === undefined || entry === null) {
    throw new WorkbenchError('config-unavailable', 'workbench folder cannot be saved in this environment')
  }
  await editor.edit(entry, (current) => {
    const next = { ...(current || {}) }
    if (raw.length > 0) next.root = raw
    else delete next.root
    return next
  })
  return { root: resolved, changed: true }
}

/** Register one exact-path route inside an effect; a missing webServer only logs. */
function registerRoute(ctx, webServer, name, handler) {
  const register = () => webServer.register({
    kind: 'exact',
    path: ROUTE_PREFIX + name,
    handler,
  })
  try {
    return ctx.effect(register, 'writing-workbench: ' + name)
  } catch (error) {
    ctx.logger?.warn?.('[writing-workbench] route ' + name + ' not registered: ' + errorMessage(error))
    return undefined
  }
}

function registerRoutes(ctx, store) {
  const webServer = ctx.get('webServer')
  if (webServer === undefined || typeof webServer.register !== 'function') {
    ctx.logger?.warn?.('[writing-workbench] webServer is unavailable; workbench routes were not registered')
    return
  }

  registerRoute(ctx, webServer, 'state', async function (req, res) {
    if (req.method !== 'GET') {
      json(res, 405, { ok: false, code: 'method-not-allowed', message: 'use GET' })
      return
    }
    try {
      json(res, 200, { ok: true, state: await store.overview() })
    } catch (error) {
      ctx.logger?.warn?.('[writing-workbench] state: ' + errorMessage(error))
      json(res, error instanceof WorkbenchError && error.code === 'state-invalid' ? 500 : 400, {
        ok: false,
        code: error instanceof WorkbenchError ? error.code : 'state-read-failed',
        message: errorMessage(error),
      })
    }
  })

  registerRoute(ctx, webServer, 'action', async function (req, res) {
    if (req.method !== 'POST') {
      json(res, 405, { ok: false, code: 'method-not-allowed', message: 'use POST' })
      return
    }
    try {
      const body = await readJson(req)
      const result = await performAction(store, body)
      json(res, 200, { ok: true, ...result })
    } catch (error) {
      const status = error instanceof WorkbenchError && error.code === 'invalid-input' ? 400 : 400
      ctx.logger?.warn?.('[writing-workbench] action: ' + errorMessage(error))
      json(res, status, {
        ok: false,
        code: error instanceof WorkbenchError ? error.code : 'action-failed',
        message: errorMessage(error),
      })
    }
  })

  registerRoute(ctx, webServer, 'settings', async function (req, res) {
    if (req.method !== 'POST') {
      json(res, 405, { ok: false, code: 'method-not-allowed', message: 'use POST' })
      return
    }
    try {
      const body = await readJson(req)
      const result = await saveRootSettings(store, ctx, body)
      json(res, 200, { ok: true, ...result })
    } catch (error) {
      ctx.logger?.warn?.('[writing-workbench] settings: ' + errorMessage(error))
      json(res, error instanceof WorkbenchError ? 400 : 500, {
        ok: false,
        code: error instanceof WorkbenchError ? error.code : 'settings-failed',
        message: errorMessage(error),
      })
    }
  })

  registerRoute(ctx, webServer, 'document', async function (req, res) {
    if (req.method !== 'GET') {
      json(res, 405, { ok: false, code: 'method-not-allowed', message: 'use GET' })
      return
    }
    try {
      const url = new URL(req.url, 'http://writing-workbench.local')
      const result = await store.articleDocument({ projectId: url.searchParams.get('projectId') || '' })
      json(res, 200, { ok: true, ...result })
    } catch (error) {
      ctx.logger?.warn?.('[writing-workbench] document: ' + errorMessage(error))
      json(res, error instanceof WorkbenchError && error.code === 'article-not-found' ? 404 : 400, {
        ok: false,
        code: error instanceof WorkbenchError ? error.code : 'document-read-failed',
        message: errorMessage(error),
      })
    }
  })

  registerRoute(ctx, webServer, 'asset', async function (req, res) {
    if (req.method !== 'GET') {
      json(res, 405, { ok: false, code: 'method-not-allowed', message: 'use GET' })
      return
    }
    try {
      const url = new URL(req.url, 'http://writing-workbench.local')
      const asset = await store.articleAsset({
        projectId: url.searchParams.get('projectId') || '',
        path: url.searchParams.get('path') || '',
      })
      res.writeHead(200, {
        'content-type': asset.contentType,
        'content-length': String(asset.bytes.length),
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'none'",
      })
      res.end(asset.bytes)
    } catch (error) {
      ctx.logger?.warn?.('[writing-workbench] asset: ' + errorMessage(error))
      json(res, error instanceof WorkbenchError && error.code === 'asset-not-found' ? 404 : 400, {
        ok: false,
        code: error instanceof WorkbenchError ? error.code : 'asset-read-failed',
        message: errorMessage(error),
      })
    }
  })

  registerRoute(ctx, webServer, 'wechat', async function (req, res) {
    if (req.method !== 'GET') {
      json(res, 405, { ok: false, code: 'method-not-allowed', message: 'use GET' })
      return
    }
    try {
      const url = new URL(req.url, 'http://writing-workbench.local')
      const result = await readWechatPack(store, { projectId: url.searchParams.get('projectId') || '' })
      json(res, 200, { ok: true, ...result })
    } catch (error) {
      ctx.logger?.warn?.('[writing-workbench] wechat: ' + errorMessage(error))
      json(res, error instanceof WorkbenchError && error.code === 'project-not-found' ? 404 : 400, {
        ok: false,
        code: error instanceof WorkbenchError ? error.code : 'wechat-read-failed',
        message: errorMessage(error),
      })
    }
  })

  registerRoute(ctx, webServer, 'x-articles', async function (req, res) {
    if (req.method !== 'GET') {
      json(res, 405, { ok: false, code: 'method-not-allowed', message: 'use GET' })
      return
    }
    try {
      const url = new URL(req.url, 'http://writing-workbench.local')
      const result = await readXArticlesPack(store, { projectId: url.searchParams.get('projectId') || '' })
      json(res, 200, { ok: true, ...result })
    } catch (error) {
      ctx.logger?.warn?.('[writing-workbench] x-articles: ' + errorMessage(error))
      json(res, error instanceof WorkbenchError && error.code === 'project-not-found' ? 404 : 400, {
        ok: false,
        code: error instanceof WorkbenchError ? error.code : 'x-articles-read-failed',
        message: errorMessage(error),
      })
    }
  })

  registerRoute(ctx, webServer, 'x-auth', async function (req, res) {
    try {
      if (req.method === 'GET') {
        json(res, 200, { ok: true, auth: await readXAuthStatus(store.root) })
        return
      }
      if (req.method !== 'POST') {
        json(res, 405, { ok: false, code: 'method-not-allowed', message: 'use GET or POST' })
        return
      }
      const body = await readJson(req)
      if (body.action === 'start') {
        const result = await startXAuthorization(store.root, body)
        json(res, 200, { ok: true, ...result })
        return
      }
      if (body.action === 'complete') {
        const result = await completeXAuthorization(store.root, body)
        json(res, 200, { ok: true, ...result })
        return
      }
      if (body.action === 'disconnect') {
        const result = await disconnectXAuthorization(store.root)
        json(res, 200, { ok: true, ...result })
        return
      }
      throw new WorkbenchError('invalid-input', 'action must be start, complete or disconnect')
    } catch (error) {
      ctx.logger?.warn?.('[writing-workbench] x-auth: ' + errorMessage(error))
      json(res, error instanceof WorkbenchError && !['x-network-error', 'x-auth-failed', 'x-api-failed'].includes(error.code) ? 400 : 502, {
        ok: false,
        code: error instanceof WorkbenchError ? error.code : 'x-auth-failed',
        message: errorMessage(error),
      })
    }
  })

  registerRoute(ctx, webServer, 'x-draft', async function (req, res) {
    if (req.method !== 'POST') {
      json(res, 405, { ok: false, code: 'method-not-allowed', message: 'use POST' })
      return
    }
    try {
      const body = await readJson(req)
      const result = await createXArticleDraft(store, { projectId: body.projectId })
      json(res, 200, { ok: true, ...result })
    } catch (error) {
      ctx.logger?.warn?.('[writing-workbench] x-draft: ' + errorMessage(error))
      const notFound = error instanceof WorkbenchError && ['project-not-found', 'x-pack-not-found'].includes(error.code)
      const upstream = error instanceof WorkbenchError && ['x-network-error', 'x-api-failed', 'x-media-failed', 'x-media-timeout'].includes(error.code)
      json(res, notFound ? 404 : upstream ? 502 : 400, {
        ok: false,
        code: error instanceof WorkbenchError ? error.code : 'x-draft-failed',
        message: errorMessage(error),
      })
    }
  })
}

function registerSkill(ctx) {
  const skills = ctx.get('skills')
  if (skills === undefined || typeof skills.register !== 'function') {
    ctx.logger?.warn?.('[writing-workbench] skills service is unavailable; the skill was not registered')
    return
  }
  ctx.effect(() => skills.register({
    name: SKILL_NAME,
    description: SKILL_DESCRIPTION,
    source: 'bundled',
    content: SKILL,
    invocation: { modelInvocable: true, userInvocable: true },
    resourceBase: {
      kind: 'opaque',
      description: 'Project paths and the workbench state are returned by the writing_workbench tool (action "state").',
    },
  }), 'writing-workbench: skill')
}

/** Raw JSON Schema for the model-facing tool. */
const TOOL_PARAMETERS = {
  type: 'object',
  additionalProperties: false,
  properties: {
    action: {
      type: 'string',
      description: 'The workbench operation to perform.',
      enum: ['state', 'create-project', 'archive-project', 'unarchive-project', 'set-stage', 'propose-rule', 'confirm-rule', 'reject-rule', 'revoke-rule', 'prepare-wechat', 'optimize-wechat-gifs', 'prepare-x-articles', 'save-source', 'save-material', 'link-materials', 'save-style-card', 'save-voice-sample', 'save-review-comment', 'save-extraction-draft'],
    },
    projectId: { type: 'string', description: 'Project id for a project-scoped state view, archive/unarchive, set-stage, project-scoped rules, Library writes, review comments and project-scoped extraction drafts. Library writes, review comments and project drafts require a live, non-archived project. Omit projectId on save-extraction-draft for a workbench-level draft with no project.' },
    title: { type: 'string', description: 'Title for create-project, prepare-wechat, prepare-x-articles, save-source, save-material, save-style-card, save-voice-sample or a save-extraction-draft payload.' },
    description: { type: 'string', description: 'Optional one-line description for create-project.' },
    stage: {
      type: 'string',
      description: 'New lifecycle stage for set-stage.',
      enum: ['brief', 'research', 'outline', 'draft', 'review', 'revise', 'wechat', 'x-articles', 'done'],
    },
    nextAction: { type: 'string', description: 'Concrete next step shown on the project page.' },
    text: { type: 'string', description: 'One-sentence rule text for propose-rule.' },
    category: {
      type: 'string',
      description: 'Rule category: writing, review, workflow or template.',
      enum: ['writing', 'review', 'workflow', 'template'],
    },
    scope: {
      type: 'string',
      description: 'workbench (shared by all projects) or project (an exception for projectId).',
      enum: ['workbench', 'project'],
    },
    rationale: { type: 'string', description: 'Why this rule is reusable, for propose-rule.' },
    evidence: { type: 'string', description: 'The user comment or before/after excerpt that triggered the candidate.' },
    candidateId: { type: 'string', description: 'Candidate id for confirm-rule or reject-rule.' },
    ruleId: { type: 'string', description: 'Rule id for revoke-rule.' },
    digest: { type: 'string', description: 'Optional WeChat digest (summary) for prepare-wechat.' },
    author: { type: 'string', description: 'Optional author for prepare-wechat metadata, save-source or a source extraction draft.' },
    cover: { type: 'string', description: 'Optional cover image path/URL for prepare-wechat or prepare-x-articles metadata.' },
    source: { type: 'string', description: 'Optional source/canonical URL for prepare-wechat or prepare-x-articles metadata.' },
    id: { type: 'string', description: 'Existing record id for save-source, save-material, save-style-card, save-voice-sample or save-review-comment. Through this tool, a material, style card or voice sample must already be pinned to the projectId; a source must be directly pinned or referenced by a material pinned to the projectId. For save-review-comment with id, the model may update only the note of an AI-authored comment, append a reply to any comment, and set commentStatus resolved after revision actually addressed that comment.' },
    url: { type: 'string', description: 'URL for save-source or a source extraction draft.' },
    kind: { type: 'string', description: 'For save-source and source drafts: article, official, paper, book, data, interview or other. Accepted alias of linkKind on link-materials and link drafts.' },
    note: { type: 'string', description: 'A short note for a source, material, material link, style card or voice sample, or the body of a review comment.' },
    form: { type: 'string', description: 'Material form: fact, quote, data, example, counterexample, definition, question, idea or experience.' },
    body: { type: 'string', description: 'Material body for save-material or a material draft.' },
    sourceId: { type: 'string', description: 'Library source id for save-material, or an existing source visible to the project on a material draft.' },
    locator: { type: 'string', description: 'Page, heading, paragraph or timestamp of the material in its source. Required on material drafts.' },
    confidence: { type: 'string', description: 'Material confidence: verified, supported, single-source, unverified or disputed.' },
    status: { type: 'string', description: 'Material status: inbox, processed, used or archived. For review comments use commentStatus on save-review-comment.' },
    tags: { type: 'array', items: { type: 'string' }, description: 'Tags for a material, style card or voice sample.' },
    register: { type: 'string', enum: VOICE_REGISTERS, description: 'Voice register for save-voice-sample or voice extraction drafts: conversational, reflective, explaining, argumentative, narrative or other.' },
    fromMaterialId: { type: 'string', description: 'Source material id for link-materials, or an existing material pinned to the project on a link draft.' },
    toMaterialId: { type: 'string', description: 'Target material id for link-materials, or an existing material pinned to the project on a link draft.' },
    linkKind: { type: 'string', description: 'Relation for link-materials or link drafts: supports, contradicts, qualifies, example-of, defines, causes, part-of, related or responds-to.' },
    draftId: { type: 'string', description: 'Pending extraction draft id to update with save-extraction-draft. It must be in the same scope as projectId; omit projectId for a workbench-level draft.' },
    recordType: { type: 'string', enum: ['source', 'material', 'link', 'styleCard', 'voiceSample'], description: 'Record type proposed by save-extraction-draft: source, material, link, styleCard or voiceSample.' },
    sourceDraftId: { type: 'string', description: 'On a material extraction draft: id of a pending source draft in the same scope (same project, or workbench-level when projectId is omitted). Use sourceId for an existing visible/unattached source instead.' },
    fromDraftId: { type: 'string', description: 'On a link extraction draft: id of a pending material draft in the same scope to use as the source endpoint. Use fromMaterialId for an existing pinned/unattached material instead.' },
    toDraftId: { type: 'string', description: 'On a link extraction draft: id of a pending material draft in the same scope to use as the target endpoint. Use toMaterialId for an existing pinned/unattached material instead.' },
    dimension: { type: 'string', description: 'Style card dimension: structure, paragraph, sentence, tone, evidence, rhythm or other.' },
    context: { type: 'string', description: 'When to use a style card.' },
    effect: { type: 'string', description: 'The reader effect a style card is trying to create.' },
    excerpt: { type: 'string', description: 'A short excerpt for a style card or voice sample.' },
    sourceTitle: { type: 'string', description: 'Title of the source document for a style card, voice sample, or their extraction drafts; required on style/voice drafts.' },
    sourceUrl: { type: 'string', description: 'Optional URL of the source document for a style card, voice sample, or their extraction drafts.' },
    sourceLocator: { type: 'string', description: 'Location inside the source document (heading, page, paragraph or timestamp) for a style card, voice sample, or their extraction drafts; required on drafts.' },
    annotation: { type: 'string', description: 'Why the excerpt works for a style card.' },
    move: { type: 'string', description: 'The transferable writing move for a style card.' },
    avoid: { type: 'string', description: 'Common misuse to avoid for a style card.' },
    whenNotToUse: { type: 'string', description: 'When a style card does not apply.' },
    beforeText: { type: 'string', description: 'Before text for a style card revision pair.' },
    afterText: { type: 'string', description: 'After text for a style card revision pair.' },
    target: { type: 'string', enum: REVIEW_COMMENT_TARGETS, description: 'Review comment target for save-review-comment: selection (inline, bound to a verbatim plain-text quote from the rendered article) or article (whole-article, no anchor). Required when creating a review comment.' },
    quote: { type: 'string', description: 'Exact plain text from article.md as rendered (no Markdown markers, no ellipses) for a selection review comment. Required on create; copy the rendered wording exactly.' },
    prefix: { type: 'string', description: 'Optional text immediately before a selection review comment quote (up to 200 characters), to disambiguate repeated wording.' },
    suffix: { type: 'string', description: 'Optional text immediately after a selection review comment quote (up to 200 characters), to disambiguate repeated wording.' },
    reply: { type: 'string', description: 'Reply to append to an existing review comment (requires id on save-review-comment). AI replies are authored as ai. In revise, reply to rejected or deferred comments without setting commentStatus so they stay open; a brief reply summarizing a fix is optional when resolving.' },
    commentStatus: { type: 'string', enum: ['resolved'], description: 'For save-review-comment with id: set the comment to resolved only after the revision has actually addressed it. Omit commentStatus when rejecting or deferring a comment so it stays open. The author can reopen comments in the workbench.' },
  },
  required: ['action'],
}

export function buildTool(store) {
  return {
    name: TOOL_NAME,
    description: 'Read or update the DSH Writing Workbench: projects, lifecycle stage, shared rules, project exceptions, pending rule candidates, the workbench-level material and style library, review comments, and the WeChat and X Articles handoff packs. Use the writing-workbench skill for the editorial workflow.',
    parameters: TOOL_PARAMETERS,
    output: {
      schema: { type: 'object', additionalProperties: true },
      render(_args, value) {
        return [{ type: 'text', text: JSON.stringify(value, null, 2) }]
      },
    },
    async execute(args) {
      if (args && typeof args === 'object' && typeof args.action === 'string' && !TOOL_PARAMETERS.properties.action.enum.includes(args.action)) {
        throw new WorkbenchError('unknown-action', 'unknown workbench action')
      }
      const result = await performAction(store, args, { projectScoped: true, actor: 'ai' })
      if (args && args.action === 'state' && (args.projectId === undefined || args.projectId === null)) {
        return { ...result, state: { ...result.state, library: emptyLibraryView(), extractionDrafts: [] } }
      }
      if (args && typeof args === 'object' && args.action !== 'state' && result && typeof result === 'object' && Object.hasOwn(result, 'state')) {
        const { state: _overview, ...rest } = result
        if (typeof args.projectId === 'string') {
          for (const key of Object.keys(rest)) {
            const record = rest[key]
            if (record && typeof record === 'object' && Array.isArray(record.projectIds)) {
              rest[key] = {
                ...record,
                projectIds: record.projectIds.includes(args.projectId) ? [args.projectId] : [],
              }
            }
          }
        }
        return rest
      }
      return result
    },
  }
}


/** Build the deterministic audit tool. It judges counts, not taste. */
export function buildAuditTool() {
  return {
    name: AUDIT_TOOL_NAME,
    description: 'Audit a Markdown article for countable writing constraints: reading time, semicolons, multiple colons, full-width parentheses, em dashes, duplicate sentences, headings, and missing relative images. It does not judge insight or structure.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        path: { type: 'string', description: 'Absolute or working-directory-relative path to the Markdown file to audit.' },
      },
      required: ['path'],
    },
    output: {
      schema: { type: 'object', additionalProperties: true },
      render(_args, value) {
        return [{ type: 'text', text: JSON.stringify(value, null, 2) }]
      },
    },
    async execute(args) {
      return await auditFile(args.path)
    },
  }
}

function registerTool(ctx, store) {
  const tools = ctx.get('tools')
  if (tools === undefined || typeof tools.register !== 'function') {
    ctx.logger?.warn?.('[writing-workbench] tools service is unavailable; writing_workbench was not registered')
    return
  }
  ctx.effect(() => tools.register(buildTool(store)), 'writing-workbench: tool')
  ctx.effect(() => tools.register(buildAuditTool()), 'writing-workbench: audit tool')
}

/**
 * Host plugin entry. Config accepts `root` (absolute path, `~/` path, or a directory
 * path relative to the process working directory). It defaults to
 * `~/writing-workbench`; a workbench left at the legacy default is moved there once.
 */
export function apply(ctx, config = {}) {
  const startup = startupRoot(config?.root)
  if (startup.migratedFrom) {
    ctx.logger?.info?.('[writing-workbench] moved the workbench folder from ' + startup.migratedFrom + ' to ' + startup.root)
  }
  const store = new WorkbenchStore(startup.root)
  registerRoutes(ctx, store)
  registerSkill(ctx)
  registerTool(ctx, store)
}

export const inject = ['webServer']

export const __internals = {
  PACKAGE_NAME,
  SKILL_NAME,
  TOOL_NAME,
  AUDIT_TOOL_NAME,
  ROUTE_PREFIX,
  performAction,
  saveRootSettings,
  buildTool,
  buildAuditTool,
  readJson,
}
