import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, mkdir, writeFile, utimes } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { WorkbenchStore, defaultRoot } from '../lib/store.js'
import { apply, buildTool, performAction, saveRootSettings } from '../lib/index.js'
import { prepareWechatPack } from '../lib/wechat.js'
import { prepareXArticlesPack } from '../lib/x-articles.js'

async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-writing-workbench-host-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  return new WorkbenchStore(root)
}

test('performAction returns state and routes create / stage / candidate actions', async (t) => {
  const store = await fixture(t)
  const before = await performAction(store, { action: 'state' })
  assert.equal(before.state.projects.length, 0)

  const created = await performAction(store, { action: 'create-project', title: 'A study', description: 'for review' })
  assert.equal(created.project.id, 'a-study')
  assert.equal(created.state.projects[0].title, 'A study')

  const moved = await performAction(store, { action: 'set-stage', projectId: created.project.id, stage: 'review', nextAction: 'Choose findings' })
  assert.equal(moved.project.stage, 'review')
  assert.equal(moved.state.projects[0].nextAction, 'Choose findings')

  const proposed = await performAction(store, {
    action: 'propose-rule',
    text: 'Lead each section with its claim.',
    category: 'writing',
    scope: 'workbench',
    rationale: 'The same fix recurred.',
    evidence: 'A review comment.',
  })
  assert.equal(proposed.state.candidates.length, 1)
  assert.equal(proposed.state.candidates[0].scope, 'workbench')

  const confirmed = await performAction(store, { action: 'confirm-rule', candidateId: proposed.candidate.id })
  assert.equal(confirmed.state.candidates.length, 0)
  assert.equal(confirmed.state.rules.length, 1)

  const revoked = await performAction(store, { action: 'revoke-rule', ruleId: confirmed.rule.id })
  assert.equal(revoked.state.rules.length, 0)
  assert.equal(revoked.state.history.at(-1).kind, 'rule-revoked')
})

test('performAction rejects unknown and malformed actions without writing', async (t) => {
  const store = await fixture(t)
  await assert.rejects(() => performAction(store, { action: 'nope' }), (error) => error.code === 'unknown-action')
  await assert.rejects(() => performAction(store, null), (error) => error.code === 'invalid-input')
  await assert.rejects(() => performAction(store, { action: 'create-project' }), (error) => error.code === 'invalid-input')
  assert.equal((await store.read()).revision, 0)
})

