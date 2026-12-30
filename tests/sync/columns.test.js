// 每日更新讀不到專欄文件時保留上次的內文（scripts/sync/columns.js）：exportDoc 換成假的，不連 Google：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildColumns } from '../../scripts/sync/columns.js'

const link = (id) => `https://docs.google.com/document/d/${id}/edit`
const row = (id, doc_zh, doc_en = '') => ({ id, title_zh: id, publish: true, doc_zh, doc_en })
// 假的匯出：id 開頭是 bad 的讀不到，empty 是空文件，tags 是只有標籤沒有文字
const exportDoc = async (docId) => {
  if (docId.startsWith('bad')) throw new Error('403')
  if (docId.startsWith('empty')) return ''
  if (docId.startsWith('tags')) return '<span></span>\n\n'
  return `# 內文 ${docId}\n\n一段文字`
}
const run = async (rows, previous = []) => buildColumns(rows, await mkdtemp(join(tmpdir(), 'cols-')), { previous, exportDoc })
const prev = (id, content_zh, content_en = '') => ({ id, content_zh, content_en })

test('讀得到：用新的內文，沒有錯誤', async () => {
  const { columns, docErrors } = await run([row('c-1', link('ok1'))])
  assert.match(columns[0].content_zh, /一段文字/)
  assert.equal('doc_zh' in columns[0], false)
  assert.deepEqual(docErrors, [])
})

test('讀不到、或連結看不懂，上次有內文：用上次的、列在 docErrors 並警告', async () => {
  const { columns, docErrors, warnings } = await run(
    [row('c-1', link('bad1')), row('c-2', 'https://example.com/not-a-doc')],
    [prev('c-1', '<p>上次一</p>'), prev('c-2', '<p>上次二</p>')],
  )
  assert.deepEqual(columns.map((c) => c.content_zh), ['<p>上次一</p>', '<p>上次二</p>'])
  assert.deepEqual(docErrors, [{ id: 'c-1', lang: 'zh' }, { id: 'c-2', lang: 'zh' }])
  assert.ok(warnings.some((w) => w.includes('c-1') && w.includes('中文') && w.includes('網站先保留上次的內文')))
  assert.ok(warnings.every((w) => !w.includes('docs.google.com')))
})

test('連結空白：內文空白、不用上次的、不算錯誤；空文件或只有標籤：空字串、不算錯誤', async () => {
  const { columns, docErrors } = await run(
    [row('c-1', link('ok1'), ''), row('c-2', link('empty1'), link('tags1'))],
    [prev('c-1', '<p>舊</p>', '<p>old en</p>')],
  )
  assert.equal(columns[0].content_en, '')
  assert.deepEqual([columns[1].content_zh, columns[1].content_en], ['', ''])
  assert.deepEqual(docErrors, [])
})

test('有連結但全部讀不到、也沒有上次的內文：這篇先不輸出；其他文章照常', async () => {
  const { columns, docErrors, warnings } = await run([row('c-1', link('bad1'), link('bad2')), row('c-2', link('ok2'))])
  assert.deepEqual(columns.map((c) => c.id), ['c-2'])
  assert.deepEqual(docErrors, [{ id: 'c-1', lang: 'zh' }, { id: 'c-1', lang: 'en' }])
  assert.ok(warnings.some((w) => w.includes('c-1') && w.includes('先不放上網站')))
})

test('中文讀不到但沒有上次的內文、英文讀得到：照常輸出（中文空白，網站顯示英文）', async () => {
  const { columns, docErrors } = await run([row('c-1', link('bad1'), link('ok2'))])
  assert.equal(columns[0].content_zh, '')
  assert.match(columns[0].content_en, /一段文字/)
  assert.deepEqual(docErrors, [{ id: 'c-1', lang: 'zh' }])
})
