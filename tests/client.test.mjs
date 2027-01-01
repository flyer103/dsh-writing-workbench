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
  assert.equal(exportsObject.__internals.ARTIFACTS.length, 7)
  assert.equal(exportsObject.__internals.STAGES.includes('x-articles'), true)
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
  for (const kind of ['continue', 'review', 'revise', 'wechat', 'x-articles']) {
    const prompt = promptFor(kind, project)
    assert.match(prompt, /writing-workbench skill/)
    assert.match(prompt, /harness/)
    assert.match(prompt, /Harness 的上下文压缩/)
    assert.match(prompt, /action: "state"|state/)
    assert.match(prompt, /projectId: "harness"/)
  }
  assert.match(promptFor('review', project), /先不改正文/)
  assert.match(promptFor('review', project), /Review rubric/)
  assert.match(promptFor('review', project), /Library/)
  assert.match(promptFor('review', project), /reviews\/comments\.json/)
  assert.match(promptFor('review', project), /save-review-comment/)
  assert.match(promptFor('review', project), /target: "selection"/)
  assert.match(promptFor('review', project), /不要回复或解决任何已有批注/)
  assert.match(promptFor('revise', project), /最新审稿报告/)
  assert.match(promptFor('revise', project), /具体修订要求/)
  assert.match(promptFor('revise', project), /不要先改正文/)
  assert.match(promptFor('revise', project), /回应表/)
  assert.match(promptFor('revise', project), /未解决的批注/)
  assert.match(promptFor('revise', project), /commentStatus: "resolved"/)
  assert.match(promptFor('revise', project), /已实际改正文并解决该批注/)
  assert.match(promptFor('revise', project), /传 id 和 reply 说明理由，但不要传 commentStatus/)
  assert.match(promptFor('revise', project), /不要创建或删除批注/)
  assert.match(promptFor('wechat', project), /publish\/wechat\//)
  assert.match(promptFor('wechat', project), /微信发布包/)
  assert.match(promptFor('wechat', project), /本地预览/)
  assert.match(promptFor('wechat', project), /md\.doocs\.org 仅作为可选备选/)
  assert.match(promptFor('x-articles', project), /publish\/x-articles\//)
  assert.match(promptFor('x-articles', project), /X Articles 发布包/)
  assert.match(promptFor('x-articles', project), /X Articles 编辑器/)
  assert.match(promptFor('x-articles', project), /不要声称自动发布到 X/)
  for (const kind of ['extract-style', 'extract-library']) {
    const prompt = promptFor(kind, project)
    assert.match(prompt, /writing-workbench skill/)
    assert.match(prompt, /projectId: "harness"/)
    assert.match(prompt, /save-extraction-draft/)
    assert.match(prompt, /不要直接调用/)
    assert.match(prompt, /不要接受或拒绝草稿/)
  }
  const styleExtraction = promptFor('extract-style', project)
  assert.match(styleExtraction, /voiceSample/)
  assert.match(styleExtraction, /styleCard/)
  assert.match(styleExtraction, /sourceLocator/)
  assert.match(styleExtraction, /逐字/)
  assert.match(styleExtraction, /register：conversational/)
  assert.match(styleExtraction, /外部作者.*不能生成 voiceSample/)
  const libraryExtraction = promptFor('extract-library', project)
  assert.match(libraryExtraction, /recordType: "source"/)
  assert.match(libraryExtraction, /sourceDraftId/)
  assert.match(libraryExtraction, /fromDraftId/)
  assert.match(libraryExtraction, /不要直接调用 save-source、save-material、link-materials/)
  for (const kind of ['extract-style-global', 'extract-library-global']) {
    const prompt = promptFor(kind, project)
    assert.match(prompt, /writing-workbench skill/)
    assert.match(prompt, /不关联任何 Project/)
    assert.match(prompt, /不要传 projectId/)
    assert.match(prompt, /save-extraction-draft/)
    assert.match(prompt, /不要直接调用/)
    assert.match(prompt, /不要接受或拒绝草稿/)
    assert.doesNotMatch(prompt, /projectId: "harness"/)
  }
  const globalStyle = promptFor('extract-style-global', project)
  assert.match(globalStyle, /workbench-level|工作台级/)
  assert.match(globalStyle, /不 pin 任何项目/)
  assert.match(globalStyle, /voiceSample/)
  assert.match(globalStyle, /register：conversational/)
  assert.match(globalStyle, /外部作者.*不能生成 voiceSample/)
  const globalLibrary = promptFor('extract-library-global', project)
  assert.match(globalLibrary, /sourceDraftId/)
  assert.match(globalLibrary, /fromDraftId\/toDraftId/)
  assert.match(globalLibrary, /不要引用任何项目记录/)
  assert.match(globalLibrary, /inbox\/unverified/)
  assert.equal(exportsObject.__internals.formatDate('not a date'), '')
})

