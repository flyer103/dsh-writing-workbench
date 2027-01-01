import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, mkdir, writeFile, readFile, access, chmod } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { WorkbenchStore } from '../lib/store.js'
import { prepareWechatPack, readWechatPack, rewriteImagePaths, readGifInfo, wechatImageIssues, rewriteImageTargets, localWechatImageInfo, optimizeWechatGifs, WECHAT_IMAGE_LIMITS } from '../lib/wechat.js'

function buildGif({ width = 1, height = 1, frames = 1, delayCs = 10 } = {}) {
  const chunks = [Buffer.from('GIF89a', 'ascii')]
  const descriptor = Buffer.alloc(7)
  descriptor.writeUInt16LE(width, 0)
  descriptor.writeUInt16LE(height, 2)
  chunks.push(descriptor)
  for (let frame = 0; frame < frames; frame++) {
    chunks.push(Buffer.from([0x21, 0xf9, 0x04, 0x00, delayCs & 0xff, (delayCs >> 8) & 0xff, 0x00, 0x00]))
    const image = Buffer.alloc(10)
    image[0] = 0x2c
    image.writeUInt16LE(width, 5)
    image.writeUInt16LE(height, 7)
    chunks.push(image)
    chunks.push(Buffer.from([0x02, 0x02, 0x4c, 0x01, 0x00]))
  }
  chunks.push(Buffer.from([0x3b]))
  return Buffer.concat(chunks)
}

async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-writing-wechat-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const store = new WorkbenchStore(root)
  const { project } = await store.createProject({ title: 'A study' })
  return { store, project, root }
}

test('readGifInfo parses dimensions, frame count and duration from GIF bytes', () => {
  const info = readGifInfo(buildGif({ width: 1400, height: 932, frames: 301, delayCs: 12 }))
  assert.deepEqual(info, { width: 1400, height: 932, frames: 301, durationMs: 301 * 120 })
  assert.equal(readGifInfo(Buffer.from('not a gif')), null)
  assert.equal(readGifInfo(null), null)
})

test('wechatImageIssues flags GIFs over the WeChat paste limits and ignores other images', () => {
  const base = { isGif: true, bytes: 1000, width: 800, height: 500, frames: 100 }
  assert.deepEqual(wechatImageIssues(base), [])
  assert.deepEqual(wechatImageIssues({ ...base, isGif: false, bytes: 99999999, frames: 9999, width: 9000 }), [])
  assert.deepEqual(wechatImageIssues({ ...base, bytes: WECHAT_IMAGE_LIMITS.gifMaxBytes + 1 }), ['gif-too-large'])
  assert.deepEqual(wechatImageIssues({ ...base, frames: WECHAT_IMAGE_LIMITS.gifMaxFrames + 1 }), ['gif-too-many-frames'])
  assert.deepEqual(wechatImageIssues({ ...base, width: WECHAT_IMAGE_LIMITS.gifMaxWidth + 1 }), ['gif-too-wide'])
  assert.deepEqual(wechatImageIssues(null), [])
})

test('rewriteImageTargets redirects local images outside code fences only', () => {
  const from = '/work/project/publish/wechat'
  const source = [
    '# heading',
    '![gif](../../figures/a.gif)',
    '![png](../../figures/b.png)',
    '![remote](https://example.com/a.gif)',
    '```md',
    '![code](../../figures/a.gif)',
    '```',
  ].join('\n')
  const replacements = new Map([['/work/project/figures/a.gif', '/work/project/publish/wechat/figures/a.gif']])
  const result = rewriteImageTargets(source, from, replacements)
  assert.match(result, /!\[gif\]\(\.\/figures\/a\.gif\)/)
  assert.match(result, /!\[png\]\(\.\.\/\.\.\/figures\/b\.png\)/)
  assert.match(result, /!\[remote\]\(https:\/\/example\.com\/a\.gif\)/)
  assert.match(result, /!\[code\]\(\.\.\/\.\.\/figures\/a\.gif\)/)
  assert.equal(rewriteImageTargets('![a](../../figures/a.gif)', from, { '/work/project/figures/a.gif': '/work/project/publish/wechat/figures/a.gif' }), '![a](./figures/a.gif)')
})

