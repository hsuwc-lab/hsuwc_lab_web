// 等待上線：試算表現在的內容和上次同步的 JSON 比對：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pendingChanges, listLines } from '../../admin/src/lib/pending.js'

const news = (id, title, extra = {}) => ({ id, date: '2026-12-24', category: 'News', title_zh: title, title_en: '', summary_zh: '', summary_en: '', link: '', award_to: '', honor: false, related_id: '', ...extra })

test('新增、修改、刪除各一筆', () => {
  const baseline = { news: [news('n-1', '舊標題'), news('n-2', '要刪的')] }
  const records = { news: [news('n-1', '新標題'), news('n-3', '新的')] }
  const changes = pendingChanges(records, baseline)
  assert.deepEqual(changes.map((c) => [c.tab, c.key, c.kind]), [['news', 'n-1', 'changed'], ['news', 'n-3', 'added'], ['news', 'n-2', 'removed']])
  assert.deepEqual(changes[0].fields, [{ field: 'title_zh', before: '舊標題', after: '新標題' }])
  assert.equal(changes[1].title, '新的')
})

test('完全相同時是空陣列；只有順序不同也不算修改', () => {
  const baseline = { news: [news('n-1', 'A'), news('n-2', 'B')] }
  assert.deepEqual(pendingChanges({ news: [news('n-1', 'A'), news('n-2', 'B')] }, baseline), [])
  assert.deepEqual(pendingChanges({ news: [news('n-2', 'B'), news('n-1', 'A')] }, baseline), [])
})

const member = (id, show, extra = {}) => ({ id, name_zh: '甲', name_en: '', status: 'current', degree: 'ms', entry_year: 2025, class_of: null, photo: '', thesis_title_zh: '', thesis_title_en: '', thesis_url: '', show, ...extra })

test('未公開的新成員不列出；把已上線的成員改成未公開是刪除', () => {
  const baseline = { members: [member('m-2025-a-ms', true)] }
  const records = { members: [member('m-2025-a-ms', false), member('m-2026-b-ms', false)] }
  assert.deepEqual(pendingChanges(records, baseline).map((c) => [c.key, c.kind]), [['m-2025-a-ms', 'removed']])
})

test('照片只比主檔名；上次同步找不到照片（空字串）時不算修改', () => {
  const baseline = { members: [member('m-2025-a-ms', true, { photo: 'a.jpg' }), member('m-2025-b-ms', true, { photo: '' })] }
  const records = { members: [member('m-2025-a-ms', true, { photo: 'a.png' }), member('m-2025-b-ms', true, { photo: 'b.png' })] }
  assert.deepEqual(pendingChanges(records, baseline), [])
  const changed = pendingChanges({ members: [member('m-2025-a-ms', true, { photo: 'a2.png' })] }, { members: [member('m-2025-a-ms', true, { photo: 'a.jpg' })] })
  assert.deepEqual(changed[0].fields, [{ field: 'photo', before: 'a.jpg', after: 'a2.png' }])
})

const prof = (section, order, text, extra = {}) => ({ section, key: '', order, period: '', text_zh: text, text_en: '', ...extra })

test('教授的區塊整個合成一筆，before、after 是整份清單', () => {
  const baseline = { professor: [prof('學歷', 1, '甲'), prof('學歷', 1, '乙'), prof('經歷', 1, 'A')] }
  assert.deepEqual(pendingChanges({ professor: [prof('學歷', 1, '甲'), prof('學歷', 1, '乙'), prof('經歷', 1, 'A')] }, baseline), [])
  const changes = pendingChanges({ professor: [prof('學歷', 1, '甲'), prof('學歷', 1, '丙'), prof('經歷', 1, 'A')] }, baseline)
  assert.deepEqual(changes.map((c) => [c.tab, c.key, c.target, c.kind, c.title]), [['professor', '學歷', 'professor:學歷', 'changed', '學歷']])
  assert.deepEqual(changes[0].list.before.map((v) => v.text_zh), ['甲', '乙'])
  assert.deepEqual(changes[0].list.after.map((v) => v.text_zh), ['甲', '丙'])
})

