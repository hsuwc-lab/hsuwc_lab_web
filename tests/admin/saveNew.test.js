// 一次存好幾筆（saveNew.js）：同一批的 id 互相避開、跨領域合作只新增一次、斷線後改了或移除其中一筆：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fakeSheet } from './helpers/fakeSheet.js'
import { saveNew } from '../../admin/src/saveNew.js'
import { recordToForm } from '../../admin/src/lib/convert.js'

// 一張卡片：表單的空白值＋要填的
const card = (tab, key, values) => ({ key, values: { ...recordToForm(tab, {}), ...values }, newId: '', basis: '', sent: [] })
function run(sheet, tab, entries) {
  return saveNew({ tab, entries, io: { saveOps: sheet.saveOps, findSent: sheet.findSent, store: sheet.store, uploadPhoto: sheet.uploadPhoto } })
}
const member = (key, more = {}) => card('members', key, { name_zh: '呂', name_en: 'Yi-Pei Lu', degree: 'ms', status: 'current', entry_year: '114', show: true, ...more })
const news = (key, title) => card('news', key, { category: 'News', date: '2026-12-29', title_zh: title })
const pub = (key, title) => card('publications', key, { type: 'journal', title, authors: 'A', venue: 'V', year: '2024' })
const project = (key, title, more = {}) => card('projects', key, { status: 'ongoing', title_zh: title, start: '2026-08', ...more })

test('同一批的 id 互相避開：同名成員、同一天的消息、同一分鐘的著作', async () => {
  const sheet = fakeSheet()
  assert.equal((await run(sheet, 'members', [member('a'), member('b')])).status, 'saved')
  assert.deepEqual(sheet.records('members').map((m) => m.id), ['m-2025-lu-yipei-ms', 'm-2025-lu-yipei-2-ms'])
  await run(sheet, 'news', [news('a', '一'), news('b', '二'), news('c', '三')])
  assert.deepEqual(sheet.records('news').map((n) => n.id), ['n-20261229-1', 'n-20261229-2', 'n-20261229-3'])
  await run(sheet, 'publications', [pub('a', '一'), pub('b', '二'), pub('c', '三')])
  const ids = sheet.records('publications').map((p) => p.id)
  assert.equal(new Set(ids).size, 3)
})

test('兩筆計畫都新增「公共衛生」：領域只新增一筆，兩筆都連到它', async () => {
  const sheet = fakeSheet()
  const field = { name_zh: '公共衛生', name_en: 'Public Health', group: '醫藥衛生' }
  await run(sheet, 'projects', [project('a', '甲', { collab_fields: [field] }), project('b', '乙', { collab_fields: [{ ...field, name_zh: ' 公共衛生' }] })])
  assert.deepEqual(sheet.records('collab_fields').map((f) => f.id), ['public-health'])
  assert.deepEqual(sheet.records('projects').map((p) => p.collab_fields), ['public-health', 'public-health'])
})

test('三筆寫進去但回應失敗，改第二筆再存 → 共三筆，第二筆是新內容', async () => {
  const sheet = fakeSheet()
  sheet.fail = ['after']
  const first = await run(sheet, 'news', [news('a', '一'), news('b', '二'), news('c', '三')])
  assert.equal(first.status, 'failed')
  const entries = first.entries.map((e) => (e.key === 'b' ? { ...e, values: { ...e.values, title_zh: '二改' } } : e))
  assert.equal((await run(sheet, 'news', entries)).status, 'saved')
  assert.deepEqual(sheet.records('news').map((n) => n.title_zh), ['一', '二改', '三'])
})

test('三筆寫進去但回應失敗，移除第二筆再存 → 共兩筆，被移除的那一列在同一次寫入刪掉', async () => {
  const sheet = fakeSheet()
  sheet.fail = ['after']
  const first = await run(sheet, 'news', [news('a', '一'), news('b', '二'), news('c', '三')])
  const entries = first.entries.map((e) => (e.key === 'b' ? { ...e, removed: true } : e))
  assert.equal((await run(sheet, 'news', entries)).status, 'saved')
  assert.deepEqual(sheet.records('news').map((n) => n.title_zh), ['一', '三'])
})

test('著作：新領域先存好、著作失敗，再存 → 領域不重複、著作不重複', async () => {
  const sheet = fakeSheet()
  sheet.fail = ['', 'after']   // 第一次（領域）成功，第二次（著作）寫進去了但回應失敗
  const field = { name_zh: '公共衛生', name_en: 'Public Health', group: '醫藥衛生' }
  const first = await run(sheet, 'publications', [pub('a', '一'), { ...pub('b', '二'), values: { ...pub('b', '二').values, collab_fields: [field] } }])
  assert.equal(first.status, 'failed')
  assert.deepEqual(first.entries[1].values.collab_fields, ['public-health'])   // 領域存好了，表單換成 id
  assert.equal((await run(sheet, 'publications', first.entries)).status, 'saved')
  assert.equal(sheet.records('collab_fields').length, 1)
  assert.equal(sheet.records('publications').length, 2)
})

test('其中一筆會讓同步失敗 → 全部不寫，並指出是哪一筆', async () => {
  const sheet = fakeSheet()
  const result = await run(sheet, 'projects', [project('a', '甲'), project('b', '乙', { member_ids: ['m-2020-nobody-ms'] }), project('c', '丙')])
  assert.equal(result.status, 'invalid')
  assert.deepEqual(result.failedKeys, ['b'])
  assert.equal(sheet.records('projects').length, 0)
})

test('照片依序上傳，中途失敗再存一次只傳剩下的', async () => {
  const sheet = fakeSheet()
  const withPhoto = (key, name) => ({ ...member(key, { name_en: name }), photo: { blob: {}, url: `blob:${key}` } })
  sheet.uploadFails = 0
  const entries = [withPhoto('a', 'A Lin'), withPhoto('b', 'B Lin'), withPhoto('c', 'C Lin')]
  // 第二張失敗
  const realUpload = sheet.uploadPhoto
  let calls = 0
  const io = { saveOps: sheet.saveOps, findSent: sheet.findSent, store: sheet.store, uploadPhoto: async (args) => { calls++; if (calls === 2) throw new Error('斷線'); return realUpload(args) } }
  const first = await saveNew({ tab: 'members', entries, io })
  assert.equal(first.status, 'failed')
  assert.equal(first.entries.filter((e) => e.uploaded).length, 1)
  const second = await saveNew({ tab: 'members', entries: first.entries, io })
  assert.equal(second.status, 'saved')
  assert.equal(calls, 4)   // 第一次：成功、失敗；第二次：只傳剩下的兩張
  assert.ok(sheet.records('members').every((m) => m.photo.startsWith(m.id)))
})