test('localWechatImageInfo rejects missing, remote and escaping targets', async (t) => {
  const { store, project } = await fixture(t)
  const projectDir = store.projectDir(project.id)
  const packDir = path.join(projectDir, 'publish', 'wechat')
  await mkdir(path.join(projectDir, 'figures'), { recursive: true })
  await writeFile(path.join(projectDir, 'figures', 'a.gif'), buildGif({ width: 640, height: 480, frames: 3, delayCs: 5 }))
  const info = await localWechatImageInfo(projectDir, packDir, '../../figures/a.gif')
  assert.equal(info.isGif, true)
  assert.equal(info.width, 640)
  assert.equal(info.height, 480)
  assert.equal(info.frames, 3)
  assert.equal(info.durationMs, 150)
  assert.equal(await localWechatImageInfo(projectDir, packDir, '../../figures/missing.gif'), null)
  assert.equal(await localWechatImageInfo(projectDir, packDir, 'https://example.com/a.gif'), null)
  assert.equal(await localWechatImageInfo(projectDir, packDir, '../../../../../../etc/passwd'), null)
})

test('prepareWechatPack records GIF issues and optimizeWechatGifs rewrites pack paths without touching sources', async (t) => {
  const { store, project, root } = await fixture(t)
  const projectDir = store.projectDir(project.id)
  const figuresDir = path.join(projectDir, 'figures')
  await mkdir(figuresDir, { recursive: true })
  const bigGif = buildGif({ width: 1400, height: 932, frames: 301, delayCs: 10 })
  await writeFile(path.join(figuresDir, 'big.gif'), bigGif)
  const source = '# Article\n\n![big](figures/big.gif)\n'
  await writeFile(path.join(projectDir, 'article.md'), source, 'utf8')
  await prepareWechatPack(store, { projectId: project.id })
  const packDir = path.join(projectDir, 'publish', 'wechat')
  const images = JSON.parse(await readFile(path.join(packDir, 'images.json'), 'utf8'))
  assert.equal(images.gifIssueCount, 1)
  assert.deepEqual(images.images[0].wechatIssues, ['gif-too-many-frames', 'gif-too-wide'])
  assert.equal(images.images[0].frames, 301)
  const before = await readWechatPack(store, { projectId: project.id })
  assert.equal(before.document.gifIssueCount, 1)
  assert.deepEqual(before.document.images[0].wechatIssues, ['gif-too-many-frames', 'gif-too-wide'])

  const compliantGif = buildGif({ width: 1, height: 1, frames: 2, delayCs: 10 }).toString('base64')
  const fakeFfmpeg = path.join(root, 'fake-ffmpeg')
  await writeFile(fakeFfmpeg, [
    '#!/usr/bin/env node',
    "const fs = require('node:fs')",
    "const args = process.argv.slice(2)",
    "if (args.includes('-version')) { console.log('fake ffmpeg'); process.exit(0) }",
    "fs.writeFileSync(args[args.length - 1], Buffer.from('" + compliantGif + "', 'base64'))",
  ].join('\n') + '\n', 'utf8')
  await chmod(fakeFfmpeg, 0o755)
  const result = await optimizeWechatGifs(store, { projectId: project.id }, { resolveFfmpeg: async () => fakeFfmpeg })
  assert.equal(result.optimization.optimized.length, 1)
  assert.equal(result.optimization.optimized[0].target, '../../figures/big.gif')
  assert.equal(result.optimization.optimized[0].output, 'publish/wechat/figures/big.gif')
  assert.equal(result.optimization.optimized[0].after.frames, 2)
  const packArticle = await readFile(path.join(packDir, 'article.md'), 'utf8')
  assert.match(packArticle, /!\[big\]\(\.\/figures\/big\.gif\)/)
  assert.equal(await readFile(path.join(projectDir, 'article.md'), 'utf8'), source)
  assert.equal((await readFile(path.join(figuresDir, 'big.gif'))).equals(bigGif), true)
  const refreshed = await readWechatPack(store, { projectId: project.id })
  assert.equal(refreshed.document.gifIssueCount, 0)
  assert.equal(refreshed.document.images[0].target, './figures/big.gif')
  assert.deepEqual(refreshed.document.images[0].wechatIssues, [])
  const again = await optimizeWechatGifs(store, { projectId: project.id }, { resolveFfmpeg: async () => { throw new Error('should not run ffmpeg') } })
  assert.deepEqual(again.optimization.optimized, [])
})