test('optimize-wechat-gifs is available through performAction and the model tool', async (t) => {
  const store = await fixture(t)
  const created = await performAction(store, { action: 'create-project', title: 'GIF host' })
  const projectId = created.project.id
  const projectDir = store.projectDir(projectId)
  await mkdir(path.join(projectDir, 'figures'), { recursive: true })
  await writeFile(path.join(projectDir, 'figures', 'a.gif'), Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'))
  await writeFile(path.join(projectDir, 'article.md'), '# Article\n\n![a](figures/a.gif)\n', 'utf8')
  await prepareWechatPack(store, { projectId })
  const result = await performAction(store, { action: 'optimize-wechat-gifs', projectId })
  assert.deepEqual(result.optimization.optimized, [])
  assert.equal(result.project.id, projectId)
  const tool = buildTool(store)
  assert.equal(tool.parameters.properties.action.enum.includes('optimize-wechat-gifs'), true)
  const toolResult = await tool.execute({ action: 'optimize-wechat-gifs', projectId })
  assert.deepEqual(toolResult.optimization.optimized, [])
})

test('library actions are available to the workbench UI and safe subset is exposed to the model tool', async (t) => {
  const store = await fixture(t)
  const created = await performAction(store, { action: 'create-project', title: 'Library host' })
  const projectId = created.project.id
  const source = await performAction(store, { action: 'save-source', title: 'Primary source', url: 'https://example.test/source', kind: 'paper' })
  assert.match(source.source.id, /^src-/)
  const claim = await performAction(store, {
    action: 'save-material', title: 'Claim', form: 'idea', body: 'CLAIM-BODY', projectId,
  })
  const evidence = await performAction(store, {
    action: 'save-material', title: 'Evidence', form: 'data', body: 'EVIDENCE-BODY', sourceId: source.source.id, projectId,
  })
  const linked = await performAction(store, {
    action: 'link-materials', fromMaterialId: evidence.material.id, toMaterialId: claim.material.id, linkKind: 'supports',
  })
  assert.equal(linked.link.kind, 'supports')
  assert.equal(linked.state.library.links.length, 1)

  const tool = buildTool(store)
  for (const action of ['save-source', 'save-material', 'link-materials', 'save-style-card', 'save-voice-sample', 'save-extraction-draft']) {
    assert.equal(tool.parameters.properties.action.enum.includes(action), true, action)
  }
  assert.deepEqual(tool.parameters.properties.register.enum, ['conversational', 'reflective', 'explaining', 'argumentative', 'narrative', 'other'])
  for (const action of ['delete-source', 'delete-material', 'delete-link', 'delete-style-card', 'delete-voice-sample', 'pin-library-item', 'accept-extraction-draft', 'reject-extraction-draft']) {
    assert.equal(tool.parameters.properties.action.enum.includes(action), false, action)
    await assert.rejects(() => tool.execute({ action }), (error) => error.code === 'unknown-action')
  }

  const toolMaterial = await tool.execute({
    action: 'save-material', title: 'Tool material', form: 'fact', body: 'TOOL-BODY', projectId,
  })
  assert.equal(toolMaterial.material.projectIds.includes(projectId), true)
  assert.equal('state' in toolMaterial, false)
  const style = await performAction(store, {
    action: 'save-style-card', title: 'Short-sentence card', dimension: 'sentence', excerpt: 'Short.', projectId,
  })
  const voice = await performAction(store, {
    action: 'save-voice-sample', title: 'My voice', excerpt: 'A voice sample.', projectId,
  })
  const other = await performAction(store, { action: 'create-project', title: 'Other project' })
  await performAction(store, {
    action: 'save-material', title: 'Other secret', form: 'idea', body: 'OTHER-SECRET', projectId: other.project.id,
  })
  const unpinned = await performAction(store, {
    action: 'pin-library-item', kind: 'style', id: style.styleCard.id, projectId, pinned: false,
  })
  assert.equal(unpinned.item.projectIds.includes(projectId), false)
  assert.equal(unpinned.state.library.voiceSamples.find((sample) => sample.id === voice.voiceSample.id).projectIds.includes(projectId), true)
  const pinnedSource = await performAction(store, { action: 'pin-library-item', kind: 'source', id: source.source.id, projectId, pinned: true })
  assert.equal(pinnedSource.item.id, source.source.id)
  assert.deepEqual(pinnedSource.item.projectIds, [projectId])
  assert.deepEqual(pinnedSource.state.library.sources.find((item) => item.id === source.source.id).projectIds, [projectId])
  const unpinnedSource = await performAction(store, { action: 'pin-library-item', kind: 'source', id: source.source.id, projectId, pinned: false })
  assert.deepEqual(unpinnedSource.item.projectIds, [])
  assert.deepEqual(unpinnedSource.state.library.sources.find((item) => item.id === source.source.id).projectIds, [])

  const scoped = await performAction(store, { action: 'state', projectId })
  assert.equal(scoped.state.library.materials.some((material) => material.body === 'TOOL-BODY'), true)
  assert.equal(scoped.state.library.styleCards.length, 0)
  assert.equal(scoped.state.library.voiceSamples.length, 1)
  assert.equal(JSON.stringify(scoped.state).includes('OTHER-SECRET'), false)
  assert.equal(JSON.stringify(scoped.state).includes('Other project'), false)
  const full = await performAction(store, { action: 'state' })
  assert.equal(full.state.library.sources.length, 1)
  assert.equal(full.state.library.materials.length, 4)
  const toolUnscoped = await tool.execute({ action: 'state' })
  assert.equal(toolUnscoped.state.library.materials.length, 0)
  const toolScoped = await tool.execute({ action: 'state', projectId })
  assert.equal(toolScoped.state.library.materials.length, 3)

  const deleted = await performAction(store, { action: 'delete-material', id: toolMaterial.material.id })
  assert.equal(deleted.material.id, toolMaterial.material.id)
  assert.equal(deleted.state.library.materials.length, 3)
})

test('model Library writes stay inside the supplied project and never bypass archived read-only', async (t) => {
  const store = await fixture(t)
  const projectA = (await store.createProject({ title: 'Project A' })).project
  const projectB = (await store.createProject({ title: 'Project B' })).project
  const sourceA = await store.saveSource({ title: 'A source', kind: 'article' })
  const materialA = (await store.saveMaterial({
    title: 'A material', form: 'idea', body: 'A-PRIVATE-VALUE', sourceId: sourceA.source.id, projectId: projectA.id,
  })).material
  const cardA = (await store.saveStyleCard({
    title: 'A card', dimension: 'sentence', excerpt: 'A private excerpt.', projectId: projectA.id,
  })).styleCard
  const voiceA = (await store.saveVoiceSample({
    title: 'A voice', excerpt: 'A private voice.', projectId: projectA.id,
  })).voiceSample
  const tool = buildTool(store)
  const directSourceA = await tool.execute({ action: 'save-source', title: 'A directly pinned source', kind: 'official', projectId: projectA.id })
  assert.deepEqual(directSourceA.source.projectIds, [projectA.id])

  await assert.rejects(() => tool.execute({ action: 'save-material', title: 'Loose', form: 'fact', body: 'x' }), (error) => error.code === 'invalid-input')
  await assert.rejects(() => tool.execute({ action: 'save-style-card', title: 'Loose card' }), (error) => error.code === 'invalid-input')
  await assert.rejects(() => tool.execute({ action: 'save-voice-sample', title: 'Loose voice', excerpt: 'x' }), (error) => error.code === 'invalid-input')
  await assert.rejects(() => tool.execute({ action: 'save-source', title: 'Loose source' }), (error) => error.code === 'invalid-input')
  await assert.rejects(() => tool.execute({ action: 'save-material', id: materialA.id, body: 'changed without project' }), (error) => error.code === 'invalid-input')
  await assert.rejects(() => tool.execute({ action: 'save-material', id: materialA.id, projectId: projectB.id, status: 'used' }), (error) => error.code === 'material-not-found')
  await assert.rejects(() => tool.execute({ action: 'save-style-card', id: cardA.id, projectId: projectB.id, title: 'hijacked' }), (error) => error.code === 'style-not-found')
  await assert.rejects(() => tool.execute({ action: 'save-voice-sample', id: voiceA.id, projectId: projectB.id, title: 'hijacked' }), (error) => error.code === 'voice-not-found')
  await assert.rejects(() => tool.execute({ action: 'save-source', id: sourceA.source.id, projectId: projectB.id, title: 'hijacked' }), (error) => error.code === 'source-not-found')
  await assert.rejects(() => tool.execute({ action: 'save-source', id: directSourceA.source.id, projectId: projectB.id, title: 'hijacked' }), (error) => error.code === 'source-not-found')

  const sourceUpdate = await tool.execute({ action: 'save-source', id: sourceA.source.id, projectId: projectA.id, note: 'Still scoped to A.' })
  assert.equal(sourceUpdate.source.note, 'Still scoped to A.')
  assert.deepEqual(sourceUpdate.source.projectIds, [projectA.id])
  const directUpdate = await tool.execute({ action: 'save-source', id: directSourceA.source.id, projectId: projectA.id, note: 'Updated through its direct pin.' })
  assert.equal(directUpdate.source.note, 'Updated through its direct pin.')
  assert.deepEqual(directUpdate.source.projectIds, [projectA.id])
  const unscopedState = await tool.execute({ action: 'state' })
  assert.equal(unscopedState.state.library.materials.length, 0)
  assert.equal(unscopedState.state.library.sources.length, 0)
  const stateB = await tool.execute({ action: 'state', projectId: projectB.id })
  assert.equal(stateB.state.library.materials.length, 0)
  assert.equal(JSON.stringify(stateB.state).includes('A-PRIVATE-VALUE'), false)
  const stateA = await tool.execute({ action: 'state', projectId: projectA.id })
  assert.equal(stateA.state.library.materials.some((material) => material.body === 'A-PRIVATE-VALUE'), true)
  assert.deepEqual(stateA.state.library.sources.find((source) => source.id === sourceA.source.id).projectIds, [projectA.id])
  assert.deepEqual(stateA.state.library.sources.find((source) => source.id === directSourceA.source.id).projectIds, [projectA.id])
  assert.equal(stateA.state.library.sources.some((source) => source.id === directSourceA.source.id), true)
  await store.pinLibraryItem({ kind: 'source', id: directSourceA.source.id, projectId: projectB.id, pinned: true })
  const multiProjectUpdate = await tool.execute({ action: 'save-source', id: directSourceA.source.id, projectId: projectA.id })
  assert.deepEqual(multiProjectUpdate.source.projectIds, [projectA.id])
  assert.equal(multiProjectUpdate.source.note, 'Updated through its direct pin.')
  assert.deepEqual((await store.read()).library.sources.find((source) => source.id === directSourceA.source.id).projectIds.sort(), [projectA.id, projectB.id].sort())
  const stateBAfterPin = await tool.execute({ action: 'state', projectId: projectB.id })
  assert.deepEqual(stateBAfterPin.state.library.sources.map((source) => ({ id: source.id, projectIds: source.projectIds })), [{ id: directSourceA.source.id, projectIds: [projectB.id] }])

  await store.archiveProject({ projectId: projectA.id })
  await assert.rejects(() => tool.execute({ action: 'save-material', id: materialA.id, projectId: projectA.id, body: 'changed while archived' }), (error) => error.code === 'project-archived')
  await assert.rejects(() => tool.execute({ action: 'save-style-card', id: cardA.id, projectId: projectA.id, title: 'changed while archived' }), (error) => error.code === 'project-archived')
  await assert.rejects(() => tool.execute({ action: 'save-voice-sample', id: voiceA.id, projectId: projectA.id, title: 'changed while archived' }), (error) => error.code === 'project-archived')
  await assert.rejects(() => tool.execute({ action: 'save-source', id: directSourceA.source.id, projectId: projectA.id, note: 'changed while archived' }), (error) => error.code === 'project-archived')
  const after = await store.read()
  assert.equal(after.library.sources.find((source) => source.id === directSourceA.source.id).note, 'Updated through its direct pin.')
  assert.deepEqual(after.library.sources.find((source) => source.id === directSourceA.source.id).projectIds, [projectA.id, projectB.id])
  assert.equal(after.library.materials.find((material) => material.id === materialA.id).body, 'A-PRIVATE-VALUE')
  assert.equal(after.library.styleCards.find((card) => card.id === cardA.id).title, 'A card')
  assert.equal(after.library.voiceSamples.find((sample) => sample.id === voiceA.id).title, 'A voice')
})

test('extraction draft tool is project-scoped and accept/reject stay UI-only', async (t) => {
  const store = await fixture(t)
  const projectA = (await store.createProject({ title: 'Draft host A' })).project
  const projectB = (await store.createProject({ title: 'Draft host B' })).project
  const tool = buildTool(store)
  const style = await tool.execute({
    action: 'save-extraction-draft', projectId: projectA.id, recordType: 'styleCard',
    title: 'AI style draft', excerpt: 'An exact excerpt from my history.', sourceTitle: 'My history', sourceLocator: 'section 3',
    annotation: 'Before edit.', tags: ['ai-extracted'],
  })
  assert.match(style.draft.id, /^draft-/)
  assert.equal(style.draft.payload.annotation, 'Before edit.')
  assert.equal('state' in style, false)
  const unscoped = await tool.execute({ action: 'state' })
  assert.deepEqual(unscoped.state.extractionDrafts, [])
  assert.deepEqual(unscoped.state.library, { sources: [], materials: [], links: [], styleCards: [], voiceSamples: [] })
  const stateA = await tool.execute({ action: 'state', projectId: projectA.id })
  assert.equal(stateA.state.extractionDrafts.length, 1)
  assert.equal(stateA.state.extractionDrafts[0].id, style.draft.id)
  assert.equal(stateA.state.library.styleCards.length, 0)
  const stateB = await tool.execute({ action: 'state', projectId: projectB.id })
  assert.deepEqual(stateB.state.extractionDrafts, [])

  const edited = await tool.execute({
    action: 'save-extraction-draft', projectId: projectA.id, draftId: style.draft.id, annotation: 'After edit.',
  })
  assert.equal(edited.draft.payload.annotation, 'After edit.')
  assert.equal(edited.draft.payload.title, 'AI style draft')
  await assert.rejects(
    () => tool.execute({ action: 'save-extraction-draft', projectId: projectB.id, draftId: style.draft.id, annotation: 'hijacked' }),
    (error) => error.code === 'draft-not-found',
  )

  const source = await tool.execute({ action: 'save-extraction-draft', projectId: projectA.id, recordType: 'source', title: 'AI research source', kind: 'article' })
  const material = await tool.execute({
    action: 'save-extraction-draft', projectId: projectA.id, draftId: undefined, recordType: 'material',
    title: 'AI evidence draft', form: 'quote', body: 'A quoted claim.', locator: 'p. 2', sourceDraftId: source.draft.id,
    confidence: 'verified', status: 'used', note: 'Keep checking.',
  })
  assert.equal(material.draft.payload.sourceDraftId, source.draft.id)
  assert.equal(material.draft.payload.confidence, 'unverified')
  assert.equal(material.draft.payload.status, 'inbox')
  assert.equal((await tool.execute({ action: 'state', projectId: projectA.id })).state.library.materials.length, 0)

  const accepted = await performAction(store, { action: 'accept-extraction-draft', draftId: material.draft.id })
  assert.equal(accepted.recordType, 'material')
  assert.deepEqual(accepted.created.map((entry) => entry.recordType), ['source', 'material'])
  assert.equal(accepted.record.sourceId, accepted.created[0].record.id)
  assert.equal(accepted.record.status, 'inbox')
  assert.equal(accepted.state.extractionDrafts.map((draft) => draft.id).join(','), style.draft.id)
  assert.equal(accepted.state.library.materials.length, 1)
  await assert.rejects(
    () => tool.execute({ action: 'accept-extraction-draft', draftId: style.draft.id }),
    (error) => error.code === 'unknown-action',
  )
  await assert.rejects(
    () => tool.execute({ action: 'reject-extraction-draft', draftId: style.draft.id }),
    (error) => error.code === 'unknown-action',
  )
  const rejected = await performAction(store, { action: 'reject-extraction-draft', draftId: style.draft.id })
  assert.equal(rejected.rejectedDrafts.length, 1)
  assert.deepEqual(rejected.state.extractionDrafts, [])
  assert.deepEqual((await tool.execute({ action: 'state' })).state.extractionDrafts, [])
})

test('workbench-level extraction drafts can be proposed without a project and accept unpinned', async (t) => {
  const store = await fixture(t)
  const project = (await store.createProject({ title: 'Unrelated host project' })).project
  const tool = buildTool(store)
  const style = await tool.execute({
    action: 'save-extraction-draft', recordType: 'styleCard', title: 'No-project style',
    excerpt: 'An exact excerpt from a legacy article.', sourceTitle: 'Legacy article', sourceLocator: 'paragraph 3', annotation: 'Before edit.',
  })
  assert.equal(style.draft.projectId, null)
  const source = await tool.execute({ action: 'save-extraction-draft', recordType: 'source', title: 'No-project source' })
  assert.equal(source.draft.projectId, null)
  const material = await tool.execute({
    action: 'save-extraction-draft', recordType: 'material', title: 'No-project evidence', form: 'quote',
    body: 'Evidence from the legacy article.', locator: 'section 2', sourceDraftId: source.draft.id,
  })
  assert.equal(material.draft.projectId, null)
  const unscoped = await tool.execute({ action: 'state' })
  assert.deepEqual(unscoped.state.extractionDrafts, [])
  assert.deepEqual((await tool.execute({ action: 'state', projectId: project.id })).state.extractionDrafts, [])
  const updated = await tool.execute({ action: 'save-extraction-draft', draftId: style.draft.id, annotation: 'Global update.' })
  assert.equal(updated.draft.payload.annotation, 'Global update.')
  await assert.rejects(
    () => tool.execute({ action: 'save-extraction-draft', projectId: project.id, draftId: style.draft.id, annotation: 'wrong scope' }),
    (error) => error.code === 'draft-not-found',
  )
  const acceptedMaterial = await performAction(store, { action: 'accept-extraction-draft', draftId: material.draft.id })
  assert.deepEqual(acceptedMaterial.created.map((entry) => entry.recordType), ['source', 'material'])
  assert.deepEqual(acceptedMaterial.created[0].record.projectIds, [])
  assert.deepEqual(acceptedMaterial.record.projectIds, [])
  assert.equal(acceptedMaterial.state.extractionDrafts.length, 1)
  const acceptedStyle = await performAction(store, { action: 'accept-extraction-draft', draftId: style.draft.id })
  assert.deepEqual(acceptedStyle.record.projectIds, [])
  assert.deepEqual(acceptedStyle.state.extractionDrafts, [])
  assert.equal((await tool.execute({ action: 'state', projectId: project.id })).state.library.styleCards.length, 0)
})

test('buildTool exposes the writing_workbench action schema and executes state', async (t) => {
  const store = await fixture(t)
  const tool = buildTool(store)
  assert.equal(tool.name, 'writing_workbench')
  assert.deepEqual(tool.parameters.required, ['action'])
  assert.ok(tool.parameters.properties.action.enum.includes('propose-rule'))
  assert.ok(tool.parameters.properties.action.enum.includes('prepare-wechat'))
  assert.equal(tool.parameters.properties.action.enum.includes('prepare-x-articles'), true)
  assert.equal(tool.parameters.properties.stage.enum.includes('x-articles'), true)
  assert.equal(tool.output.schema.type, 'object')
  const result = await tool.execute({ action: 'state' })
  assert.equal(result.state.projects.length, 0)
  assert.equal(result.state.root, store.root)
  const rendered = tool.output.render({ action: 'state' }, { ok: true })
  assert.equal(rendered[0].type, 'text')
  assert.match(rendered[0].text, /"ok": true/)
})

test('state with projectId returns only the selected project view', async (t) => {
  const store = await fixture(t)
  const harness = await performAction(store, { action: 'create-project', title: 'Harness 的上下文压缩', description: '五家 harness 与压缩的代价' })
  const agent = await performAction(store, { action: 'create-project', title: '多 Agent 协作的演进', description: 'multi-agent 演进' })
  await performAction(store, {
    action: 'propose-rule',
    projectId: harness.project.id,
    text: '共享模板候选',
    scope: 'workbench',
    rationale: '来自五家 harness 的评审',
    evidence: 'BRIEF 承诺比较五家 harness',
  })
  const pending = await performAction(store, {
    action: 'propose-rule',
    projectId: harness.project.id,
    text: 'harness 专用候选',
    scope: 'project',
    rationale: '五家 harness 的专属理由',
    evidence: '五家 harness 的专属证据',
  })
  assert.equal(pending.candidate.scope, 'project')

  const scoped = await performAction(store, { action: 'state', projectId: agent.project.id })
  assert.equal(scoped.state.scope, 'project')
  assert.equal(scoped.state.projectId, agent.project.id)
  assert.deepEqual(scoped.state.projects.map((project) => project.id), [agent.project.id])
  assert.equal(scoped.state.candidates.length, 1)
  assert.equal(scoped.state.candidates[0].text, '共享模板候选')
  assert.equal('evidence' in scoped.state.candidates[0], false)
  assert.equal(JSON.stringify(scoped.state).includes('五家 harness'), false)
  assert.equal(scoped.state.history.every((entry) => entry.projectId === agent.project.id), true)

  const full = await performAction(store, { action: 'state' })
  assert.equal(full.state.projects.length, 2)
  assert.equal(full.state.candidates.some((candidate) => candidate.evidence === '五家 harness 的专属证据'), true)

  const tool = buildTool(store)
  assert.match(tool.parameters.properties.projectId.description, /state/)
  const viaTool = await tool.execute({ action: 'state', projectId: harness.project.id })
  assert.equal(viaTool.state.scope, 'project')

  const moved = await tool.execute({ action: 'set-stage', projectId: agent.project.id, stage: 'outline' })
  assert.equal(moved.project.stage, 'outline')
  assert.equal('state' in moved, false)
  const proposed = await tool.execute({
    action: 'propose-rule',
    projectId: agent.project.id,
    text: 'Agent 会话新候选',
    scope: 'workbench',
    rationale: '来自 Agent 文章',
    evidence: 'Agent 文章的证据',
  })
  assert.equal(proposed.candidate.text, 'Agent 会话新候选')
  assert.equal('state' in proposed, false)
  const confirmed = await tool.execute({ action: 'confirm-rule', candidateId: proposed.candidate.id })
  assert.equal('state' in confirmed, false)
  assert.equal('rule' in confirmed, true)
  const refreshed = await tool.execute({ action: 'state', projectId: agent.project.id })
  assert.equal(refreshed.state.projectId, agent.project.id)
  assert.equal(refreshed.state.rules.some((rule) => rule.text === 'Agent 会话新候选'), true)
  assert.equal(JSON.stringify(refreshed).includes('五家 harness'), false)

  const uiResult = await performAction(store, { action: 'set-stage', projectId: agent.project.id, stage: 'draft' })
  assert.equal(uiResult.state.projects.length, 2)

  await assert.rejects(() => performAction(store, { action: 'state', projectId: 'missing' }), (error) => error.code === 'project-not-found')
  await assert.rejects(() => performAction(store, { action: 'state', projectId: '../escape' }), (error) => error.code === 'invalid-project-id')
})

test('archive is tool-visible, delete is HTTP-only, and archived projects reject writes', async (t) => {
  const store = await fixture(t)
  const created = await performAction(store, { action: 'create-project', title: 'Archive study' })
  const projectId = created.project.id
  await writeFile(path.join(store.projectDir(projectId), 'article.md'), '# Article\n', 'utf8')

  const tool = buildTool(store)
  assert.equal(tool.parameters.properties.action.enum.includes('archive-project'), true)
  assert.equal(tool.parameters.properties.action.enum.includes('unarchive-project'), true)
  assert.equal(tool.parameters.properties.action.enum.includes('delete-project'), false)
  await assert.rejects(() => tool.execute({ action: 'delete-project', projectId }), (error) => error.code === 'unknown-action')
  await assert.rejects(() => performAction(store, { action: 'delete-project', projectId }), (error) => error.code === 'project-not-archived')

  const archived = await tool.execute({ action: 'archive-project', projectId })
  assert.equal(typeof archived.project.archivedAt, 'string')
  assert.equal('state' in archived, false)
  const scoped = await tool.execute({ action: 'state', projectId })
  assert.equal(typeof scoped.state.projects[0].archivedAt, 'string')

  await assert.rejects(() => tool.execute({ action: 'set-stage', projectId, stage: 'draft' }), (error) => error.code === 'project-archived')
  await assert.rejects(() => tool.execute({ action: 'prepare-wechat', projectId }), (error) => error.code === 'project-archived')
  await assert.rejects(() => tool.execute({ action: 'prepare-x-articles', projectId }), (error) => error.code === 'project-archived')
  await assert.rejects(() => tool.execute({ action: 'propose-rule', projectId, text: 'x', scope: 'project' }), (error) => error.code === 'project-archived')
  await assert.rejects(() => performAction(store, { action: 'set-stage', projectId, stage: 'draft' }), (error) => error.code === 'project-archived')

  const restored = await tool.execute({ action: 'unarchive-project', projectId })
  assert.equal('archivedAt' in restored.project, false)
  assert.equal('state' in restored, false)
  await tool.execute({ action: 'archive-project', projectId })

  const deleted = await performAction(store, { action: 'delete-project', projectId })
  assert.equal(typeof deleted.project.deletedAt, 'string')
  assert.equal(deleted.state.projects.length, 0)
  assert.equal(deleted.trash.moved, true)
  assert.equal(deleted.state.history.at(-1).kind, 'project-deleted')
  await assert.rejects(() => tool.execute({ action: 'state', projectId }), (error) => error.code === 'project-not-found')
  await assert.rejects(() => performAction(store, { action: 'unarchive-project', projectId }), (error) => error.code === 'project-not-found')
})

test('saveRootSettings validates candidates and persists root through configEditor', async (t) => {
  const store = await fixture(t)
  const calls = []
  const ctx = {
    get(name) {
      if (name !== 'configEditor') return undefined
      return {
        async edit(entry, change) {
          calls.push({ entry, next: change({ root: '/old', keep: 1 }, {}) })
        },
      }
    },
    fiber: { entry: { id: 'dsh-writing-workbench' } },
  }
  const nextRoot = path.join(store.root, 'next-root')

  const saved = await saveRootSettings(store, ctx, { root: nextRoot })
  assert.deepEqual(saved, { root: nextRoot, changed: true })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].entry.id, 'dsh-writing-workbench')
  assert.deepEqual(calls[0].next, { root: nextRoot, keep: 1 })

  const noop = await saveRootSettings(store, ctx, { root: store.root })
  assert.deepEqual(noop, { root: store.root, changed: false })
  assert.equal(calls.length, 1)

  await assert.rejects(() => saveRootSettings(store, ctx, null), (error) => error.code === 'invalid-input')
  await assert.rejects(() => saveRootSettings(store, ctx, { root: 42 }), (error) => error.code === 'invalid-input')
  await assert.rejects(() => saveRootSettings(store, ctx, { root: 'a\0b' }), (error) => error.code === 'invalid-input')

  const filePath = path.join(store.root, 'not-a-dir')
  await writeFile(filePath, 'x', 'utf8')
  await assert.rejects(() => saveRootSettings(store, ctx, { root: filePath }), (error) => error.code === 'invalid-root')

  const badRoot = await mkdtemp(path.join(os.tmpdir(), 'dsh-writing-bad-root-'))
  t.after(() => rm(badRoot, { recursive: true, force: true }))
  await writeFile(path.join(badRoot, 'state.json'), '{bad', 'utf8')
  await assert.rejects(() => saveRootSettings(store, ctx, { root: badRoot }), (error) => error.code === 'state-invalid')

  const missing = { get() { return undefined }, fiber: { entry: {} } }
  await assert.rejects(() => saveRootSettings(store, missing, { root: nextRoot }), (error) => error.code === 'config-unavailable')

  let cleared
  const clearCtx = {
    get() {
      return { async edit(entry, change) { cleared = change({ root: '/old', keep: 1 }, {}) } }
    },
    fiber: { entry: {} },
  }
  const reset = await saveRootSettings(store, clearCtx, { root: '   ' })
  assert.deepEqual(reset, { root: defaultRoot(), changed: true })
  assert.deepEqual(cleared, { keep: 1 })
})

