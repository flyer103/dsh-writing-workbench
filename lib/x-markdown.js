/**
 * Markdown to X Articles DraftJS content_state conversion.
 *
 * X Articles has two heading levels, inline bold/italic/strikethrough, link
 * entities, and atomic blocks for images, dividers and Markdown entities
 * (fenced code blocks and GFM pipe tables). This converter keeps that target
 * model explicit and never performs network or filesystem access.
 */
import { WorkbenchError } from './store.js'

const X_MARKDOWN_LIMIT = 10000
const IMAGE_PATTERN = /!\[([^\]]*)\]\(([^)\n]+)\)/g

function invalid(message) {
  return new WorkbenchError('invalid-input', message)
}

function isBlank(line) {
  return line.trim().length === 0
}

function imageTarget(raw) {
  let target = raw.trim()
  if (target.startsWith('<') && target.endsWith('>')) target = target.slice(1, -1).trim()
  const space = target.search(/\s/)
  if (space >= 0) target = target.slice(0, space)
  return target
}

function cjkBoundary(left, right) {
  const cjk = /[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]/
  return cjk.test(left) || cjk.test(right)
}

function joinSoftLines(lines) {
  let out = ''
  for (const line of lines) {
    const text = line.trim()
    if (!text) continue
    if (!out) {
      out = text
      continue
    }
    out += (cjkBoundary(out.slice(-1), text.charAt(0)) ? '' : ' ') + text
  }
  return out
}

function fenceAt(line) {
  const match = /^\s{0,3}(`{3,}|~{3,})(.*)$/.exec(line)
  if (!match) return null
  if (match[1][0] === '`' && match[2].includes('`')) return null
  return { marker: match[1], char: match[1][0], length: match[1].length }
}

function closesFence(line, fence) {
  const match = /^\s{0,3}(`{3,}|~{3,})\s*$/.exec(line)
  return Boolean(match && match[1][0] === fence.char && match[1].length >= fence.length)
}

function isRule(line) {
  const trimmed = line.trim()
  return /^(?:\*\s*){3,}$/.test(trimmed) || /^(?:-\s*){3,}$/.test(trimmed) || /^(?:_\s*){3,}$/.test(trimmed)
}

function isTableDelimiter(line) {
  if (!line.includes('|')) return false
  let value = line.trim()
  if (value.startsWith('|')) value = value.slice(1)
  if (value.endsWith('|')) value = value.slice(0, -1)
  const cells = value.split('|').map((cell) => cell.trim())
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell))
}

function listAt(line) {
  const match = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(line)
  if (!match) return null
  return {
    indent: match[1].length,
    marker: match[2],
    text: match[3],
    ordered: /\d/.test(match[2]),
  }
}

function headingAt(line) {
  const match = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line)
  if (!match) return null
  return { level: match[1].length, text: match[2] }
}

function safeLinkUrl(value) {
  const raw = value.trim()
  if (!/^(?:https?:\/\/|mailto:)/i.test(raw)) return ''
  try {
    const parsed = new URL(raw)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:') return raw
  } catch { /* invalid URL */ }
  return ''
}

function readLink(source, start) {
  let index = start + 1
  let depth = 0
  let labelEnd = -1
  while (index < source.length) {
    const character = source[index]
    if (character === '\\') {
      index += 2
      continue
    }
    if (character === '[') depth += 1
    if (character === ']') {
      if (depth === 0) {
        labelEnd = index
        break
      }
      depth -= 1
    }
    index += 1
  }
  if (labelEnd < 0 || source[labelEnd + 1] !== '(') return null
  let cursor = labelEnd + 2
  let parens = 1
  let end = -1
  while (cursor < source.length) {
    const character = source[cursor]
    if (character === '\\') {
      cursor += 2
      continue
    }
    if (character === '(') parens += 1
    if (character === ')') {
      parens -= 1
      if (parens === 0) {
        end = cursor
        break
      }
    }
    cursor += 1
  }
  if (end < 0) return null
  const label = source.slice(start + 1, labelEnd)
  const inner = source.slice(labelEnd + 2, end).trim()
  let url = ''
  if (inner.startsWith('<')) {
    const close = inner.indexOf('>')
    if (close > 1) url = inner.slice(1, close).trim()
  } else {
    url = inner.split(/\s+/)[0] || ''
  }
  if (url.includes(' ')) return null
  return { label, url, end: end + 1 }
}