test('wechat preview resolves local images inside the project and keeps remote URLs', () => {
  const wechatImageUrl = loadBundle().__internals.wechatImageUrl
  const asset = '/writing-workbench/api/asset?projectId=p&path='
  assert.equal(wechatImageUrl('p', '../../figures/a.png'), asset + 'figures%2Fa.png')
  assert.equal(wechatImageUrl('p', './images/a.png'), asset + 'publish%2Fwechat%2Fimages%2Fa.png')
  assert.equal(wechatImageUrl('p', '../images/a.png'), asset + 'publish%2Fimages%2Fa.png')
  assert.equal(wechatImageUrl('p', 'images/a%20b.png?raw=1'), asset + 'publish%2Fwechat%2Fimages%2Fa%20b.png')
  assert.equal(wechatImageUrl('p', 'https://example.com/a.png'), 'https://example.com/a.png')
  assert.equal(wechatImageUrl('p', '//example.com/a.png'), '')
  assert.equal(wechatImageUrl('p', 'javascript:alert(1)'), '')
  assert.equal(wechatImageUrl('p', '/etc/passwd'), '')
  assert.equal(wechatImageUrl('p', '../../../../etc/passwd'), '')
})

test('x articles preview resolves images under its own channel folder', () => {
  const xArticlesImageUrl = loadBundle().__internals.xArticlesImageUrl
  const asset = '/writing-workbench/api/asset?projectId=p&path='
  assert.equal(xArticlesImageUrl('p', '../../figures/a.png'), asset + 'figures%2Fa.png')
  assert.equal(xArticlesImageUrl('p', './images/a.png'), asset + 'publish%2Fx-articles%2Fimages%2Fa.png')
  assert.equal(xArticlesImageUrl('p', 'https://example.com/a.png'), 'https://example.com/a.png')
  assert.equal(xArticlesImageUrl('p', '../../../../etc/passwd'), '')
  assert.equal(xArticlesImageUrl('p', 'javascript:alert(1)'), '')
})

test('x articles image downloads keep body order and the original extension', () => {
  const xImageFileName = loadBundle().__internals.xImageFileName
  assert.equal(xImageFileName('../../figures/dsh-interface.png', 1), 'x-image-1-dsh-interface.png')
  assert.equal(xImageFileName('figures/demo.gif?raw=1', 2), 'x-image-2-demo.gif')
  assert.equal(xImageFileName('', 3), 'x-image-3.png')
})

test('x auth status keeps only readable connection fields', () => {
  const xAuthFrom = loadBundle().__internals.xAuthFrom
  assert.deepEqual(xAuthFrom({ connected: true, handle: 'alice', name: 'Alice', userId: '42', accessToken: 'secret' }), {
    connected: true,
    handle: 'alice',
    name: 'Alice',
    userId: '42',
  })
  assert.deepEqual(xAuthFrom(null), { connected: false, handle: '', name: '', userId: '' })
  assert.deepEqual(xAuthFrom({ connected: 'yes', handle: 7 }), { connected: false, handle: '', name: '', userId: '' })
})