test('order 從 1、1、1 變成 1、2、3，內容順序相同時不算修改；順序真的換了才算', () => {
  const baseline = { professor: [prof('經歷', 1, 'A'), prof('經歷', 1, 'B'), prof('經歷', 1, 'C')] }
  assert.deepEqual(pendingChanges({ professor: [prof('經歷', 1, 'A'), prof('經歷', 2, 'B'), prof('經歷', 3, 'C')] }, baseline), [])
  const changes = pendingChanges({ professor: [prof('經歷', 2, 'A'), prof('經歷', 1, 'B'), prof('經歷', 3, 'C')] }, baseline)
  assert.equal(changes.length, 1)
})

test('新增、刪除整個區塊', () => {
  const changes = pendingChanges({ professor: [prof('學術服務', 1, '審查委員')] }, { professor: [prof('開設課程', 1, '資料庫')] })
  assert.deepEqual(changes.map((c) => [c.key, c.kind]), [['學術服務', 'added'], ['開設課程', 'removed']])
})

test('教授基本資料仍是一列一筆', () => {
  const basic = (key, text) => ({ section: '基本資料', key, order: null, period: '', text_zh: text, text_en: '' })
  const changes = pendingChanges({ professor: [basic('name', '許文錦'), basic('title', '副教授')] }, { professor: [basic('name', '許文錦'), basic('title', '教授')] })
  assert.deepEqual(changes.map((c) => [c.key, c.target, c.kind]), [['基本資料|title', 'professor:基本資料|title', 'changed']])
})

const area = (id, order, title, extra = {}) => ({ id, order, title_zh: title, title_en: '', desc_zh: '', desc_en: '', icon: 'users', ...extra })

test('研究領域合成一筆；只調換順序也算修改', () => {
  const baseline = { research: [area('hci', 1, '人機互動'), area('health', 2, '醫療')] }
  assert.deepEqual(pendingChanges({ research: [area('hci', 1, '人機互動'), area('health', 2, '醫療')] }, baseline), [])
  const changes = pendingChanges({ research: [area('hci', 2, '人機互動'), area('health', 1, '醫療')] }, baseline)
  assert.deepEqual(changes.map((c) => [c.tab, c.target, c.kind, c.title]), [['research', 'research', 'changed', '研究領域']])
  assert.deepEqual(changes[0].list.after.map((v) => v.id), ['health', 'hci'])
})

test('清單的每一行：標出新增、刪除、修改', () => {
  const professor = listLines({ tab: 'professor', list: { before: [prof('經歷', 1, 'A', { period: '2020' }), prof('經歷', 1, 'B')], after: [prof('經歷', 1, 'B'), prof('經歷', 1, 'C')] } })
  assert.deepEqual(professor.before, [{ text: '2020　A', mark: 'removed' }, { text: 'B', mark: '' }])
  assert.deepEqual(professor.after, [{ text: 'B', mark: '' }, { text: 'C', mark: 'added' }])
  const research = listLines({ tab: 'research', list: { before: [area('hci', 1, '人機互動'), area('old', 2, '舊的')], after: [area('hci', 1, '人機互動', { desc_zh: '新介紹' }), area('new', 2, '新的')] } })
  assert.deepEqual(research.before.map((l) => l.mark), ['changed', 'removed'])
  assert.deepEqual(research.after.map((l) => [l.text, l.mark]), [['人機互動', 'changed'], ['新的', 'added']])
})

test('教授照片也只比主檔名', () => {
  const photo = (name) => ({ section: '基本資料', key: 'photo', order: null, period: '', text_zh: name, text_en: '' })
  assert.deepEqual(pendingChanges({ professor: [photo('hsu.png')] }, { professor: [photo('hsu.jpg')] }), [])
})

test('專欄的 Google 文件連結不比對（JSON 沒有這兩欄）', () => {
  const column = { id: 'c-1', date: '2026-12-24', title_zh: 'A', publish: true }
  const changes = pendingChanges({ columns: [{ ...column, doc_zh: 'https://docs.google.com/a', doc_en: '' }] }, { columns: [{ ...column, content_zh: '<p>x</p>' }] })
  assert.deepEqual(changes, [])
})

test('上次同步的 JSON 少了新欄位，和試算表的空白視為相同', () => {
  const old = news('n-1', 'A')
  delete old.related_id
  delete old.honor
  assert.deepEqual(pendingChanges({ news: [news('n-1', 'A')] }, { news: [old] }), [])
})

test('名稱太長時截短', () => {
  const [change] = pendingChanges({ news: [news('n-1', '長'.repeat(100))] }, { news: [news('n-1', '短')] })
  assert.equal(change.title, '長'.repeat(40) + '…')
})
