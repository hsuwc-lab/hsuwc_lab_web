// 歷屆專題（records.js 的 undergrad_projects）：成員欄的讀寫、檢查、id、斷線後再存、新增多筆的複製：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recordToForm, formToRecord, changedFields, checkRecord } from '../../admin/src/lib/convert.js'
import { makeId } from '../../admin/src/lib/ids.js'
import { blankEntry, copyEntry } from '../../admin/src/lib/batch.js'
import { setup } from './helpers/fakeSheet.js'

const TAB = 'undergrad_projects'
const old = { id: 'u-2025-1', year: 2025, title_zh: '舊題目', title_en: '', desc_zh: '', desc_en: '', members: '陳品豪、伊東和毅，m-2025-chen-pohan-ms', order: 3, show: true, video_url: '' }

test('成員：頓號、全形逗號混用讀成清單，順序不變；沒改就沒有變更', () => {
  const form = recordToForm(TAB, old)
  assert.deepEqual(form.members, { list: ['陳品豪', '伊東和毅', 'm-2025-chen-pohan-ms'], pending: '' })
  assert.deepEqual(changedFields(TAB, form, old), [])
})

test('只改題目：不動成員那一格；改了成員才寫，寫成半形逗號分隔', () => {
  const form = recordToForm(TAB, old)
  assert.deepEqual(changedFields(TAB, { ...form, title_zh: '新題目' }, old), ['title_zh'])
  const moved = { ...form, members: { list: ['伊東和毅', '陳品豪', 'm-2025-chen-pohan-ms'], pending: '' } }
  assert.deepEqual(changedFields(TAB, moved, old), ['members'])
  assert.equal(formToRecord(TAB, moved).members, '伊東和毅,陳品豪,m-2025-chen-pohan-ms')
})

test('成員輸入框還有字沒加入：算有變更、擋下存檔，但不寫進試算表', () => {
  const form = recordToForm(TAB, old)
  const typing = { ...form, members: { ...form.members, pending: '王小明' } }
  assert.deepEqual(changedFields(TAB, typing, old), ['members'])
  assert.equal(checkRecord(TAB, typing).members, '還有名字沒加入，請按「加入」或清掉')
  assert.equal(formToRecord(TAB, typing).members, formToRecord(TAB, form).members)
})

test('年份必填、西元四位數；影片只收 https 的 YouTube', () => {
  const base = { ...recordToForm(TAB, old) }
  assert.equal(checkRecord(TAB, { ...base, year: '' }).year, '必填')
  assert.equal(checkRecord(TAB, { ...base, year: '114' }).year, '請填西元四位數，例如 2025')
  assert.equal(checkRecord(TAB, { ...base, year: '2025' }).year, undefined)
  const video = (url) => checkRecord(TAB, { ...base, video_url: url }).video_url
  assert.equal(video(''), undefined)
  assert.equal(video('https://youtu.be/abc'), undefined)
  assert.equal(video('https://youtube.com.evil.tw/x'), '請貼上 YouTube 網址，開頭是 https://')
  assert.equal(video('http://youtu.be/abc'), '請貼上 YouTube 網址，開頭是 https://')
  assert.equal(checkRecord(TAB, { ...base, title_zh: '' }).title_zh, '必填')
})

test('id：u-年份-流水號，已有就往後加', () => {
  assert.equal(makeId(TAB, { year: 2026 }, []), 'u-2026-1')
  assert.equal(makeId(TAB, { year: 2026 }, ['u-2026-1', 'u-2025-2']), 'u-2026-2')
})

test('新增：預設今年、顯示；order 不在表單、新增時空白，修改時不動', async () => {
  const { sheet, form } = setup()
  sheet.seed(TAB, [old])
  form.open(TAB, null)
  assert.equal(form.state.values.year, String(new Date().getFullYear()))
  assert.equal(form.state.values.show, true)
  assert.equal('order' in formToRecord(TAB, form.state.values), false)
  form.input('year', '2026')
  form.input('title_zh', '新專題')
  assert.equal(await form.save(), true)
  const added = sheet.records(TAB).find((p) => p.id === 'u-2026-1')
  assert.equal(added.order, null)
  form.open(TAB, 'u-2025-1')
  form.input('title_zh', '改過的題目')
  assert.equal(await form.save(), true)
  const changed = sheet.records(TAB).find((p) => p.id === 'u-2025-1')
  assert.equal(changed.order, 3)
  assert.equal(changed.members, old.members)   // 原本用頓號分隔的姓名沒被改寫
})

test('新增斷線但其實寫進去了，改了年份再存：只有一筆，沿用原本的 id', async () => {
  const { sheet, form } = setup()
  form.open(TAB, null)
  form.input('year', '2026')
  form.input('title_zh', '新專題')
  sheet.fail = ['after']
  assert.equal(await form.save(), false)
  const id = form.state.newId
  form.input('year', '2025')
  assert.equal(await form.save(), true)
  assert.deepEqual(sheet.records(TAB).map((p) => [p.id, p.year]), [[id, 2025]])
})

test('新增斷線、沒寫進去，改了年份再存：id 跟著年份重新產生', async () => {
  const { sheet, form } = setup()
  form.open(TAB, null)
  form.input('year', '2026')
  form.input('title_zh', '新專題')
  sheet.fail = ['before']
  assert.equal(await form.save(), false)
  form.input('year', '2025')
  assert.equal(await form.save(), true)
  assert.deepEqual(sheet.records(TAB).map((p) => p.id), ['u-2025-1'])
})

test('新增多筆：複製上一筆只複製年份與「顯示在網站上」', () => {
  const records = {}
  const first = blankEntry(TAB, records)
  first.values = { ...first.values, year: '2024', show: false, title_zh: '題目', desc_zh: '介紹', members: { list: ['王小明'], pending: '' }, video_url: 'https://youtu.be/a' }
  const copy = copyEntry(TAB, first, records)
  assert.equal(copy.values.year, '2024')
  assert.equal(copy.values.show, false)
  assert.equal(copy.values.title_zh, '')
  assert.equal(copy.values.desc_zh, '')
  assert.deepEqual(copy.values.members, { list: [], pending: '' })
  assert.equal(copy.values.video_url, '')
})
