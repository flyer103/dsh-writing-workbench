import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile, mkdir, stat, utimes } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {
  WorkbenchError,
  WorkbenchStore,
  defaultRoot,
  emptyWorkbenchState,
  legacyDefaultRoot,
  resolveRoot,
  startupRoot,
} from '../lib/store.js'

async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-writing-workbench-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  return new WorkbenchStore(root)
}

test('a fresh workbench has a usable empty state', async (t) => {
  const store = await fixture(t)
  const state = await store.read()
  assert.deepEqual(state, emptyWorkbenchState())
  assert.equal(state.revision, 0)
  assert.deepEqual(await store.overview(), {
    root: store.root,
    defaultRoot: defaultRoot(),
    schema: 1,
    revision: 0,
    updatedAt: state.updatedAt,
    projects: [],
    rules: [],
    candidates: [],
    history: [],
    library: { sources: [], materials: [], links: [], styleCards: [], voiceSamples: [] },
    extractionDrafts: [],
  })
})

test('createProject makes a path-safe unique project and records it', async (t) => {
  const store = await fixture(t)
  const first = await store.createProject({ title: 'Harness 的上下文压缩', description: '技术评审' })
  const second = await store.createProject({ title: 'Harness 的上下文压缩' })
  assert.equal(first.project.id, 'harness')
  assert.equal(second.project.id, 'harness-2')
  assert.equal(first.project.stage, 'brief')
  assert.equal(first.project.description, '技术评审')
  assert.equal(second.project.description, '')
  assert.equal(first.state.revision, 1)
  assert.equal(second.state.revision, 2)
  assert.equal(second.state.history.length, 2)
  assert.match(second.state.history[0].id, /^evt-/)
  assert.equal(second.state.projects.length, 2)

  const state = await store.read()
  assert.equal(state.projects.length, 2)
  assert.equal(state.projects[0].title, 'Harness 的上下文压缩')

  const dir = store.projectDir(first.project.id)
  assert.equal((await readFile(path.join(store.root, 'state.json'), 'utf8')).includes('Harness 的上下文压缩'), true)
  await mkdir(dir, { recursive: true })
})

test('createProject rejects empty titles and bad descriptions', async (t) => {
  const store = await fixture(t)
  await assert.rejects(() => store.createProject({ title: '   ' }), (error) => error instanceof WorkbenchError && error.code === 'invalid-input')
  await assert.rejects(() => store.createProject({ title: 'x', description: 42 }), (error) => error.code === 'invalid-input')
  await assert.rejects(() => store.createProject(null), (error) => error.code === 'invalid-input')
  assert.equal((await store.read()).projects.length, 0)
})

test('stage changes are recorded and invalid stages/ids are rejected', async (t) => {
  const store = await fixture(t)
  const { project } = await store.createProject({ title: 'A study' })

  const changed = await store.setProjectStage({ projectId: project.id, stage: 'review', nextAction: '确认审稿意见' })
  assert.equal(changed.project.stage, 'review')
  assert.equal(changed.project.nextAction, '确认审稿意见')
  assert.equal(changed.state.history.at(-1).kind, 'stage-changed')
  assert.equal(changed.state.history.at(-1).from, 'brief')
  assert.equal(changed.state.history.at(-1).to, 'review')

  await assert.rejects(() => store.setProjectStage({ projectId: project.id, stage: 'publish' }), (error) => error.code === 'invalid-input')
  await assert.rejects(() => store.setProjectStage({ projectId: '../escape', stage: 'review' }), (error) => error.code === 'invalid-project-id')
  await assert.rejects(() => store.setProjectStage({ projectId: 'missing', stage: 'review' }), (error) => error.code === 'project-not-found')
})

test('workbench candidates need confirmation and move into rules only then', async (t) => {
  const store = await fixture(t)
  const { project } = await store.createProject({ title: 'A study' })
  await store.setProjectStage({ projectId: project.id, stage: 'review' })

  const proposed = await store.proposeCandidate({
    projectId: project.id,
    text: '每节开头先给一句核心判断。',
    category: 'writing',
    scope: 'workbench',
    rationale: '同一条反馈在几个小节里重复出现。',
    evidence: '用户：这段不易理解。',
  })
  assert.equal(proposed.candidate.scope, 'workbench')
  assert.equal(proposed.candidate.projectId, null)
  assert.equal(proposed.state.rules.length, 0)
  assert.equal(proposed.state.candidates.length, 1)
  assert.equal(proposed.state.revision, 3)

  await assert.rejects(
    () => store.proposeCandidate({ text: '每节开头先给一句核心判断。', scope: 'workbench' }),
    (error) => error.code === 'duplicate-candidate',
  )

  const confirmed = await store.confirmCandidate({ candidateId: proposed.candidate.id })
  assert.equal(confirmed.state.candidates.length, 0)
  assert.equal(confirmed.state.rules.length, 1)
  assert.equal(confirmed.rule.text, '每节开头先给一句核心判断。')
  assert.equal(confirmed.rule.scope, 'workbench')
  assert.equal(confirmed.rule.fromCandidate, proposed.candidate.id)
  assert.equal(confirmed.state.history.at(-1).kind, 'candidate-accepted')
  assert.equal(confirmed.state.history.at(-1).ruleId, confirmed.rule.id)
})

test('project-scoped candidates become explicit exceptions and can be revoked', async (t) => {
  const store = await fixture(t)
  const { project } = await store.createProject({ title: 'A study' })
  const other = await store.createProject({ title: 'Other study' })

  await assert.rejects(
    () => store.proposeCandidate({ text: 'This one keeps more detail.', scope: 'project' }),
    (error) => error.code === 'invalid-project-id',
  )
  const proposed = await store.proposeCandidate({
    projectId: project.id,
    text: '这个项目可以保留更多实现细节。',
    category: 'writing',
    scope: 'project',
    rationale: '本项目是团队实现规范，读者要照着做。',
  })
  const confirmed = await store.confirmCandidate({ candidateId: proposed.candidate.id })
  assert.equal(confirmed.rule.scope, 'project')
  assert.equal(confirmed.rule.projectId, project.id)
  assert.notEqual(confirmed.rule.projectId, other.project.id)

  const overview = await store.overview()
  assert.equal(overview.rules[0].projectId, project.id)
  assert.equal(overview.candidates.length, 0)

  const revoked = await store.revokeRule({ ruleId: confirmed.rule.id })
  assert.equal(revoked.state.rules.length, 0)
  assert.equal(revoked.state.history.at(-1).kind, 'rule-revoked')
  assert.equal(revoked.state.history.at(-1).rule.text, '这个项目可以保留更多实现细节。')
  await assert.rejects(() => store.revokeRule({ ruleId: confirmed.rule.id }), (error) => error.code === 'rule-not-found')
})

test('rejecting a candidate keeps an auditable record and scope can be widened', async (t) => {
  const store = await fixture(t)
  const { project } = await store.createProject({ title: 'A study' })

  const a = await store.proposeCandidate({ text: 'Rule A', projectId: project.id, scope: 'project' })
  const rejected = await store.rejectCandidate({ candidateId: a.candidate.id })
  assert.equal(rejected.state.candidates.length, 0)
  assert.equal(rejected.state.history.at(-1).kind, 'candidate-rejected')

  const b = await store.proposeCandidate({ text: 'Rule B', projectId: project.id, scope: 'project' })
  const confirmed = await store.confirmCandidate({ candidateId: b.candidate.id, scope: 'workbench' })
  await assert.rejects(() => store.confirmCandidate({ candidateId: b.candidate.id }), (error) => error.code === 'candidate-not-found')
  assert.equal(confirmed.rule.scope, 'workbench')
  assert.equal(confirmed.rule.projectId, null)
})

test('scope override to project needs a project on the candidate', async (t) => {
  const store = await fixture(t)
  const globalCandidate = await store.proposeCandidate({ text: 'A shared rule', scope: 'workbench' })
  await assert.rejects(
    () => store.confirmCandidate({ candidateId: globalCandidate.candidate.id, scope: 'project' }),
    (error) => error.code === 'invalid-input',
  )
})

test('overview exposes artifact presence without storing article text', async (t) => {
  const store = await fixture(t)
  const { project } = await store.createProject({ title: 'A study' })
  let overview = await store.overview()
  assert.deepEqual(overview.projects[0].artifacts, {
    brief: false,
    sources: false,
    outline: false,
    article: false,
    reviews: false,
    wechat: false,
    xArticles: false,
  })

  await writeFile(path.join(store.projectDir(project.id), 'BRIEF.md'), '# brief\n', 'utf8')
  await mkdir(path.join(store.projectDir(project.id), 'sources'), { recursive: true })
  await mkdir(path.join(store.projectDir(project.id), 'publish', 'wechat'), { recursive: true })
  await mkdir(path.join(store.projectDir(project.id), 'publish', 'x-articles'), { recursive: true })
  await writeFile(path.join(store.projectDir(project.id), 'article.md'), 'do not put this in state.json\n', 'utf8')

  overview = await store.overview()
  assert.equal(overview.projects[0].artifacts.brief, true)
  assert.equal(overview.projects[0].artifacts.sources, true)
  assert.equal(overview.projects[0].artifacts.wechat, true)
  assert.equal(overview.projects[0].artifacts.xArticles, true)
  assert.equal(overview.projects[0].artifacts.article, true)
  assert.equal(overview.projects[0].artifacts.outline, false)
  assert.equal(JSON.stringify(overview).includes('do not put this in state.json'), false)
})

