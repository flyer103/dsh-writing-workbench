import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { WorkbenchStore } from '../lib/store.js'
import { prepareXArticlesPack } from '../lib/x-articles.js'
import { createXArticleDraft, gifNeedsOptimization } from '../lib/x-api.js'

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d])
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64')

async function fixture(t, article, files = [], options = {}) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-writing-x-api-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const store = new WorkbenchStore(root)
  const { project } = await store.createProject({ title: options.projectTitle || 'Draft project' })
  const dir = store.projectDir(project.id)
  if (files.length > 0) await mkdir(path.join(dir, 'figures'), { recursive: true })
  for (const file of files) {
    if (file.bytes) await writeFile(path.join(dir, 'figures', file.name), file.bytes)
    else await writeFile(path.join(dir, file.name), file.content, 'utf8')
  }
  await writeFile(path.join(dir, 'article.md'), article, 'utf8')
  if (!options.skipPack) {
    await prepareXArticlesPack(store, {
      projectId: project.id,
      title: options.title || 'X Draft Title',
      cover: options.cover || '',
      source: options.source || '',
    })
  }
  if (!options.skipAuth) await writeAuth(root)
  return { root, store, project, projectId: project.id }
}

async function writeAuth(root) {
  await writeFile(path.join(root, 'x-auth.json'), JSON.stringify({
    version: 1,
    consumerKey: 'consumer-key',
    consumerSecret: 'consumer-secret',
    accessToken: 'access-token',
    accessTokenSecret: 'access-secret',
    username: 'alice',
    name: 'Alice',
    userId: '42',
  }, null, 2) + '\n', { mode: 0o600 })
}

function reply(status, payload) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() { return typeof payload === 'string' ? payload : JSON.stringify(payload) },
  }
}

function draftFetch(calls, options = {}) {
  let mediaId = 0
  return async (url, init) => {
    calls.push({ url, method: init.method, init })
    if (url === 'http://x.test/2/media/upload' && init.method === 'POST') {
      mediaId += 1
      return reply(200, { data: { id: 'media-' + mediaId } })
    }
    if (url === 'http://x.test/2/media/upload/initialize') return reply(200, { data: { id: options.gifId || 'gif-media' } })
    if (url.includes('/2/media/upload/') && url.endsWith('/append')) return reply(200, { data: {} })
    if (url.includes('/2/media/upload/') && url.endsWith('/finalize')) {
      return reply(200, { data: { id: options.gifId || 'gif-media', processing_info: options.finalizeProcessing } })
    }
    if (url.startsWith('http://x.test/2/media/upload?')) {
      return reply(200, { data: { processing_info: options.statusProcessing || { state: 'succeeded' } } })
    }
    if (url === 'http://x.test/2/articles/draft') {
      if (options.draftError) return reply(options.draftError.status, options.draftError.payload)
      return reply(201, { data: { id: '9001', title: options.title || 'X Draft Title' } })
    }
    throw new Error('unexpected request: ' + init.method + ' ' + url)
  }
}

function gifHeader(width, height) {
  const buffer = Buffer.alloc(13)
  buffer.write('GIF89a', 0, 'ascii')
  buffer.writeUInt16LE(width, 6)
  buffer.writeUInt16LE(height, 8)
  return buffer
}

test('createXArticleDraft uploads a body image and cover, then creates only a draft', async (t) => {
  const { store, projectId } = await fixture(
    t,
    '# Original\n\nIntro paragraph.\n\n## Section\n\n![Diagram](figures/diagram.png)\n',
    [{ name: 'diagram.png', bytes: PNG }],
    { title: 'X Draft Title', cover: 'figures/diagram.png' },
  )
  const calls = []
  const before = await store.read()
  const result = await createXArticleDraft(store, { projectId }, {
    fetch: draftFetch(calls),
    apiBaseUrl: 'http://x.test',
  })
  assert.deepEqual(result.draft, { id: '9001', title: 'X Draft Title', composeUrl: 'https://x.com/compose/articles' })
  assert.deepEqual(result.media, { images: 1, gifs: 0, optimized: 0, uploaded: 1, cover: true })
  assert.deepEqual(result.warnings, [])
  assert.deepEqual(calls.map((call) => call.url), [
    'http://x.test/2/media/upload',
    'http://x.test/2/media/upload',
    'http://x.test/2/articles/draft',
  ])
  for (const call of calls) {
    assert.match(call.init.headers.authorization, /^OAuth /)
    assert.equal(call.url.includes('/publish'), false)
  }
  const firstUpload = JSON.parse(calls[0].init.body)
  assert.equal(firstUpload.media_category, 'tweet_image')
  assert.equal(Buffer.from(firstUpload.media, 'base64').equals(PNG), true)
  const draftBody = JSON.parse(calls[2].init.body)
  assert.equal(draftBody.title, 'X Draft Title')
  assert.deepEqual(draftBody.cover_media, { media_category: 'tweet_image', media_id: 'media-2' })
  const image = draftBody.content_state.entities.find((entity) => entity.value.type === 'image')
  assert.deepEqual(image.value, {
    type: 'image',
    mutability: 'immutable',
    data: { caption: 'Diagram', media_items: [{ media_category: 'tweet_image', media_id: 'media-1' }] },
  })
  assert.equal(draftBody.content_state.blocks.some((block) => block.type === 'atomic' && block.entity_ranges[0].key === Number(image.key)), true)
  assert.equal((await store.read()).revision, before.revision)
})

