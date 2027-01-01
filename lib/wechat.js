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
import { access, mkdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { realpath } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import path from 'node:path'
import { WorkbenchError } from './store.js'
import { auditFile } from './audit.js'

const IMAGE = /!\[([^\]]*)\]\(([^)\n]+)\)/g

const WECHAT_GIF_MAX_BYTES = Math.floor(4.8 * 1024 * 1024)
const WECHAT_GIF_MAX_FRAMES = 300
const WECHAT_GIF_MAX_WIDTH = 1080

export const WECHAT_IMAGE_LIMITS = {
  gifMaxBytes: WECHAT_GIF_MAX_BYTES,
  gifMaxFrames: WECHAT_GIF_MAX_FRAMES,
  gifMaxWidth: WECHAT_GIF_MAX_WIDTH,
}

const GIF_OPTIMIZE_ATTEMPTS = [
  { width: 800, colors: 128, frameCap: 250, fpsCap: 10, dither: 'bayer:bayer_scale=3' },
  { width: 640, colors: 96, frameCap: 220, fpsCap: 10, dither: 'bayer:bayer_scale=5' },
  { width: 560, colors: 64, frameCap: 200, fpsCap: 8, dither: 'bayer:bayer_scale=5' },
]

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

export function readGifInfo(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 13) return null
  const signature = buffer.toString('ascii', 0, 6)
  if (signature !== 'GIF87a' && signature !== 'GIF89a') return null
  const width = buffer.readUInt16LE(6)
  const height = buffer.readUInt16LE(8)
  const packed = buffer[10]
  let offset = 13
  if (packed & 0x80) offset += 3 * Math.pow(2, (packed & 0x07) + 1)
  let frames = 0
  let durationMs = 0
  let pendingDelay = 0
  while (offset < buffer.length) {
    const marker = buffer[offset]
    if (marker === 0x3b) break
    if (marker === 0x21) {
      offset += 1
      if (offset >= buffer.length) break
      const label = buffer[offset]
      offset += 1
      if (label === 0xf9 && offset + 5 < buffer.length && buffer[offset] >= 4) {
        pendingDelay = buffer.readUInt16LE(offset + 2) * 10
      }
      while (offset < buffer.length) {
        const size = buffer[offset]
        offset += 1
        if (size === 0) break
        offset += size
      }
      continue
    }
    if (marker === 0x2c) {
      if (offset + 10 > buffer.length) break
      const imagePacked = buffer[offset + 9]
      offset += 10
      if (imagePacked & 0x80) offset += 3 * Math.pow(2, (imagePacked & 0x07) + 1)
      offset += 1
      while (offset < buffer.length) {
        const size = buffer[offset]
        offset += 1
        if (size === 0) break
        offset += size
      }
      frames += 1
      durationMs += pendingDelay
      pendingDelay = 0
      continue
    }
    break
  }
  return { width: width, height: height, frames: frames, durationMs: durationMs }
}

export function wechatImageIssues(info) {
  if (!info || typeof info !== 'object' || info.isGif !== true) return []
  const issues = []
  if (Number.isFinite(info.bytes) && info.bytes > WECHAT_GIF_MAX_BYTES) issues.push('gif-too-large')
  if (Number.isFinite(info.frames) && info.frames > WECHAT_GIF_MAX_FRAMES) issues.push('gif-too-many-frames')
  if (Number.isFinite(info.width) && info.width > WECHAT_GIF_MAX_WIDTH) issues.push('gif-too-wide')
  return issues
}

export async function localWechatImageInfo(projectDir, packDir, target) {
  const value = String(target || '').trim()
  if (!value || isRemote(value) || value.startsWith('#')) return null
  let decoded = value
  try { decoded = decodeURIComponent(value.replace(/[?#].*$/, '')) } catch { /* use literal */ }
  if (path.isAbsolute(decoded)) return null
  const resolved = path.resolve(packDir, decoded)
  let realProject
  let realFile
  try {
    realProject = await realpath(projectDir)
    realFile = await realpath(resolved)
  } catch (error) {
    if (error && error.code === 'ENOENT') return null
    throw error
  }
  if (realFile !== realProject && !realFile.startsWith(realProject + path.sep)) return null
  const details = await stat(realFile)
  if (!details.isFile()) return null
  const isGif = path.extname(realFile).toLowerCase() === '.gif'
  let gif = null
  if (isGif) {
    try { gif = readGifInfo(await readFile(realFile)) } catch { gif = null }
  }
  return {
    path: resolved,
    realPath: realFile,
    bytes: details.size,
    width: gif ? gif.width : null,
    height: gif ? gif.height : null,
    frames: gif ? gif.frames : null,
    durationMs: gif ? gif.durationMs : null,
    isGif: isGif,
  }
}

export function rewriteImageTargets(markdown, fromDir, replacements) {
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
      const replacement = replacements instanceof Map ? replacements.get(absolute) : replacements[absolute]
      if (!replacement) return full
      let relative = path.relative(fromDir, replacement).split(path.sep).join('/')
      if (!relative.startsWith('.')) relative = './' + relative
      const suffix = raw.trim().slice(target.length)
      return '![' + alt + '](' + relative + suffix + ')'
    })
  })
  return out.join('\n')
}