test('a project-scoped overview keeps other projects out of the writing context', async (t) => {
  const store = await fixture(t)
  const harness = (await store.createProject({ title: 'Harness 的上下文压缩', description: '五家 harness 与压缩的代价' })).project
  const agent = (await store.createProject({ title: '多 Agent 协作的演进', description: 'multi-agent 演进' })).project
  await store.setProjectStage({ projectId: agent.id, stage: 'research' })

  const sharedCandidate = await store.proposeCandidate({
    projectId: harness.id,
    text: '共享模板候选',
    category: 'template',
    scope: 'workbench',
    rationale: '来自五家 harness 的评审',
    evidence: 'BRIEF 承诺比较五家 harness',
  })
  const sharedRuleCandidate = await store.proposeCandidate({
    projectId: harness.id,
    text: '共享写作规则',
    category: 'writing',
    scope: 'workbench',
    rationale: '五家 harness 审稿中重复出现',
    evidence: '五家 harness 的审稿意见',
  })
  await store.confirmCandidate({ candidateId: sharedRuleCandidate.candidate.id })
  await store.proposeCandidate({
    projectId: harness.id,
    text: 'harness 专用候选',
    category: 'writing',
    scope: 'project',
    rationale: '五家 harness 的专属理由',
    evidence: '五家 harness 的专属证据',
  })
  await store.proposeCandidate({
    projectId: agent.id,
    text: 'Agent 专用候选',
    category: 'writing',
    scope: 'project',
    rationale: 'Agent 文章的审稿意见',
    evidence: 'Agent 文章的证据',
  })
  const agentRuleCandidate = await store.proposeCandidate({
    projectId: agent.id,
    text: 'Agent 专用规则',
    category: 'workflow',
    scope: 'project',
    rationale: 'Agent 文章的工作流意见',
    evidence: 'Agent 文章的工作流证据',
  })
  await store.confirmCandidate({ candidateId: agentRuleCandidate.candidate.id })
  await store.setProjectStage({ projectId: harness.id, stage: 'review', nextAction: '确认五家 harness 名单' })

  const scoped = await store.overview(agent.id)
  assert.equal(scoped.scope, 'project')
  assert.equal(scoped.projectId, agent.id)
  assert.deepEqual(scoped.projects.map((project) => project.id), [agent.id])
  assert.equal(scoped.projects[0].stage, 'research')

  const sharedRule = scoped.rules.find((rule) => rule.text === '共享写作规则')
  assert.ok(sharedRule)
  assert.deepEqual(Object.keys(sharedRule).sort(), ['category', 'createdAt', 'id', 'scope', 'text'])
  assert.deepEqual(scoped.rules.map((rule) => rule.text).sort(), ['Agent 专用规则', '共享写作规则'])
  const ownRule = scoped.rules.find((rule) => rule.text === 'Agent 专用规则')
  assert.ok(ownRule)
  assert.equal(ownRule.evidence, 'Agent 文章的工作流证据')
  assert.equal(ownRule.projectId, agent.id)

  const sharedPending = scoped.candidates.find((candidate) => candidate.id === sharedCandidate.candidate.id)
  assert.ok(sharedPending)
  assert.deepEqual(Object.keys(sharedPending).sort(), ['category', 'id', 'scope', 'text'])
  assert.deepEqual(scoped.candidates.map((candidate) => candidate.text).sort(), ['Agent 专用候选', '共享模板候选'])
  const ownPending = scoped.candidates.find((candidate) => candidate.text === 'Agent 专用候选')
  assert.ok(ownPending)
  assert.equal(ownPending.evidence, 'Agent 文章的证据')

  assert.ok(scoped.history.length > 0)
  assert.ok(scoped.history.every((entry) => entry.projectId === agent.id))
  assert.equal(scoped.history.some((entry) => entry.kind === 'stage-changed' && entry.to === 'review'), false)
  assert.equal(JSON.stringify(scoped).includes('五家 harness'), false)
  assert.equal(JSON.stringify(scoped).includes('多 Agent 协作的演进'), true)

  const full = await store.overview()
  assert.equal(full.projects.length, 2)
  assert.equal(full.rules.find((rule) => rule.text === '共享写作规则').evidence, '五家 harness 的审稿意见')
  assert.equal(full.candidates.find((candidate) => candidate.id === sharedCandidate.candidate.id).evidence, 'BRIEF 承诺比较五家 harness')
  assert.equal(full.history.some((entry) => entry.projectId === harness.id), true)

  await assert.rejects(() => store.overview('missing'), (error) => error.code === 'project-not-found')
  await assert.rejects(() => store.overview('../escape'), (error) => error.code === 'invalid-project-id')
  await assert.rejects(() => store.overview(42), (error) => error.code === 'invalid-project-id')
})

test('archive and unarchive are reversible, keep files and block project writes', async (t) => {
  const store = await fixture(t)
  const { project } = await store.createProject({ title: 'Archive me' })
  const dir = store.projectDir(project.id)
  await writeFile(path.join(dir, 'BRIEF.md'), '# brief\n', 'utf8')
  const proposed = await store.proposeCandidate({
    projectId: project.id,
    text: '项目候选',
    scope: 'project',
    rationale: 'r',
    evidence: 'e',
  })

  const archived = await store.archiveProject({ projectId: project.id })
  assert.equal(typeof archived.project.archivedAt, 'string')
  assert.equal(archived.state.history.at(-1).kind, 'project-archived')
  assert.equal(await readFile(path.join(dir, 'BRIEF.md'), 'utf8'), '# brief\n')
  const historyAfterArchive = archived.state.history.length
  const again = await store.archiveProject({ projectId: project.id })
  assert.equal(again.project.archivedAt, archived.project.archivedAt)
  assert.equal(again.state.history.length, historyAfterArchive)

  const full = await store.overview()
  assert.equal(full.projects[0].archivedAt, archived.project.archivedAt)
  const scoped = await store.overview(project.id)
  assert.equal(scoped.projects[0].archivedAt, archived.project.archivedAt)
  assert.equal(scoped.candidates.length, 1)

  await assert.rejects(() => store.setProjectStage({ projectId: project.id, stage: 'draft' }), (error) => error.code === 'project-archived')
  await assert.rejects(() => store.proposeCandidate({ projectId: project.id, text: '项目候选二', scope: 'project' }), (error) => error.code === 'project-archived')
  await assert.rejects(() => store.proposeCandidate({ projectId: project.id, text: '共享候选二', scope: 'workbench' }), (error) => error.code === 'project-archived')

  const confirmed = await store.confirmCandidate({ candidateId: proposed.candidate.id })
  assert.equal(confirmed.rule.scope, 'project')
  assert.equal(confirmed.rule.projectId, project.id)

  const restored = await store.unarchiveProject({ projectId: project.id })
  assert.equal('archivedAt' in restored.project, false)
  assert.equal(restored.state.history.at(-1).kind, 'project-unarchived')
  const historyAfterRestore = restored.state.history.length
  const restoredAgain = await store.unarchiveProject({ projectId: project.id })
  assert.equal(restoredAgain.state.history.length, historyAfterRestore)
  const moved = await store.setProjectStage({ projectId: project.id, stage: 'draft' })
  assert.equal(moved.project.stage, 'draft')
  await assert.rejects(() => store.archiveProject({ projectId: 'missing' }), (error) => error.code === 'project-not-found')
})

test('delete requires archive, moves the folder to trash and keeps a tombstone', async (t) => {
  const store = await fixture(t)
  const harness = (await store.createProject({ title: 'Harness 的上下文压缩', description: '五家 harness 与压缩的代价' })).project
  const agent = (await store.createProject({ title: '多 Agent 协作的演进' })).project
  const harnessDir = store.projectDir(harness.id)
  await mkdir(path.join(harnessDir, 'sources'), { recursive: true })
  await writeFile(path.join(harnessDir, 'article.md'), '# 保留正文\n', 'utf8')
  await writeFile(path.join(harnessDir, 'sources', 'note.md'), 'source\n', 'utf8')

  const projectRuleCandidate = await store.proposeCandidate({ projectId: harness.id, text: 'harness 项目规则', scope: 'project', rationale: 'r', evidence: 'e' })
  await store.confirmCandidate({ candidateId: projectRuleCandidate.candidate.id })
  await store.proposeCandidate({ projectId: harness.id, text: 'harness 待确认候选', scope: 'project' })
  const sharedRuleCandidate = await store.proposeCandidate({ projectId: harness.id, text: '共享规则', scope: 'workbench' })
  await store.confirmCandidate({ candidateId: sharedRuleCandidate.candidate.id })
  await store.proposeCandidate({ projectId: harness.id, text: '共享候选', scope: 'workbench' })
  await store.proposeCandidate({ projectId: agent.id, text: 'agent 待确认', scope: 'project' })

  await assert.rejects(() => store.deleteProject({ projectId: harness.id }), (error) => error.code === 'project-not-archived')
  assert.equal((await stat(path.join(harnessDir, 'article.md'))).isFile(), true)

  await store.archiveProject({ projectId: harness.id })
  const deleted = await store.deleteProject({ projectId: harness.id })
  assert.equal(typeof deleted.project.deletedAt, 'string')
  assert.equal(deleted.trash.moved, true)
  assert.match(deleted.trash.relative, /^\.trash\/harness-/)
  assert.equal(deleted.trash.directory.startsWith(path.join(store.root, '.trash') + path.sep), true)
  await assert.rejects(() => stat(harnessDir), (error) => error.code === 'ENOENT')
  assert.equal(await readFile(path.join(deleted.trash.directory, 'article.md'), 'utf8'), '# 保留正文\n')
  assert.equal(await readFile(path.join(deleted.trash.directory, 'sources', 'note.md'), 'utf8'), 'source\n')

  const full = await store.overview()
  assert.deepEqual(full.projects.map((project) => project.id), [agent.id])
  assert.equal(full.rules.some((rule) => rule.text === 'harness 项目规则'), false)
  assert.equal(full.rules.some((rule) => rule.text === '共享规则'), true)
  assert.equal(full.candidates.some((candidate) => candidate.text === 'harness 待确认候选'), false)
  assert.equal(full.candidates.some((candidate) => candidate.text === '共享候选'), true)
  assert.equal(full.candidates.some((candidate) => candidate.text === 'agent 待确认'), true)
  const event = full.history.find((entry) => entry.kind === 'project-deleted')
  assert.ok(event)
  assert.equal(event.projectId, harness.id)
  assert.equal(event.trash, deleted.trash.relative)
  assert.deepEqual(event.removedRules.map((rule) => rule.text), ['harness 项目规则'])
  assert.deepEqual(event.removedCandidates.map((candidate) => candidate.text), ['harness 待确认候选'])
  assert.equal(full.history.some((entry) => entry.kind === 'project-created' && entry.projectId === harness.id), true)

  await assert.rejects(() => store.overview(harness.id), (error) => error.code === 'project-not-found')
  await assert.rejects(() => store.archiveProject({ projectId: harness.id }), (error) => error.code === 'project-not-found')
  await assert.rejects(() => store.setProjectStage({ projectId: harness.id, stage: 'draft' }), (error) => error.code === 'project-not-found')
  const raw = await store.read()
  assert.equal(raw.projects.some((project) => project.id === harness.id && typeof project.deletedAt === 'string'), true)

  const duplicateTitle = await store.createProject({ title: 'Harness 的上下文压缩' })
  assert.equal(duplicateTitle.project.id, 'harness-2')
})

test('delete tolerates a missing folder and rolls the move back on write failure', async (t) => {
  const store = await fixture(t)
  const gone = (await store.createProject({ title: 'Already gone' })).project
  await rm(store.projectDir(gone.id), { recursive: true, force: true })
  await store.archiveProject({ projectId: gone.id })
  const removed = await store.deleteProject({ projectId: gone.id })
  assert.equal(removed.trash.moved, false)
  assert.equal(removed.trash.directory, null)
  assert.equal((await store.overview()).projects.length, 0)

  const retry = (await store.createProject({ title: 'Rollback me' })).project
  const dir = store.projectDir(retry.id)
  await writeFile(path.join(dir, 'article.md'), 'keep\n', 'utf8')
  await store.archiveProject({ projectId: retry.id })
  const originalWrite = store.write.bind(store)
  store.write = async function () { throw new Error('disk full') }
  await assert.rejects(() => store.deleteProject({ projectId: retry.id }), /disk full/)
  store.write = originalWrite
  assert.equal(await readFile(path.join(dir, 'article.md'), 'utf8'), 'keep\n')
  const state = await store.read()
  assert.equal(state.projects.some((project) => project.id === retry.id && !project.deletedAt && project.archivedAt), true)
})