test('optimizeWechatGifs reports a missing ffmpeg and rejects archived projects before writing', async (t) => {
  const { store, project } = await fixture(t)
  const projectDir = store.projectDir(project.id)
  const figuresDir = path.join(projectDir, 'figures')
  await mkdir(figuresDir, { recursive: true })
  await writeFile(path.join(figuresDir, 'big.gif'), buildGif({ width: 1400, height: 932, frames: 301 }))
  await writeFile(path.join(projectDir, 'article.md'), '# Article\n\n![big](figures/big.gif)\n', 'utf8')
  const packDir = path.join(projectDir, 'publish', 'wechat')
  await prepareWechatPack(store, { projectId: project.id })
  const original = await readFile(path.join(packDir, 'article.md'), 'utf8')
  await assert.rejects(
    () => optimizeWechatGifs(store, { projectId: project.id }, { resolveFfmpeg: async () => null }),
    (error) => error.code === 'ffmpeg-unavailable',
  )
  assert.equal(await readFile(path.join(packDir, 'article.md'), 'utf8'), original)
  await store.archiveProject({ projectId: project.id })
  await assert.rejects(
    () => optimizeWechatGifs(store, { projectId: project.id }, { resolveFfmpeg: async () => '/bin/false' }),
    (error) => error.code === 'project-archived',
  )
  assert.equal(await readFile(path.join(packDir, 'article.md'), 'utf8'), original)
})
test('rewriteImagePaths only changes local images outside code fences', () => {
  const source = [
    '# heading',
    '![local](figures/a.png)',
    '![remote](https://example.com/a.png)',
    '```md',
    '![code](figures/code.png)',
    '```',
  ].join('\n')
  const result = rewriteImagePaths(source, '/work/project', '/work/project/publish/wechat')
  assert.match(result, /!\[local\]\(\.\.\/\.\.\/figures\/a\.png\)/)
  assert.match(result, /!\[remote\]\(https:\/\/example\.com\/a\.png\)/)
  assert.match(result, /!\[code\]\(figures\/code\.png\)/)
})

test('prepareWechatPack creates a safe handoff pack without touching source', async (t) => {
  const { store, project } = await fixture(t)
  const projectDir = store.projectDir(project.id)
  await mkdir(path.join(projectDir, 'figures'), { recursive: true })
  await writeFile(path.join(projectDir, 'figures', 'a.png'), 'image placeholder', 'utf8')
  const source = '# Article\n\n![a](figures/a.png)\n\n![missing](figures/missing.png)\n'
  await writeFile(path.join(projectDir, 'article.md'), source, 'utf8')

  const result = await prepareWechatPack(store, {
    projectId: project.id,
    title: '公众号标题',
    digest: '摘要',
    author: '作者',
    cover: 'figures/cover.png',
    source: 'https://example.com/article',
  })
  assert.equal(result.project.stage, 'wechat')
  assert.equal(result.pack.articleCreated, true)
  assert.equal(result.pack.metaCreated, true)
  assert.equal(result.pack.imageCount, 2)
  assert.equal(result.pack.missingImageCount, 1)
  assert.deepEqual(result.pack.missingImages, ['../../figures/missing.png'])
  const packDir = path.join(projectDir, 'publish', 'wechat')

  assert.equal(await readFile(path.join(projectDir, 'article.md'), 'utf8'), source)
  assert.match(await readFile(path.join(packDir, 'article.md'), 'utf8'), /!\[a\]\(\.\.\/\.\.\/figures\/a\.png\)/)
  const meta = JSON.parse(await readFile(path.join(packDir, 'meta.json'), 'utf8'))
  assert.equal(meta.title, '公众号标题')
  assert.equal(meta.digest, '摘要')
  assert.equal(meta.author, '作者')
  assert.equal(meta.cover, 'figures/cover.png')
  assert.equal(meta.source, 'https://example.com/article')
  const images = JSON.parse(await readFile(path.join(packDir, 'images.json'), 'utf8'))
  assert.equal(images.imageCount, 2)
  assert.equal(images.missingCount, 1)
  assert.equal(images.images.some((image) => image.exists === false), true)
  const handoff = await readFile(path.join(packDir, 'handoff.md'), 'utf8')
  assert.match(handoff, /md\.doocs\.org/)
  assert.match(handoff, /缺失/)
  assert.match(handoff, /微信发布包/)
  assert.match(handoff, /复制富文本/)
  const preview = await readWechatPack(store, { projectId: project.id })
  assert.equal(preview.document.available, true)
  assert.match(preview.document.article, /!\[a\]\(\.\.\/\.\.\/figures\/a\.png\)/)
  assert.equal(preview.document.meta.title, '公众号标题')
  assert.equal(preview.document.meta.digest, '摘要')
  assert.equal(preview.document.meta.author, '作者')
  assert.equal(preview.document.meta.cover, 'figures/cover.png')
  assert.equal(preview.document.meta.source, 'https://example.com/article')
  assert.equal(preview.document.metaReadable, true)
  assert.equal(preview.document.imagesReadable, true)
  assert.equal(preview.document.imageCount, 2)
  assert.equal(preview.document.missingCount, 1)
  assert.equal(preview.document.images.some((image) => image.exists === false), true)
  assert.equal('resolved' in preview.document.images[0], false)
})