test('createXArticleDraft sends GIFs through chunked upload and waits for processing', async (t) => {
  const { store, projectId } = await fixture(t, '# Title\n\n![Animation](figures/demo.gif)\n', [{ name: 'demo.gif', bytes: GIF }])
  const calls = []
  const sleeps = []
  const result = await createXArticleDraft(store, { projectId }, {
    fetch: draftFetch(calls, {
      finalizeProcessing: { state: 'pending', check_after_secs: 1 },
      statusProcessing: { state: 'succeeded' },
    }),
    apiBaseUrl: 'http://x.test',
    chunkSizeBytes: 20,
    sleep: async (ms) => { sleeps.push(ms) },
  })
  assert.equal(result.media.gifs, 1)
  assert.equal(result.media.optimized, 0)
  assert.deepEqual(sleeps, [1000])
  const initialize = calls.find((call) => call.url.endsWith('/2/media/upload/initialize'))
  assert.deepEqual(JSON.parse(initialize.init.body), { media_type: 'image/gif', media_category: 'tweet_gif', total_bytes: GIF.length })
  const segments = calls.filter((call) => call.url.endsWith('/append')).map((call) => JSON.parse(call.init.body))
  assert.deepEqual(segments.map((segment) => segment.segment_index), [0, 1, 2])
  assert.equal(Buffer.concat(segments.map((segment) => Buffer.from(segment.media, 'base64'))).equals(GIF), true)
  const status = calls.find((call) => call.method === 'GET')
  assert.equal(status.url, 'http://x.test/2/media/upload?command=STATUS&media_id=gif-media')
  const draft = JSON.parse(calls.find((call) => call.url.endsWith('/2/articles/draft')).init.body)
  const image = draft.content_state.entities.find((entity) => entity.value.type === 'image')
  assert.deepEqual(image.value.data.media_items, [{ media_category: 'tweet_gif', media_id: 'gif-media' }])
  assert.equal(calls.some((call) => call.url.includes('/publish')), false)
})

test('GIFs outside the X recommendations are prepared before upload and reported', async (t) => {
  const oversizedHeader = gifHeader(1400, 932)
  assert.equal(gifNeedsOptimization({ width: 1400, height: 932, frames: 1, durationMs: 0 }, oversizedHeader.length), true)
  const { store, projectId } = await fixture(t, '# Title\n\n![Animation](figures/large.gif)\n', [{ name: 'large.gif', bytes: oversizedHeader }])
  const calls = []
  const prepared = []
  const result = await createXArticleDraft(store, { projectId }, {
    fetch: draftFetch(calls),
    apiBaseUrl: 'http://x.test',
    prepareGif: async (source, bytes, info, context) => {
      prepared.push({ info, context })
      return { bytes: GIF, info: { width: 1, height: 1, frames: 1, durationMs: 0 } }
    },
  })
  assert.equal(prepared.length, 1)
  assert.equal(prepared[0].info.width, 1400)
  assert.equal(result.media.gifs, 1)
  assert.equal(result.media.optimized, 1)
  assert.equal(calls.some((call) => call.url.includes('/publish')), false)
})