test('approve-review is HTTP-only and approves the reviewed article', async (t) => {
  const store = await fixture(t)
  const created = await performAction(store, { action: 'create-project', title: 'Loop project' })
  const projectId = created.project.id
  const dir = store.projectDir(projectId)
  const articlePath = path.join(dir, 'article.md')
  await writeFile(articlePath, '# Article\n', 'utf8')
  await utimes(articlePath, new Date('2026-12-21T10:00:00Z'), new Date('2026-12-21T10:00:00Z'))
  const reviewsDir = path.join(dir, 'reviews')
  await mkdir(reviewsDir, { recursive: true })
  const reviewPath = path.join(reviewsDir, '2026-12-21-review.md')
  await writeFile(reviewPath, '# Review\n', 'utf8')
  await utimes(reviewPath, new Date('2026-12-21T11:00:00Z'), new Date('2026-12-21T11:00:00Z'))

  const tool = buildTool(store)
  assert.equal(tool.parameters.properties.action.enum.includes('approve-review'), false)
  await assert.rejects(() => tool.execute({ action: 'approve-review', projectId }), (error) => error.code === 'unknown-action')

  const reviewed = await performAction(store, { action: 'state', projectId })
  assert.equal(reviewed.state.projects[0].review.status, 'awaiting-confirmation')
  const approved = await performAction(store, { action: 'approve-review', projectId })
  assert.equal(approved.state.projects[0].review.status, 'approved')
  assert.equal(approved.state.history.at(-1).kind, 'review-approved')
})

