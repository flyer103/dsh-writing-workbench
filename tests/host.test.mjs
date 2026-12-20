import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { WorkbenchStore } from '../lib/store.js'
import { apply, buildTool, performAction } from '../lib/index.js'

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

test('buildTool exposes the writing_workbench action schema and executes state', async (t) => {
  const store = await fixture(t)
  const tool = buildTool(store)
  assert.equal(tool.name, 'writing_workbench')
  assert.deepEqual(tool.parameters.required, ['action'])
  assert.ok(tool.parameters.properties.action.enum.includes('propose-rule'))
  assert.ok(tool.parameters.properties.action.enum.includes('prepare-wechat'))
  assert.equal(tool.output.schema.type, 'object')
  const result = await tool.execute({ action: 'state' })
  assert.equal(result.state.projects.length, 0)
  assert.equal(result.state.root, store.root)
  const rendered = tool.output.render({ action: 'state' }, { ok: true })
  assert.equal(rendered[0].type, 'text')
  assert.match(rendered[0].text, /"ok": true/)
})

test('readJson rejects oversized and malformed bodies', async () => {
  const { readJson } = await import('../lib/index.js').then((module) => module.__internals)
  const { Readable } = await import('node:stream')
  await assert.rejects(async () => readJson(Readable.from(['{"a":1}']), 2), (error) => error.code === 'payload-too-large')
  await assert.rejects(async () => readJson(Readable.from(['nope'])), (error) => error.code === 'invalid-json')
  const parsed = await readJson(Readable.from(['{"a":1}']))
  assert.deepEqual(parsed, { a: 1 })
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
  assert.deepEqual(routes.map((route) => route.path), ['/writing-workbench/api/state', '/writing-workbench/api/action'])
  assert.equal(skills.length, 1)
  assert.equal(skills[0].name, 'writing-workbench')
  assert.match(skills[0].content, /writing_workbench/)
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