function parseInline(source) {
  const segments = []
  function push(text, styles, link) {
    if (text.length === 0) return
    segments.push({ text, styles: new Set(styles), link: link || null })
  }
  function findClosing(input, marker, from) {
    if (marker.length > 1) return input.indexOf(marker, from)
    let at = input.indexOf(marker, from)
    while (at !== -1) {
      if (input[at - 1] !== marker && input[at + 1] !== marker) return at
      at = input.indexOf(marker, at + 1)
    }
    return -1
  }
  function parse(input, styles, link) {
    let index = 0
    while (index < input.length) {
      const character = input[index]
      if (character === '\\' && index + 1 < input.length) {
        push(input[index + 1], styles, link)
        index += 2
        continue
      }
      if (character === '`') {
        let run = 1
        while (input[index + run] === '`') run += 1
        const marker = '`'.repeat(run)
        const close = input.indexOf(marker, index + run)
        if (close >= 0) {
          let content = input.slice(index + run, close).replace(/\n/g, ' ')
          if (content.length > 2 && content.startsWith(' ') && content.endsWith(' ') && content.trim().length > 0) content = content.slice(1, -1)
          push(content, styles, link)
          index = close + run
          continue
        }
        push(marker, styles, link)
        index += run
        continue
      }
      if (character === '<') {
        const close = input.indexOf('>', index + 1)
        if (close > index + 1) {
          const candidate = input.slice(index + 1, close).trim()
          const url = safeLinkUrl(candidate)
          if (url && !link) {
            push(candidate, styles, { url })
            index = close + 1
            continue
          }
        }
      }
      if (character === '!' && input[index + 1] === '[') {
        const parsed = readLink(input, index + 1)
        if (parsed) {
          push(parsed.label, styles, link)
          index = parsed.end
          continue
        }
      }
      if (character === '[' && !link) {
        const parsed = readLink(input, index)
        if (parsed) {
          const url = safeLinkUrl(parsed.url)
          parse(parsed.label, styles, url ? { url } : link)
          index = parsed.end
          continue
        }
      }
      if (input.startsWith('***', index) || input.startsWith('___', index)) {
        const marker = input.slice(index, index + 3)
        const close = input.indexOf(marker, index + 3)
        if (close > index + 3) {
          const next = new Set(styles)
          next.add('bold')
          next.add('italic')
          parse(input.slice(index + 3, close), next, link)
          index = close + 3
          continue
        }
      }
      if (input.startsWith('**', index) || input.startsWith('__', index)) {
        const marker = input.slice(index, index + 2)
        const close = input.indexOf(marker, index + 2)
        if (close > index + 2) {
          const next = new Set(styles)
          next.add('bold')
          parse(input.slice(index + 2, close), next, link)
          index = close + 2
          continue
        }
      }
      if (input.startsWith('~~', index)) {
        const close = input.indexOf('~~', index + 2)
        if (close > index + 2) {
          const next = new Set(styles)
          next.add('strikethrough')
          parse(input.slice(index + 2, close), next, link)
          index = close + 2
          continue
        }
      }
      if (character === '*' || character === '_') {
        const close = findClosing(input, character, index + 1)
        if (close > index + 1) {
          const next = new Set(styles)
          next.add('italic')
          parse(input.slice(index + 1, close), next, link)
          index = close + 1
          continue
        }
      }
      push(character, styles, link)
      index += 1
    }
  }
  parse(source, new Set(), null)
  let text = ''
  const styleRanges = []
  const linkRanges = new Map()
  for (const segment of segments) {
    const offset = text.length
    text += segment.text
    for (const style of segment.styles) styleRanges.push({ offset, length: segment.text.length, style })
    if (segment.link) {
      const range = linkRanges.get(segment.link)
      if (range) range.length = offset + segment.text.length - range.offset
      else linkRanges.set(segment.link, { offset, length: segment.text.length, url: segment.link.url })
    }
  }
  return {
    text,
    styles: normalizeRanges(styleRanges),
    links: [...linkRanges.values()].filter((range) => range.length > 0 && range.url),
  }
}

function normalizeRanges(ranges) {
  const byStyle = new Map()
  for (const range of ranges) {
    if (!range || range.length <= 0) continue
    if (!['bold', 'italic', 'strikethrough'].includes(range.style)) continue
    const list = byStyle.get(range.style) || []
    list.push({ start: range.offset, end: range.offset + range.length })
    byStyle.set(range.style, list)
  }
  const out = []
  for (const [style, list] of byStyle.entries()) {
    list.sort((left, right) => left.start - right.start || left.end - right.end)
    const merged = []
    for (const item of list) {
      const last = merged[merged.length - 1]
      if (last && item.start <= last.end) last.end = Math.max(last.end, item.end)
      else merged.push({ ...item })
    }
    for (const item of merged) out.push({ offset: item.start, length: item.end - item.start, style })
  }
  out.sort((left, right) => left.offset - right.offset || left.style.localeCompare(right.style))
  return out
}