test('review comment actions enforce author and approval boundaries', async (t) => {
  const store = await fixture(t)
  const created = await performAction(store, { action: 'create-project', title: 'Comment API' })
  const projectId = created.project.id
  const dir = store.projectDir(projectId)
  await mkdir(path.join(dir, 'reviews'), { recursive: true })
  await writeFile(path.join(dir, 'article.md'), '# Article\n\nA claim.\n', 'utf8')
  const reviewPath = path.join(dir, 'reviews', '2026-12-21-review.md')
  await writeFile(reviewPath, '# Review\n', 'utf8')
  const human = await performAction(store, {
    action: 'save-review-comment', projectId, target: 'selection', quote: 'A claim.', note: 'Human note',
  })
  assert.equal(human.comment.author, 'user')
  assert.equal(human.comment.status, 'open')
  assert.equal(human.state.projects[0].review.comments.open, 1)
  const tool = buildTool(store)
  assert.equal(tool.parameters.properties.action.enum.includes('save-review-comment'), true)
  assert.equal(tool.parameters.properties.action.enum.includes('delete-review-comment'), false)
  assert.deepEqual(tool.parameters.properties.target.enum, ['selection', 'article'])
  assert.equal(tool.parameters.properties.reply.type, 'string')
  assert.deepEqual(tool.parameters.properties.commentStatus.enum, ['resolved'])
  await assert.rejects(
    () => tool.execute({ action: 'delete-review-comment', projectId, id: human.comment.id }),
    (error) => error.code === 'unknown-action',
  )
  const ai = await tool.execute({ action: 'save-review-comment', projectId, target: 'article', note: 'AI overview' })
  assert.equal(ai.comment.author, 'ai')
  assert.equal('state' in ai, false)
  const aiInline = await tool.execute({ action: 'save-review-comment', projectId, target: 'selection', quote: 'A claim.', note: 'AI inline' })
  assert.equal(aiInline.comment.author, 'ai')
  assert.equal(aiInline.comment.start, null)
  const edited = await tool.execute({ action: 'save-review-comment', projectId, id: aiInline.comment.id, note: 'AI inline edited' })
  assert.equal(edited.comment.note, 'AI inline edited')
  await assert.rejects(
    () => tool.execute({ action: 'save-review-comment', projectId, id: human.comment.id, note: 'Overwrite human' }),
    (error) => error.code === 'invalid-input',
  )
  const replied = await tool.execute({ action: 'save-review-comment', projectId, id: human.comment.id, reply: 'I will reword the claim.' })
  assert.equal(replied.comment.status, 'open')
  assert.equal(replied.comment.resolvedBy, null)
  assert.equal(replied.comment.replies.length, 1)
  assert.equal(replied.comment.replies[0].author, 'ai')
  assert.equal(replied.comment.replies[0].note, 'I will reword the claim.')
  const replyState = await performAction(store, { action: 'state', projectId })
  assert.equal(replyState.state.projects[0].review.comments.open, 3)
  await assert.rejects(
    () => performAction(store, { action: 'approve-review', projectId }),
    (error) => error.code === 'review-not-ready',
  )
  const resolved = await tool.execute({ action: 'save-review-comment', projectId, id: human.comment.id, commentStatus: 'resolved', reply: 'Reworded.' })
  assert.equal(resolved.comment.status, 'resolved')
  assert.equal(resolved.comment.resolvedBy, 'ai')
  assert.equal(typeof resolved.comment.resolvedAt, 'string')
  assert.equal(resolved.comment.replies.length, 2)
  assert.equal(resolved.comment.replies[1].note, 'Reworded.')
  await assert.rejects(
    () => tool.execute({ action: 'save-review-comment', projectId, id: human.comment.id, commentStatus: 'open' }),
    (error) => error.code === 'invalid-input',
  )
  await assert.rejects(
    () => performAction(store, { action: 'approve-review', projectId }),
    (error) => error.code === 'review-not-ready',
  )
  const reopened = await performAction(store, { action: 'save-review-comment', projectId, id: human.comment.id, status: 'open' })
  assert.equal(reopened.comment.status, 'open')
  assert.equal(reopened.comment.resolvedBy, null)
  assert.equal(reopened.comment.resolvedAt, null)
  assert.equal(reopened.comment.replies.length, 2)
  const resolvedByUser = await performAction(store, { action: 'save-review-comment', projectId, id: human.comment.id, status: 'resolved' })
  assert.equal(resolvedByUser.comment.resolvedBy, 'user')
  const removed = await performAction(store, { action: 'delete-review-comment', projectId, id: ai.comment.id })
  assert.equal(removed.comment.id, ai.comment.id)
  const state = await performAction(store, { action: 'state', projectId })
  assert.equal(state.state.projects[0].review.comments.open, 1)
})

