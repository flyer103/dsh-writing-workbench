/**
 * X Articles draft creation.
 *
 * This module only creates drafts. It uploads body media, optionally a cover,
 * compiles the pack into X's DraftJS content_state and calls
 * POST /2/articles/draft. It never calls the publish endpoint and never
 * modifies workbench state or source files.
 */
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, realpath, rm, stat } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { WorkbenchError } from './store.js'
import { readXArticlesPack } from './x-articles.js'
import { findFfmpeg, readGifInfo } from './wechat.js'
import { parseXArticleMarkdown, compileXArticleContentState } from './x-markdown.js'
import { X_API_BASE, oauth1Header, readXCredentials, rfc3986 } from './x-oauth.js'

const X_GIF_MAX_BYTES = 15 * 1024 * 1024
const X_GIF_MAX_WIDTH = 1280
const X_GIF_MAX_HEIGHT = 1080
const X_GIF_MAX_FRAMES = 350
const X_GIF_MAX_PIXELS = 300 * 1000 * 1000
const X_IMAGE_MAX_BYTES = 5 * 1024 * 1024
const X_ARTICLE_MAX_IMAGES = 8
const X_MEDIA_CHUNK_BYTES = 4 * 1024 * 1024
const X_MEDIA_POLL_TIMEOUT_MS = 5 * 60 * 1000

const MIME_BY_EXTENSION = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
}

const X_GIF_ATTEMPTS = [
  { width: 1280, height: 1080, colors: 256, frameCap: 350, fpsCap: 30, dither: 'sierra2_4a' },
  { width: 1200, height: 1012, colors: 192, frameCap: 350, fpsCap: 24, dither: 'bayer:bayer_scale=3' },
  { width: 1080, height: 1080, colors: 128, frameCap: 320, fpsCap: 20, dither: 'bayer:bayer_scale=5' },
]

function invalid(message) {
  return new WorkbenchError('invalid-input', message)
}

function projectFor(state, projectId) {
  if (typeof projectId !== 'string' || projectId.length === 0) throw invalid('projectId is required')
  const project = state.projects.find((item) => item.id === projectId && !item.deletedAt)
  if (!project) throw new WorkbenchError('project-not-found', 'project not found: ' + projectId)
  return project
}

function isRemoteTarget(target) {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(target)
}

