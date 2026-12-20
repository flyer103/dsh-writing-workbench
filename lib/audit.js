/**
 * Deterministic writing audit.
 *
 * This does not judge insight or taste. It reports countable things the user
 * has repeatedly asked to keep under control (length, punctuation, duplicate
 * sentences, image paths) so a review can point at evidence instead of saying
 * "this feels long".
 */
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'

export class AuditError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'AuditError'
    this.code = code
  }
}

const CJK = /[\u3400-\u4dbf\u4e00-\u9fff]/g
const LATIN_WORD = /[A-Za-z][A-Za-z'-]*/g
const IMAGE = /!\[([^\]]*)\]\(([^)\n]+)\)/g
const HEADING = /^(#{1,6})\s+(.+)$/

function countMatches(text, re) {
  return (text.match(re) || []).length
}

function plainSentence(text) {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~>#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function pushCount(map, value) {
  map.set(value, (map.get(value) || 0) + 1)
}

function imageTarget(raw) {
  let target = raw.trim()
  if (target.startsWith('<') && target.endsWith('>')) target = target.slice(1, -1).trim()
  const space = target.search(/\s/)
  if (space >= 0) target = target.slice(0, space)
  return target
}

/**
 * Audit markdown text without touching the filesystem.
 * Code fences are excluded from prose counts; the returned line numbers are
 * still 1-based lines of the original document.
 */
export function auditMarkdown(source) {
  if (typeof source !== 'string') throw new AuditError('invalid-input', 'source must be a string')
  const lines = source.split(/\r?\n/)
  const prose = []
  const readingProse = []
  const headings = []
  const semicolonLines = []
  const multiColonLines = []
  const fullwidthParenLines = []
  const emDashLines = []
  const imageRefs = []
  const sentenceCounts = new Map()
  let inFence = null
  let readingEnabled = true
  let codeLines = 0
  let tableLines = 0

  lines.forEach(function (line, index) {
    const lineNo = index + 1
    const trimmed = line.trim()
    if (inFence !== null) {
      if (trimmed.startsWith(inFence)) inFence = null
      codeLines += 1
      return
    }
    if (trimmed.startsWith('```') || trimmed.startsWith('~~~')) {
      inFence = trimmed.slice(0, 3)
      codeLines += 1
      return
    }
    prose.push({ line: lineNo, text: line })
    const heading = HEADING.exec(trimmed)
    if (heading) {
      const headingText = plainSentence(heading[2])
      headings.push({ level: heading[1].length, text: headingText, line: lineNo })
      if (heading[1].length === 2 && /^(?:参考|参考资料|延伸阅读|references?|bibliography)$/i.test(headingText)) readingEnabled = false
    }
    if (readingEnabled) readingProse.push(line)

    const semis = countMatches(line, /；/g)
    if (semis > 0) semicolonLines.push({ line: lineNo, count: semis, text: trimmed.slice(0, 160) })
    const colons = countMatches(line, /：/g)
    if (colons > 1) multiColonLines.push({ line: lineNo, count: colons, text: trimmed.slice(0, 160) })
    const fullwidth = countMatches(line, /[（）]/g)
    if (fullwidth > 0) fullwidthParenLines.push({ line: lineNo, count: fullwidth, text: trimmed.slice(0, 160) })
    const dashes = countMatches(line, /——/g)
    if (dashes > 0) emDashLines.push({ line: lineNo, count: dashes, text: trimmed.slice(0, 160) })
    if (/^\s*\|.*\|\s*$/.test(line)) tableLines += 1

    if (!heading && !/^\s*(?:>\s*|[-*+]\s+|\d+[.)]\s+|\|)/.test(line)) {
      for (const part of plainSentence(line).split(/[。！？!?]+/)) {
        const sentence = part.trim()
        if (sentence.length >= 24) pushCount(sentenceCounts, sentence)
      }
    }

    IMAGE.lastIndex = 0
    let match
    while ((match = IMAGE.exec(line)) !== null) imageRefs.push({ alt: match[1], target: imageTarget(match[2]), line: lineNo })
  })

  const proseText = prose.map((entry) => entry.text).join('\n')
  const readingText = readingProse.join('\n')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  const cjk = countMatches(readingText, CJK)
  const latinWords = countMatches(readingText, LATIN_WORD)
  const duplicateSentences = [...sentenceCounts.entries()]
    .filter((entry) => entry[1] > 1)
    .map((entry) => ({ text: entry[0], count: entry[1] }))
  const h2 = headings.filter((heading) => heading.level === 2).length

  return {
    lines: lines.length,
    nonEmptyLines: lines.filter((line) => line.trim().length > 0).length,
    cjkCharacters: cjk,
    latinWords,
    readingMinutes: {
      conservative: Math.round((cjk / 450 + latinWords / 200) * 10) / 10,
      fast: Math.round((cjk / 500 + latinWords / 250) * 10) / 10,
    },
    headings,
    h2Count: h2,
    codeLines,
    tableLines,
    semicolons: { count: semicolonLines.reduce((total, entry) => total + entry.count, 0), lines: semicolonLines.slice(0, 40) },
    multiColonLines: multiColonLines.slice(0, 40),
    fullwidthParentheses: { count: fullwidthParenLines.reduce((total, entry) => total + entry.count, 0), lines: fullwidthParenLines.slice(0, 40) },
    emDashes: { count: emDashLines.reduce((total, entry) => total + entry.count, 0), lines: emDashLines.slice(0, 40) },
    duplicateSentences: duplicateSentences.slice(0, 20),
    images: imageRefs,
    imageCount: imageRefs.length,
  }
}

async function exists(file) {
  try {
    const info = await stat(file)
    return info.isFile()
  } catch (error) {
    if (error && (error.code === 'ENOENT' || error.code === 'ENOTDIR')) return false
    throw error
  }
}

/**
 * Audit a markdown file and check that its relative image references exist.
 * Remote images are treated as externally managed; they are not fetched.
 */
export async function auditFile(filePath) {
  if (typeof filePath !== 'string' || filePath.trim().length === 0) {
    throw new AuditError('invalid-input', 'path is required')
  }
  const absolute = path.resolve(filePath)
  let source
  try {
    const info = await stat(absolute)
    if (!info.isFile()) throw new AuditError('not-a-file', 'path is not a file: ' + absolute)
    if (info.size > 4 * 1024 * 1024) throw new AuditError('file-too-large', 'markdown file exceeds 4 MiB')
    source = await readFile(absolute, 'utf8')
  } catch (error) {
    if (error instanceof AuditError) throw error
    if (error && error.code === 'ENOENT') throw new AuditError('file-not-found', 'file not found: ' + absolute)
    throw error
  }

  const metrics = auditMarkdown(source)
  const missingImages = []
  for (const image of metrics.images) {
    const target = image.target
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(target)) continue
    let decoded = target
    try { decoded = decodeURIComponent(target.replace(/[?#].*$/, '')) } catch { /* keep literal */ }
    const resolved = path.resolve(path.dirname(absolute), decoded)
    if (!(await exists(resolved))) missingImages.push({ ...image, resolved })
  }
  return { path: absolute, ...metrics, missingImages, missingImageCount: missingImages.length }
}