test('document and asset routes serve project files without allowing path escapes', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-writing-workbench-document-route-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const store = new WorkbenchStore(root)
  const { project } = await store.createProject({ title: 'Reader route' })
  const dir = store.projectDir(project.id)
  await mkdir(path.join(dir, 'figures'), { recursive: true })
  await writeFile(path.join(dir, 'article.md'), '# Article\n\nBody.\n', 'utf8')
  const image = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  await writeFile(path.join(dir, 'figures', 'pic.png'), image)
  await store.saveReviewComment({ projectId: project.id, target: 'article', note: 'Route note' })
  const routes = []
  const ctx = {
    logger: { warn() {} },
    effect(fn) {
      const dispose = fn()
      return typeof dispose === 'function' ? dispose : () => {}
    },
    get(name) {
      if (name === 'webServer') return { register(route) { routes.push(route); return () => {} } }
      return undefined
    },
  }
  apply(ctx, { root })
  const documentRoute = routes.find((route) => route.path === '/writing-workbench/api/document')
  const assetRoute = routes.find((route) => route.path === '/writing-workbench/api/asset')
  const wechatRoute = routes.find((route) => route.path === '/writing-workbench/api/wechat')
  const xArticlesRoute = routes.find((route) => route.path === '/writing-workbench/api/x-articles')
  assert.ok(documentRoute)
  assert.ok(assetRoute)
  assert.ok(wechatRoute)
  assert.ok(xArticlesRoute)
  async function invoke(route, method, url) {
    let status
    let headers = {}
    const chunks = []
    const res = {
      writeHead(code, values) {
        status = code
        headers = values || {}
      },
      end(data) {
        if (data !== undefined) chunks.push(Buffer.isBuffer(data) ? data : Buffer.from(String(data)))
      },
    }
    await route.handler({ method, url }, res)
    const raw = Buffer.concat(chunks)
    let body = null
    if (String(headers['content-type'] || '').startsWith('application/json')) {
      try {
        body = JSON.parse(raw.toString('utf8'))
      } catch {
        body = null
      }
    }
    return { status, headers, raw, body }
  }
  const query = 'projectId=' + encodeURIComponent(project.id)
  const document = await invoke(documentRoute, 'GET', '/writing-workbench/api/document?' + query)
  assert.equal(document.status, 200)
  assert.equal(document.body.ok, true)
  assert.match(document.body.document.article, /Body\./)
  assert.equal(document.body.document.comments.length, 1)
  assert.equal(document.body.document.commentsAvailable, true)
  const wrongDocumentMethod = await invoke(documentRoute, 'POST', '/writing-workbench/api/document?' + query)
  assert.equal(wrongDocumentMethod.status, 405)
  const asset = await invoke(assetRoute, 'GET', '/writing-workbench/api/asset?' + query + '&path=figures%2Fpic.png')
  assert.equal(asset.status, 200)
  assert.equal(asset.headers['content-type'], 'image/png')
  assert.equal(asset.headers['cache-control'], 'no-store')
  assert.equal(asset.headers['x-content-type-options'], 'nosniff')
  assert.deepEqual(asset.raw, image)
  const traversal = await invoke(assetRoute, 'GET', '/writing-workbench/api/asset?' + query + '&path=..%2Fstate.json')
  assert.equal(traversal.status, 400)
  assert.equal(traversal.body.code, 'invalid-input')
  const missing = await invoke(assetRoute, 'GET', '/writing-workbench/api/asset?' + query + '&path=figures%2Fmissing.png')
  assert.equal(missing.status, 404)
  assert.equal(missing.body.code, 'asset-not-found')
  const wrongAssetMethod = await invoke(assetRoute, 'POST', '/writing-workbench/api/asset?' + query + '&path=figures%2Fpic.png')
  assert.equal(wrongAssetMethod.status, 405)
  const noPack = await invoke(wechatRoute, 'GET', '/writing-workbench/api/wechat?' + query)
  assert.equal(noPack.status, 200)
  assert.equal(noPack.body.document.available, false)
  await prepareWechatPack(store, { projectId: project.id, title: 'Pack title', digest: 'Pack digest' })
  const pack = await invoke(wechatRoute, 'GET', '/writing-workbench/api/wechat?' + query)
  assert.equal(pack.status, 200)
  assert.equal(pack.body.document.available, true)
  assert.match(pack.body.document.article, /Body\./)
  assert.equal(pack.body.document.meta.title, 'Pack title')
  assert.equal(pack.body.document.meta.digest, 'Pack digest')
  assert.equal(pack.body.document.metaReadable, true)
  assert.equal(pack.body.document.imagesReadable, true)
  assert.equal(pack.body.document.images.some((image) => 'resolved' in image), false)
  const wrongWechatMethod = await invoke(wechatRoute, 'POST', '/writing-workbench/api/wechat?' + query)
  assert.equal(wrongWechatMethod.status, 405)
  const missingProject = await invoke(wechatRoute, 'GET', '/writing-workbench/api/wechat?projectId=missing')
  assert.equal(missingProject.status, 404)
  const noXPack = await invoke(xArticlesRoute, 'GET', '/writing-workbench/api/x-articles?' + query)
  assert.equal(noXPack.status, 200)
  assert.equal(noXPack.body.document.available, false)
  await prepareXArticlesPack(store, { projectId: project.id, title: 'X title', cover: 'figures/cover.png', source: 'https://example.com/x' })
  const xPack = await invoke(xArticlesRoute, 'GET', '/writing-workbench/api/x-articles?' + query)
  assert.equal(xPack.status, 200)
  assert.equal(xPack.body.document.available, true)
  assert.match(xPack.body.document.article, /Body\./)
  assert.equal(xPack.body.document.meta.title, 'X title')
  assert.equal(xPack.body.document.meta.cover, 'figures/cover.png')
  assert.equal(xPack.body.document.meta.source, 'https://example.com/x')
  assert.equal(xPack.body.document.metaReadable, true)
  assert.equal(xPack.body.document.images.some((image) => 'resolved' in image), false)
  const wrongXMethod = await invoke(xArticlesRoute, 'POST', '/writing-workbench/api/x-articles?' + query)
  assert.equal(wrongXMethod.status, 405)
  const missingXProject = await invoke(xArticlesRoute, 'GET', '/writing-workbench/api/x-articles?projectId=missing')
  assert.equal(missingXProject.status, 404)
})