test('createXArticleDraft fails before network access when GIFs need ffmpeg and it is unavailable', async (t) => {
  const { store, projectId } = await fixture(t, '# Title\n\n![Animation](figures/large.gif)\n', [{ name: 'large.gif', bytes: gifHeader(1400, 932) }])
  const calls = []
  await assert.rejects(
    () => createXArticleDraft(store, { projectId }, {
      fetch: draftFetch(calls),
      apiBaseUrl: 'http://x.test',
      resolveFfmpeg: async () => null,
    }),
    (error) => error.code === 'ffmpeg-unavailable',
  )
  assert.equal(calls.length, 0)
})

test('createXArticleDraft refuses missing credentials, archived projects and unsafe media before calling X', async (t) => {
  const missingAuth = await fixture(t, '# Title\n\n![Diagram](figures/diagram.png)\n', [{ name: 'diagram.png', bytes: PNG }], { skipAuth: true })
  let calls = []
  await assert.rejects(
    () => createXArticleDraft(missingAuth.store, { projectId: missingAuth.projectId }, { fetch: draftFetch(calls), apiBaseUrl: 'http://x.test' }),
    (error) => error.code === 'x-not-connected',
  )
  assert.equal(calls.length, 0)

  const archived = await fixture(t, '# Title\n\nBody.\n')
  await archived.store.archiveProject({ projectId: archived.projectId })
  calls = []
  await assert.rejects(
    () => createXArticleDraft(archived.store, { projectId: archived.projectId }, { fetch: draftFetch(calls), apiBaseUrl: 'http://x.test' }),
    (error) => error.code === 'project-archived',
  )
  assert.equal(calls.length, 0)

  const missingImage = await fixture(t, '# Title\n\n![Gone](figures/gone.png)\n')
  calls = []
  await assert.rejects(
    () => createXArticleDraft(missingImage.store, { projectId: missingImage.projectId }, { fetch: draftFetch(calls), apiBaseUrl: 'http://x.test' }),
    (error) => error.code === 'x-image-missing',
  )
  assert.equal(calls.length, 0)

  const remoteImage = await fixture(t, '# Title\n\n![Remote](https://example.com/a.png)\n')
  calls = []
  await assert.rejects(
    () => createXArticleDraft(remoteImage.store, { projectId: remoteImage.projectId }, { fetch: draftFetch(calls), apiBaseUrl: 'http://x.test' }),
    (error) => error.code === 'x-image-unsupported',
  )
  assert.equal(calls.length, 0)

  const tooMany = await fixture(t, '# Title\n\n' + '![Diagram](figures/diagram.png)\n\n'.repeat(9), [{ name: 'diagram.png', bytes: PNG }])
  calls = []
  await assert.rejects(
    () => createXArticleDraft(tooMany.store, { projectId: tooMany.projectId }, { fetch: draftFetch(calls), apiBaseUrl: 'http://x.test' }),
    (error) => error.code === 'x-too-many-images',
  )
  assert.equal(calls.length, 0)
})

test('a remote cover is skipped with a warning while the draft still uploads body images', async (t) => {
  const { store, projectId } = await fixture(
    t,
    '# Title\n\n![Diagram](figures/diagram.png)\n',
    [{ name: 'diagram.png', bytes: PNG }],
    { cover: 'https://example.com/cover.png' },
  )
  const calls = []
  const result = await createXArticleDraft(store, { projectId }, { fetch: draftFetch(calls), apiBaseUrl: 'http://x.test' })
  assert.equal(result.media.cover, false)
  assert.deepEqual(result.warnings.map((warning) => warning.code), ['cover-remote'])
  const draft = JSON.parse(calls.find((call) => call.url.endsWith('/2/articles/draft')).init.body)
  assert.equal('cover_media' in draft, false)
})

test('X API errors are reported with the action and without retrying as publish', async (t) => {
  const { store, projectId } = await fixture(t, '# Title\n\nBody.\n')
  const calls = []
  await assert.rejects(
    () => createXArticleDraft(store, { projectId }, {
      fetch: draftFetch(calls, {
        draftError: {
          status: 403,
          payload: { title: 'Forbidden', detail: 'This app is not allowed to create Articles.' },
        },
      }),
      apiBaseUrl: 'http://x.test',
    }),
    (error) => error.code === 'x-api-failed'
      && /X Article draft creation failed \(HTTP 403\)/.test(error.message)
      && /This app is not allowed to create Articles/.test(error.message)
      && /Read and write/.test(error.message),
  )
  assert.equal(calls.some((call) => call.url.includes('/publish')), false)
})
