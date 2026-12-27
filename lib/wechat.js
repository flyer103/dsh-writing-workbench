/**
 * WeChat handoff scaffold.
 *
 * The source article is never modified. `prepareWechatPack` creates a first
 * publishable copy with image paths rewritten from the source location to the
 * publish folder, a metadata stub, an image manifest and handoff notes.
 * Existing article.md and meta.json are preserved; the two generated inventory
 * files are refreshed. The workbench renders and copies the pack locally;
 * md.doocs.org remains an optional online alternative.
 */
import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { WorkbenchError } from './store.js'
import { auditFile } from './audit.js'

const IMAGE = /!\[([^\]]*)\]\(([^)\n]+)\)/g

function now() {
  return new Date().toISOString()
}

function imageTarget(raw) {
  let target = raw.trim()
  if (target.startsWith('<') && target.endsWith('>')) target = target.slice(1, -1).trim()
  const space = target.search(/\s/)
  if (space >= 0) target = target.slice(0, space)
  return target
}

function isRemote(target) {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(target)
}

/**
 * Rewrite local Markdown image paths from one directory to another.
 * Remote URLs and image syntax inside fenced code are left untouched.
 */
export function rewriteImagePaths(markdown, fromDir, toDir) {
  if (typeof markdown !== 'string') throw new WorkbenchError('invalid-input', 'markdown must be a string')
  const lines = markdown.split('\n')
  let inFence = null
  const out = lines.map(function (line) {
    const trimmed = line.trim()
    if (inFence !== null) {
      if (trimmed.startsWith(inFence)) inFence = null
      return line
    }
    if (trimmed.startsWith('```') || trimmed.startsWith('~~~')) {
      inFence = trimmed.slice(0, 3)
      return line
    }
    return line.replace(IMAGE, function (full, alt, raw) {
      const target = imageTarget(raw)
      if (!target || isRemote(target) || target.startsWith('#')) return full
      let decoded = target
      try { decoded = decodeURIComponent(target.replace(/[?#].*$/, '')) } catch { /* use literal */ }
      const absolute = path.resolve(fromDir, decoded)
      let relative = path.relative(toDir, absolute).split(path.sep).join('/')
      if (!relative.startsWith('.')) relative = './' + relative
      const suffix = raw.trim().slice(target.length)
      return '![' + alt + '](' + relative + suffix + ')'
    })
  })
  return out.join('\n')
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

/**
 * Prepare `publish/wechat/` for one project. Returns a small report; the
 * caller can turn it into a tool result or an HTTP response.
 */
export async function prepareWechatPack(store, input) {
  const projectId = input && input.projectId
  if (typeof projectId !== 'string' || projectId.length === 0) {
    throw new WorkbenchError('invalid-input', 'projectId is required')
  }
  const state = await store.read()
  const project = state.projects.find((item) => item.id === projectId && !item.deletedAt)
  if (!project) throw new WorkbenchError('project-not-found', 'project not found: ' + projectId)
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

  const packDir = path.join(projectDir, 'publish', 'wechat')
  await mkdir(packDir, { recursive: true })

  const articlePath = path.join(packDir, 'article.md')
  const metaPath = path.join(packDir, 'meta.json')
  const imagesPath = path.join(packDir, 'images.json')
  const handoffPath = path.join(packDir, 'handoff.md')
  const articleExists = await exists(articlePath)
  const metaExists = await exists(metaPath)

  if (!articleExists) {
    const rewritten = rewriteImagePaths(source, path.dirname(sourcePath), packDir)
    await writeFile(articlePath, rewritten, 'utf8')
  }

  const meta = {
    title: typeof input.title === 'string' && input.title.trim() ? input.title.trim() : project.title,
    digest: typeof input.digest === 'string' ? input.digest.trim() : '',
    author: typeof input.author === 'string' ? input.author.trim() : '',
    cover: typeof input.cover === 'string' ? input.cover.trim() : '',
    source: typeof input.source === 'string' ? input.source.trim() : '',
  }
  if (!metaExists) await writeFile(metaPath, JSON.stringify(meta, null, 2) + '\n', 'utf8')

  const audit = await auditFile(articlePath)
  const missing = new Set(audit.missingImages.map((image) => image.target))
  const images = []
  for (const image of audit.images) {
    const resolved = imageResolved(image.target, packDir)
    images.push({
      alt: image.alt,
      target: image.target,
      line: image.line,
      resolved,
      exists: !missing.has(image.target),
    })
  }
  const imagesDocument = {
    generatedAt: now(),
    article: 'publish/wechat/article.md',
    imageCount: images.length,
    missingCount: audit.missingImageCount,
    images,
  }
  await writeFile(imagesPath, JSON.stringify(imagesDocument, null, 2) + '\n', 'utf8')

  const listing = images.length === 0
    ? '这篇文章没有图片。'
    : images.map((image, index) => `${index + 1}. ${image.target}${image.exists ? '' : '（缺失）'}`).join('\n')
  const handoff = [
    '# 微信公众号发布交接',
    '',
    `生成时间：${now()}`,
    '',
    `源稿：${path.relative(projectDir, sourcePath).split(path.sep).join('/')}（未改动）`,
    '微信适配稿：publish/wechat/article.md',
    '元信息：publish/wechat/meta.json',
    '图片清单：publish/wechat/images.json',
    '',
    '## 图片',
    '',
    listing,
    '',
    '本地相对路径可以在工作台的「微信发布包」预览中查看；复制到公众号编辑器后，本地图片不会随文本一起上传，需要按上面的清单在公众号编辑器中上传或替换为可访问的图片地址。',
    '',
    '## 排版与发布',
    '',
    '1. 回到 Writing Workbench 的项目页，点「微信发布包」打开本地预览；还没有发布包时会先本地生成。',
    '2. 检查标题、代码块、表格和图片。需要调整时编辑 `publish/wechat/article.md`，回到预览页刷新。',
    '3. 点「复制富文本」，粘贴到微信公众号编辑器。',
    '4. 按 `images.json` 在公众号编辑器中上传或替换本地图片；确认没有缺失图片。',
    '5. 按 `meta.json` 填写公众号的标题、摘要、作者和封面。',
    '6. 在手机上预览，人工发布。工作台不会自动登录或发布。',
    '',
    '可选：仍然可以把 `publish/wechat/article.md` 导入 https://md.doocs.org/ 在线排版（需要公网访问，并单独上传本地图片）。',
    '',
  ].join('\n')
  await writeFile(handoffPath, handoff, 'utf8')

  const prepared = project.stage === 'done'
    ? { state, project }
    : await store.setProjectStage({
        projectId,
        stage: 'wechat',
        nextAction: '在工作台打开微信发布包预览，检查并复制到公众号编辑器，按图片清单上传本地图片后人工发布',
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

/**
 * Read the generated WeChat pack for the workbench preview. Only display-safe
 * fields are returned; absolute image paths stay in images.json on disk.
 */
export async function readWechatPack(store, input) {
  const projectId = input && input.projectId
  if (typeof projectId !== 'string' || projectId.length === 0) {
    throw new WorkbenchError('invalid-input', 'projectId is required')
  }
  const state = await store.read()
  const project = state.projects.find((item) => item.id === projectId && !item.deletedAt)
  if (!project) throw new WorkbenchError('project-not-found', 'project not found: ' + projectId)
  const packDir = path.join(store.projectDir(projectId), 'publish', 'wechat')
  const articlePath = path.join(packDir, 'article.md')
  const metaPath = path.join(packDir, 'meta.json')
  const imagesPath = path.join(packDir, 'images.json')
  const fallbackMeta = { title: project.title, digest: '', author: '', cover: '', source: '' }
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
    digest: textField(metaRecord && metaRecord.digest),
    author: textField(metaRecord && metaRecord.author),
    cover: textField(metaRecord && metaRecord.cover),
    source: textField(metaRecord && metaRecord.source),
  }
  const imagesRecord = await readJsonRecord(imagesPath)
  const imageRecords = imagesRecord && Array.isArray(imagesRecord.images) ? imagesRecord.images : []
  const images = imageRecords
    .filter((image) => image && typeof image === 'object' && typeof image.target === 'string')
    .map((image) => ({
      alt: textField(image.alt),
      target: textField(image.target),
      line: Number.isInteger(image.line) ? image.line : null,
      exists: image.exists === true,
    }))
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