test('readJson rejects oversized and malformed bodies', async (t) => {
  const { readJson } = await import('../lib/index.js').then((module) => module.__internals)
  const { Readable } = await import('node:stream')
  await assert.rejects(async () => readJson(Readable.from(['{"a":1}']), 2), (error) => error.code === 'payload-too-large')
  await assert.rejects(async () => readJson(Readable.from(['nope'])), (error) => error.code === 'invalid-json')
  const parsed = await readJson(Readable.from(['{"a":1}']))
  assert.deepEqual(parsed, { a: 1 })
})

test('X auth and draft routes are UI-only and refuse missing credentials without calling X', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-writing-x-routes-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const routes = []
  const ctx = {
    logger: { warn() {}, info() {} },
    effect(fn) {
      const dispose = fn()
      return typeof dispose === 'function' ? dispose : () => {}
    },
    get(name) {
      if (name === 'webServer') return { register(route) { routes.push(route); return () => {} } }
      return undefined
    },
  }
  apply(ctx, { root })
  const authRoute = routes.find((route) => route.path === '/writing-workbench/api/x-auth')
  const draftRoute = routes.find((route) => route.path === '/writing-workbench/api/x-draft')
  assert.ok(authRoute)
  assert.ok(draftRoute)
  async function invoke(route, method, payload) {
    const { Readable } = await import('node:stream')
    const req = Readable.from(payload === undefined ? [] : [Buffer.from(JSON.stringify(payload))])
    req.method = method
    req.url = route.path
    let status
    const chunks = []
    const res = {
      writeHead(code) { status = code },
      end(data) { if (data !== undefined) chunks.push(Buffer.isBuffer(data) ? data : Buffer.from(String(data))) },
    }
    await route.handler(req, res)
    const raw = Buffer.concat(chunks).toString('utf8')
    return { status, raw, body: raw ? JSON.parse(raw) : null }
  }

  const status = await invoke(authRoute, 'GET')
  assert.equal(status.status, 200)
  assert.deepEqual(status.body, { ok: true, auth: { connected: false, handle: '', name: '', userId: '' } })
  assert.equal(status.raw.includes('accessToken'), false)
  assert.equal((await invoke(authRoute, 'PUT')).status, 405)
  const badAction = await invoke(authRoute, 'POST', { action: 'nope' })
  assert.equal(badAction.status, 400)
  assert.equal(badAction.body.code, 'invalid-input')
  const expired = await invoke(authRoute, 'POST', { action: 'complete', pin: '1234567' })
  assert.equal(expired.status, 400)
  assert.equal(expired.body.code, 'x-authorization-expired')

  const store = new WorkbenchStore(root)
  const { project } = await store.createProject({ title: 'Draft route' })
  const dir = store.projectDir(project.id)
  await writeFile(path.join(dir, 'article.md'), '# Title\n\nBody.\n', 'utf8')
  await prepareXArticlesPack(store, { projectId: project.id, title: 'X route' })
  assert.equal((await invoke(draftRoute, 'GET')).status, 405)
  const noAuth = await invoke(draftRoute, 'POST', { projectId: project.id })
  assert.equal(noAuth.status, 400)
  assert.equal(noAuth.body.code, 'x-not-connected')
  const noProject = await invoke(draftRoute, 'POST', { projectId: 'missing' })
  assert.equal(noProject.status, 404)
  assert.equal(noProject.body.code, 'project-not-found')
})

