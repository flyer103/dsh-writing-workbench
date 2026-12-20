import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { auditFile, auditMarkdown } from '../lib/audit.js'

test('auditMarkdown counts prose signals and ignores code fences', () => {
  const source = [
    '# 标题',
    '',
    '这是正文，有一个分号；也有两个冒号：第一处：第二处。',
    '',
    '```js',
    'const x = "；：（）——"',
    '```',
    '',
    '重复的句子是测试用的重复的句子是测试用的重复的句子。',
    '',
    '重复的句子是测试用的重复的句子是测试用的重复的句子。',
  ].join('\n')
  const result = auditMarkdown(source)
  assert.equal(result.semicolons.count, 1)
  assert.equal(result.multiColonLines.length, 1)
  assert.equal(result.multiColonLines[0].count, 2)
  assert.equal(result.fullwidthParentheses.count, 0)
  assert.equal(result.emDashes.count, 0)
  assert.equal(result.codeLines, 3)
  assert.equal(result.headings.length, 1)
  assert.equal(result.headings[0].text, '标题')
  assert.ok(result.duplicateSentences.length >= 1)
  assert.ok(result.cjkCharacters > 0)
})

test('auditMarkdown reports full-width parentheses, em dashes and image targets', () => {
  const source = [
    '正文（一段）——后面。',
    '![图](figures/a.png)',
    '![远程](https://example.com/a.png)',
  ].join('\n')
  const result = auditMarkdown(source)
  assert.equal(result.fullwidthParentheses.count, 2)
  assert.equal(result.emDashes.count, 1)
  assert.deepEqual(result.images.map((image) => image.target), ['figures/a.png', 'https://example.com/a.png'])
  assert.equal(result.imageCount, 2)
})

test('auditFile finds missing local images but leaves remote images alone', async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'dsh-writing-audit-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'article.md')
  await mkdir(path.join(dir, 'figures'), { recursive: true })
  await writeFile(path.join(dir, 'figures', 'ok.png'), 'not a real image for the existence check', 'utf8')
  await writeFile(file, [
    '# 标题',
    '![ok](figures/ok.png)',
    '![missing](figures/missing.png)',
    '![remote](https://example.com/remote.png)',
  ].join('\n'), 'utf8')
  const result = await auditFile(file)
  assert.equal(result.path, file)
  assert.equal(result.missingImageCount, 1)
  assert.equal(result.missingImages[0].target, 'figures/missing.png')
  await assert.rejects(() => auditFile(path.join(dir, 'nope.md')), (error) => error.code === 'file-not-found')
  await assert.rejects(() => auditFile(''), (error) => error.code === 'invalid-input')
})
