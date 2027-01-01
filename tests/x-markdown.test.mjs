import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseXArticleMarkdown, compileXArticleContentState } from '../lib/x-markdown.js'

function compile(markdown, media = []) {
  const parsed = parseXArticleMarkdown(markdown)
  return { parsed, state: compileXArticleContentState(parsed, media) }
}

test('X Articles Markdown omits the leading H1 and maps headings to two levels', () => {
  const { parsed, state } = compile('# Article title\n\n## Section\n\n### Subsection\n\n#### Deep heading\n\nBody.\n')
  assert.equal(parsed.titleOmitted, true)
  assert.deepEqual(state.blocks.map((block) => block.type), ['header-one', 'header-two', 'unstyled', 'unstyled'])
  const deep = state.blocks[2]
  assert.equal(deep.text, 'Deep heading')
  assert.deepEqual(deep.inline_style_ranges, [{ offset: 0, length: 12, style: 'bold' }])
})

test('X Articles inline formatting keeps UTF-16 offsets and link entities', () => {
  const markdown = 'Hello **bold 你好 😀** and *italic* ~~strike~~ [link](https://example.com/a).\n'
  const { state } = compile(markdown)
  const block = state.blocks[0]
  assert.equal(block.text, 'Hello bold 你好 😀 and italic strike link.')
  const bold = block.inline_style_ranges.find((range) => range.style === 'bold')
  assert.deepEqual(bold, { offset: 6, length: 'bold 你好 😀'.length, style: 'bold' })
  const italic = block.inline_style_ranges.find((range) => range.style === 'italic')
  assert.deepEqual(italic, { offset: block.text.indexOf('italic'), length: 6, style: 'italic' })
  const strike = block.inline_style_ranges.find((range) => range.style === 'strikethrough')
  assert.deepEqual(strike, { offset: block.text.indexOf('strike'), length: 6, style: 'strikethrough' })
  assert.equal(block.entity_ranges.length, 1)
  const linkRange = block.entity_ranges[0]
  assert.equal(linkRange.offset, block.text.indexOf('link.'))
  assert.equal(linkRange.length, 'link'.length)
  const entity = state.entities.find((item) => item.key === String(linkRange.key))
  assert.deepEqual(entity.value, { type: 'link', mutability: 'mutable', data: { url: 'https://example.com/a' } })
})

test('X Articles lists, quotes, code, tables and dividers become blocks and entities', () => {
  const markdown = [
    '## Section',
    '',
    '> Quoted line',
    '>',
    '> Second quote',
    '',
    '- one',
    '- two',
    '',
    '1. first',
    '2. second',
    '',
    '```js',
    'const answer = 42',
    '```',
    '',
    '| Name | Value |',
    '| --- | --- |',
    '| One | 1 |',
    '',
    '---',
    '',
  ].join('\n')
  const { state } = compile(markdown)
  assert.deepEqual(state.blocks.map((block) => block.type), [
    'header-one',
    'blockquote',
    'blockquote',
    'unordered-list-item',
    'unordered-list-item',
    'ordered-list-item',
    'ordered-list-item',
    'atomic',
    'atomic',
    'atomic',
  ])
  assert.equal(state.blocks[7].text, ' ')
  const code = state.entities.find((item) => item.key === String(state.blocks[7].entity_ranges[0].key)).value
  assert.equal(code.type, 'markdown')
  assert.match(code.data.markdown, /^```js\nconst answer = 42\n```$/)
  const table = state.entities.find((item) => item.key === String(state.blocks[8].entity_ranges[0].key)).value
  assert.match(table.data.markdown, /\| Name \| Value \|/)
  const divider = state.entities.find((item) => item.key === String(state.blocks[9].entity_ranges[0].key)).value
  assert.deepEqual(divider, { type: 'divider', mutability: 'immutable', data: {} })
  for (const block of state.blocks) {
    if (block.type === 'atomic') {
      assert.equal(typeof block.entity_ranges[0].key, 'number')
      assert.equal(typeof state.entities.find((item) => item.key === String(block.entity_ranges[0].key)).key, 'string')
    }
  }
})

test('X Articles images are inline image entities with captions and media ids', () => {
  const markdown = 'Intro text ![inline](figures/inline.png) after.\n\n## Section\n\n![standalone](figures/demo.gif)\n'
  const media = [
    { mediaId: 'media-1', mediaCategory: 'tweet_image' },
    { mediaId: 'media-gif', mediaCategory: 'tweet_gif' },
  ]
  const { parsed, state } = compile(markdown, media)
  assert.deepEqual(parsed.images.map((image) => [image.alt, image.target]), [['inline', 'figures/inline.png'], ['standalone', 'figures/demo.gif']])
  assert.deepEqual(state.blocks.map((block) => block.type), ['unstyled', 'atomic', 'unstyled', 'header-one', 'atomic'])
  assert.equal(state.blocks[0].text, 'Intro text')
  assert.equal(state.blocks[2].text, 'after.')
  const first = state.entities.find((item) => item.key === String(state.blocks[1].entity_ranges[0].key)).value
  assert.deepEqual(first, {
    type: 'image',
    mutability: 'immutable',
    data: { caption: 'inline', media_items: [{ media_category: 'tweet_image', media_id: 'media-1' }] },
  })
  const second = state.entities.find((item) => item.key === String(state.blocks[4].entity_ranges[0].key)).value
  assert.deepEqual(second.data.media_items, [{ media_category: 'tweet_gif', media_id: 'media-gif' }])
})

test('X Articles conversion drops unsafe link targets but keeps their labels', () => {
  const { state } = compile('See [bad](javascript:alert(1)) and [good](https://example.com).\n')
  assert.equal(state.blocks[0].text, 'See bad and good.')
  assert.equal(state.entities.length, 1)
  assert.equal(state.entities[0].value.data.url, 'https://example.com')
})

test('X Articles conversion rejects an empty body after the title and oversized Markdown entities', () => {
  assert.throws(() => compile('# Only a title\n'), (error) => error.code === 'x-article-empty')
  const markdown = '# Title\n\n## Code\n\n```\n' + 'a'.repeat(10001) + '\n```\n'
  assert.throws(() => compile(markdown), (error) => error.code === 'x-markdown-too-large')
})