test('the settings route persists the folder, rejects bad input, and is POST-only', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-writing-settings-route-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const routes = []
  const edits = []
  const ctx = {
    logger: { warn() {}, info() {} },
    effect(fn) {
      const dispose = fn()
      return typeof dispose === 'function' ? dispose : () => {}
    },
    get(name) {
      if (name === 'webServer') return { register(route) { routes.push(route); return () => {} } }
      if (name === 'configEditor') return { async edit(entry, change) { edits.push(change({}, {})) } }
      return undefined
    },
    fiber: { entry: { id: 'dsh-writing-workbench' } },
  }
  apply(ctx, { root })
  const route = routes.find((item) => item.path === '/writing-workbench/api/settings')
  assert.ok(route)

  async function invoke(method, payload) {
    const { Readable } = await import('node:stream')
    const req = Readable.from(payload === undefined ? [] : [Buffer.from(JSON.stringify(payload))])
    req.method = method
    let status
    let body
    const res = {
      writeHead(code) { status = code },
      end(text) { body = JSON.parse(text) },
    }
    await route.handler(req, res)
    return { status, body }
  }

  const target = path.join(root, 'next-folder')
  const ok = await invoke('POST', { root: target })
  assert.equal(ok.status, 200)
  assert.deepEqual(ok.body, { ok: true, root: target, changed: true })
  assert.deepEqual(edits, [{ root: target }])

  const bad = await invoke('POST', { root: 42 })
  assert.equal(bad.status, 400)
  assert.equal(bad.body.ok, false)
  assert.equal(bad.body.code, 'invalid-input')

  const wrongMethod = await invoke('GET')
  assert.equal(wrongMethod.status, 405)
  assert.equal(edits.length, 1)
})


