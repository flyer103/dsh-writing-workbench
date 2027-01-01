/**
 * X Articles publish pack.
 *
 * The pack is a local handoff for the X Articles composer: the source article
 * is never modified and nothing is published automatically. X Articles is
 * edited and published in X's own interface; this pack keeps the adapted
 * Markdown, metadata and image inventory together under publish/x-articles/.
 */
import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { WorkbenchError } from './store.js'
import { auditFile } from './audit.js'
import { rewriteImagePaths } from './wechat.js'

function now() {
  return new Date().toISOString()
}

async function exists(file) {
  try {
    await access(file)
    return true
  } catch (error) {
    if (error && error.code === 'ENOENT') return false
    throw error
  }
}

function imageResolved(target, packDir) {
  let decoded = target
  try { decoded = decodeURIComponent(target.replace(/[?#].*$/, '')) } catch { /* use literal */ }
  return path.resolve(packDir, decoded)
}

async function readJsonRecord(file) {
  let raw
  try {
    raw = await readFile(file, 'utf8')
  } catch (error) {
    if (error && error.code === 'ENOENT') return null
    throw error
  }
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

function textField(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function projectFor(store, state, projectId) {
  if (typeof projectId !== 'string' || projectId.length === 0) {
    throw new WorkbenchError('invalid-input', 'projectId is required')
  }
  const project = state.projects.find((item) => item.id === projectId && !item.deletedAt)
  if (!project) throw new WorkbenchError('project-not-found', 'project not found: ' + projectId)
  return project
}

/**
 * Prepare `publish/x-articles/` for one project. Existing adapted article and
 * metadata are preserved; generated inventories and handoff notes are
 * refreshed. The source article is never changed.
 */
export async function prepareXArticlesPack(store, input) {
  const projectId = input && input.projectId
  const state = await store.read()
  const project = projectFor(store, state, projectId)
  if (project.archivedAt) throw new WorkbenchError('project-archived', 'project is archived; restore it first: ' + projectId)

  const projectDir = store.projectDir(projectId)
  const sourcePath = path.join(projectDir, 'article.md')
  let source
  try {
    source = await readFile(sourcePath, 'utf8')
  } catch (error) {
    if (error && error.code === 'ENOENT') throw new WorkbenchError('article-not-found', 'article.md does not exist; write the source article first')
    throw error
  }

  const packDir = path.join(projectDir, 'publish', 'x-articles')
  await mkdir(packDir, { recursive: true })
  const articlePath = path.join(packDir, 'article.md')
  const metaPath = path.join(packDir, 'meta.json')
  const imagesPath = path.join(packDir, 'images.json')
  const handoffPath = path.join(packDir, 'handoff.md')
  const articleExists = await exists(articlePath)
  const metaExists = await exists(metaPath)

  if (!articleExists) {
    await writeFile(articlePath, rewriteImagePaths(source, path.dirname(sourcePath), packDir), 'utf8')
  }

  const meta = {
    title: textField(input && input.title) || project.title,
    cover: textField(input && input.cover),
    source: textField(input && input.source),
  }
  if (!metaExists) await writeFile(metaPath, JSON.stringify(meta, null, 2) + '\n', 'utf8')

  const audit = await auditFile(articlePath)
  const missing = new Set(audit.missingImages.map((image) => image.target))
  const images = audit.images.map((image) => {
    const remote = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(image.target)
    return {
      alt: image.alt,
      target: image.target,
      line: image.line,
      resolved: remote ? image.target : imageResolved(image.target, packDir),
      exists: remote || !missing.has(image.target),
    }
  })
  const imagesDocument = {
    generatedAt: now(),
    article: 'publish/x-articles/article.md',
    imageCount: images.length,
    missingCount: audit.missingImageCount,
    images,
  }
  await writeFile(imagesPath, JSON.stringify(imagesDocument, null, 2) + '\n', 'utf8')

  const listing = images.length === 0
    ? '这篇文章没有图片。'
    : images.map((image, index) => `${index + 1}. ${image.target}${image.exists ? '' : '（缺失）'}`).join('\n')
  const cover = meta.cover || '（未配置封面）'
  const handoff = [
    '# X Articles 发布交接',
    '',
    `生成时间：${now()}`,
    '',
    `源稿：${path.relative(projectDir, sourcePath).split(path.sep).join('/')}（未改动）`,
    'X Articles 适配稿：publish/x-articles/article.md',
    '元信息：publish/x-articles/meta.json',
    '图片清单：publish/x-articles/images.json',
    '',
    '## 元信息',
    '',
    `标题：${meta.title}`,
    `封面：${cover}`,
    `原文链接：${meta.source || '（未配置）'}`,
    '',
    '## 图片',
    '',
    listing,
    '',
    '## 发布步骤',
    '',
    '1. 打开 X Articles（https://x.com/compose/articles）并新建文章。',
    '2. 在 X 标题栏填写 `meta.json` 的标题；封面图在 X 编辑器的独立封面入口上传 `meta.cover`。',
    '3. 可选：回到 Writing Workbench 的「X Articles 发布包」预览，连接 X 后点「创建 X 草稿」。工作台会上传正文图片和 GIF（超出 X 建议值的 GIF 用本机 ffmpeg 生成临时合规副本），并调用 X Articles API 创建私有草稿；不会自动发布。X API 凭证只保存在工作台根目录的 `x-auth.json`。',
    '4. 如果不使用 API：在预览中检查后点「复制给 X」，把正文粘贴到 X 编辑器。复制稿会省略稿首一级标题；二级和三级标题保留，四级及更深标题降为加粗段落；表格转为列表；代码块转为引用文本；正文图片转为 `[Image N]` 占位符。需要原生标题、代码块或表格时，用 X 编辑器的 Insert 菜单补充或转换。',
    '5. 手动复制时，按 `images.json` 的顺序，把本地图片逐张上传到 X 编辑器中对应的图片占位符处，然后删除占位符。公网图片也建议在 X 中确认是否已显示。',
    '6. 分割线在粘贴后可能被 X 丢弃，如缺失请用 Insert → Divider 补上。',
    '7. 在桌面端和手机端预览，确认标题、封面、图片、表格和代码块后，人工发布。工作台不会自动发布。',
    '',
    '可选：如果使用第三方 Markdown 导入工具，可以直接导入 `publish/x-articles/article.md`；不同工具的代码块、表格和图片支持程度不同，导入后仍需人工检查。',
    '',
  ].join('\n')
  await writeFile(handoffPath, handoff, 'utf8')

  const prepared = project.stage === 'done'
    ? { state, project }
    : await store.setProjectStage({
        projectId,
        stage: 'x-articles',
        nextAction: '在工作台打开 X Articles 发布包预览，复制正文到 X Articles 编辑器，补充标题/封面和图片后人工发布',
      })
  return {
    state: prepared.state,
    project: prepared.project,
    pack: {
      directory: packDir,
      article: articlePath,
      meta: metaPath,
      images: imagesPath,
      handoff: handoffPath,
      articleCreated: !articleExists,
      metaCreated: !metaExists,
      imageCount: images.length,
      missingImageCount: audit.missingImageCount,
      missingImages: audit.missingImages.map((image) => image.target),
    },
  }
}

/**
 * Read the generated X Articles pack for the workbench preview. Only
 * display-safe fields are returned; absolute image paths stay on disk.
 */
export async function readXArticlesPack(store, input) {
  const projectId = input && input.projectId
  const state = await store.read()
  const project = projectFor(store, state, projectId)
  const projectDir = store.projectDir(projectId)
  const packDir = path.join(projectDir, 'publish', 'x-articles')
  const articlePath = path.join(packDir, 'article.md')
  const metaPath = path.join(packDir, 'meta.json')
  const imagesPath = path.join(packDir, 'images.json')
  const fallbackMeta = { title: project.title, cover: '', source: '' }
  let article
  try {
    article = await readFile(articlePath, 'utf8')
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      return {
        document: {
          projectId,
          available: false,
          article: '',
          meta: fallbackMeta,
          metaReadable: false,
          images: [],
          imageCount: 0,
          missingCount: 0,
          imagesReadable: false,
        },
      }
    }
    throw error
  }
  const metaRecord = await readJsonRecord(metaPath)
  const meta = {
    title: textField(metaRecord && metaRecord.title) || project.title,
    cover: textField(metaRecord && metaRecord.cover),
    source: textField(metaRecord && metaRecord.source),
  }
  const imagesRecord = await readJsonRecord(imagesPath)
  const imageRecords = imagesRecord && Array.isArray(imagesRecord.images) ? imagesRecord.images : []
  const images = []
  for (const image of imageRecords) {
    if (!image || typeof image !== 'object' || typeof image.target !== 'string') continue
    const target = textField(image.target)
    const remote = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(target)
    let fileExists = remote
    if (!remote) {
      const resolved = imageResolved(target, packDir)
      const relative = path.relative(projectDir, resolved)
      const safe = relative.length > 0 && !relative.startsWith('..') && !path.isAbsolute(relative)
      fileExists = safe ? await exists(resolved) : false
    }
    images.push({
      alt: textField(image.alt),
      target,
      line: Number.isInteger(image.line) ? image.line : null,
      exists: fileExists,
    })
  }
  return {
    document: {
      projectId,
      available: true,
      article,
      meta,
      metaReadable: Boolean(metaRecord),
      images,
      imageCount: images.length,
      missingCount: images.filter((image) => !image.exists).length,
      imagesReadable: Boolean(imagesRecord && Array.isArray(imagesRecord.images)),
    },
  }
}
