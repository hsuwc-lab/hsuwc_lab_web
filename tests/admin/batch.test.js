// 新增多筆的卡片（lib/batch.js）：空白卡片、複製上一筆、複製來還沒改的欄位、空白的卡片：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blankEntry, copyEntry, touch, confirmSame, copiedFields, isEmptyEntry } from '../../admin/src/lib/batch.js'

const now = new Date(2026, 11, 29, 14, 5)
const records = { professor: [{ section: '基本資料', key: 'name', text_zh: '許文錦', text_en: 'Wen-Chin Hsu' }] }

test('空白卡片：帶著預設值，沒有 id 與送出紀錄；每張的 key 不同', () => {
  const a = blankEntry('news', records, now)
  const b = blankEntry('news', records, now)
  assert.equal(a.values.date, '2026-12-29')
  assert.equal(a.values.category, 'News')
  assert.deepEqual([a.newId, a.sent, a.copied], ['', [], []])
  assert.notEqual(a.key, b.key)
})

test('複製：有內容的欄位列在 copied，中英文分開算；改過或確認過就移除', () => {
  const from = blankEntry('news', records, now)
  from.values = { ...from.values, category: 'Event', title_zh: '甲', title_en: 'A', summary_zh: '' }
  const copy = copyEntry('news', from, records, now)
  assert.equal(copy.values.title_zh, '甲')
  assert.deepEqual(copy.copied.sort(), ['category', 'date', 'title_en', 'title_zh'])
  assert.deepEqual(touch(copy, 'title_zh').copied.sort(), ['category', 'date', 'title_en'])
  assert.deepEqual(confirmSame(copy, 'date').copied.sort(), ['category', 'title_en', 'title_zh'])
  assert.deepEqual(confirmSame(copy).copied, [])
  assert.deepEqual(copiedFields('news', copy).map((f) => f.label), ['分類', '日期', '標題（中文）', '標題（English）'])
})

test('不複製：id、送出紀錄、照片、論文得獎、得獎對象、論文題目與網址', () => {
  const from = blankEntry('members', records, now)
  from.values = {
    ...from.values, name_zh: '呂', degree: 'ms', status: 'alumni', class_of: '116', photo: 'x.jpg',
    thesis_title_zh: '論文', thesis_title_en: 'Thesis', thesis_url: ['https://a.tw'], awards: [{ title_zh: '獎' }],
  }
  Object.assign(from, { newId: 'm-1', sent: [{ tab: 'members', id: 'm-1', values: {} }], photo: { url: 'blob:x' }, uploaded: 'x.jpg' })
  const copy = copyEntry('members', from, records, now)
  assert.deepEqual([copy.newId, copy.sent, copy.photo, copy.uploaded], ['', [], null, ''])
  assert.equal(copy.values.photo, '')
  assert.equal(copy.values.thesis_title_zh, '')
  assert.deepEqual(copy.values.thesis_url, [])
  assert.deepEqual(copy.values.awards, [])
  assert.equal(copy.values.class_of, '116')
  assert.ok(!copy.copied.includes('thesis_title_zh'))

  const award = blankEntry('news', records, now)
  award.values = { ...award.values, category: 'Award', award_to: 'undergrad', related_project: 'u-2025-1' }
  assert.equal(copyEntry('news', award, records, now).values.related_project, '')
})

test('不複製：DOI 與由 DOI 帶入的欄位', () => {
  const from = blankEntry('publications', records, now)
  from.values = { ...from.values, doi: '10.4018/JGIM.318661', title: 'T', venue: 'V', authors: 'A', area: ['hci'] }
  from.locked = ['title', 'venue']
  const copy = copyEntry('publications', from, records, now)
  assert.equal(copy.values.doi, '')
  assert.equal(copy.values.title, '')
  assert.equal(copy.values.venue, '')
  assert.equal(copy.values.authors, 'A')
  assert.deepEqual(copy.values.area, ['hci'])
  assert.deepEqual(copy.locked, [])
  assert.ok(copy.copied.includes('authors') && copy.copied.includes('area') && !copy.copied.includes('title'))
})

test('空白的卡片：沒填過任何東西（預設值不算填過）；選了照片就不是空白', () => {
  const blank = blankEntry('projects', records, now)
  assert.equal(blank.values.pi_zh, '許文錦')
  assert.equal(isEmptyEntry('projects', blank, records, now), true)
  assert.equal(isEmptyEntry('projects', { ...blank, values: { ...blank.values, title_zh: '計畫' } }, records, now), false)
  const member = blankEntry('members', records, now)
  assert.equal(isEmptyEntry('members', { ...member, photo: { url: 'blob:x' } }, records, now), false)
})

test('blankValue：專題成員 { list, pending } 都空才算空白（「更多欄位」才不會自動展開）', async () => {
  const { blankValue } = await import('../../admin/src/lib/batch.js')
  assert.equal(blankValue({ list: [], pending: '' }), true)
  assert.equal(blankValue({ list: [], pending: '王' }), false)
  assert.equal(blankValue({ list: ['m-2025-a-ms'], pending: '' }), false)
  assert.equal(blankValue([]), true)
  assert.equal(blankValue(false), true)
  assert.equal(blankValue('  '), true)
  assert.equal(blankValue('字'), false)
})
