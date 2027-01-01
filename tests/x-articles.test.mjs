import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, mkdir, writeFile, readFile, access } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { WorkbenchStore } from '../lib/store.js'
import { prepareXArticlesPack, readXArticlesPack } from '../lib/x-articles.js'

async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-writing-x-articles-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const store = new WorkbenchStore(root)
  const { project } = await store.createProject({ title: 'A study' })
  return { store, project, root }
}

test('prepareXArticlesPack creates an X Articles pack without touching the source', async (t) => {
  const { store, project } = await fixture(t)
  const projectDir = store.projectDir(project.id)
  await mkdir(path.join(projectDir, 'figures'), { recursive: true })
  await writeFile(path.join(projectDir, 'figures', 'a.png'), 'image placeholder', 'utf8')
  const source = '# Article\n\n![a](figures/a.png)\n\n![missing](figures/missing.png)\n'
  await writeFile(path.join(projectDir, 'article.md'), source, 'utf8')

  const result = await prepareXArticlesPack(store, {
    projectId: project.id,
    title: 'X title',
    cover: 'figures/cover.png',
    source: 'https://example.com/article',
  })
  assert.equal(result.project.stage, 'x-articles')
  assert.equal(result.pack.articleCreated, true)
  assert.equal(result.pack.metaCreated, true)
  assert.equal(result.pack.imageCount, 2)
  assert.equal(result.pack.missingImageCount, 1)
  assert.deepEqual(result.pack.missingImages, ['../../figures/missing.png'])
  const packDir = path.join(projectDir, 'publish', 'x-articles')

  assert.equal(await readFile(path.join(projectDir, 'article.md'), 'utf8'), source)
  assert.match(await readFile(path.join(packDir, 'article.md'), 'utf8'), /!\[a\]\(\.\.\/\.\.\/figures\/a\.png\)/)
  const meta = JSON.parse(await readFile(path.join(packDir, 'meta.json'), 'utf8'))
  assert.deepEqual(meta, { title: 'X title', cover: 'figures/cover.png', source: 'https://example.com/article' })
  const images = JSON.parse(await readFile(path.join(packDir, 'images.json'), 'utf8'))
  assert.equal(images.article, 'publish/x-articles/article.md')
  assert.equal(images.imageCount, 2)
  assert.equal(images.missingCount, 1)
  assert.equal(images.images.some((image) => image.exists === false), true)
  const handoff = await readFile(path.join(packDir, 'handoff.md'), 'utf8')
  assert.match(handoff, /x\.com\/compose\/articles/)
  assert.match(handoff, /X Articles 发布包/)
  assert.match(handoff, /占位符/)
  assert.match(handoff, /Insert/)

  const preview = await readXArticlesPack(store, { projectId: project.id })
  assert.equal(preview.document.available, true)
  assert.match(preview.document.article, /!\[a\]\(\.\.\/\.\.\/figures\/a\.png\)/)
  assert.deepEqual(preview.document.meta, { title: 'X title', cover: 'figures/cover.png', source: 'https://example.com/article' })
  assert.equal(preview.document.metaReadable, true)
  assert.equal(preview.document.imagesReadable, true)
  assert.equal(preview.document.imageCount, 2)
  assert.equal(preview.document.missingCount, 1)
  assert.equal('resolved' in preview.document.images[0], false)
})

test('prepareXArticlesPack preserves an adapted article, metadata and a Done stage', async (t) => {
  const { store, project } = await fixture(t)
  const projectDir = store.projectDir(project.id)
  await writeFile(path.join(projectDir, 'article.md'), '# source\n\nBody.\n', 'utf8')
  const first = await prepareXArticlesPack(store, { projectId: project.id, title: 'initial' })
  const packDir = path.join(projectDir, 'publish', 'x-articles')
  await writeFile(path.join(packDir, 'article.md'), '# adapted by user\n', 'utf8')
  await writeFile(path.join(packDir, 'meta.json'), '{"title":"edited","cover":"c.png","source":"s"}\n', 'utf8')

  const second = await prepareXArticlesPack(store, { projectId: project.id, title: 'would be ignored' })
  assert.equal(first.pack.articleCreated, true)
  assert.equal(second.pack.articleCreated, false)
  assert.equal(second.pack.metaCreated, false)
  assert.equal(await readFile(path.join(packDir, 'article.md'), 'utf8'), '# adapted by user\n')
  assert.equal(await readFile(path.join(packDir, 'meta.json'), 'utf8'), '{"title":"edited","cover":"c.png","source":"s"}\n')
  assert.equal(second.project.stage, 'x-articles')

  await store.setProjectStage({ projectId: project.id, stage: 'done' })
  const before = await store.read()
  const third = await prepareXArticlesPack(store, { projectId: project.id })
  assert.equal(third.project.stage, 'done')
  assert.equal((await store.read()).revision, before.revision)
})

test('readXArticlesPack handles missing and malformed packs and permits archived reads', async (t) => {
  const { store, project } = await fixture(t)
  const projectDir = store.projectDir(project.id)
  const missing = await readXArticlesPack(store, { projectId: project.id })
  assert.equal(missing.document.available, false)
  assert.deepEqual(missing.document.meta, { title: 'A study', cover: '', source: '' })
  assert.deepEqual(missing.document.images, [])

  await writeFile(path.join(projectDir, 'article.md'), '# Article\n\nBody.\n', 'utf8')
  await prepareXArticlesPack(store, { projectId: project.id })
  const packDir = path.join(projectDir, 'publish', 'x-articles')
  await writeFile(path.join(packDir, 'meta.json'), 'not json', 'utf8')
  await writeFile(path.join(packDir, 'images.json'), '{bad', 'utf8')
  const broken = await readXArticlesPack(store, { projectId: project.id })
  assert.equal(broken.document.available, true)
  assert.equal(broken.document.metaReadable, false)
  assert.deepEqual(broken.document.meta, { title: 'A study', cover: '', source: '' })
  assert.equal(broken.document.imagesReadable, false)
  assert.equal(broken.document.imageCount, 0)
  await store.archiveProject({ projectId: project.id })
  const archived = await readXArticlesPack(store, { projectId: project.id })
  assert.equal(archived.document.available, true)
  assert.match(archived.document.article, /Body\./)
  await assert.rejects(() => readXArticlesPack(store, {}), (error) => error.code === 'invalid-input')
  await assert.rejects(() => readXArticlesPack(store, { projectId: 'missing' }), (error) => error.code === 'project-not-found')
})

test('prepareXArticlesPack rejects missing article, archived and deleted projects', async (t) => {
  const { store, project } = await fixture(t)
  await assert.rejects(
    () => prepareXArticlesPack(store, { projectId: project.id }),
    (error) => error.code === 'article-not-found',
  )
  await assert.rejects(
    () => prepareXArticlesPack(store, {}),
    (error) => error.code === 'invalid-input',
  )
  const projectDir = store.projectDir(project.id)
  await writeFile(path.join(projectDir, 'article.md'), '# Article\n', 'utf8')
  await store.archiveProject({ projectId: project.id })
  await assert.rejects(
    () => prepareXArticlesPack(store, { projectId: project.id }),
    (error) => error.code === 'project-archived',
  )
  await assert.rejects(() => access(path.join(projectDir, 'publish', 'x-articles')), (error) => error.code === 'ENOENT')
  await store.deleteProject({ projectId: project.id })
  await assert.rejects(
    () => prepareXArticlesPack(store, { projectId: project.id }),
    (error) => error.code === 'project-not-found',
  )
})