test('x articles preview transforms tables, code blocks and images for X paste', () => {
  const internals = loadBundle().__internals
  const parsed = internals.parseReviewDocument([
    '# Title',
    '',
    'Intro with **bold**.',
    '',
    '| Metric | Value |',
    '| --- | --- |',
    '| Hit rate | 80% |',
    '',
    '```js',
    'const answer = 42',
    '```',
    '',
    '![Local](../../figures/a.png)',
    '',
    '## Section',
    '',
    '#### Deep heading',
    '',
  ].join('\n'))
  let imageIndex = 0
  const nodes = internals.wechatBodyNodes(parsed.nodes).map(function (node, index) {
    return internals.renderXNode(node, 'p', index, {
      imageLabel: function (number) { return 'Image ' + number },
      nextImage: function () { imageIndex += 1; return imageIndex },
    })
  })
  assert.equal(nodes[0].type, 'p')
  const table = nodes.find((node) => node && node.props && node.props['data-x-table'])
  assert.equal(table.type, 'ul')
  assert.equal(table.children[0].length, 2)
  const code = nodes.find((node) => node && node.props && node.props['data-x-code'])
  assert.equal(code.type, 'blockquote')
  assert.equal(code.children[0].type, 'code')
  assert.equal(code.children[0].children[0], 'const answer = 42')
  const figure = nodes.find((node) => node && node.props && node.props['data-x-image'])
  assert.equal(figure.type, 'figure')
  assert.equal(figure.props['data-x-image'], '1')
  assert.equal(figure.props['data-x-alt'], 'Local')
  assert.equal(figure.children[0].type, 'img')
  assert.match(figure.children[0].props.src, /path=figures%2Fa\.png/)
  assert.equal(figure.children[1].children[0], 'Image 1 · Local')
  assert.equal(nodes.filter((node) => node && node.type === 'h2').length, 1)
  assert.equal(nodes.filter((node) => node && node.type === 'p' && node.props && node.props.style && node.props.style.fontWeight === 700).length, 1)
})

test('wechat preview drops the leading level-1 title heading and keeps the rest of the body', () => {
  const internals = loadBundle().__internals
  const withTitle = internals.parseReviewDocument('# 善假于物：标题\n\nIntro paragraph.\n\n## Section\n\nBody.\n\n# Late heading\n')
  const body = internals.wechatBodyNodes(withTitle.nodes)
  assert.deepEqual(body.map((node) => node.type), ['paragraph', 'heading', 'paragraph', 'heading'])
  assert.ok(body.every((node) => !(node.type === 'heading' && node.level === 1 && node.block.text === '善假于物：标题')))
  assert.equal(body[1].level, 2)
  assert.equal(body[3].block.text, 'Late heading')

  const noTitle = internals.parseReviewDocument('Intro.\n\n## Section\n')
  assert.equal(internals.wechatBodyNodes(noTitle.nodes).length, noTitle.nodes.length)

  const levelTwoFirst = internals.parseReviewDocument('## Section\n\nBody.\n')
  assert.equal(internals.wechatBodyNodes(levelTwoFirst.nodes)[0].type, 'heading')
  assert.equal(internals.wechatBodyNodes(levelTwoFirst.nodes)[0].level, 2)

  assert.deepEqual(internals.wechatBodyNodes([]), [])
  assert.deepEqual(internals.wechatBodyNodes(undefined), [])
})