function execFileAsync(file, args, options) {
  return new Promise(function (resolve, reject) {
    execFile(file, args, options, function (error, stdout, stderr) {
      if (error) {
        error.stdout = String(stdout || '')
        error.stderr = String(stderr || '')
        reject(error)
        return
      }
      resolve({ stdout: String(stdout || ''), stderr: String(stderr || '') })
    })
  })
}

export async function findFfmpeg(preferred) {
  const candidates = []
  if (typeof preferred === 'string' && preferred.trim()) candidates.push(preferred.trim())
  const configured = process.env.WECHAT_FFMPEG
  if (typeof configured === 'string' && configured.trim()) candidates.push(configured.trim())
  candidates.push('ffmpeg', '/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/usr/bin/ffmpeg')
  for (const candidate of candidates) {
    try {
      await execFileAsync(candidate, ['-version'], { timeout: 5000 })
      return candidate
    } catch { /* try next candidate */ }
  }
  return null
}

function wechatGifFilter(info, attempt) {
  const durationSec = Number.isFinite(info.durationMs) && info.durationMs > 0 ? info.durationMs / 1000 : 0
  const fps = durationSec > 1 ? Math.min(attempt.fpsCap, attempt.frameCap / durationSec) : attempt.fpsCap
  const fpsValue = Math.max(1, Math.floor(fps * 10) / 10).toFixed(1)
  const scale = Number.isFinite(info.width) && info.width > attempt.width ? 'scale=' + attempt.width + ':-1:flags=lanczos,' : ''
  return '[0:v]fps=' + fpsValue + ',' + scale + 'split[s0][s1];[s0]palettegen=max_colors=' + attempt.colors + ':stats_mode=diff[p];[s1][p]paletteuse=dither=' + attempt.dither + ':diff_mode=rectangle'
}

async function optimizeGifFile(ffmpeg, source, destination, info) {
  const temporary = destination + '.tmp.gif'
  let lastStats = null
  for (const attempt of GIF_OPTIMIZE_ATTEMPTS) {
    try {
      await execFileAsync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', source, '-filter_complex', wechatGifFilter(info, attempt), '-loop', '0', temporary], { timeout: 180000 })
      const output = await readFile(temporary)
      const parsed = readGifInfo(output)
      const stats = { bytes: output.length, width: parsed ? parsed.width : null, height: parsed ? parsed.height : null, frames: parsed ? parsed.frames : null, isGif: true }
      lastStats = stats
      if (wechatImageIssues(stats).length === 0) {
        await rename(temporary, destination)
        return { ok: true, stats: stats }
      }
    } catch { /* try a smaller attempt */ }
  }
  try { await unlink(temporary) } catch { /* nothing to clean */ }
  return { ok: false, stats: lastStats }
}

