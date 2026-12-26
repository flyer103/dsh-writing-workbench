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
  })

  await writeFile(path.join(store.projectDir(project.id), 'BRIEF.md'), '# brief\n', 'utf8')
  await mkdir(path.join(store.projectDir(project.id), 'sources'), { recursive: true })
  await mkdir(path.join(store.projectDir(project.id), 'publish', 'wechat'), { recursive: true })
  await writeFile(path.join(store.projectDir(project.id), 'article.md'), 'do not put this in state.json\n', 'utf8')

  overview = await store.overview()
  assert.equal(overview.projects[0].artifacts.brief, true)
  assert.equal(overview.projects[0].artifacts.sources, true)
  assert.equal(overview.projects[0].artifacts.wechat, true)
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
  const updatedCard = await store.saveStyleCard({ id: card.styleCard.id, annotation: 'An updated annotation.' })
  assert.equal(updatedCard.styleCard.annotation, 'An updated annotation.')
  assert.equal(updatedCard.styleCard.excerpt, card.styleCard.excerpt)
  const voice = await store.saveVoiceSample({
    title: 'My voice', excerpt: 'A voice sample paragraph.', note: 'Keep this rhythm.', projectId: first.id,
  })
  assert.match(voice.voiceSample.id, /^voice-/)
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

test('old state files without a library remain readable and normalize on read', async (t) => {
  const store = await fixture(t)
  const legacy = emptyWorkbenchState()
  delete legacy.library
  await writeFile(store.stateFile, JSON.stringify(legacy), 'utf8')
  const read = await store.read()
  assert.deepEqual(read.library, { sources: [], materials: [], links: [], styleCards: [], voiceSamples: [] })
  const overview = await store.overview()
  assert.deepEqual(overview.library, read.library)
  const saved = await store.saveSource({ title: 'Legacy source' })
  assert.equal(saved.state.library.sources.length, 1)
  const raw = JSON.parse(await readFile(store.stateFile, 'utf8'))
  assert.equal(raw.library.sources[0].title, 'Legacy source')
  await writeFile(store.stateFile, JSON.stringify({ ...legacy, library: { materials: 'bad' } }), 'utf8')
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