test('copied rich text embeds project images as data URLs and leaves remote images alone', async () => {
  const internals = loadBundle().__internals
  const asset = '/writing-workbench/api/asset?projectId=p&path='
  assert.equal(internals.isLocalWechatAsset(asset + 'figures%2Fa.gif'), true)
  assert.equal(internals.isLocalWechatAsset('https://example.com/a.png'), false)
  assert.equal(internals.isLocalWechatAsset('/other/asset?x=1'), false)
  assert.equal(internals.isLocalWechatAsset(''), false)

  function fakeImage(src) {
    const attrs = { src: src, loading: 'lazy', referrerpolicy: 'no-referrer' }
    return {
      attrs,
      getAttribute(name) { return Object.prototype.hasOwnProperty.call(attrs, name) ? attrs[name] : null },
      setAttribute(name, value) { attrs[name] = value },
      removeAttribute(name) { delete attrs[name] },
    }
  }
  const localPng = fakeImage(asset + 'figures%2Fa.png')
  const localGif = fakeImage(asset + 'figures%2Fb.gif')
  const remote = fakeImage('https://example.com/remote.png')
  const missing = fakeImage(asset + 'figures%2Fmissing.png')
  const root = { querySelectorAll(tag) { return tag === 'img' ? [localPng, localGif, remote, missing] : [] } }
  const requested = []
  const result = await internals.embedWechatImages(root, async (src) => {
    requested.push(src)
    if (src.includes('missing')) throw new Error('404')
    return src.includes('b.gif') ? 'data:image/gif;base64,R0lGOD' : 'data:image/png;base64,iVBORw0KGgo'
  })
  assert.deepEqual(requested, [asset + 'figures%2Fa.png', asset + 'figures%2Fb.gif', asset + 'figures%2Fmissing.png'])
  assert.deepEqual(result, { images: 4, embedded: 2, failed: 1 })
  assert.equal(localPng.attrs.src, 'data:image/png;base64,iVBORw0KGgo')
  assert.equal(localPng.attrs.loading, undefined)
  assert.equal(localPng.attrs.referrerpolicy, undefined)
  assert.equal(localGif.attrs.src, 'data:image/gif;base64,R0lGOD')
  assert.equal(remote.attrs.src, 'https://example.com/remote.png')
  assert.equal(remote.attrs.loading, 'lazy')
  assert.equal(missing.attrs.src, asset + 'figures%2Fmissing.png')
  assert.deepEqual(await internals.embedWechatImages(null, async () => 'data:image/png;base64,AA'), { images: 0, embedded: 0, failed: 0 })
  assert.deepEqual(await internals.embedWechatImages({}, async () => 'data:image/png;base64,AA'), { images: 0, embedded: 0, failed: 0 })
})