test('the review loop tracks review rounds, re-review, approval and manual revision', async (t) => {
  const store = await fixture(t)
  const { project } = await store.createProject({ title: 'Loop study' })
  const dir = store.projectDir(project.id)
  const articlePath = path.join(dir, 'article.md')
  const reviewsDir = path.join(dir, 'reviews')
  await mkdir(reviewsDir, { recursive: true })

  let overview = await store.overview(project.id)
  assert.equal(overview.projects[0].review.status, 'unavailable')
  assert.equal(overview.projects[0].review.rounds, 0)
  assert.equal(overview.projects[0].review.latestReport, null)
  await assert.rejects(() => store.approveReview({ projectId: project.id }), (error) => error.code === 'review-not-ready')

  await writeFile(articlePath, '# Article v1\n', 'utf8')
  await utimes(articlePath, new Date('2026-12-21T10:00:00Z'), new Date('2026-12-21T10:00:00Z'))
  overview = await store.overview(project.id)
  assert.equal(overview.projects[0].review.status, 'unreviewed')
  await assert.rejects(() => store.approveReview({ projectId: project.id }), (error) => error.code === 'review-not-ready')

  const firstReview = path.join(reviewsDir, '2026-12-21-review-1.md')
  await writeFile(firstReview, '# Review 1\n', 'utf8')
  await utimes(firstReview, new Date('2026-12-21T11:00:00Z'), new Date('2026-12-21T11:00:00Z'))
  await writeFile(path.join(reviewsDir, 'notes.txt'), 'ignored', 'utf8')
  overview = await store.overview(project.id)
  assert.equal(overview.projects[0].review.status, 'awaiting-confirmation')
  assert.equal(overview.projects[0].review.rounds, 1)
  assert.equal(overview.projects[0].review.latestReport, 'reviews/2026-12-21-review-1.md')

  await writeFile(articlePath, '# Article v2\n', 'utf8')
  await utimes(articlePath, new Date('2026-12-21T12:00:00Z'), new Date('2026-12-21T12:00:00Z'))
  overview = await store.overview(project.id)
  assert.equal(overview.projects[0].review.status, 'needs-re-review')
  await assert.rejects(() => store.approveReview({ projectId: project.id }), (error) => error.code === 'review-not-ready')

  const secondReview = path.join(reviewsDir, '2026-12-21-review-2.md')
  await writeFile(secondReview, '# Review 2\n', 'utf8')
  await utimes(secondReview, new Date('2026-12-21T13:00:00Z'), new Date('2026-12-21T13:00:00Z'))
  overview = await store.overview(project.id)
  assert.equal(overview.projects[0].review.status, 'awaiting-confirmation')
  assert.equal(overview.projects[0].review.rounds, 2)
  assert.equal(overview.projects[0].review.latestReport, 'reviews/2026-12-21-review-2.md')

  const approved = await store.approveReview({ projectId: project.id })
  assert.equal(typeof approved.project.reviewApprovedAt, 'string')
  assert.equal(approved.state.history.at(-1).kind, 'review-approved')
  overview = await store.overview(project.id)
  assert.equal(overview.projects[0].review.status, 'approved')
  assert.equal(overview.projects[0].review.approvedAt, approved.project.reviewApprovedAt)

  const historyAfterApprove = (await store.read()).history.length
  await store.approveReview({ projectId: project.id })
  assert.equal((await store.read()).history.length, historyAfterApprove)

  const thirdReview = path.join(reviewsDir, '2026-12-21-review-3.md')
  await writeFile(thirdReview, '# Review 3\n', 'utf8')
  const afterApproval = new Date(Date.parse(approved.project.reviewApprovedAt) + 5)
  await utimes(thirdReview, afterApproval, afterApproval)
  overview = await store.overview(project.id)
  assert.equal(overview.projects[0].review.status, 'awaiting-confirmation')
  assert.equal(overview.projects[0].review.rounds, 3)
  await new Promise((resolve) => setTimeout(resolve, 20))
  await store.approveReview({ projectId: project.id })
  overview = await store.overview(project.id)
  assert.equal(overview.projects[0].review.status, 'approved')

  await writeFile(articlePath, '# Article v3\n', 'utf8')
  await utimes(articlePath, new Date('2026-12-21T14:00:00Z'), new Date('2026-12-21T14:00:00Z'))
  overview = await store.overview(project.id)
  assert.equal(overview.projects[0].review.status, 'needs-re-review')
  assert.equal(overview.projects[0].review.approvedAt, null)

  await store.archiveProject({ projectId: project.id })
  await assert.rejects(() => store.approveReview({ projectId: project.id }), (error) => error.code === 'project-archived')
})

test('review comments support inline and whole-article targets, AI boundaries and private persistence', async (t) => {
  const store = await fixture(t)
  const { project } = await store.createProject({ title: 'Comments' })
  const dir = store.projectDir(project.id)
  await mkdir(dir, { recursive: true })
  await writeFile(path.join(dir, 'article.md'), '# Title\n\nFirst paragraph with **bold** text.\n\nSecond paragraph.\n', 'utf8')
  const empty = await store.articleDocument({ projectId: project.id })
  assert.equal(empty.document.article.includes('First paragraph'), true)
  assert.deepEqual(empty.document.comments, [])
  assert.equal(empty.document.commentsAvailable, true)
  const revisionBefore = (await store.read()).revision
  const inline = await store.saveReviewComment({
    projectId: project.id,
    target: 'selection',
    quote: 'First paragraph with bold text.',
    prefix: '# Title\n\n',
    suffix: '\n\nSecond paragraph.',
    start: 9,
    note: 'Tighten this.',
  })
  assert.match(inline.comment.id, /^comment-/)
  assert.equal(inline.comment.author, 'user')
  assert.equal(inline.comment.status, 'open')
  assert.equal(inline.comment.prefix, '# Title\n\n')
  assert.equal(inline.comment.suffix, '\n\nSecond paragraph.')
  assert.equal(inline.comment.start, 9)
  const whole = await store.saveReviewComment({ projectId: project.id, target: 'article', note: 'Overall arc is clear.' })
  assert.equal(whole.comment.target, 'article')
  assert.equal('quote' in whole.comment, false)
  const ai = await store.saveReviewComment({
    projectId: project.id, target: 'selection', quote: 'Second paragraph.', note: 'Check this claim.',
  }, { actor: 'ai' })
  assert.equal(ai.comment.author, 'ai')
  assert.equal(ai.comment.start, null)
  assert.equal((await store.read()).revision, revisionBefore)
  const stateRaw = await readFile(store.stateFile, 'utf8')
  assert.equal(stateRaw.includes('Tighten this.'), false)
  assert.equal(stateRaw.includes('First paragraph with bold text.'), false)
  const raw = JSON.parse(await readFile(path.join(dir, 'reviews', 'comments.json'), 'utf8'))
  assert.equal(raw.version, 1)
  assert.equal(raw.comments.length, 3)
  let overview = await store.overview(project.id)
  assert.deepEqual(overview.projects[0].review.comments, { open: 3, total: 3, available: true })
  assert.equal(overview.projects[0].review.rounds, 0)
  assert.equal(overview.projects[0].review.status, 'unreviewed')

  const edited = await store.saveReviewComment({ projectId: project.id, id: ai.comment.id, note: 'Check this claim carefully.' }, { actor: 'ai' })
  assert.equal(edited.comment.note, 'Check this claim carefully.')
  assert.equal(edited.comment.author, 'ai')
  await assert.rejects(
    () => store.saveReviewComment({ projectId: project.id, id: inline.comment.id, note: 'Not yours.' }, { actor: 'ai' }),
    (error) => error.code === 'invalid-input',
  )
  const replied = await store.saveReviewComment({ projectId: project.id, id: inline.comment.id, reply: 'I will tighten this.' }, { actor: 'ai' })
  assert.equal(replied.comment.status, 'open')
  assert.equal(replied.comment.resolvedBy, null)
  assert.equal(replied.comment.resolvedAt, null)
  assert.equal(replied.comment.replies.length, 1)
  assert.match(replied.comment.replies[0].id, /^reply-/)
  assert.equal(replied.comment.replies[0].author, 'ai')
  assert.equal(replied.comment.replies[0].note, 'I will tighten this.')
  assert.equal((await store.overview(project.id)).projects[0].review.comments.open, 3)
  await assert.rejects(
    () => store.saveReviewComment({ projectId: project.id, id: inline.comment.id, commentStatus: 'open' }, { actor: 'ai' }),
    (error) => error.code === 'invalid-input',
  )
  await assert.rejects(
    () => store.deleteReviewComment({ projectId: project.id, id: ai.comment.id }, { actor: 'ai' }),
    (error) => error.code === 'invalid-input',
  )
  await assert.rejects(
    () => store.saveReviewComment({ projectId: project.id, id: inline.comment.id, quote: 'Changed anchor' }),
    (error) => error.code === 'invalid-input',
  )
  await assert.rejects(
    () => store.saveReviewComment({ projectId: project.id, target: 'article', note: 'Bad', quote: 'x' }),
    (error) => error.code === 'invalid-input',
  )
  await assert.rejects(
    () => store.saveReviewComment({ projectId: project.id, target: 'paragraph', note: 'Bad' }),
    (error) => error.code === 'invalid-input',
  )
  await assert.rejects(
    () => store.saveReviewComment({ projectId: project.id, target: 'selection', note: 'Missing quote' }),
    (error) => error.code === 'invalid-input',
  )
  await assert.rejects(
    () => store.saveReviewComment({ projectId: project.id, target: 'article', note: '   ' }),
    (error) => error.code === 'invalid-input',
  )
  await assert.rejects(
    () => store.saveReviewComment({ projectId: project.id, target: 'article', note: 'Bad', reply: 'Not allowed' }),
    (error) => error.code === 'invalid-input',
  )
  await assert.rejects(
    () => store.saveReviewComment({ projectId: project.id, id: inline.comment.id, reply: '   ' }),
    (error) => error.code === 'invalid-input',
  )
  const resolved = await store.saveReviewComment({
    projectId: project.id, id: inline.comment.id, commentStatus: 'resolved', reply: 'Tightened in the revision.',
  }, { actor: 'ai' })
  assert.equal(resolved.comment.status, 'resolved')
  assert.equal(resolved.comment.resolvedBy, 'ai')
  assert.equal(typeof resolved.comment.resolvedAt, 'string')
  assert.equal(resolved.comment.replies.length, 2)
  assert.equal(resolved.comment.replies[1].note, 'Tightened in the revision.')
  await assert.rejects(
    () => store.saveReviewComment({ projectId: project.id, id: inline.comment.id, commentStatus: 'open' }, { actor: 'ai' }),
    (error) => error.code === 'invalid-input',
  )
  overview = await store.overview(project.id)
  assert.deepEqual(overview.projects[0].review.comments, { open: 2, total: 3, available: true })
  const removed = await store.deleteReviewComment({ projectId: project.id, id: whole.comment.id })
  assert.equal(removed.comment.id, whole.comment.id)
  overview = await store.overview(project.id)
  assert.deepEqual(overview.projects[0].review.comments, { open: 1, total: 2, available: true })
  const humanResolved = await store.saveReviewComment({ projectId: project.id, id: ai.comment.id, status: 'resolved' })
  assert.equal(humanResolved.comment.resolvedBy, 'user')
  const reopened = await store.saveReviewComment({ projectId: project.id, id: ai.comment.id, status: 'open' })
  assert.equal(reopened.comment.status, 'open')
  assert.equal(reopened.comment.resolvedBy, null)
  assert.equal(reopened.comment.resolvedAt, null)
  const repeated = await store.saveReviewComment({ projectId: project.id, id: inline.comment.id, status: 'resolved' })
  assert.equal(repeated.comment.resolvedBy, 'ai')
  const reopenedAgain = await store.saveReviewComment({ projectId: project.id, id: inline.comment.id, status: 'open' })
  assert.equal(reopenedAgain.comment.resolvedBy, null)
  const reResolved = await store.saveReviewComment({ projectId: project.id, id: inline.comment.id, status: 'resolved' })
  assert.equal(reResolved.comment.resolvedBy, 'user')
  assert.equal(reResolved.comment.replies.length, 2)
  const document = await store.articleDocument({ projectId: project.id })
  assert.equal(document.document.comments.length, 2)

  await Promise.all([1, 2, 3].map((n) => store.saveReviewComment({ projectId: project.id, target: 'article', note: 'Concurrent ' + n })))
  const concurrent = await store.articleDocument({ projectId: project.id })
  assert.equal(concurrent.document.comments.length, 5)
  await store.archiveProject({ projectId: project.id })
  await assert.rejects(
    () => store.saveReviewComment({ projectId: project.id, target: 'article', note: 'Archived' }),
    (error) => error.code === 'project-archived',
  )
  assert.equal((await store.articleDocument({ projectId: project.id })).document.article.includes('Title'), true)
})