export async function optimizeWechatGifs(store, input, options = {}) {
  const projectId = input && input.projectId
  if (typeof projectId !== 'string' || projectId.length === 0) {
    throw new WorkbenchError('invalid-input', 'projectId is required')
  }
  const state = await store.read()
  const project = state.projects.find((item) => item.id === projectId && !item.deletedAt)
  if (!project) throw new WorkbenchError('project-not-found', 'project not found: ' + projectId)
  if (project.archivedAt) throw new WorkbenchError('project-archived', 'project is archived; restore it first: ' + projectId)
  const projectDir = store.projectDir(projectId)
  const packDir = path.join(projectDir, 'publish', 'wechat')
  const articlePath = path.join(packDir, 'article.md')
  let article
  try {
    article = await readFile(articlePath, 'utf8')
  } catch (error) {
    if (error && error.code === 'ENOENT') throw new WorkbenchError('article-not-found', 'publish/wechat/article.md does not exist; prepare the WeChat pack first')
    throw error
  }
  const audit = await auditFile(articlePath)
  const missing = new Set(audit.missingImages.map((image) => image.target))
  const candidates = []
  const seen = new Set()
  for (const image of audit.images) {
    if (seen.has(image.target) || missing.has(image.target)) continue
    seen.add(image.target)
    const info = await localWechatImageInfo(projectDir, packDir, image.target)
    if (!info || !info.isGif) continue
    if (wechatImageIssues(info).length === 0) continue
    candidates.push({ target: image.target, info: info })
  }
  if (candidates.length === 0) {
    return { project: project, pack: null, optimization: { optimized: [] } }
  }
  const resolveFfmpeg = typeof options.resolveFfmpeg === 'function' ? options.resolveFfmpeg : findFfmpeg
  const ffmpeg = await resolveFfmpeg(options.ffmpeg)
  if (!ffmpeg) throw new WorkbenchError('ffmpeg-unavailable', 'ffmpeg is required to optimize GIFs for WeChat; install ffmpeg or compress the GIFs manually')
  const outputDir = path.join(packDir, 'figures')
  await mkdir(outputDir, { recursive: true })
  const replacements = new Map()
  const usedDestinations = new Map()
  const optimized = []
  for (const candidate of candidates) {
    const name = path.basename(candidate.info.realPath)
    let destination = path.join(outputDir, name)
    let counter = 1
    while (usedDestinations.has(destination) && usedDestinations.get(destination) !== candidate.info.path) {
      counter += 1
      const extension = path.extname(name)
      destination = path.join(outputDir, name.slice(0, name.length - extension.length) + '-' + counter + extension)
    }
    usedDestinations.set(destination, candidate.info.path)
    const result = await optimizeGifFile(ffmpeg, candidate.info.realPath, destination, candidate.info)
    if (!result.ok) {
      throw new WorkbenchError('gif-optimize-failed', 'could not compress ' + candidate.target + ' under the WeChat limits; compress it manually and replace the image')
    }
    replacements.set(candidate.info.path, destination)
    optimized.push({
      target: candidate.target,
      output: path.relative(projectDir, destination).split(path.sep).join('/'),
      before: { bytes: candidate.info.bytes, width: candidate.info.width, height: candidate.info.height, frames: candidate.info.frames },
      after: { bytes: result.stats.bytes, width: result.stats.width, height: result.stats.height, frames: result.stats.frames },
    })
  }
  await writeFile(articlePath, rewriteImageTargets(article, packDir, replacements), 'utf8')
  const prepared = await prepareWechatPack(store, { projectId: projectId })
  return { project: prepared.project, pack: prepared.pack, optimization: { optimized: optimized } }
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
    const exists = !missing.has(image.target)
    const info = exists ? await localWechatImageInfo(projectDir, packDir, image.target) : null
    images.push({
      alt: image.alt,
      target: image.target,
      line: image.line,
      resolved,
      exists,
      bytes: info ? info.bytes : null,
      width: info ? info.width : null,
      height: info ? info.height : null,
      frames: info ? info.frames : null,
      isGif: info ? info.isGif : false,
      wechatIssues: info ? wechatImageIssues(info) : [],
    })
  }
  const imagesDocument = {
    generatedAt: now(),
    article: 'publish/wechat/article.md',
    imageCount: images.length,
    missingCount: audit.missingImageCount,
    gifIssueCount: images.filter((image) => image.wechatIssues.length > 0).length,
    wechatLimits: WECHAT_IMAGE_LIMITS,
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
    '公众号动图限制：单张不超过 4.8 MB、最多 300 帧、宽度不超过 1080 像素；超出时粘贴到公众号编辑器不会显示。工作台预览页的「优化 GIF（适配公众号）」会用本机 ffmpeg 在 publish/wechat/figures/ 生成适配版并更新本发布包中的图片引用，不改动源稿和原始 GIF。',
    '',
    '本地相对路径可以在工作台的「微信发布包」预览中查看；点「复制富文本」时本地图片（含 GIF）会内嵌到复制的 HTML 中，粘贴到公众号编辑器后由编辑器上传转存。若某张图片未能内嵌或被编辑器拒绝，按上面的清单在公众号编辑器中手动上传或替换。',
    '',
    '## 排版与发布',
    '',
    '1. 回到 Writing Workbench 的项目页，点「微信发布包」打开本地预览；还没有发布包时会先本地生成。',
    '2. 检查标题、代码块、表格和图片。需要调整时编辑 `publish/wechat/article.md`，回到预览页刷新。',
    '3. 点「复制富文本」（本地图片会内嵌进剪贴板 HTML，含 GIF），粘贴到微信公众号编辑器。',
    '4. 确认粘贴后的图片都在；缺失或被编辑器拒绝的图片按 `images.json` 在公众号编辑器中手动上传或替换。',
    '5. 按 `meta.json` 填写公众号的标题、摘要、作者和封面；预览和复制富文本不包含稿首的一级标题，正文里的其他标题照常保留。',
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
  const projectDir = store.projectDir(projectId)
  const packDir = path.join(projectDir, 'publish', 'wechat')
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
          gifIssueCount: 0,
          wechatLimits: WECHAT_IMAGE_LIMITS,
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
  const images = []
  for (const image of imageRecords) {
    if (!image || typeof image !== 'object' || typeof image.target !== 'string') continue
    const target = textField(image.target)
    const info = await localWechatImageInfo(projectDir, packDir, target)
    images.push({
      alt: textField(image.alt),
      target,
      line: Number.isInteger(image.line) ? image.line : null,
      exists: Boolean(info),
      bytes: info ? info.bytes : null,
      width: info ? info.width : null,
      height: info ? info.height : null,
      frames: info ? info.frames : null,
      isGif: info ? info.isGif : false,
      wechatIssues: info ? wechatImageIssues(info) : [],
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
      gifIssueCount: images.filter((image) => image.wechatIssues.length > 0).length,
      wechatLimits: WECHAT_IMAGE_LIMITS,
      imagesReadable: Boolean(imagesRecord && Array.isArray(imagesRecord.images)),
    },
  }
}