function decodedTarget(raw) {
  let target = raw.trim()
  if (target.startsWith('<') && target.endsWith('>')) target = target.slice(1, -1).trim()
  const space = target.search(/\s/)
  if (space >= 0) target = target.slice(0, space)
  try { target = decodeURIComponent(target.replace(/[?#].*$/, '')) } catch { target = target.replace(/[?#].*$/, '') }
  return target
}

function imageMime(bytes, extension) {
  const expected = MIME_BY_EXTENSION[extension]
  if (!expected) return ''
  const buffer = Buffer.from(bytes)
  if (expected === 'image/png') return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? expected : ''
  if (expected === 'image/jpeg') return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff ? expected : ''
  if (expected === 'image/webp') return buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP' ? expected : ''
  if (expected === 'image/gif') return buffer.length >= 6 && /^GIF(?:87a|89a)$/.test(buffer.toString('ascii', 0, 6)) ? expected : ''
  return ''
}

function mediaLimitMessage(media) {
  if (media.mimeType === 'image/gif') return 'GIF images may be at most 15 MB and must fit within 1280x1080, 350 frames and 300 million pixels'
  return 'PNG, JPEG and WebP images may be at most 5 MB each'
}

export function gifNeedsOptimization(info, bytes) {
  if (!info || typeof info !== 'object') return true
  const size = typeof bytes === 'number' ? bytes : (bytes ? bytes.length : 0)
  if (size > X_GIF_MAX_BYTES) return true
  if (Number.isFinite(info.width) && info.width > X_GIF_MAX_WIDTH) return true
  if (Number.isFinite(info.height) && info.height > X_GIF_MAX_HEIGHT) return true
  if (Number.isFinite(info.frames) && info.frames > X_GIF_MAX_FRAMES) return true
  if (Number.isFinite(info.width) && Number.isFinite(info.height) && Number.isFinite(info.frames)
    && info.width * info.height * info.frames > X_GIF_MAX_PIXELS) return true
  return false
}

function gifFilter(info, attempt) {
  const width = Number.isFinite(info.width) && info.width > 0 ? info.width : attempt.width
  const height = Number.isFinite(info.height) && info.height > 0 ? info.height : attempt.height
  const scale = Math.min(1, attempt.width / width, attempt.height / height)
  const targetWidth = Math.max(2, Math.floor((width * scale) / 2) * 2)
  const targetHeight = Math.max(2, Math.floor((height * scale) / 2) * 2)
  const durationSec = Number.isFinite(info.durationMs) && info.durationMs > 0 ? info.durationMs / 1000 : 0
  const fps = durationSec > 0 ? Math.min(attempt.fpsCap, attempt.frameCap / durationSec) : attempt.fpsCap
  const fpsValue = Math.max(1, Math.floor(fps * 10) / 10).toFixed(1)
  const scaleFilter = scale < 1 ? 'scale=' + targetWidth + ':' + targetHeight + ':flags=lanczos,' : ''
  return '[0:v]fps=' + fpsValue + ',' + scaleFilter + 'split[s0][s1];[s0]palettegen=max_colors=' + attempt.colors + ':stats_mode=diff[p];[s1][p]paletteuse=dither=' + attempt.dither + ':diff_mode=rectangle'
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

function safeProcessDetail(error) {
  const raw = String((error && error.stderr) || (error && error.message) || '')
  const text = raw.replace(/\s+/g, ' ').trim()
  return text.length > 160 ? text.slice(0, 159) + '…' : text
}

async function prepareGifWithFfmpeg(media, options) {
  let lastError = ''
  for (let index = 0; index < X_GIF_ATTEMPTS.length; index += 1) {
    const attempt = X_GIF_ATTEMPTS[index]
    const temporary = path.join(options.tempDir, 'gif-' + media.index + '-' + index + '.gif')
    try {
      await execFileAsync(options.ffmpeg, [
        '-hide_banner', '-loglevel', 'error', '-y',
        '-i', media.realPath,
        '-filter_complex', gifFilter(media.gifInfo, attempt),
        '-loop', '0',
        temporary,
      ], { timeout: 240000 })
      const bytes = await readFile(temporary)
      const info = readGifInfo(bytes)
      if (info && !gifNeedsOptimization(info, bytes.length)) return { bytes, info, optimized: true }
      lastError = 'the optimized GIF still exceeds X limits'
    } catch (error) {
      lastError = safeProcessDetail(error)
    }
  }
  throw new WorkbenchError('gif-optimize-failed', 'could not resize or compress ' + media.target + ' under the X GIF limits; compress it manually and replace the image' + (lastError ? ' (' + lastError + ')' : ''))
}

function safeErrorText(text, limit = 400) {
  const value = String(text || '').replace(/\s+/g, ' ').trim()
  return value.length > limit ? value.slice(0, limit - 1) + '…' : value
}

function apiError(status, payload, context) {
  const body = payload && typeof payload === 'object' ? payload : {}
  const details = []
  if (typeof body.title === 'string' && body.title.trim()) details.push(body.title.trim())
  if (typeof body.detail === 'string' && body.detail.trim()) details.push(body.detail.trim())
  if (typeof body.error === 'string' && body.error.trim()) details.push(body.error.trim())
  if (Array.isArray(body.errors)) {
    for (const item of body.errors) {
      if (item && typeof item === 'object') {
        const detail = item.detail || item.message || item.title
        if (typeof detail === 'string' && detail.trim()) details.push(detail.trim())
      }
    }
  }
  let message = context + ' failed (HTTP ' + status + ')' + (details.length > 0 ? ': ' + safeErrorText(details.join(' ')) : '')
  if (status === 401 || status === 403) message += (/[.!?]$/.test(message) ? ' ' : '. ') + 'Reconnect X and check that the app has Read and write permissions and API access to Articles.'
  return new WorkbenchError('x-api-failed', message)
}

async function xApiRequest(credentials, method, requestPath, options = {}) {
  const baseUrl = String(options.apiBaseUrl || X_API_BASE).replace(/\/+$/, '')
  const query = Array.isArray(options.query) ? options.query : []
  const fetchImpl = options.fetchImpl || globalThis.fetch
  if (typeof fetchImpl !== 'function') throw new WorkbenchError('x-api-unavailable', 'This Node.js runtime does not provide fetch')
  const authorization = oauth1Header({
    method,
    baseUrl,
    path: requestPath,
    query,
    consumerKey: credentials.consumerKey,
    consumerSecret: credentials.consumerSecret,
    token: credentials.accessToken,
    tokenSecret: credentials.accessTokenSecret,
  })
  const search = query.map(([key, value]) => rfc3986(key) + '=' + rfc3986(value)).join('&')
  const headers = { authorization, accept: 'application/json' }
  const init = {
    method,
    headers,
    signal: AbortSignal.timeout(options.timeoutMs || 60000),
  }
  if (options.body !== undefined) {
    headers['content-type'] = 'application/json'
    init.body = JSON.stringify(options.body)
  }
  let response
  try {
    response = await fetchImpl(baseUrl + requestPath + (search.length > 0 ? '?' + search : ''), init)
  } catch (error) {
    if (error && error.name === 'TimeoutError') throw new WorkbenchError('x-network-error', 'X did not respond in time while ' + (options.context || 'calling the X API') + '. Try again.')
    throw new WorkbenchError('x-network-error', 'Could not reach X while ' + (options.context || 'calling the X API') + '. Check your network connection and try again.')
  }
  let text = ''
  try { text = await response.text() } catch { text = '' }
  let payload = null
  try { payload = text ? JSON.parse(text) : null } catch { payload = null }
  if (!response.ok) throw apiError(response.status, payload, options.context || 'X API request')
  return payload && typeof payload === 'object' ? payload : {}
}

function processingError(processing) {
  if (!processing || !processing.error) return ''
  if (typeof processing.error === 'string') return processing.error
  if (typeof processing.error === 'object') return safeErrorText(processing.error.message || processing.error.code || JSON.stringify(processing.error))
  return ''
}

async function waitForMedia(credentials, mediaId, processing, options) {
  const settings = options.settings || {}
  const sleep = typeof options.sleep === 'function' ? options.sleep : (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  const maxWaitMs = Number.isFinite(options.pollTimeoutMs) ? options.pollTimeoutMs : X_MEDIA_POLL_TIMEOUT_MS
  const started = Date.now()
  let current = processing
  while (current && current.state && current.state !== 'succeeded') {
    if (current.state === 'failed') {
      const detail = processingError(current)
      throw new WorkbenchError('x-media-failed', 'X could not process the GIF' + (detail ? ': ' + detail : ''))
    }
    if (Date.now() - started > maxWaitMs) {
      throw new WorkbenchError('x-media-timeout', 'X is still processing the GIF after several minutes. Try again later or replace the GIF with a shorter one.')
    }
    const checkAfter = Number(current.check_after_secs)
    const seconds = Number.isFinite(checkAfter) ? Math.max(1, Math.min(30, checkAfter)) : 2
    await sleep(seconds * 1000)
    const status = await xApiRequest(credentials, 'GET', '/2/media/upload', {
      query: [['command', 'STATUS'], ['media_id', mediaId]],
      apiBaseUrl: settings.apiBaseUrl,
      fetchImpl: settings.fetchImpl,
      timeoutMs: 30000,
      context: 'X media status check',
    })
    const data = status.data && typeof status.data === 'object' ? status.data : {}
    current = data.processing_info
  }
}

/**
 * Upload one image or GIF to X. GIFs use the chunked tweet_gif flow so X can
 * process them asynchronously; static images use the single-step endpoint.
 */
export async function uploadXMedia(credentials, bytes, media, options = {}) {
  const buffer = Buffer.from(bytes)
  const category = media && media.mediaCategory === 'tweet_gif' ? 'tweet_gif' : 'tweet_image'
  const settings = options.settings || {}
  if (category === 'tweet_image') {
    const payload = await xApiRequest(credentials, 'POST', '/2/media/upload', {
      body: { media: buffer.toString('base64'), media_category: 'tweet_image' },
      apiBaseUrl: settings.apiBaseUrl,
      fetchImpl: settings.fetchImpl,
      timeoutMs: 120000,
      context: 'X image upload',
    })
    const data = payload.data && typeof payload.data === 'object' ? payload.data : {}
    if (!data.id) throw new WorkbenchError('x-api-failed', 'X did not return a media id for the image')
    return { mediaId: String(data.id), mediaCategory: 'tweet_image' }
  }
  const initialized = await xApiRequest(credentials, 'POST', '/2/media/upload/initialize', {
    body: { media_type: 'image/gif', media_category: 'tweet_gif', total_bytes: buffer.length },
    apiBaseUrl: settings.apiBaseUrl,
    fetchImpl: settings.fetchImpl,
    timeoutMs: 60000,
    context: 'X GIF upload initialization',
  })
  const initData = initialized.data && typeof initialized.data === 'object' ? initialized.data : {}
  const mediaId = initData.id ? String(initData.id) : ''
  if (!mediaId) throw new WorkbenchError('x-api-failed', 'X did not return a media id for the GIF')
  const chunkSize = Number.isFinite(options.chunkSizeBytes) && options.chunkSizeBytes > 0 ? Math.floor(options.chunkSizeBytes) : X_MEDIA_CHUNK_BYTES
  let segmentIndex = 0
  for (let offset = 0; offset < buffer.length; offset += chunkSize) {
    const segment = buffer.subarray(offset, Math.min(buffer.length, offset + chunkSize))
    await xApiRequest(credentials, 'POST', '/2/media/upload/' + encodeURIComponent(mediaId) + '/append', {
      body: { media: segment.toString('base64'), segment_index: segmentIndex },
      apiBaseUrl: settings.apiBaseUrl,
      fetchImpl: settings.fetchImpl,
      timeoutMs: 180000,
      context: 'X GIF upload segment ' + segmentIndex,
    })
    segmentIndex += 1
  }
  const finalized = await xApiRequest(credentials, 'POST', '/2/media/upload/' + encodeURIComponent(mediaId) + '/finalize', {
    apiBaseUrl: settings.apiBaseUrl,
    fetchImpl: settings.fetchImpl,
    timeoutMs: 60000,
    context: 'X GIF upload finalization',
  })
  const finalData = finalized.data && typeof finalized.data === 'object' ? finalized.data : {}
  const processing = finalData.processing_info || initData.processing_info
  if (processing) {
    await waitForMedia(credentials, mediaId, processing, {
      settings,
      sleep: options.sleep,
      pollTimeoutMs: options.pollTimeoutMs,
    })
  }
  return { mediaId, mediaCategory: 'tweet_gif' }
}

async function realProjectDir(store, projectId) {
  try {
    return await realpath(store.projectDir(projectId))
  } catch (error) {
    if (error && error.code === 'ENOENT') throw new WorkbenchError('project-not-found', 'project folder not found')
    throw error
  }
}

async function readLocalAsset(projectDir, packDir, target, label) {
  if (isRemoteTarget(target)) {
    throw new WorkbenchError('x-image-unsupported', label + ' is a remote or embedded URL; save it inside the project and use a relative path')
  }
  const decoded = decodedTarget(target)
  if (!decoded || path.isAbsolute(decoded) || /^[A-Za-z]:[\\/]/.test(decoded)) {
    throw new WorkbenchError('x-image-unsupported', label + ' must be a project-relative file path')
  }
  let realFile
  try {
    realFile = await realpath(path.resolve(packDir, decoded))
  } catch (error) {
    if (error && error.code === 'ENOENT') throw new WorkbenchError('x-image-missing', label + ' was not found in the project')
    throw error
  }
  if (realFile !== projectDir && !realFile.startsWith(projectDir + path.sep)) {
    throw new WorkbenchError('x-image-unsupported', label + ' resolves outside the project folder')
  }
  const info = await stat(realFile)
  if (!info.isFile()) throw new WorkbenchError('x-image-unsupported', label + ' is not a file')
  const extension = path.extname(realFile).toLowerCase()
  const bytes = await readFile(realFile)
  const mimeType = imageMime(bytes, extension)
  if (!mimeType) throw new WorkbenchError('x-image-unsupported', label + ' is not a supported PNG, JPEG, WebP or GIF image')
  return { realPath: realFile, bytes, mimeType, extension }
}

async function coverFor(projectDir, packDir, cover, settings) {
  const warnings = []
  if (!cover) return { cover: null, warnings }
  if (isRemoteTarget(cover)) {
    warnings.push({ code: 'cover-remote', message: 'The cover is a remote URL and was not uploaded; use a local cover file to include it.' })
    return { cover: null, warnings }
  }
  const decoded = decodedTarget(cover)
  const candidates = []
  if (decoded && !path.isAbsolute(decoded) && !/^[A-Za-z]:[\\/]/.test(decoded)) {
    candidates.push(path.resolve(packDir, decoded), path.resolve(projectDir, decoded))
  }
  let file = null
  for (const candidate of candidates) {
    try {
      const real = await realpath(candidate)
      if (real === projectDir || real.startsWith(projectDir + path.sep)) {
        const info = await stat(real)
        if (info.isFile()) {
          file = real
          break
        }
      }
    } catch (error) {
      if (!error || error.code !== 'ENOENT') throw error
    }
  }
  if (!file) {
    warnings.push({ code: 'cover-missing', message: 'The cover file was not found in the project and was not uploaded.' })
    return { cover: null, warnings }
  }
  const extension = path.extname(file).toLowerCase()
  if (extension === '.gif') {
    warnings.push({ code: 'cover-gif', message: 'GIF covers were not uploaded; use a static PNG, JPEG or WebP cover.' })
    return { cover: null, warnings }
  }
  if (!['.png', '.jpg', '.jpeg', '.webp'].includes(extension)) {
    warnings.push({ code: 'cover-unsupported', message: 'The cover format is not supported; use PNG, JPEG or WebP.' })
    return { cover: null, warnings }
  }
  const bytes = await readFile(file)
  const mimeType = imageMime(bytes, extension)
  if (!mimeType) {
    warnings.push({ code: 'cover-unsupported', message: 'The cover is not a valid PNG, JPEG or WebP image.' })
    return { cover: null, warnings }
  }
  if (bytes.length > X_IMAGE_MAX_BYTES) {
    warnings.push({ code: 'cover-too-large', message: 'The cover is larger than 5 MB and was not uploaded.' })
    return { cover: null, warnings }
  }
  return { cover: { file, bytes, mimeType }, warnings }
}

/**
 * Upload body media and create a draft X Article. Publishing is intentionally
 * absent; the user reviews and publishes the draft in X.
 */
export async function createXArticleDraft(store, input, options = {}) {
  const projectId = input && input.projectId
  const state = await store.read()
  const project = projectFor(state, projectId)
  if (project.archivedAt) throw new WorkbenchError('project-archived', 'project is archived; restore it first: ' + projectId)
  const preview = await readXArticlesPack(store, { projectId })
  if (!preview.document.available) {
    throw new WorkbenchError('x-pack-not-found', 'the X Articles pack does not exist; generate and review it before creating a draft')
  }
  const parsed = parseXArticleMarkdown(preview.document.article)
  if (parsed.images.length > X_ARTICLE_MAX_IMAGES) {
    throw new WorkbenchError('x-too-many-images', 'X Articles accepts at most 8 inline images per article; this pack has ' + parsed.images.length)
  }
  compileXArticleContentState(parsed, parsed.images.map((image, index) => ({
    mediaId: 'preflight-' + index,
    mediaCategory: /\.gif(?:[?#]|$)/i.test(image.target) ? 'tweet_gif' : 'tweet_image',
  })))
  const title = String(preview.document.meta.title || project.title || '').trim()
  if (!title) throw new WorkbenchError('invalid-input', 'the X Article title is empty; set meta.json title before creating a draft')
  const credentials = await readXCredentials(store.root)
  if (!credentials) throw new WorkbenchError('x-not-connected', 'connect your X account in the X Articles preview before creating a draft')
  const settings = {
    apiBaseUrl: options.apiBaseUrl,
    fetchImpl: options.fetch,
  }
  const projectDir = await realProjectDir(store, projectId)
  const packDir = path.join(store.projectDir(projectId), 'publish', 'x-articles')

  const prepared = []
  for (let index = 0; index < parsed.images.length; index += 1) {
    const image = parsed.images[index]
    const asset = await readLocalAsset(projectDir, packDir, image.target, 'Image ' + (index + 1) + ' (' + image.target + ')')
    const item = {
      index,
      alt: image.alt,
      target: image.target,
      line: image.line,
      ...asset,
      isGif: asset.mimeType === 'image/gif',
      gifInfo: null,
      uploadBytes: asset.bytes,
      optimized: false,
    }
    if (!item.isGif && item.bytes.length > X_IMAGE_MAX_BYTES) {
      throw new WorkbenchError('x-image-too-large', 'Image ' + (index + 1) + ' (' + image.target + ') is larger than 5 MB; ' + mediaLimitMessage(item))
    }
    if (item.isGif) {
      item.gifInfo = readGifInfo(item.bytes)
      if (!item.gifInfo) throw new WorkbenchError('x-image-unsupported', 'Image ' + (index + 1) + ' (' + image.target + ') is not a valid GIF')
    }
    prepared.push(item)
  }

  const coverInfo = await coverFor(projectDir, packDir, preview.document.meta.cover, settings)
  const warnings = [...coverInfo.warnings]
  const needsGifWork = prepared.filter((item) => item.isGif && gifNeedsOptimization(item.gifInfo, item.bytes.length))
  let tempDir = null
  try {
    if (needsGifWork.length > 0) {
      if (typeof options.prepareGif === 'function') {
        for (const item of needsGifWork) {
          const preparedGif = await options.prepareGif(item.realPath, item.bytes, item.gifInfo, { index: item.index, target: item.target })
          const bytes = Buffer.from(preparedGif && preparedGif.bytes ? preparedGif.bytes : [])
          const info = readGifInfo(bytes)
          if (!info || gifNeedsOptimization(info, bytes.length)) {
            throw new WorkbenchError('gif-optimize-failed', 'could not prepare ' + item.target + ' under the X GIF limits')
          }
          item.uploadBytes = bytes
          item.optimized = true
          item.uploadInfo = info
        }
      } else {
        const resolveFfmpeg = typeof options.resolveFfmpeg === 'function' ? options.resolveFfmpeg : findFfmpeg
        const ffmpeg = await resolveFfmpeg(options.ffmpeg)
        if (!ffmpeg) {
          throw new WorkbenchError('ffmpeg-unavailable', 'ffmpeg is required to resize or compress GIFs that exceed the X GIF limits; install ffmpeg or replace the GIFs with compliant files')
        }
        tempDir = await mkdtemp(path.join(os.tmpdir(), 'dsh-x-gif-'))
        for (const item of needsGifWork) {
          const preparedGif = await prepareGifWithFfmpeg(item, { ffmpeg, tempDir })
          item.uploadBytes = preparedGif.bytes
          item.optimized = true
          item.uploadInfo = preparedGif.info
        }
      }
    }
    const uploaded = []
    for (const item of prepared) {
      const result = await uploadXMedia(credentials, item.uploadBytes, {
        mediaCategory: item.isGif ? 'tweet_gif' : 'tweet_image',
        mediaType: item.mimeType,
      }, {
        settings,
        chunkSizeBytes: options.chunkSizeBytes,
        sleep: options.sleep,
        pollTimeoutMs: options.pollTimeoutMs,
      })
      uploaded.push(result)
    }
    let coverMedia = null
    if (coverInfo.cover) {
      try {
        const uploadedCover = await uploadXMedia(credentials, coverInfo.cover.bytes, { mediaCategory: 'tweet_image', mediaType: coverInfo.cover.mimeType }, { settings })
        coverMedia = { media_category: 'tweet_image', media_id: uploadedCover.mediaId }
      } catch (error) {
        warnings.push({
          code: 'cover-upload-failed',
          message: error instanceof Error ? error.message : 'The cover could not be uploaded.',
        })
      }
    }
    const contentState = compileXArticleContentState(parsed, uploaded)
    const body = { title, content_state: contentState }
    if (coverMedia) body.cover_media = coverMedia
    const created = await xApiRequest(credentials, 'POST', '/2/articles/draft', {
      body,
      apiBaseUrl: settings.apiBaseUrl,
      fetchImpl: settings.fetchImpl,
      timeoutMs: 120000,
      context: 'X Article draft creation',
    })
    const data = created.data && typeof created.data === 'object' ? created.data : {}
    const id = data.id === undefined || data.id === null ? '' : String(data.id)
    if (!id) throw new WorkbenchError('x-api-failed', 'X did not return a draft Article id')
    return {
      draft: {
        id,
        title: typeof data.title === 'string' && data.title ? data.title : title,
        composeUrl: 'https://x.com/compose/articles',
      },
      media: {
        images: prepared.length,
        gifs: prepared.filter((item) => item.isGif).length,
        optimized: prepared.filter((item) => item.optimized).length,
        uploaded: uploaded.length,
        cover: Boolean(coverMedia),
      },
      warnings,
    }
  } finally {
    if (tempDir) await rm(tempDir, { recursive: true, force: true }).catch(() => {})
  }
}

export const __internals = {
  xApiRequest,
  gifFilter,
  X_GIF_ATTEMPTS,
  X_ARTICLE_MAX_IMAGES,
  X_IMAGE_MAX_BYTES,
  X_GIF_MAX_BYTES,
  X_GIF_MAX_WIDTH,
  X_GIF_MAX_HEIGHT,
  X_GIF_MAX_FRAMES,
  X_GIF_MAX_PIXELS,
}