test('WeChat list items carry the same explicit typography as paragraphs', () => {
  const internals = loadBundle().__internals
  assert.equal(internals.WECHAT_LIST_ITEM_STYLE.fontSize, '15px')
  assert.equal(internals.WECHAT_LIST_ITEM_STYLE.fontSize, internals.WECHAT_PARAGRAPH_STYLE.fontSize)
  assert.equal(internals.WECHAT_LIST_ITEM_STYLE.lineHeight, internals.WECHAT_PARAGRAPH_STYLE.lineHeight)
  assert.equal(internals.WECHAT_LIST_ITEM_STYLE.letterSpacing, internals.WECHAT_PARAGRAPH_STYLE.letterSpacing)
  assert.equal(internals.WECHAT_LIST_ITEM_STYLE.color, internals.WECHAT_PARAGRAPH_STYLE.color)
  assert.equal(internals.WECHAT_LIST_STYLE.fontSize, internals.WECHAT_PARAGRAPH_STYLE.fontSize)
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

test('concept-map selection toggles off when the selected item is chosen again', () => {
  const toggleSelectedId = loadBundle().__internals.toggleSelectedId
  assert.equal(toggleSelectedId(null, 'material-1'), 'material-1')
  assert.equal(toggleSelectedId('material-1', 'material-1'), null)
  assert.equal(toggleSelectedId('material-1', 'material-2'), 'material-2')
  assert.equal(toggleSelectedId('material-1', null), null)
  assert.equal(toggleSelectedId('material-1', ''), null)
})

test('library filters combine search, form, status and project scope', () => {
  const exportsObject = loadBundle()
  const filterMaterials = exportsObject.__internals.filterMaterials
  const materials = [
    { id: 'a', title: 'Claim one', form: 'idea', status: 'processed', projectIds: ['p1'], tags: ['writing'], body: 'A claim about rewriting', note: '', locator: '' },
    { id: 'b', title: 'Counterexample', form: 'counterexample', status: 'inbox', projectIds: ['p2'], tags: [], body: 'An exception', note: '', locator: '' },
    { id: 'c', title: 'Data', form: 'data', status: 'used', projectIds: ['p1', 'p2'], tags: ['evidence'], body: '42%', note: '', locator: '' },
  ]
  assert.deepEqual(filterMaterials(materials, {}).map((item) => item.id), ['a', 'b', 'c'])
  assert.deepEqual(filterMaterials(materials, { search: 'REWRITING' }).map((item) => item.id), ['a'])
  assert.deepEqual(filterMaterials(materials, { form: 'data' }).map((item) => item.id), ['c'])
  assert.deepEqual(filterMaterials(materials, { status: 'inbox' }).map((item) => item.id), ['b'])
  assert.deepEqual(filterMaterials(materials, { projectId: 'p1' }).map((item) => item.id), ['a', 'c'])
  assert.deepEqual(filterMaterials(materials, { attentionOnly: true }).map((item) => item.id), ['b'])
  assert.deepEqual(filterMaterials(materials, { form: 'counterexample', projectId: 'p1' }), [])
  assert.deepEqual(exportsObject.__internals.tagsFromText('one, two，three\nfour').slice(0, 4), ['one', 'two', 'three', 'four'])
  const filterStyleCards = exportsObject.__internals.filterStyleCards
  const cards = [
    { id: 's1', title: 'Question opening', dimension: 'structure', projectIds: ['p1'], tags: ['opening'], context: 'Discovery essays', effect: '', excerpt: '', sourceTitle: '', annotation: '', move: '', avoid: '', whenNotToUse: '', beforeText: '', afterText: '' },
    { id: 's2', title: 'Short sentence', dimension: 'sentence', projectIds: ['p2'], tags: [], context: '', effect: '', excerpt: 'Short.', sourceTitle: '', annotation: '', move: '', avoid: '', whenNotToUse: '', beforeText: '', afterText: '' },
  ]
  assert.deepEqual(filterStyleCards(cards, {}).map((item) => item.id), ['s1', 's2'])
  assert.deepEqual(filterStyleCards(cards, { dimension: 'sentence' }).map((item) => item.id), ['s2'])
  assert.deepEqual(filterStyleCards(cards, { projectId: 'p1' }).map((item) => item.id), ['s1'])
  assert.deepEqual(filterStyleCards(cards, { search: 'discovery' }).map((item) => item.id), ['s1'])
})

test('style cards group by dimension in stable order and map unknown dimensions to other', () => {
  const groupStyleCardsByDimension = loadBundle().__internals.groupStyleCardsByDimension
  const cards = [
    { id: 's1', dimension: 'structure' },
    { id: 's2', dimension: 'evidence' },
    { id: 's3', dimension: 'structure' },
    { id: 's4', dimension: 'unknown-dimension' },
    { id: 's5' },
    { id: 's6', dimension: 'other' },
  ]
  const groups = groupStyleCardsByDimension(cards)
  assert.deepEqual(groups.map((group) => group.dimension), ['structure', 'evidence', 'other'])
  assert.deepEqual(groups.map((group) => group.cards.map((card) => card.id)), [['s1', 's3'], ['s2'], ['s4', 's5', 's6']])
  assert.deepEqual(groups.map((group) => group.cards.length), [2, 1, 3])
  assert.deepEqual(groupStyleCardsByDimension([]), [])
  assert.deepEqual(groupStyleCardsByDimension([null, undefined, 'bad']), [])
})

test('voice samples group by register in stable order and map missing/unknown registers to other', () => {
  const groupVoiceSamplesByRegister = loadBundle().__internals.groupVoiceSamplesByRegister
  const samples = [
    { id: 'v1', register: 'explaining' },
    { id: 'v2', register: 'conversational' },
    { id: 'v3', register: 'reflective' },
    { id: 'v4', register: 'unknown-register' },
    { id: 'v5' },
    { id: 'v6', register: 'other' },
  ]
  const groups = groupVoiceSamplesByRegister(samples)
  assert.deepEqual(groups.map((group) => group.register), ['conversational', 'reflective', 'explaining', 'other'])
  assert.deepEqual(groups.map((group) => group.samples.map((sample) => sample.id)), [['v2'], ['v3'], ['v1'], ['v4', 'v5', 'v6']])
  assert.deepEqual(groupVoiceSamplesByRegister([]), [])
  assert.deepEqual(groupVoiceSamplesByRegister([null, 'bad']), [])
})

test('review document parsing renders Markdown as plain text while keeping block offsets', () => {
  const internals = loadBundle().__internals
  const markdown = [
    '# Article **Title**',
    '',
    'First paragraph with **bold** and `inline` and a [link](https://example.test/link).',
    '',
    'Second paragraph.',
    '',
    '> A quoted line.',
    '',
    '- Item one with **bold**',
    '- Item two',
    '',
    '1. First',
    '2. Second',
    '',
    '| Name | Value |',
    '| --- | ---: |',
    '| Alpha | 1 |',
    '| Beta | 2 |',
    '',
    '```js',
    'const x = 1;',
    '```',
    '',
    '![Figure one](figures/one.png)',
    '',
    '[^1]: A **note** with [source](https://example.test/source).',
  ].join('\n')
  const document = internals.parseReviewDocument(markdown)
  const kinds = document.nodes.map((node) => node.type)
  assert.deepEqual(kinds, ['heading', 'paragraph', 'paragraph', 'quote', 'list', 'list', 'table', 'code', 'image', 'paragraph'])
  assert.equal(document.nodes[0].block.text, 'Article Title')
  assert.equal(document.nodes[1].block.text, 'First paragraph with bold and inline and a link.')
  assert.equal(document.nodes[2].block.text, 'Second paragraph.')
  assert.equal(document.nodes[3].block.text, 'A quoted line.')
  assert.deepEqual(document.nodes[4].items.map((item) => item.text), ['Item one with bold', 'Item two'])
  assert.deepEqual(document.nodes[5].items.map((item) => item.text), ['First', 'Second'])
  assert.equal(document.nodes[6].rows.length, 3)
  assert.deepEqual(document.nodes[6].rows[0].cells.map((cell) => cell.text), ['Name', 'Value'])
  assert.deepEqual(document.nodes[6].rows[2].cells.map((cell) => cell.text), ['Beta', '2'])
  assert.equal(document.nodes[6].rows[0].cells[1].align, 'right')
  assert.equal(document.nodes[7].block.text, 'const x = 1;')
  assert.equal(document.nodes[8].alt, 'Figure one')
  assert.equal(document.nodes[8].src, 'figures/one.png')
  assert.equal(document.nodes[9].footnote, true)
  assert.equal(document.nodes[9].block.text, '[^1]: A note with source.')
  const bold = document.nodes[1].block.segments.find((segment) => segment.bold)
  assert.equal(bold.text, 'bold')
  const code = document.nodes[1].block.segments.find((segment) => segment.code)
  assert.equal(code.text, 'inline')
  const link = document.nodes[1].block.segments.find((segment) => segment.href)
  assert.equal(link.text, 'link')
  assert.equal(link.href, 'https://example.test/link')
  for (const block of document.blocks) {
    assert.equal(document.plainText.slice(block.start, block.end), block.text)
    if (block.segments) assert.equal(block.segments.map((segment) => segment.text).join(''), block.text)
  }
  assert.equal(internals.parseReviewDocument('').plainText, '')
})

test('review comment anchors relocate by quote and context and fall back to Markdown-stripped text', () => {
  const internals = loadBundle().__internals
  const document = internals.parseReviewDocument([
    'One. Repeat me.',
    '',
    'Two. Repeat me.',
    '',
    'Third **strong** and [link](https://example.test/x).',
  ].join('\n'))
  const first = internals.locateReviewComment({ target: 'selection', quote: 'Repeat me.' }, document.plainText)
  assert.equal(first.located, true)
  assert.equal(document.plainText.slice(first.start, first.end), 'Repeat me.')
  const second = internals.locateReviewComment({ target: 'selection', quote: 'Repeat me.', prefix: 'Two. ' }, document.plainText)
  assert.equal(second.start, document.plainText.indexOf('Repeat me.', 10))
  const byStart = internals.locateReviewComment({ target: 'selection', quote: 'Repeat me.', start: second.start }, document.plainText)
  assert.equal(byStart.start, second.start)
  const fallback = internals.locateReviewComment({ target: 'selection', quote: '**strong**' }, document.plainText)
  assert.equal(fallback.located, true)
  assert.equal(document.plainText.slice(fallback.start, fallback.end), 'strong')
  const rawLink = internals.locateReviewComment({ target: 'selection', quote: '[link](https://example.test/x)' }, document.plainText)
  assert.equal(rawLink.located, true)
  assert.equal(document.plainText.slice(rawLink.start, rawLink.end), 'link')
  const missing = internals.locateReviewComment({ target: 'selection', quote: 'Not in the article.' }, document.plainText)
  assert.deepEqual(missing, { located: false, start: null, end: null })
  const whole = internals.locateReviewComment({ target: 'article' }, document.plainText)
  assert.deepEqual(whole, { located: true, start: null, end: null })
  const resolved = internals.resolveReviewComments([
    { id: 'c1', target: 'selection', quote: 'Repeat me.', prefix: 'Two. ', status: 'open' },
    { id: 'c2', target: 'selection', quote: 'Missing text.', status: 'open' },
    { id: 'c3', target: 'article', status: 'open' },
  ], document.plainText)
  assert.equal(resolved[0].located, true)
  assert.equal(resolved[1].located, false)
  assert.equal(resolved[2].located, true)
  const targetBlock = document.blocks.find((block) => block.type === 'paragraph' && block.text === 'Two. Repeat me.')
  const ranges = internals.reviewRangesForBlock(targetBlock, resolved)
  assert.equal(ranges.length, 1)
  assert.equal(ranges[0].id, 'c1')
  assert.equal(ranges[0].status, 'open')
  assert.equal(ranges[0].start, targetBlock.text.indexOf('Repeat me.'))
  const resolvedOnly = [{ ...resolved[0], comment: { ...resolved[0].comment, status: 'resolved' } }]
  assert.deepEqual(internals.reviewRangesForBlock(targetBlock, resolvedOnly), [])
  const resolvedRanges = internals.reviewRangesForBlock(targetBlock, resolvedOnly, 'resolved')
  assert.equal(resolvedRanges.length, 1)
  assert.equal(resolvedRanges[0].id, 'c1')
  assert.equal(resolvedRanges[0].status, 'resolved')
  assert.equal(resolvedRanges[0].start, targetBlock.text.indexOf('Repeat me.'))
  assert.deepEqual(internals.reviewRangesForBlock(targetBlock, resolved, 'resolved'), [])
})

test('review comment counts separate open and resolved comments', () => {
  const reviewCommentCounts = loadBundle().__internals.reviewCommentCounts
  assert.deepEqual(reviewCommentCounts([
    { id: 'c1', status: 'open' },
    { id: 'c2', status: 'resolved' },
    { id: 'c3', status: 'open' },
    { id: 'c4', status: 'other' },
    null,
  ]), { open: 2, resolved: 1, total: 3 })
  assert.deepEqual(reviewCommentCounts([]), { open: 0, resolved: 0, total: 0 })
  assert.deepEqual(reviewCommentCounts(undefined), { open: 0, resolved: 0, total: 0 })
})

test('review image URLs use the asset route only for local project images', () => {
  const reviewImageUrl = loadBundle().__internals.reviewImageUrl
  assert.equal(reviewImageUrl('p1', 'figures/one.png'), '/writing-workbench/api/asset?projectId=p1&path=figures%2Fone.png')
  assert.equal(reviewImageUrl('p1', './figures/one.png'), '/writing-workbench/api/asset?projectId=p1&path=figures%2Fone.png')
  assert.equal(reviewImageUrl('p1', 'https://example.test/one.png'), 'https://example.test/one.png')
  assert.equal(reviewImageUrl('p1', '/absolute/one.png'), '')
  assert.equal(reviewImageUrl('p1', '../one.png'), '')
  assert.equal(reviewImageUrl('p1', 'javascript:alert(1)'), '')
  assert.equal(reviewImageUrl('p1', ''), '')
})

test('project sources combine direct pins with pinned material references', () => {
  const sourcesForProject = loadBundle().__internals.sourcesForProject
  const sources = [
    { id: 's1', title: 'Direct', projectIds: ['p1'] },
    { id: 's2', title: 'Referenced', projectIds: [] },
    { id: 's3', title: 'Other project', projectIds: ['p2'] },
    { id: 's4', title: 'Unrelated', projectIds: [] },
  ]
  const materials = [
    { id: 'm1', projectIds: ['p1'], sourceId: 's2' },
    { id: 'm2', projectIds: ['p1'], sourceId: 's1' },
    { id: 'm3', projectIds: ['p2'], sourceId: 's3' },
    { id: 'm4', projectIds: [], sourceId: 's4' },
    { id: 'm5', projectIds: ['p1'], sourceId: 's3' },
  ]
  assert.deepEqual(sourcesForProject(sources, materials, 'p1').map((source) => source.id), ['s1', 's2', 's3'])
  assert.deepEqual(sourcesForProject(sources, materials, 'p2').map((source) => source.id), ['s3'])
  assert.deepEqual(sourcesForProject(sources, [], 'p1').map((source) => source.id), ['s1'])
  assert.deepEqual(sourcesForProject([], materials, 'p1'), [])
  assert.deepEqual(sourcesForProject(sources, materials, 'missing'), [])
})

test('client EN and ZH dictionaries cover the same keys', () => {
  const en = bundleSource.slice(bundleSource.indexOf('const EN = {'), bundleSource.indexOf('const ZH = {'))
  const zh = bundleSource.slice(bundleSource.indexOf('const ZH = {'), bundleSource.indexOf('const CSS = `'))
  const entries = (block) => [...block.matchAll(/^      (?:'([^']+)'|([a-zA-Z0-9_]+)):/gm)].map((m) => m[1] || m[2])
  const enEntries = entries(en)
  const zhEntries = entries(zh)
  const enKeys = new Set(enEntries)
  const zhKeys = new Set(zhEntries)
  assert.equal(enKeys.size, enEntries.length)
  assert.equal(zhKeys.size, zhEntries.length)
  assert.equal(enKeys.size, zhKeys.size)
  assert.deepEqual([...enKeys].filter((key) => !zhKeys.has(key)), [])
  assert.deepEqual([...zhKeys].filter((key) => !enKeys.has(key)), [])
})

test('the concept map groups materials by form, draws only valid links and respects the node limit', () => {
  const exportsObject = loadBundle()
  const layout = exportsObject.__internals.layoutConceptMap
  const materials = [
    { id: 'm1', title: 'Evidence one', form: 'fact', status: 'processed' },
    { id: 'm2', title: 'Counter one', form: 'counterexample', status: 'inbox' },
    { id: 'm3', title: 'Claim one', form: 'idea', status: 'used' },
  ]
  const links = [
    { id: 'l1', fromMaterialId: 'm1', toMaterialId: 'm3', kind: 'supports' },
    { id: 'l2', fromMaterialId: 'm2', toMaterialId: 'm3', kind: 'qualifies' },
    { id: 'l3', fromMaterialId: 'm1', toMaterialId: 'missing', kind: 'related' },
    { id: 'l4', fromMaterialId: 'm1', toMaterialId: 'm1', kind: 'related' },
  ]
  const map = layout(materials, links)
  assert.equal(map.nodes.length, 3)
  assert.equal(map.edges.length, 2)
  assert.equal(map.total, 3)
  assert.equal(map.truncated, false)
  assert.equal(map.nodeW, 112)
  assert.ok(map.width > 1000)
  assert.equal(map.groups.find((group) => group.form === 'fact').count, 1)
  assert.equal(map.groups.find((group) => group.form === 'idea').count, 1)
  assert.ok(map.edges.every((edge) => edge.d.startsWith('M ')))
  const limited = layout(materials, links, { limit: 2 })
  assert.equal(limited.nodes.length, 2)
  assert.equal(limited.truncated, true)
  assert.equal(limited.edges.length, 0)
  assert.equal(exportsObject.__internals.shortLabel('abcdefghij', 5), 'abcd…')
  assert.equal(exportsObject.__internals.safeExternalUrl('https://example.test/a'), 'https://example.test/a')
  assert.equal(exportsObject.__internals.safeExternalUrl('javascript:alert(1)'), '')
  assert.equal(exportsObject.__internals.safeExternalUrl('example.test'), '')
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