test('legacy review comments normalize replies and resolver attribution and reject malformed threads', async (t) => {
  const store = await fixture(t)
  const { project } = await store.createProject({ title: 'Legacy comments' })
  const dir = store.projectDir(project.id)
  await mkdir(path.join(dir, 'reviews'), { recursive: true })
  await writeFile(path.join(dir, 'article.md'), '# Title\n\nBody.\n', 'utf8')
  const commentsPath = path.join(dir, 'reviews', 'comments.json')
  const legacyOpen = {
    id: 'comment-legacy-open', target: 'article', author: 'user', note: 'Legacy open', status: 'open',
    createdAt: '2026-12-20T00:00:00.000Z', updatedAt: '2026-12-20T00:00:00.000Z',
  }
  const legacyResolved = {
    id: 'comment-legacy-resolved', target: 'article', author: 'ai', note: 'Legacy resolved', status: 'resolved',
    createdAt: '2026-12-20T00:00:00.000Z', updatedAt: '2026-12-20T00:00:00.000Z',
  }
  await writeFile(commentsPath, JSON.stringify({ version: 1, comments: [legacyOpen, legacyResolved] }), 'utf8')
  const loaded = await store.articleDocument({ projectId: project.id })
  assert.equal(loaded.document.comments.length, 2)
  const [open, resolved] = loaded.document.comments
  assert.deepEqual(open.replies, [])
  assert.equal(open.resolvedBy, null)
  assert.equal(open.resolvedAt, null)
  assert.equal(resolved.status, 'resolved')
  assert.deepEqual(resolved.replies, [])
  assert.equal(resolved.resolvedBy, null)
  assert.equal(resolved.resolvedAt, null)
  const replied = await store.saveReviewComment({ projectId: project.id, id: 'comment-legacy-open', reply: 'Reply to legacy.' })
  assert.equal(replied.comment.replies.length, 1)
  assert.equal(replied.comment.replies[0].author, 'user')
  assert.equal(replied.comment.replies[0].note, 'Reply to legacy.')
  assert.equal(replied.comment.status, 'open')
  assert.equal((await store.articleDocument({ projectId: project.id })).document.comments[0].replies[0].note, 'Reply to legacy.')

  const reply = { id: 'reply-1', author: 'ai', note: 'A reply.', createdAt: '2026-12-20T01:00:00.000Z' }
  const malformedCases = [
    { ...legacyOpen, replies: [{ ...reply, author: 'bot' }] },
    { ...legacyOpen, replies: [{ ...reply, note: '   ' }] },
    { ...legacyOpen, replies: [{ ...reply, createdAt: '' }] },
    { ...legacyOpen, replies: [reply, { ...reply, note: 'Duplicate id.' }] },
    { ...legacyResolved, resolvedBy: 'bot' },
  ]
  for (const malformed of malformedCases) {
    await writeFile(commentsPath, JSON.stringify({ version: 1, comments: [malformed] }), 'utf8')
    const malformedDocument = await store.articleDocument({ projectId: project.id })
    assert.equal(malformedDocument.document.commentsAvailable, false)
    assert.match(malformedDocument.document.commentsError, /review/)
  }
  await writeFile(commentsPath, JSON.stringify({
    version: 1,
    comments: [{ ...legacyResolved, status: 'open', resolvedBy: 'ai', resolvedAt: '2026-12-20T01:00:00.000Z' }],
  }), 'utf8')
  const normalizedOpen = await store.articleDocument({ projectId: project.id })
  assert.equal(normalizedOpen.document.comments[0].status, 'open')
  assert.equal(normalizedOpen.document.comments[0].resolvedBy, null)
  assert.equal(normalizedOpen.document.comments[0].resolvedAt, null)
})

test('open review comments block approval, survive approval changes and fail safely when malformed', async (t) => {
  const store = await fixture(t)
  const { project } = await store.createProject({ title: 'Comment gate' })
  const projectId = project.id
  const dir = store.projectDir(projectId)
  const reviewsDir = path.join(dir, 'reviews')
  await mkdir(reviewsDir, { recursive: true })
  const articlePath = path.join(dir, 'article.md')
  await writeFile(articlePath, '# Article\n\nClaim text.\n', 'utf8')
  await utimes(articlePath, new Date('2026-12-21T10:00:00Z'), new Date('2026-12-21T10:00:00Z'))
  const reviewPath = path.join(reviewsDir, '2026-12-21-review.md')
  await writeFile(reviewPath, '# Review\n', 'utf8')
  await utimes(reviewPath, new Date('2026-12-21T11:00:00Z'), new Date('2026-12-21T11:00:00Z'))
  let overview = await store.overview(projectId)
  assert.equal(overview.projects[0].review.status, 'awaiting-confirmation')
  assert.deepEqual(overview.projects[0].review.comments, { open: 0, total: 0, available: true })
  const first = await store.saveReviewComment({ projectId, target: 'article', note: 'Needs one more pass.' })
  overview = await store.overview(projectId)
  assert.equal(overview.projects[0].review.status, 'awaiting-confirmation')
  assert.deepEqual(overview.projects[0].review.comments, { open: 1, total: 1, available: true })
  await assert.rejects(() => store.approveReview({ projectId }), (error) => error.code === 'review-not-ready')
  await store.saveReviewComment({ projectId, id: first.comment.id, status: 'resolved' })
  await store.approveReview({ projectId })
  overview = await store.overview(projectId)
  assert.equal(overview.projects[0].review.status, 'approved')

  const postApproval = await store.saveReviewComment({ projectId, target: 'selection', quote: 'Claim text.', note: 'Recheck this after approval.' }, { actor: 'ai' })
  overview = await store.overview(projectId)
  assert.equal(overview.projects[0].review.status, 'awaiting-confirmation')
  assert.equal(overview.projects[0].review.comments.open, 1)
  await assert.rejects(() => store.approveReview({ projectId }), (error) => error.code === 'review-not-ready')
  await store.saveReviewComment({ projectId, id: postApproval.comment.id, status: 'resolved' })
  overview = await store.overview(projectId)
  assert.equal(overview.projects[0].review.status, 'approved')

  await writeFile(path.join(reviewsDir, 'comments.json'), '{ nope', 'utf8')
  overview = await store.overview(projectId)
  assert.deepEqual(overview.projects[0].review.comments, { open: 0, total: 0, available: false })
  assert.equal(overview.projects[0].review.status, 'awaiting-confirmation')
  await assert.rejects(() => store.approveReview({ projectId }), (error) => error.code === 'comments-invalid')
  await assert.rejects(
    () => store.saveReviewComment({ projectId, target: 'article', note: 'Cannot read the file' }),
    (error) => error.code === 'comments-invalid',
  )
  const document = await store.articleDocument({ projectId })
  assert.equal(document.document.article.includes('Claim text.'), true)
  assert.equal(document.document.commentsAvailable, false)
  assert.deepEqual(document.document.comments, [])
  assert.match(document.document.commentsError, /not valid JSON/)
})

