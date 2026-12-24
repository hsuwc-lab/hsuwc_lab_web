// 等待上線：試算表現在的內容和上次同步的 JSON 比對：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pendingChanges } from '../../admin/src/lib/pending.js'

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

test('professor 同一區塊兩列 order 相同時，兩列都要比對到', () => {
  const row = (text) => ({ section: '學歷', key: '', order: 1, period: '', text_zh: text, text_en: '' })
  const baseline = { professor: [row('甲'), row('乙')] }
  assert.deepEqual(pendingChanges({ professor: [row('甲'), row('乙')] }, baseline), [])
  const changes = pendingChanges({ professor: [row('甲'), row('丙')] }, baseline)
  assert.equal(changes.length, 1)
  assert.deepEqual(changes[0].fields, [{ field: 'text_zh', before: '乙', after: '丙' }])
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
  const row = (text) => ({ section: '簡介', key: '', order: 1, period: '', text_zh: text, text_en: '' })
  const [change] = pendingChanges({ professor: [row('長'.repeat(100))] }, { professor: [row('短')] })
  assert.equal(change.title, `簡介｜${'長'.repeat(40)}…`)
})
