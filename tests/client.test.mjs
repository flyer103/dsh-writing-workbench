import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))

globalThis.document = {
  getElementById() { return null },
  createElement() { return { id: '', textContent: '', remove() {} } },
  head: { appendChild() {} },
}
const bundleSource = fs.readFileSync(path.join(here, '..', 'lib', 'client.js'), 'utf8')

function reactStub() {
  return {
    createElement(type, props, ...children) {
      return { type, props: props === null ? {} : props, children }
    },
    useState(initial) {
      return [typeof initial === 'function' ? initial() : initial, () => {}]
    },
    useEffect() {},
    useCallback(fn) { return fn },
  }
}

function loadBundle() {
  const loaded = []
  new Function('window', bundleSource)({ __ModuleLoader__: { load(registration) { loaded.push(registration) } } })
  assert.equal(loaded.length, 1)
  return loaded[0].factory((id) => {
    if (id === 'react') return reactStub()
    throw new Error('unexpected module: ' + id)
  })
}

function localeStub() {
  const registrations = []
  return {
    registrations,
    register(...args) {
      registrations.push(args)
      return () => {}
    },
    bind() {
      return (key) => key
    },
  }
}

function ctxStub() {
  const effects = []
  const injected = []
  const slots = []
  const started = []
  const ctx = {
    effect(fn, label) {
      effects.push({ label, disposer: fn() })
      return () => {}
    },
    get(name) {
      if (name === 'uiWorkspace') return { startSession: (workspaceId, options) => started.push({ workspaceId, options }) }
      return undefined
    },
    locale: localeStub(),
    slots: {
      inject(name, callback) {
        injected.push(name)
        return callback()
      },
      register(options, component) {
        slots.push({ options, component })
        return () => {}
      },
    },
  }
  return { ctx, effects, injected, slots, started }
}

test('client bundle loads and exposes its helper contract', () => {
  const exportsObject = loadBundle()
  assert.equal(exportsObject.inject.length, 2)
  assert.ok(exportsObject.inject.includes('slots'))
  assert.ok(exportsObject.inject.includes('locale'))
  assert.equal(typeof exportsObject.apply, 'function')
  assert.equal(exportsObject.__internals.PANEL_ID, 'writing-workbench')
  assert.equal(exportsObject.__internals.NS, 'writing-workbench')
  assert.equal(exportsObject.__internals.ARTIFACTS.length, 6)
})

test('client apply registers the main panel and one sidebar entry', () => {
  const exportsObject = loadBundle()
  const { ctx, injected, slots } = ctxStub()
  exportsObject.apply(ctx)
  assert.deepEqual(injected, ['main', 'sidebar.panellist'])
  const main = slots.find((entry) => entry.options.name === 'main')
  const sidebar = slots.find((entry) => entry.options.name === 'sidebar.panellist')
  assert.ok(main && typeof main.component === 'function')
  assert.equal(main.options.key, 'writing-workbench')
  assert.ok(sidebar && typeof sidebar.component === 'function')
  assert.equal(sidebar.options.id, 'writing-workbench')
  assert.equal(sidebar.options.label(), 'panel')
})

test('the start-session callback forwards a prompt without touching files', () => {
  const exportsObject = loadBundle()
  const { ctx, slots, started } = ctxStub()
  exportsObject.apply(ctx)
  const main = slots.find((entry) => entry.options.name === 'main')
  const injected = main.options.inject()
  assert.equal(typeof injected.onStartSession, 'function')
  assert.equal(injected.onStartSession('use writing-workbench skill'), true)
  assert.equal(started.length, 1)
  assert.equal(started[0].workspaceId, undefined)
  assert.deepEqual(started[0].options, { prompt: 'use writing-workbench skill' })
})

test('prompt templates always name the skill and project', () => {
  const exportsObject = loadBundle()
  const promptFor = exportsObject.__internals.promptFor
  const project = { id: 'harness', title: 'Harness 的上下文压缩' }
  for (const kind of ['continue', 'review', 'revise', 'wechat']) {
    const prompt = promptFor(kind, project)
    assert.match(prompt, /writing-workbench skill/)
    assert.match(prompt, /harness/)
    assert.match(prompt, /Harness 的上下文压缩/)
    assert.match(prompt, /action: "state"|state/)
    assert.match(prompt, /projectId: "harness"/)
  }
  assert.match(promptFor('review', project), /先不改正文/)
  assert.match(promptFor('revise', project), /最新审稿报告/)
  assert.match(promptFor('revise', project), /具体修订要求/)
  assert.match(promptFor('revise', project), /不要先改正文/)
  assert.match(promptFor('wechat', project), /publish\/wechat\//)
  assert.equal(exportsObject.__internals.formatDate('not a date'), '')
})

test('partitionProjects separates archived projects from active ones', () => {
  const exportsObject = loadBundle()
  const partitionProjects = exportsObject.__internals.partitionProjects
  const groups = partitionProjects([
    { id: 'active', archivedAt: undefined },
    { id: 'archived', archivedAt: '2026-12-20T00:00:00.000Z' },
  ])
  assert.deepEqual(groups.active.map((project) => project.id), ['active'])
  assert.deepEqual(groups.archived.map((project) => project.id), ['archived'])
  assert.deepEqual(partitionProjects(undefined), { active: [], archived: [] })
})

test('directory-picker capability errors are recognized by code or message', () => {
  const exportsObject = loadBundle()
  const isUnavailable = exportsObject.__internals.isDirectoryPickerUnavailable
  assert.equal(isUnavailable({ code: 'directory-picker/unavailable' }), true)
  assert.equal(isUnavailable(new Error('directoryPicker.list needs the browse capability; the composed picker serves "native"')), true)
  assert.equal(isUnavailable(new Error('directory unreadable')), false)
  assert.equal(isUnavailable(null), false)
})

test('client inject forwards directory picking and listing through uiWorkspace', async () => {
  const exportsObject = loadBundle()
  const calls = []
  const workspace = {
    startSession() {},
    async pickDirectory() {
      calls.push('pick')
      return '/picked'
    },
    async listDirectory(target) {
      calls.push(['list', target])
      return { path: target || '/home', home: '/home', crumbs: [], entries: [], truncated: false }
    },
  }
  const slots = []
  const ctx = {
    effect(fn) {
      const dispose = fn()
      return typeof dispose === 'function' ? dispose : () => {}
    },
    get(name) {
      if (name === 'uiWorkspace') return workspace
      return undefined
    },
    locale: localeStub(),
    slots: {
      inject(name, callback) { return callback() },
      register(options, component) { slots.push({ options, component }); return () => {} },
    },
  }
  exportsObject.apply(ctx)
  const main = slots.find((entry) => entry.options.name === 'main')
  const injected = main.options.inject()
  assert.equal(await injected.pickDirectory(), '/picked')
  const listing = await injected.listDirectory('/tmp')
  assert.equal(listing.path, '/tmp')
  assert.deepEqual(calls, ['pick', ['list', '/tmp']])
})

test('JSON response helper rejects malformed or unsuccessful responses', async () => {
  const exportsObject = loadBundle()
  const readJsonResponse = exportsObject.__internals.readJsonResponse
  assert.deepEqual(await readJsonResponse({ ok: true, status: 200, async json() { return { ok: true, state: { projects: [] } } } }), { ok: true, state: { projects: [] } })
  await assert.rejects(() => readJsonResponse({ ok: false, status: 400, async json() { return { ok: false, message: 'bad input' } } }), /bad input/)
  await assert.rejects(() => readJsonResponse({ ok: false, status: 502, async json() { throw new Error('bad') } }), /HTTP 502/)
})