test('article documents and image assets stay inside readable projects', async (t) => {
  const store = await fixture(t)
  const { project } = await store.createProject({ title: 'Assets' })
  const projectId = project.id
  const dir = store.projectDir(projectId)
  await mkdir(path.join(dir, 'figures'), { recursive: true })
  await writeFile(path.join(dir, 'figures', 'ok.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]))
  await writeFile(path.join(dir, 'secret.txt'), 'secret', 'utf8')
  const asset = await store.articleAsset({ projectId, path: 'figures/ok.png' })
  assert.equal(asset.contentType, 'image/png')
  assert.equal(asset.bytes.length, 4)
  await assert.rejects(() => store.articleAsset({ projectId, path: '../state.json' }), (error) => error.code === 'invalid-input')
  await assert.rejects(() => store.articleAsset({ projectId, path: '/etc/passwd' }), (error) => error.code === 'invalid-input')
  await assert.rejects(() => store.articleAsset({ projectId, path: 'secret.txt' }), (error) => error.code === 'invalid-input')
  await assert.rejects(() => store.articleAsset({ projectId, path: 'figures/missing.png' }), (error) => error.code === 'asset-not-found')
  await assert.rejects(() => store.articleAsset({ projectId: 'bad id', path: 'figures/ok.png' }), (error) => error.code === 'invalid-project-id')
  await assert.rejects(() => store.articleDocument({ projectId }), (error) => error.code === 'article-not-found')
  await writeFile(path.join(dir, 'article.md'), '# Article\n', 'utf8')
  assert.equal((await store.articleDocument({ projectId })).document.article, '# Article\n')
})

test('unreadable review comments do not break state, article reading or comment writes', async (t) => {
  const store = await fixture(t)
  const { project } = await store.createProject({ title: 'Unreadable comments' })
  const projectId = project.id
  const dir = store.projectDir(projectId)
  await mkdir(path.join(dir, 'reviews', 'comments.json'), { recursive: true })
  await writeFile(path.join(dir, 'article.md'), '# Article\n\nBody.\n', 'utf8')
  let overview = await store.overview(projectId)
  assert.deepEqual(overview.projects[0].review.comments, { open: 0, total: 0, available: false })
  assert.equal(overview.projects[0].review.status, 'unreviewed')
  const full = await store.overview()
  assert.equal(full.projects.length, 1)
  assert.equal(full.projects[0].review.comments.available, false)
  const document = await store.articleDocument({ projectId })
  assert.match(document.document.article, /Body\./)
  assert.equal(document.document.commentsAvailable, false)
  assert.deepEqual(document.document.comments, [])
  assert.match(document.document.commentsError, /could not be read/)
  await assert.rejects(
    () => store.saveReviewComment({ projectId, target: 'article', note: 'Cannot read or write' }),
    (error) => error.code === 'comments-invalid',
  )
  await assert.rejects(
    () => store.deleteReviewComment({ projectId, id: 'comment-missing' }),
    (error) => error.code === 'comments-invalid',
  )
  await assert.rejects(() => store.approveReview({ projectId }), (error) => error.code === 'comments-invalid')
  overview = await store.overview(projectId)
  assert.equal(overview.projects[0].review.comments.available, false)
})

test('review comment writes serialize with project state transitions', async (t) => {
  const store = await fixture(t)
  const { project } = await store.createProject({ title: 'Comment queue' })
  const projectId = project.id
  await mkdir(store.projectDir(projectId), { recursive: true })
  await writeFile(path.join(store.projectDir(projectId), 'article.md'), '# Article\n', 'utf8')
  const originalWrite = store.write.bind(store)
  let writeEnteredResolve
  let releaseWrite
  const writeEntered = new Promise((resolve) => { writeEnteredResolve = resolve })
  const writeGate = new Promise((resolve) => { releaseWrite = resolve })
  store.write = async (state) => {
    writeEnteredResolve()
    await writeGate
    return originalWrite(state)
  }
  const archiving = store.archiveProject({ projectId })
  await writeEntered
  const saving = store.saveReviewComment({ projectId, target: 'article', note: 'Late comment' }).then(
    () => ({ saved: true }),
    (error) => ({ error }),
  )
  releaseWrite()
  await archiving
  const outcome = await saving
  assert.equal(outcome.error && outcome.error.code, 'project-archived')
  const document = await store.articleDocument({ projectId })
  assert.deepEqual(document.document.comments, [])
})

test('state writes are atomic enough to survive a malformed state file and reject it loudly', async (t) => {
  const store = await fixture(t)
  await writeFile(path.join(store.root, 'state.json'), '{ nope', 'utf8')
  await assert.rejects(() => store.read(), (error) => error.code === 'state-invalid')
  await assert.rejects(() => store.createProject({ title: 'x' }), (error) => error.code === 'state-invalid')
})

test('concurrent mutations share one queue and keep unique ids', async (t) => {
  const store = await fixture(t)
  await Promise.all([
    store.createProject({ title: 'Same title' }),
    store.createProject({ title: 'Same title' }),
    store.createProject({ title: 'Same title' }),
  ])
  const state = await store.read()
  assert.equal(state.projects.length, 3)
  assert.equal(new Set(state.projects.map((project) => project.id)).size, 3)
  assert.equal(state.revision, 3)
})

test('the library stores sources, concept-form materials and directed links with safe edits', async (t) => {
  const store = await fixture(t)
  const savedSource = await store.saveSource({
    title: 'On Writing Well',
    author: 'William Zinsser',
    url: 'https://example.test/on-writing-well',
    kind: 'book',
    note: 'A source note',
  })
  assert.match(savedSource.source.id, /^src-/)
  assert.equal(savedSource.source.kind, 'book')

  const quote = await store.saveMaterial({
    title: 'Rewrite is the craft',
    form: 'quote',
    body: 'Rewriting is the essence of the craft.',
    sourceId: savedSource.source.id,
    locator: 'p. 12',
    note: 'My note',
    confidence: 'supported',
    status: 'processed',
    tags: ['writing', 'rewrite', 'writing'],
  })
  assert.match(quote.material.id, /^mat-/)
  assert.deepEqual(quote.material.tags, ['writing', 'rewrite'])
  assert.equal(quote.material.sourceId, savedSource.source.id)

  const counter = await store.saveMaterial({
    title: 'One draft is enough?',
    form: 'counterexample',
    body: 'A counterexample to a simple rule.',
    confidence: 'unverified',
    status: 'inbox',
  })
  assert.deepEqual(counter.material.tags, [])
  assert.deepEqual(counter.material.projectIds, [])

  const link = await store.linkMaterials({
    fromMaterialId: counter.material.id,
    toMaterialId: quote.material.id,
    linkKind: 'qualifies',
    note: 'A boundary case',
  })
  assert.equal(link.link.kind, 'qualifies')
  assert.equal(link.link.fromMaterialId, counter.material.id)

  const related = await store.linkMaterials({
    fromMaterialId: counter.material.id,
    toMaterialId: quote.material.id,
    linkKind: 'related',
  })
  const removedLink = await store.deleteLink({ id: related.link.id })
  assert.equal(removedLink.link.id, related.link.id)

  await assert.rejects(
    () => store.linkMaterials({ fromMaterialId: quote.material.id, toMaterialId: quote.material.id, linkKind: 'supports' }),
    (error) => error.code === 'invalid-input',
  )
  await assert.rejects(
    () => store.linkMaterials({ fromMaterialId: counter.material.id, toMaterialId: quote.material.id, linkKind: 'qualifies' }),
    (error) => error.code === 'duplicate-link',
  )
  await assert.rejects(
    () => store.linkMaterials({ fromMaterialId: 'missing', toMaterialId: quote.material.id, linkKind: 'supports' }),
    (error) => error.code === 'material-not-found',
  )
  await assert.rejects(
    () => store.saveMaterial({ title: 'Bad form', form: 'rumor', body: 'x' }),
    (error) => error.code === 'invalid-input',
  )
  await assert.rejects(
    () => store.saveMaterial({ title: 'Missing source', body: 'x', sourceId: 'src-missing' }),
    (error) => error.code === 'source-not-found',
  )

  const updated = await store.saveMaterial({ id: quote.material.id, status: 'used', note: 'Updated note' })
  assert.equal(updated.material.status, 'used')
  assert.equal(updated.material.note, 'Updated note')
  assert.equal(updated.material.title, quote.material.title)
  assert.equal(updated.material.sourceId, savedSource.source.id)

  const detached = await store.deleteSource({ id: savedSource.source.id })
  assert.deepEqual(detached.detachedMaterialIds, [quote.material.id])
  let full = await store.overview()
  assert.equal(full.library.sources.length, 0)
  assert.equal(full.library.materials.find((material) => material.id === quote.material.id).sourceId, '')
  assert.equal(full.library.links.length, 1)

  const deleted = await store.deleteMaterial({ id: quote.material.id })
  assert.deepEqual(deleted.removedLinkIds, [link.link.id])
  full = await store.overview()
  assert.equal(full.library.materials.some((material) => material.id === quote.material.id), false)
  assert.equal(full.library.links.length, 0)
})

test('style cards, voice samples and project pins enforce scope and clean up on delete', async (t) => {
  const store = await fixture(t)
  const first = (await store.createProject({ title: 'First project' })).project
  const second = (await store.createProject({ title: 'Second project' })).project
  const source = await store.saveSource({ title: 'Shared source', kind: 'article' })
  const firstEvidence = await store.saveMaterial({
    title: 'First evidence', form: 'data', body: 'FIRST-ONLY-DATA', sourceId: source.source.id, projectId: first.id,
  })
  const secondClaim = await store.saveMaterial({
    title: 'Second claim', form: 'idea', body: 'SECOND-ONLY-CLAIM', projectId: second.id,
  })
  const firstClaim = await store.saveMaterial({
    title: 'First claim', form: 'idea', body: 'FIRST-ONLY-CLAIM', projectId: first.id,
  })
  const localLink = await store.linkMaterials({
    fromMaterialId: firstEvidence.material.id, toMaterialId: firstClaim.material.id, linkKind: 'supports',
  })
  const crossLink = await store.linkMaterials({
    fromMaterialId: firstEvidence.material.id, toMaterialId: secondClaim.material.id, linkKind: 'related',
  })
  const card = await store.saveStyleCard({
    title: 'Question opening',
    dimension: 'structure',
    context: 'Discovery essays',
    effect: 'Give the reader a reason to continue',
    excerpt: 'An essay does not begin with a statement.',
    sourceTitle: 'The Age of the Essay',
    sourceUrl: 'https://example.test/essay',
    sourceLocator: 'opening paragraph',
    annotation: 'The question creates forward motion.',
    move: 'Open with the question that the piece will answer.',
    avoid: 'A rhetorical question with no real answer.',
    whenNotToUse: 'Reference documentation.',
    beforeText: 'This article is about essays.',
    afterText: 'What makes an essay an essay?',
    tags: ['opening'],
    projectId: first.id,
  })
  assert.match(card.styleCard.id, /^style-/)
  assert.equal(card.styleCard.beforeText, 'This article is about essays.')
  assert.equal(card.styleCard.sourceLocator, 'opening paragraph')
  const updatedCard = await store.saveStyleCard({ id: card.styleCard.id, annotation: 'An updated annotation.' })
  assert.equal(updatedCard.styleCard.annotation, 'An updated annotation.')
  assert.equal(updatedCard.styleCard.excerpt, card.styleCard.excerpt)
  assert.equal(updatedCard.styleCard.sourceLocator, 'opening paragraph')
  const voice = await store.saveVoiceSample({
    title: 'My voice', excerpt: 'A voice sample paragraph.', note: 'Keep this rhythm.',
    sourceTitle: 'My history', sourceUrl: 'https://example.test/my-history', sourceLocator: 'paragraph 4', register: 'conversational', projectId: first.id,
  })
  assert.match(voice.voiceSample.id, /^voice-/)
  assert.equal(voice.voiceSample.sourceTitle, 'My history')
  assert.equal(voice.voiceSample.sourceUrl, 'https://example.test/my-history')
  assert.equal(voice.voiceSample.sourceLocator, 'paragraph 4')
  assert.equal(voice.voiceSample.register, 'conversational')
  await assert.rejects(
    () => store.saveVoiceSample({ title: 'No excerpt' }),
    (error) => error.code === 'invalid-input',
  )

  const scoped = await store.overview(first.id)
  assert.equal(scoped.library.materials.length, 2)
  assert.equal(scoped.library.sources.length, 1)
  assert.deepEqual(scoped.library.links.map((link) => link.id), [localLink.link.id])
  assert.equal(scoped.library.styleCards.length, 1)
  assert.equal(scoped.library.voiceSamples.length, 1)
  assert.equal(scoped.library.materials.every((material) => material.projectIds.length === 1 && material.projectIds[0] === first.id), true)
  assert.equal(JSON.stringify(scoped).includes('SECOND-ONLY-CLAIM'), false)
  assert.equal(JSON.stringify(scoped).includes(crossLink.link.id), false)

  const full = await store.overview()
  assert.equal(full.library.materials.length, 3)
  assert.equal(full.library.links.length, 2)

  const unpinned = await store.pinLibraryItem({
    kind: 'material', id: firstClaim.material.id, projectId: first.id, pinned: false,
  })
  assert.equal(unpinned.material.projectIds.includes(first.id), false)
  const afterUnpin = await store.overview(first.id)
  assert.equal(afterUnpin.library.links.length, 0)

  await store.archiveProject({ projectId: first.id })
  await assert.rejects(
    () => store.saveMaterial({ title: 'Blocked', body: 'x', projectId: first.id }),
    (error) => error.code === 'project-archived',
  )
  await assert.rejects(
    () => store.pinLibraryItem({ kind: 'style', id: card.styleCard.id, projectId: first.id, pinned: false }),
    (error) => error.code === 'project-archived',
  )
  await store.deleteProject({ projectId: first.id })
  const afterDelete = await store.overview()
  assert.equal(afterDelete.library.materials.find((material) => material.id === firstEvidence.material.id).projectIds.includes(first.id), false)
  assert.equal(afterDelete.library.styleCards.find((item) => item.id === card.styleCard.id).projectIds.includes(first.id), false)
  assert.equal(afterDelete.library.voiceSamples.find((item) => item.id === voice.voiceSample.id).projectIds.includes(first.id), false)
  assert.equal(afterDelete.library.materials.some((material) => material.id === firstEvidence.material.id), true)
  assert.equal(afterDelete.library.links.some((link) => link.id === localLink.link.id), true)

  const deletedCard = await store.deleteStyleCard({ id: card.styleCard.id })
  assert.equal(deletedCard.styleCard.id, card.styleCard.id)
  const deletedVoice = await store.deleteVoiceSample({ id: voice.voiceSample.id })
  assert.equal(deletedVoice.voiceSample.id, voice.voiceSample.id)
})

test('sources pin directly, combine with pinned material references and clean up with projects', async (t) => {
  const store = await fixture(t)
  const first = (await store.createProject({ title: 'First project' })).project
  const second = (await store.createProject({ title: 'Second project' })).project
  const direct = (await store.saveSource({ title: 'Directly pinned source', kind: 'book', projectId: first.id })).source
  const referenced = (await store.saveSource({ title: 'Referenced source', kind: 'article' })).source
  const unrelated = (await store.saveSource({ title: 'Unrelated source', kind: 'data' })).source
  assert.deepEqual(direct.projectIds, [first.id])
  assert.deepEqual(referenced.projectIds, [])
  const evidence = (await store.saveMaterial({
    title: 'Evidence from referenced source', form: 'quote', body: 'REFERENCED-SOURCE-BODY', sourceId: referenced.id, projectId: first.id,
  })).material

  const scoped = await store.overview(first.id)
  assert.deepEqual(scoped.library.sources.map((source) => source.title).sort(), ['Directly pinned source', 'Referenced source'])
  assert.deepEqual(scoped.library.sources.find((source) => source.id === direct.id).projectIds, [first.id])
  assert.deepEqual(scoped.library.sources.find((source) => source.id === referenced.id).projectIds, [])
  assert.equal(scoped.library.sources.some((source) => source.id === unrelated.id), false)

  const secondScoped = await store.overview(second.id)
  assert.equal(secondScoped.library.sources.length, 0)
  assert.equal(secondScoped.library.materials.length, 0)

  const pinnedTwice = await store.pinLibraryItem({ kind: 'source', id: direct.id, projectId: second.id, pinned: true })
  assert.deepEqual(pinnedTwice.source.projectIds.sort(), [first.id, second.id].sort())
  const secondAfterPin = await store.overview(second.id)
  assert.deepEqual(secondAfterPin.library.sources.map((source) => source.id), [direct.id])
  assert.deepEqual(secondAfterPin.library.sources[0].projectIds, [second.id])
  assert.equal(secondAfterPin.library.sources[0].projectIds.includes(first.id), false)
  const unpinned = await store.pinLibraryItem({ kind: 'source', id: direct.id, projectId: second.id, pinned: false })
  assert.deepEqual(unpinned.source.projectIds, [first.id])
  assert.equal((await store.overview(second.id)).library.sources.length, 0)

  const pinnedBySave = await store.saveSource({ id: referenced.id, projectId: second.id, note: 'Pinned to the second project by save.' })
  assert.deepEqual(pinnedBySave.source.projectIds, [second.id])
  assert.deepEqual((await store.overview(second.id)).library.sources.map((source) => source.id), [referenced.id])
  assert.deepEqual((await store.pinLibraryItem({ kind: 'source', id: referenced.id, projectId: second.id, pinned: false })).source.projectIds, [])

  const edited = await store.saveSource({ id: direct.id, title: 'Directly pinned source, edited', note: 'Kept its pins.' })
  assert.deepEqual(edited.source.projectIds, [first.id])
  assert.equal((await store.overview(first.id)).library.sources.find((source) => source.id === direct.id).title, 'Directly pinned source, edited')
  await store.pinLibraryItem({ kind: 'source', id: direct.id, projectId: second.id, pinned: true })

  await store.archiveProject({ projectId: first.id })
  await assert.rejects(
    () => store.saveSource({ title: 'Blocked source', projectId: first.id }),
    (error) => error.code === 'project-archived',
  )
  await assert.rejects(
    () => store.pinLibraryItem({ kind: 'source', id: unrelated.id, projectId: first.id, pinned: true }),
    (error) => error.code === 'project-archived',
  )
  assert.deepEqual((await store.read()).library.sources.find((source) => source.id === unrelated.id).projectIds, [])

  await store.deleteProject({ projectId: first.id })
  const afterDelete = await store.overview()
  assert.deepEqual(afterDelete.library.sources.find((source) => source.id === direct.id).projectIds, [second.id])
  assert.deepEqual(afterDelete.library.sources.find((source) => source.id === referenced.id).projectIds, [])
  assert.equal(afterDelete.library.sources.some((source) => source.id === direct.id), true)
  const secondAfterDelete = await store.overview(second.id)
  assert.deepEqual(secondAfterDelete.library.sources.map((source) => source.id), [direct.id])
  assert.deepEqual(secondAfterDelete.library.sources[0].projectIds, [second.id])
  assert.equal(afterDelete.library.materials.find((material) => material.id === evidence.id).sourceId, referenced.id)
  assert.equal(JSON.stringify(afterDelete).includes('REFERENCED-SOURCE-BODY'), true)
})

test('AI extraction drafts stay out of the library and accept with dependency rewrites', async (t) => {
  const store = await fixture(t)
  const projectA = (await store.createProject({ title: 'Draft project A' })).project
  const projectB = (await store.createProject({ title: 'Draft project B' })).project
  const sourceDraft = (await store.saveExtractionDraft({
    projectId: projectA.id,
    recordType: 'source',
    title: 'Extracted research source',
    author: 'Researcher',
    url: 'https://example.test/research',
    kind: 'paper',
    note: 'Proposed source metadata.',
  })).extractionDraft
  assert.match(sourceDraft.id, /^draft-/)
  assert.equal(sourceDraft.projectId, projectA.id)
  const materialDraftOne = (await store.saveExtractionDraft({
    projectId: projectA.id,
    recordType: 'material',
    title: 'Extracted claim',
    form: 'idea',
    body: 'A claim extracted from the document.',
    sourceDraftId: sourceDraft.id,
    locator: 'section 2, paragraph 1',
    note: 'Claim note.',
    confidence: 'verified',
    status: 'used',
    tags: ['extracted', 'claim'],
  })).extractionDraft
  assert.equal(materialDraftOne.payload.confidence, 'unverified')
  assert.equal(materialDraftOne.payload.status, 'inbox')
  assert.equal(materialDraftOne.payload.sourceDraftId, sourceDraft.id)
  const materialDraftTwo = (await store.saveExtractionDraft({
    projectId: projectA.id,
    recordType: 'material',
    title: 'Extracted data point',
    form: 'data',
    body: 'A measured value from the same document.',
    sourceDraftId: sourceDraft.id,
    locator: 'section 4, table 1',
    tags: ['extracted'],
  })).extractionDraft
  const linkDraft = (await store.saveExtractionDraft({
    projectId: projectA.id,
    recordType: 'link',
    fromDraftId: materialDraftOne.id,
    toDraftId: materialDraftTwo.id,
    linkKind: 'qualifies',
    note: 'The claim is bounded by the data.',
  })).extractionDraft
  const styleDraft = (await store.saveExtractionDraft({
    projectId: projectA.id,
    recordType: 'styleCard',
    title: 'Question-led opening',
    dimension: 'structure',
    context: 'A long technical argument.',
    effect: 'The reader knows what question is being answered.',
    excerpt: 'Does the tool reduce the work, or move it elsewhere?',
    sourceTitle: 'My historical essay',
    sourceUrl: 'https://example.test/my-essay',
    sourceLocator: 'opening paragraph',
    annotation: 'The question sets up a concrete comparison.',
    move: 'Open with the question the article answers.',
    tags: ['opening'],
  })).extractionDraft
  const voiceDraft = (await store.saveExtractionDraft({
    projectId: projectA.id,
    recordType: 'voiceSample',
    title: 'My measured voice',
    excerpt: 'I checked the result twice before I trusted the second number.',
    note: 'First-person evidence, short sentences.',
    sourceTitle: 'My history notes',
    sourceUrl: 'https://example.test/my-history',
    sourceLocator: 'paragraph 12',
    register: 'conversational',
    tags: ['voice'],
  })).extractionDraft
  assert.equal(voiceDraft.payload.register, 'conversational')

  const before = await store.read()
  assert.deepEqual(before.library, emptyWorkbenchState().library)
  assert.equal(before.extractionDrafts.length, 6)
  const scopedA = await store.overview(projectA.id)
  assert.equal(scopedA.extractionDrafts.length, 6)
  assert.equal(scopedA.library.sources.length + scopedA.library.materials.length + scopedA.library.links.length, 0)
  assert.equal(scopedA.library.styleCards.length + scopedA.library.voiceSamples.length, 0)
  assert.deepEqual((await store.overview(projectB.id)).extractionDrafts, [])
  assert.equal((await store.overview()).extractionDrafts.length, 6)

  const editedStyle = await store.saveExtractionDraft({
    projectId: projectA.id,
    draftId: styleDraft.id,
    annotation: 'Edited draft annotation.',
    tags: ['opening', 'edited'],
  })
  assert.equal(editedStyle.extractionDraft.recordType, 'styleCard')
  assert.equal(editedStyle.extractionDraft.payload.annotation, 'Edited draft annotation.')
  assert.equal(editedStyle.extractionDraft.payload.title, styleDraft.payload.title)
  assert.deepEqual(editedStyle.extractionDraft.payload.tags, ['opening', 'edited'])
  await assert.rejects(
    () => store.saveExtractionDraft({ projectId: projectB.id, draftId: styleDraft.id, note: 'cross-project edit' }),
    (error) => error.code === 'draft-not-found',
  )
  await assert.rejects(
    () => store.acceptExtractionDraft({ draftId: styleDraft.id, projectId: projectB.id }),
    (error) => error.code === 'draft-not-found',
  )

  const foreignSource = (await store.saveSource({ title: 'Foreign source', kind: 'article', projectId: projectB.id })).source
  const foreignMaterial = (await store.saveMaterial({ title: 'Foreign material', body: 'B only', projectId: projectB.id })).material
  await assert.rejects(
    () => store.saveExtractionDraft({
      projectId: projectA.id, recordType: 'material', title: 'Foreign evidence', body: 'x', locator: 'p. 1', sourceId: foreignSource.id,
    }),
    (error) => error.code === 'source-not-found',
  )
  await assert.rejects(
    () => store.saveExtractionDraft({
      projectId: projectA.id, recordType: 'link', fromDraftId: materialDraftOne.id, toMaterialId: foreignMaterial.id, linkKind: 'supports',
    }),
    (error) => error.code === 'material-not-found',
  )
  const foreignDraftSource = (await store.saveExtractionDraft({ projectId: projectB.id, recordType: 'source', title: 'Foreign draft source' })).extractionDraft
  await assert.rejects(
    () => store.saveExtractionDraft({
      projectId: projectA.id, recordType: 'material', title: 'Foreign draft evidence', body: 'x', locator: 'p. 1', sourceDraftId: foreignDraftSource.id,
    }),
    (error) => error.code === 'draft-not-found',
  )
  const foreignDraftMaterial = (await store.saveExtractionDraft({
    projectId: projectB.id, recordType: 'material', title: 'Foreign draft material', body: 'x', locator: 'p. 1', sourceDraftId: foreignDraftSource.id,
  })).extractionDraft
  await assert.rejects(
    () => store.saveExtractionDraft({
      projectId: projectA.id, recordType: 'link', fromDraftId: foreignDraftMaterial.id, toDraftId: materialDraftOne.id, linkKind: 'related',
    }),
    (error) => error.code === 'draft-not-found',
  )
  await store.rejectExtractionDraft({ draftId: foreignDraftSource.id })

  const sharedSource = (await store.saveSource({ title: 'Temporarily pinned source', projectId: projectA.id })).source
  const pendingUnpinnedMaterial = (await store.saveExtractionDraft({
    projectId: projectA.id, recordType: 'material', title: 'Pending after unpin', body: 'Pending body.', locator: 'p. 9', sourceId: sharedSource.id,
  })).extractionDraft
  await store.pinLibraryItem({ kind: 'source', id: sharedSource.id, projectId: projectA.id, pinned: false })
  await assert.rejects(
    () => store.acceptExtractionDraft({ draftId: pendingUnpinnedMaterial.id }),
    (error) => error.code === 'source-not-found',
  )
  assert.equal((await store.read()).extractionDrafts.some((draft) => draft.id === pendingUnpinnedMaterial.id), true)
  await store.rejectExtractionDraft({ draftId: pendingUnpinnedMaterial.id })
  await store.deleteSource({ id: sharedSource.id })

  const acceptedLink = await store.acceptExtractionDraft({ draftId: linkDraft.id })
  assert.equal(acceptedLink.recordType, 'link')
  assert.deepEqual(acceptedLink.created.map((entry) => entry.recordType), ['source', 'material', 'material', 'link'])
  const createdSource = acceptedLink.created[0].record
  const createdMaterialOne = acceptedLink.created[1].record
  const createdMaterialTwo = acceptedLink.created[2].record
  assert.equal(createdSource.projectIds.includes(projectA.id), true)
  assert.equal(createdMaterialOne.sourceId, createdSource.id)
  assert.equal(createdMaterialTwo.sourceId, createdSource.id)
  assert.equal(createdMaterialOne.status, 'inbox')
  assert.equal(createdMaterialOne.confidence, 'unverified')
  assert.equal(createdMaterialOne.locator, 'section 2, paragraph 1')
  assert.equal(acceptedLink.record.fromMaterialId, createdMaterialOne.id)
  assert.equal(acceptedLink.record.toMaterialId, createdMaterialTwo.id)
  assert.equal(acceptedLink.record.kind, 'qualifies')
  const afterLink = await store.read()
  assert.equal(afterLink.library.sources.length, 2)
  assert.equal(afterLink.library.materials.length, 3)
  assert.equal(afterLink.library.links.length, 1)
  assert.equal(afterLink.library.sources.find((source) => source.id === createdSource.id).projectIds.includes(projectA.id), true)
  assert.equal(afterLink.library.links.length, 1)
  assert.deepEqual(afterLink.extractionDrafts.map((draft) => draft.recordType).sort(), ['styleCard', 'voiceSample'])
  assert.equal(afterLink.library.styleCards.length, 0)
  assert.equal(afterLink.library.voiceSamples.length, 0)
  await assert.rejects(
    () => store.acceptExtractionDraft({ draftId: linkDraft.id }),
    (error) => error.code === 'draft-not-found',
  )

  const acceptedStyle = await store.acceptExtractionDraft({ draftId: styleDraft.id })
  assert.equal(acceptedStyle.recordType, 'styleCard')
  assert.equal(acceptedStyle.record.sourceLocator, 'opening paragraph')
  assert.equal(acceptedStyle.record.annotation, 'Edited draft annotation.')
  assert.equal(acceptedStyle.record.projectIds.includes(projectA.id), true)
  const acceptedVoice = await store.acceptExtractionDraft({ draftId: voiceDraft.id })
  assert.equal(acceptedVoice.recordType, 'voiceSample')
  assert.equal(acceptedVoice.record.sourceTitle, 'My history notes')
  assert.equal(acceptedVoice.record.sourceUrl, 'https://example.test/my-history')
  assert.equal(acceptedVoice.record.sourceLocator, 'paragraph 12')
  assert.equal(acceptedVoice.record.register, 'conversational')
  assert.equal(acceptedVoice.record.projectIds.includes(projectA.id), true)
  const afterStyles = await store.read()
  assert.equal(afterStyles.library.styleCards.length, 1)
  assert.equal(afterStyles.library.voiceSamples.length, 1)
  assert.equal(afterStyles.extractionDrafts.length, 0)

  const rejectSource = (await store.saveExtractionDraft({ projectId: projectA.id, recordType: 'source', title: 'Rejected source' })).extractionDraft
  const rejectMaterial = (await store.saveExtractionDraft({
    projectId: projectA.id, recordType: 'material', title: 'Rejected material', body: 'Rejected body.', sourceDraftId: rejectSource.id, locator: 'p. 76',
  })).extractionDraft
  const rejectLink = (await store.saveExtractionDraft({
    projectId: projectA.id, recordType: 'link', fromDraftId: rejectMaterial.id, toMaterialId: createdMaterialOne.id, linkKind: 'contradicts',
  })).extractionDraft
  const rejectStyle = (await store.saveExtractionDraft({
    projectId: projectA.id, recordType: 'styleCard', title: 'Rejected style', excerpt: 'A style excerpt.', sourceTitle: 'History', sourceLocator: 'section 1',
  })).extractionDraft
  const rejected = await store.rejectExtractionDraft({ draftId: rejectSource.id })
  assert.deepEqual(rejected.rejectedDrafts.map((draft) => draft.id).sort(), [rejectSource.id, rejectMaterial.id, rejectLink.id].sort())
  const afterReject = await store.read()
  assert.deepEqual(afterReject.extractionDrafts.map((draft) => draft.id), [rejectStyle.id])
  assert.equal(afterReject.library.sources.some((source) => source.title === 'Rejected source'), false)
  assert.equal(afterReject.library.materials.some((material) => material.title === 'Rejected material'), false)
  assert.equal(afterReject.library.links.length, 1)
  const rejectedStyle = await store.rejectExtractionDraft({ draftId: rejectStyle.id })
  assert.equal(rejectedStyle.rejectedDrafts.length, 1)
  assert.equal((await store.read()).extractionDrafts.length, 0)

  const danglingSourceDraft = (await store.saveExtractionDraft({
    projectId: projectA.id, recordType: 'material', title: 'Draft on deleted source', body: 'Body.', locator: 'p. 10', sourceId: createdSource.id,
  })).extractionDraft
  const deletedSource = await store.deleteSource({ id: createdSource.id })
  assert.deepEqual(deletedSource.removedDraftIds, [danglingSourceDraft.id])
  const danglingLinkDraft = (await store.saveExtractionDraft({
    projectId: projectA.id, recordType: 'link', fromMaterialId: createdMaterialOne.id, toMaterialId: createdMaterialTwo.id, linkKind: 'related',
  })).extractionDraft
  const deletedMaterial = await store.deleteMaterial({ id: createdMaterialOne.id })
  assert.deepEqual(deletedMaterial.removedDraftIds, [danglingLinkDraft.id])
  assert.equal((await store.read()).extractionDrafts.length, 0)
})

test('workbench-level extraction drafts are isolated from projects and accept unpinned', async (t) => {
  const store = await fixture(t)
  const project = (await store.createProject({ title: 'Unrelated project' })).project
  const sourceDraft = (await store.saveExtractionDraft({ recordType: 'source', title: 'Global source', kind: 'article' })).extractionDraft
  assert.equal(sourceDraft.projectId, null)
  const materialDraftOne = (await store.saveExtractionDraft({
    recordType: 'material', title: 'Global claim', form: 'idea', body: 'Global claim body.', sourceDraftId: sourceDraft.id, locator: 'section 1',
  })).extractionDraft
  const materialDraftTwo = (await store.saveExtractionDraft({
    recordType: 'material', title: 'Global data', form: 'data', body: 'Global data body.', sourceDraftId: sourceDraft.id, locator: 'section 2',
  })).extractionDraft
  const linkDraft = (await store.saveExtractionDraft({
    recordType: 'link', fromDraftId: materialDraftOne.id, toDraftId: materialDraftTwo.id, linkKind: 'supports',
  })).extractionDraft
  const styleDraft = (await store.saveExtractionDraft({
    recordType: 'styleCard', title: 'Global style', excerpt: 'An exact global excerpt.', sourceTitle: 'History doc', sourceLocator: 'paragraph 1', annotation: 'Before edit.',
  })).extractionDraft
  const voiceDraft = (await store.saveExtractionDraft({
    recordType: 'voiceSample', title: 'Global voice', excerpt: 'My own voice excerpt.', sourceTitle: 'History doc', sourceLocator: 'paragraph 2', register: 'reflective',
  })).extractionDraft
  assert.equal(linkDraft.projectId, null)
  const scopedBefore = await store.overview(project.id)
  assert.deepEqual(scopedBefore.extractionDrafts, [])
  assert.equal(scopedBefore.library.sources.length + scopedBefore.library.materials.length + scopedBefore.library.links.length, 0)
  assert.equal((await store.overview()).extractionDrafts.length, 6)

  const edited = await store.saveExtractionDraft({ draftId: styleDraft.id, annotation: 'After edit.' })
  assert.equal(edited.extractionDraft.projectId, null)
  assert.equal(edited.extractionDraft.payload.annotation, 'After edit.')
  await assert.rejects(
    () => store.saveExtractionDraft({ projectId: project.id, draftId: styleDraft.id, annotation: 'cross-scope edit' }),
    (error) => error.code === 'draft-not-found',
  )
  await assert.rejects(
    () => store.acceptExtractionDraft({ draftId: styleDraft.id, projectId: project.id }),
    (error) => error.code === 'draft-not-found',
  )
  const projectSource = (await store.saveSource({ title: 'Project pinned source', projectId: project.id })).source
  const projectMaterial = (await store.saveMaterial({ title: 'Project pinned material', projectId: project.id })).material
  await assert.rejects(
    () => store.saveExtractionDraft({ recordType: 'material', title: 'Bad global material', body: 'x', locator: 'p. 1', sourceId: projectSource.id }),
    (error) => error.code === 'source-not-found',
  )
  await assert.rejects(
    () => store.saveExtractionDraft({ recordType: 'link', fromDraftId: materialDraftOne.id, toMaterialId: projectMaterial.id, linkKind: 'related' }),
    (error) => error.code === 'material-not-found',
  )

  const acceptedLink = await store.acceptExtractionDraft({ draftId: linkDraft.id })
  assert.deepEqual(acceptedLink.created.map((entry) => entry.recordType), ['source', 'material', 'material', 'link'])
  assert.deepEqual(acceptedLink.created[0].record.projectIds, [])
  assert.deepEqual(acceptedLink.created[1].record.projectIds, [])
  assert.deepEqual(acceptedLink.created[2].record.projectIds, [])
  const acceptedStyle = await store.acceptExtractionDraft({ draftId: styleDraft.id })
  assert.equal(acceptedStyle.recordType, 'styleCard')
  assert.deepEqual(acceptedStyle.record.projectIds, [])
  assert.equal(acceptedStyle.record.annotation, 'After edit.')
  const acceptedVoice = await store.acceptExtractionDraft({ draftId: voiceDraft.id })
  assert.deepEqual(acceptedVoice.record.projectIds, [])
  assert.equal(acceptedVoice.record.register, 'reflective')
  const after = await store.overview()
  assert.equal(after.extractionDrafts.length, 0)
  assert.equal(after.library.sources.find((source) => source.id === acceptedLink.created[0].record.id).projectIds.length, 0)
  assert.equal(after.library.links.some((link) => link.id === acceptedLink.record.id), true)
  const scopedAfter = await store.overview(project.id)
  assert.equal(scopedAfter.library.sources.some((source) => source.title === 'Global source'), false)
  assert.equal(scopedAfter.library.materials.some((material) => material.title === 'Global claim'), false)
  assert.equal(scopedAfter.library.styleCards.some((card) => card.title === 'Global style'), false)
  assert.equal(scopedAfter.library.voiceSamples.some((sample) => sample.title === 'Global voice'), false)
  assert.equal(scopedAfter.library.links.length, 0)
})

test('extraction drafts respect archive, project cleanup and legacy state', async (t) => {
  const store = await fixture(t)
  const first = (await store.createProject({ title: 'Draft archive project' })).project
  const second = (await store.createProject({ title: 'Other draft project' })).project
  const firstDraft = (await store.saveExtractionDraft({ projectId: first.id, recordType: 'source', title: 'Pending source' })).extractionDraft
  const secondDraft = (await store.saveExtractionDraft({
    projectId: second.id, recordType: 'voiceSample', title: 'Voice from my draft', excerpt: 'A voice excerpt.', sourceTitle: 'History', sourceLocator: 'p. 1',
  })).extractionDraft
  await store.archiveProject({ projectId: first.id })
  await assert.rejects(
    () => store.saveExtractionDraft({ projectId: first.id, recordType: 'styleCard', title: 'Blocked style', excerpt: 'x', sourceTitle: 'x', sourceLocator: 'x' }),
    (error) => error.code === 'project-archived',
  )
  await assert.rejects(
    () => store.acceptExtractionDraft({ draftId: firstDraft.id }),
    (error) => error.code === 'project-archived',
  )
  await assert.rejects(
    () => store.rejectExtractionDraft({ draftId: firstDraft.id }),
    (error) => error.code === 'project-archived',
  )
  const secondDraftTwo = (await store.saveExtractionDraft({
    projectId: second.id, recordType: 'styleCard', title: 'Second project style', excerpt: 'A second excerpt.', sourceTitle: 'History', sourceLocator: 'p. 2',
  })).extractionDraft
  assert.equal((await store.read()).extractionDrafts.length, 3)
  await store.deleteProject({ projectId: first.id })
  const afterDelete = await store.read()
  assert.deepEqual(afterDelete.extractionDrafts.map((draft) => draft.id).sort(), [secondDraft.id, secondDraftTwo.id].sort())
  assert.equal(afterDelete.extractionDrafts.some((draft) => draft.projectId === first.id), false)
  assert.equal((await store.overview()).library.sources.length, 0)
})

test('voice registers default to other, validate updates and normalize legacy samples', async (t) => {
  const store = await fixture(t)
  const plain = (await store.saveVoiceSample({ title: 'Plain voice', excerpt: 'A plain voice excerpt.' })).voiceSample
  assert.equal(plain.register, 'other')
  const contextual = (await store.saveVoiceSample({ title: 'Explaining voice', excerpt: 'An explaining voice excerpt.', register: 'explaining' })).voiceSample
  assert.equal(contextual.register, 'explaining')
  const updated = await store.saveVoiceSample({ id: contextual.id, register: 'argumentative' })
  assert.equal(updated.voiceSample.register, 'argumentative')
  assert.equal(updated.voiceSample.title, 'Explaining voice')
  await assert.rejects(
    () => store.saveVoiceSample({ title: 'Bad register', excerpt: 'x', register: 'technical' }),
    (error) => error.code === 'invalid-input',
  )
  const raw = JSON.parse(await readFile(store.stateFile, 'utf8'))
  for (const sample of raw.library.voiceSamples) delete sample.register
  await writeFile(store.stateFile, JSON.stringify(raw), 'utf8')
  const legacy = await store.read()
  assert.deepEqual(legacy.library.voiceSamples.map((sample) => sample.register), ['other', 'other'])
})

test('old state files without a library remain readable and normalize on read', async (t) => {
  const store = await fixture(t)
  const legacy = emptyWorkbenchState()
  delete legacy.library
  await writeFile(store.stateFile, JSON.stringify(legacy), 'utf8')
  const read = await store.read()
  assert.deepEqual(read.library, { sources: [], materials: [], links: [], styleCards: [], voiceSamples: [] })
  assert.deepEqual(read.extractionDrafts, [])
  const overview = await store.overview()
  assert.deepEqual(overview.library, read.library)
  assert.deepEqual(overview.extractionDrafts, [])
  const saved = await store.saveSource({ title: 'Legacy source' })
  assert.equal(saved.state.library.sources.length, 1)
  const raw = JSON.parse(await readFile(store.stateFile, 'utf8'))
  assert.equal(raw.library.sources[0].title, 'Legacy source')
  await writeFile(store.stateFile, JSON.stringify({ ...legacy, library: { materials: 'bad' } }), 'utf8')
  await assert.rejects(() => store.read(), (error) => error.code === 'state-invalid')
  await writeFile(store.stateFile, JSON.stringify({ ...legacy, extractionDrafts: 'bad' }), 'utf8')
  await assert.rejects(() => store.read(), (error) => error.code === 'state-invalid')
  const legacySource = { id: 'src-legacy', title: 'Legacy source', author: '', url: '', kind: 'article', note: '' }
  const legacyLibrary = { sources: [legacySource], materials: [], links: [], styleCards: [], voiceSamples: [] }
  await writeFile(store.stateFile, JSON.stringify({ ...legacy, library: legacyLibrary }), 'utf8')
  assert.deepEqual((await store.read()).library.sources[0].projectIds, [])
  await writeFile(store.stateFile, JSON.stringify({ ...legacy, library: { ...legacyLibrary, sources: [{ ...legacySource, projectIds: 'bad' }] } }), 'utf8')
  await assert.rejects(() => store.read(), (error) => error.code === 'state-invalid')
})

test('resolveRoot expands the home shortcut and leaves explicit paths absolute', () => {
  const home = os.homedir()
  assert.equal(resolveRoot('~'), home)
  assert.equal(resolveRoot('~/writing-test'), path.join(home, 'writing-test'))
  assert.equal(resolveRoot('/tmp/ww-root'), '/tmp/ww-root')
  assert.equal(resolveRoot(''), path.join(home, 'writing-workbench'))
})

test('defaultRoot is portable and startupRoot adopts a legacy workbench once', async (t) => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'dsh-writing-home-'))
  t.after(() => rm(home, { recursive: true, force: true }))
  const target = path.join(home, 'writing-workbench')
  const legacy = legacyDefaultRoot(home)
  assert.equal(defaultRoot(home), target)
  assert.equal(legacy, path.join(home, 'git', 'src', 'github.com', 'flyer103', 'writing'))
  assert.equal(resolveRoot(undefined, home), target)
  assert.equal(resolveRoot('~/custom', home), path.join(home, 'custom'))

  assert.deepEqual(startupRoot(undefined, home), { root: target, source: 'default', migratedFrom: null })

  await mkdir(path.join(legacy, 'projects', 'p1'), { recursive: true })
  await mkdir(path.join(legacy, '.trash', 'old'), { recursive: true })
  await writeFile(path.join(legacy, 'state.json'), JSON.stringify(emptyWorkbenchState()), 'utf8')
  await writeFile(path.join(legacy, 'projects', 'p1', 'article.md'), 'keep\n', 'utf8')
  await writeFile(path.join(legacy, '.trash', 'old', 'article.md'), 'trashed\n', 'utf8')

  assert.deepEqual(startupRoot('~/explicit', home), { root: path.join(home, 'explicit'), source: 'config', migratedFrom: null })
  await assert.rejects(() => stat(target), (error) => error.code === 'ENOENT')
  assert.equal((await stat(path.join(legacy, 'state.json'))).isFile(), true)

  const blocked = startupRoot(undefined, home, () => { throw new Error('rename failed') })
  assert.deepEqual(blocked, { root: legacy, source: 'legacy', migratedFrom: null })
  assert.equal((await stat(path.join(legacy, 'state.json'))).isFile(), true)

  const adopted = startupRoot(undefined, home)
  assert.deepEqual(adopted, { root: target, source: 'default', migratedFrom: legacy })
  await assert.rejects(() => stat(legacy), (error) => error.code === 'ENOENT')
  assert.equal(await readFile(path.join(target, 'projects', 'p1', 'article.md'), 'utf8'), 'keep\n')
  assert.equal(await readFile(path.join(target, '.trash', 'old', 'article.md'), 'utf8'), 'trashed\n')

  assert.deepEqual(startupRoot(undefined, home), { root: target, source: 'default', migratedFrom: null })
})