test('host apply registers routes, the skill, and the tool through optional services', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-writing-workbench-apply-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const routes = []
  const skills = []
  const tools = []
  const effects = []
  const ctx = {
    logger: { warn() {} },
    effect(fn, label) {
      const dispose = fn()
      effects.push({ label, dispose })
      return typeof dispose === 'function' ? dispose : () => {}
    },
    get(name) {
      if (name === 'webServer') return { register(route) { routes.push(route); return () => {} } }
      if (name === 'skills') return { register(skill) { skills.push(skill); return () => {} } }
      if (name === 'tools') return { register(tool) { tools.push(tool); return () => {} } }
      return undefined
    },
  }
  apply(ctx, { root })
  assert.deepEqual(routes.map((route) => route.path), ['/writing-workbench/api/state', '/writing-workbench/api/action', '/writing-workbench/api/settings', '/writing-workbench/api/document', '/writing-workbench/api/asset', '/writing-workbench/api/wechat', '/writing-workbench/api/x-articles', '/writing-workbench/api/x-auth', '/writing-workbench/api/x-draft'])
  assert.equal(skills.length, 1)
  assert.equal(skills[0].name, 'writing-workbench')
  assert.match(skills[0].content, /writing_workbench/)
  assert.match(skills[0].content, /reviews\/comments\.json/)
  assert.match(skills[0].content, /save-review-comment/)
  assert.deepEqual(tools.map((tool) => tool.name).sort(), ['writing_audit', 'writing_workbench'])
  assert.equal(effects.some((entry) => String(entry.label).includes('skill')), true)
})


test('performAction prepare-wechat moves the project and returns handoff readiness', async (t) => {
  const store = await fixture(t)
  const { project } = await store.createProject({ title: 'Handoff test' })
  const dir = store.projectDir(project.id)
  await mkdir(dir, { recursive: true })
  await writeFile(path.join(dir, 'article.md'), '# article\n\n![missing](figures/missing.png)\n', 'utf8')
  const result = await performAction(store, { action: 'prepare-wechat', projectId: project.id, title: 'WeChat title' })
  assert.equal(result.project.stage, 'wechat')
  assert.equal(result.pack.articleCreated, true)
  assert.equal(result.pack.metaCreated, true)
  assert.equal(result.pack.missingImageCount, 1)
  assert.equal(result.state.projects[0].stage, 'wechat')
  assert.equal(result.state.history.at(-1).kind, 'stage-changed')
})

test('performAction prepare-x-articles moves the project and the model tool can prepare it', async (t) => {
  const store = await fixture(t)
  const { project } = await store.createProject({ title: 'X handoff test' })
  const dir = store.projectDir(project.id)
  await writeFile(path.join(dir, 'article.md'), '# article\n\n![missing](figures/missing.png)\n', 'utf8')
  const result = await performAction(store, {
    action: 'prepare-x-articles', projectId: project.id, title: 'X title', cover: 'figures/cover.png', source: 'https://example.com/x',
  })
  assert.equal(result.project.stage, 'x-articles')
  assert.equal(result.pack.articleCreated, true)
  assert.equal(result.pack.metaCreated, true)
  assert.equal(result.pack.missingImageCount, 1)
  assert.equal(result.state.projects[0].stage, 'x-articles')
  assert.equal(result.state.history.at(-1).kind, 'stage-changed')
  const toolResult = await buildTool(store).execute({ action: 'prepare-x-articles', projectId: project.id })
  assert.equal(toolResult.project.stage, 'x-articles')
  assert.equal('state' in toolResult, false)
})
