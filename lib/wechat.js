/**
 * WeChat handoff scaffold.
 *
 * The source article is never modified. `prepareWechatPack` creates a first
 * publishable copy with image paths rewritten from the source location to the
 * publish folder, a metadata stub, an image manifest and explicit md.doocs.org
 * handoff notes. Existing article.md and meta.json are preserved; the two
 * generated inventory files are refreshed.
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
    '本地相对路径可用于确认文章结构；md.doocs.org 不能直接读取本地目录，排版前需要上传图片或换成图床 URL。',
    '',
    '## 排版步骤',
    '',
    '1. 打开 https://md.doocs.org/。',
    '2. 通过 File → Import → Markdown 导入 `publish/wechat/article.md`（Local file 或 Web URL），也可以复制粘贴；按你的公众号主题排版。',
    '3. 处理图片：按 `images.json` 上传或替换图片地址；确认没有缺失图片。',
    '4. 在手机宽度预览标题、代码块、表格和图片。',
    '5. 复制到微信公众号编辑器。',
    '6. 按 `meta.json` 填写标题、摘要、作者和封面。',
    '7. 人工预览并发布。工作台不会自动登录或发布。',
    '',
  ].join('\n')
  await writeFile(handoffPath, handoff, 'utf8')

  const moved = await store.setProjectStage({
    projectId,
    stage: 'wechat',
    nextAction: '在 md.doocs.org 排版，核对图片与 meta.json，然后人工发布',
  })
  return {
    state: moved.state,
    project: moved.project,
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
