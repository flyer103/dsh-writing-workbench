import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, mkdir, writeFile, readFile, access } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { WorkbenchStore } from '../lib/store.js'
import { prepareWechatPack, readWechatPack, rewriteImagePaths } from '../lib/wechat.js'

async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-writing-wechat-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const store = new WorkbenchStore(root)
  const { project } = await store.createProject({ title: 'A study' })
  return { store, project, root }
}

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