/**
 * Parse Markdown into an ordered block description plus the images that need
 * to be uploaded. A leading H1 is omitted because it maps to the article title.
 */
export function parseXArticleMarkdown(markdown) {
  if (typeof markdown !== 'string') throw invalid('article Markdown must be a string')
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n')
  const blocks = []
  const images = []
  let sawBlock = false
  let titleOmitted = false

  function addText(markdownText, draftType, line, forceBold = false) {
    if (!markdownText.trim()) return
    const pattern = new RegExp(IMAGE_PATTERN.source, 'g')
    let last = 0
    let match
    while ((match = pattern.exec(markdownText)) !== null) {
      const before = markdownText.slice(last, match.index).trim()
      if (match.index > last && before) {
        blocks.push({ type: 'text', draftType, markdown: before, forceBold, line })
        sawBlock = true
      }
      const target = imageTarget(match[2])
      const imageIndex = images.length
      images.push({ alt: match[1], target, line })
      blocks.push({ type: 'image', imageIndex, alt: match[1], target, line })
      sawBlock = true
      last = match.index + match[0].length
    }
    const tail = markdownText.slice(last).trim()
    if (last < markdownText.length && tail) {
      blocks.push({ type: 'text', draftType, markdown: tail, forceBold, line })
      sawBlock = true
    }
  }

  function addMarkdown(markdownText, line) {
    blocks.push({ type: 'markdown', markdown: markdownText, line })
    sawBlock = true
  }

  function addDivider(line) {
    blocks.push({ type: 'divider', line })
    sawBlock = true
  }

  function isBlockStart(index) {
    if (index >= lines.length || isBlank(lines[index])) return true
    if (fenceAt(lines[index]) || headingAt(lines[index]) || isRule(lines[index]) || listAt(lines[index])) return true
    if (lines[index].trimStart().startsWith('>')) return true
    if (lines[index].includes('|') && index + 1 < lines.length && isTableDelimiter(lines[index + 1])) return true
    const single = /^\s*!\[[^\]]*\]\([^)\n]+\)\s*$/.exec(lines[index])
    return Boolean(single)
  }

  let index = 0
  while (index < lines.length) {
    const line = lines[index]
    if (isBlank(line)) {
      index += 1
      continue
    }
    const fence = fenceAt(line)
    if (fence) {
      const start = index
      index += 1
      while (index < lines.length && !closesFence(lines[index], fence)) index += 1
      const fenced = lines.slice(start, index + 1)
      if (index >= lines.length) fenced.push(fence.marker)
      addMarkdown(fenced.join('\n'), start + 1)
      index += 1
      continue
    }
    const heading = headingAt(line)
    if (heading) {
      if (heading.level === 1 && !sawBlock) {
        titleOmitted = true
        sawBlock = true
      } else {
        const draftType = heading.level === 2 || heading.level === 1 ? 'header-one' : heading.level === 3 ? 'header-two' : 'unstyled'
        addText(heading.text, draftType, index + 1, heading.level >= 4)
      }
      index += 1
      continue
    }
    if (isRule(line)) {
      addDivider(index + 1)
      index += 1
      continue
    }
    if (line.includes('|') && index + 1 < lines.length && isTableDelimiter(lines[index + 1])) {
      const start = index
      index += 2
      while (index < lines.length && !isBlank(lines[index]) && lines[index].includes('|')) index += 1
      addMarkdown(lines.slice(start, index).join('\n'), start + 1)
      continue
    }
    if (line.trimStart().startsWith('>')) {
      const start = index
      const groups = []
      let current = []
      while (index < lines.length && lines[index].trimStart().startsWith('>')) {
        const quoted = lines[index].replace(/^\s*>\s?/, '')
        if (!quoted.trim()) {
          if (current.length > 0) groups.push(current)
          current = []
        } else {
          current.push(quoted)
        }
        index += 1
      }
      if (current.length > 0) groups.push(current)
      for (const group of groups) addText(joinSoftLines(group), 'blockquote', start + 1)
      continue
    }
    const item = listAt(line)
    if (item) {
      const itemIndex = index
      let itemText = item.text
      const draftType = item.ordered ? 'ordered-list-item' : 'unordered-list-item'
      index += 1
      while (index < lines.length && !isBlank(lines[index]) && !listAt(lines[index]) && !isBlockStart(index) && /^\s{2,}/.test(lines[index])) {
        itemText += ' ' + lines[index].trim()
        index += 1
      }
      addText(itemText, draftType, itemIndex + 1)
      continue
    }
    const imageOnly = /^\s*!\[([^\]]*)\]\(([^)\n]+)\)\s*$/.exec(line)
    if (imageOnly) {
      const target = imageTarget(imageOnly[2])
      const imageIndex = images.length
      images.push({ alt: imageOnly[1], target, line: index + 1 })
      blocks.push({ type: 'image', imageIndex, alt: imageOnly[1], target, line: index + 1 })
      sawBlock = true
      index += 1
      continue
    }
    const start = index
    const paragraph = []
    while (index < lines.length && !isBlank(lines[index]) && (index === start || !isBlockStart(index))) {
      paragraph.push(lines[index])
      index += 1
    }
    addText(joinSoftLines(paragraph), 'unstyled', start + 1)
  }

  return { blocks, images, titleOmitted }
}