test('prepareWechatPack preserves an existing adapted article and meta on refresh', async (t) => {
  const { store, project } = await fixture(t)
  const projectDir = store.projectDir(project.id)
  await writeFile(path.join(projectDir, 'article.md'), 'source\n\n![x](figures/x.png)\n', 'utf8')
  const first = await prepareWechatPack(store, { projectId: project.id, title: 'initial' })
  const packDir = path.join(projectDir, 'publish', 'wechat')
  await writeFile(path.join(packDir, 'article.md'), '# adapted by user\n', 'utf8')
  await writeFile(path.join(packDir, 'meta.json'), '{"title":"edited"}\n', 'utf8')

  const second = await prepareWechatPack(store, { projectId: project.id, title: 'would be ignored' })
  assert.equal(first.pack.articleCreated, true)
  assert.equal(second.pack.articleCreated, false)
  assert.equal(second.pack.metaCreated, false)
  assert.equal(await readFile(path.join(packDir, 'article.md'), 'utf8'), '# adapted by user\n')
  assert.equal(await readFile(path.join(packDir, 'meta.json'), 'utf8'), '{"title":"edited"}\n')
  assert.equal(second.project.stage, 'wechat')
})

test('prepareWechatPack fails when article.md is missing', async (t) => {
  const { store, project } = await fixture(t)
  await assert.rejects(
    () => prepareWechatPack(store, { projectId: project.id }),
    (error) => error.code === 'article-not-found',
  )
  await assert.rejects(
    () => prepareWechatPack(store, {}),
    (error) => error.code === 'invalid-input',
  )
})

test('readWechatPack reports a missing pack, hides absolute image paths and preserves Done on refresh', async (t) => {
  const { store, project } = await fixture(t)
  const projectDir = store.projectDir(project.id)
  const missing = await readWechatPack(store, { projectId: project.id })
  assert.equal(missing.document.available, false)
  assert.equal(missing.document.meta.title, 'A study')
  assert.deepEqual(missing.document.images, [])

  await writeFile(path.join(projectDir, 'article.md'), '# Article\n\nBody.\n', 'utf8')
  const first = await prepareWechatPack(store, { projectId: project.id })
  assert.equal(first.project.stage, 'wechat')
  await store.setProjectStage({ projectId: project.id, stage: 'done' })
  const before = await store.read()
  const refreshed = await prepareWechatPack(store, { projectId: project.id })
  assert.equal(refreshed.project.stage, 'done')
  assert.equal((await store.read()).revision, before.revision)

  const packDir = path.join(projectDir, 'publish', 'wechat')
  await writeFile(path.join(packDir, 'meta.json'), 'not json', 'utf8')
  await writeFile(path.join(packDir, 'images.json'), '{bad', 'utf8')
  const broken = await readWechatPack(store, { projectId: project.id })
  assert.equal(broken.document.available, true)
  assert.equal(broken.document.metaReadable, false)
  assert.equal(broken.document.meta.title, 'A study')
  assert.equal(broken.document.imagesReadable, false)
  assert.equal(broken.document.imageCount, 0)
  await store.archiveProject({ projectId: project.id })
  const archived = await readWechatPack(store, { projectId: project.id })
  assert.equal(archived.document.available, true)
  assert.match(archived.document.article, /Body\./)
  await assert.rejects(() => readWechatPack(store, {}), (error) => error.code === 'invalid-input')
  await assert.rejects(() => readWechatPack(store, { projectId: 'missing' }), (error) => error.code === 'project-not-found')
})

test('prepareWechatPack rejects archived and deleted projects before writing files', async (t) => {
  const { store, project } = await fixture(t)
  const projectDir = store.projectDir(project.id)
  await writeFile(path.join(projectDir, 'article.md'), '# Article\n', 'utf8')
  await store.archiveProject({ projectId: project.id })
  await assert.rejects(
    () => prepareWechatPack(store, { projectId: project.id }),
    (error) => error.code === 'project-archived',
  )
  await assert.rejects(() => access(path.join(projectDir, 'publish')), (error) => error.code === 'ENOENT')
  await store.deleteProject({ projectId: project.id })
  await assert.rejects(
    () => prepareWechatPack(store, { projectId: project.id }),
    (error) => error.code === 'project-not-found',
  )
})