/**
 * Build the X Articles content_state. `media` must align one-to-one with the
 * parsed images and contain `{ mediaId, mediaCategory }` for each.
 */
export function compileXArticleContentState(parsed, media) {
  if (!parsed || !Array.isArray(parsed.blocks) || !Array.isArray(parsed.images)) {
    throw invalid('parsed X article is required')
  }
  const items = Array.isArray(media) ? media : []
  if (items.length !== parsed.images.length) {
    throw invalid('the media list must match the article images')
  }
  const blocks = []
  const entities = []
  let markdownLength = 0
  function atomic(entity, text = ' ') {
    const entityIndex = entities.length
    entities.push({ key: String(entityIndex), value: entity })
    blocks.push({
      key: String(blocks.length + 1),
      text,
      type: 'atomic',
      entity_ranges: [{ key: entityIndex, offset: 0, length: 1 }],
    })
  }
  for (const block of parsed.blocks) {
    if (block.type === 'text') {
      const inline = parseInline(block.markdown)
      if (!inline.text.trim()) continue
      const styleRanges = inline.styles.map((range) => ({ ...range }))
      if (block.forceBold) styleRanges.push({ offset: 0, length: inline.text.length, style: 'bold' })
      const entityRanges = []
      for (const link of inline.links) {
        const entityIndex = entities.length
        entities.push({
          key: String(entityIndex),
          value: { type: 'link', mutability: 'mutable', data: { url: link.url } },
        })
        entityRanges.push({ key: entityIndex, offset: link.offset, length: link.length })
      }
      const out = {
        key: String(blocks.length + 1),
        text: inline.text,
        type: block.draftType || 'unstyled',
      }
      const styles = normalizeRanges(styleRanges)
      if (styles.length > 0) out.inline_style_ranges = styles
      if (entityRanges.length > 0) out.entity_ranges = entityRanges
      blocks.push(out)
      continue
    }
    if (block.type === 'image') {
      const item = items[block.imageIndex]
      if (!item || typeof item.mediaId !== 'string' || item.mediaId.length === 0) {
        throw invalid('the uploaded media for image ' + (block.imageIndex + 1) + ' is missing')
      }
      atomic({
        type: 'image',
        mutability: 'immutable',
        data: {
          caption: block.alt || '',
          media_items: [{ media_category: item.mediaCategory || 'tweet_image', media_id: item.mediaId }],
        },
      })
      continue
    }
    if (block.type === 'markdown') {
      if (typeof block.markdown !== 'string' || !block.markdown.trim()) continue
      markdownLength += block.markdown.length
      if (block.markdown.length > X_MARKDOWN_LIMIT || markdownLength > X_MARKDOWN_LIMIT) {
        throw new WorkbenchError('x-markdown-too-large', 'X Articles allows at most 10,000 weighted Markdown characters for code blocks and tables in one article; shorten the code block or table')
      }
      atomic({ type: 'markdown', mutability: 'mutable', data: { markdown: block.markdown } })
      continue
    }
    if (block.type === 'divider') {
      atomic({ type: 'divider', mutability: 'immutable', data: {} })
    }
  }
  if (blocks.length === 0) {
    throw new WorkbenchError('x-article-empty', 'the X Articles body is empty after removing the leading H1 title; add body content before creating a draft')
  }
  return { blocks, entities }
}

export const __internals = {
  parseInline,
  normalizeRanges,
  safeLinkUrl,
  X_MARKDOWN_LIMIT,
}
