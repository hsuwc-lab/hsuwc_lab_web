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
  assert.equal(checkRecord(TAB, typing).members, '輸入框還有字，請從名單選一位，或把字清掉')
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

test('從專題新增獲獎消息：標題與摘要的範例放在 state.examples（灰字），不是表單的值', async () => {
  const { sheet, form } = setup()
  sheet.seed(TAB, [old])
  form.open('news', null, { category: 'Award', award_to: 'undergrad', related_project: 'u-2025-1', examples: { title_zh: '甲獲', summary_zh: '恭賀' } })
  assert.equal(form.state.values.title_zh, '')
  assert.deepEqual(form.state.examples, { title_zh: '甲獲', summary_zh: '恭賀' })
  assert.equal(form.dirty.value, false)
  form.open('news', null)
  assert.deepEqual(form.state.examples, {})
})

test('從專題新增獲獎消息：先填好分類、獲獎的人、得獎的專題；標題空白；先填好的不算改過', async () => {
  const { sheet, form } = setup()
  sheet.seed(TAB, [old])
  form.open('news', null, { category: 'Award', award_to: 'undergrad', related_project: 'u-2025-1' })
  const { values } = form.state
  assert.deepEqual([values.category, values.award_to, values.related_project, values.title_zh], ['Award', 'undergrad', 'u-2025-1', ''])
  assert.equal(form.dirty.value, false)
  form.input('title_zh', '專題競賽佳作')
  assert.equal(await form.save(), true)
  assert.equal(sheet.records('news')[0].related_id, 'u-2025-1')
})

test('已經有一則沒存的新消息草稿：不蓋掉，打開那份草稿（restored）', () => {
  const { form } = setup()
  form.open('news', null)
  form.input('title_zh', '寫到一半的消息')
  form.open('news', null, { category: 'Award', award_to: 'undergrad', related_project: 'u-2025-1' })
  assert.equal(form.state.values.title_zh, '寫到一半的消息')
  assert.equal(form.state.values.related_project, '')
  assert.equal(form.state.restored, true)
})

test('刪除專題：還連著獲獎消息就擋下並列出；刪除成員被專題擋下時列出專題', async () => {
  const { references } = await import('../../admin/src/lib/refs.js')
  const records = {
    news: [{ id: 'n-1', title_zh: '專題獲獎', category: 'Award', related_id: 'u-2025-1' }],
    undergrad_projects: [old],
  }
  assert.deepEqual(references(TAB, 'u-2025-1', records).map((r) => [r.tab, r.id]), [['news', 'n-1']])
  assert.deepEqual(references('members', 'm-2025-chen-pohan-ms', records).map((r) => [r.tab, r.id]), [[TAB, 'u-2025-1']])
})

test('新增專題勾「有獲獎」：存好後用新的 id 接著新增獲獎消息；沒勾就不跳轉；勾選不算改過、不寫進試算表', async () => {
  const opened = []
  const { sheet, form } = setup({}, { addAward: (id) => opened.push(id) })
  form.open(TAB, null)
  form.input('year', '2026')
  form.input('title_zh', '有獲獎的專題')
  form.input('award_news', true)
  assert.equal(await form.save(), true)
  assert.deepEqual(opened, ['u-2026-1'])
  assert.equal('award_news' in sheet.records(TAB)[0], false)

  form.open(TAB, null)
  form.input('year', '2026')
  form.input('title_zh', '沒獲獎的專題')
  assert.equal(await form.save(), true)
  assert.deepEqual(opened, ['u-2026-1'])
})

test('消息：獲獎時標題與摘要有寫法提示；欄位順序是獲獎的人、標題、得獎的專題、摘要', async () => {
  const { RECORDS } = await import('../../admin/src/records.js')
  const fields = RECORDS.news.fields
  const keys = fields.map((f) => f.key)
  assert.deepEqual(keys.slice(0, 7), ['category', 'date', 'award_to', 'title', 'related_project', 'related_thesis', 'summary'])
  const hint = (key, values) => { const f = fields.find((x) => x.key === key); return typeof f.hint === 'function' ? f.hint(values, {}) : f.hint ?? '' }
  assert.match(hint('title', { category: 'Award' }), /^範例：王小明、李小華獲全國大專校院智慧創新競賽佳作。\n注意：不用寫年份/)
  assert.equal(hint('title', { category: 'News' }), '')
  const example = (key, values, column) => fields.find((x) => x.key === key).example(values, column)
  assert.equal(example('title', { category: 'Award' }, 'title_zh'), '王小明、李小華獲全國大專校院智慧創新競賽佳作')
  assert.match(example('summary', { category: 'Award' }, 'summary_zh'), /^恭賀團隊成員王小明、李小華/)
  assert.equal(example('summary', { category: 'News' }, 'summary_zh'), '')
  assert.match(hint('summary', { category: 'Event' }), /活動時間、地點/)
})

test('刪除專題被獲獎消息擋下：列出那幾則讓使用者勾；全部勾才能和專題一起刪除，沒勾完就刪不掉', async () => {
  const { sheet, form } = setup()
  sheet.seed(TAB, [old])
  sheet.seed('news', [
    { id: 'n-20250101-1', date: '2025-01-01', category: 'Award', title_zh: '獎一', award_to: 'undergrad', related_id: 'u-2025-1', honor: false },
    { id: 'n-20250201-1', date: '2025-02-01', category: 'Award', title_zh: '獎二', award_to: 'undergrad', related_id: 'u-2025-1', honor: false },
  ])
  form.open(TAB, 'u-2025-1')
  assert.equal(await form.remove(), false)
  assert.deepEqual(form.state.cascade.map((n) => n.id), ['n-20250101-1', 'n-20250201-1'])

  // 沒勾完：照樣擋下，什麼都不刪
  assert.equal(await form.removeWith(['n-20250101-1']), false)
  assert.equal(sheet.records(TAB).length, 1)
  assert.equal(sheet.records('news').length, 2)

  assert.equal(await form.removeWith(['n-20250101-1', 'n-20250201-1']), true)
  assert.equal(sheet.records(TAB).length, 0)
  assert.equal(sheet.records('news').length, 0)
  assert.equal(form.state.cascade, null)
})

test('一併刪除時，其中一則消息剛被別人改過：清單換成最新內容、說明是哪一則，專題表單不動；再確認一次就刪得掉', async () => {
  const { sheet, form } = setup()
  sheet.seed(TAB, [old])
  sheet.seed('news', [{ id: 'n-20250101-1', date: '2025-01-01', category: 'Award', title_zh: '獎一', award_to: 'undergrad', related_id: 'u-2025-1', honor: false }])
  form.open(TAB, 'u-2025-1')
  await form.remove()
  // 別人在試算表改了那則消息的標題（我這邊讀到的還是舊的：真的後台只有自己存檔時才重新讀）
  const stale = sheet.store.records
  const other = setup({}, { sheet }).form
  other.open('news', 'n-20250101-1')
  other.input('title_zh', '獎一（別人改過）')
  assert.equal(await other.save(), true)
  sheet.store.records = stale

  assert.equal(await form.removeWith(['n-20250101-1']), false)
  assert.deepEqual(form.state.cascade.map((n) => n.title), ['獎一（別人改過）'])
  assert.match(form.state.message, /消息「獎一（別人改過）」在你打開之後被別人改過/)
  assert.equal(form.state.values.title_zh, '舊題目')
  assert.equal(form.state.opened.id, 'u-2025-1')

  assert.equal(await form.removeWith(['n-20250101-1']), true)
  assert.equal(sheet.records(TAB).length, 0)
  assert.equal(sheet.records('news').length, 0)
})

test('一併刪除的消息：草稿一起清掉', async () => {
  const { sheet, drafts, form } = setup()
  sheet.seed(TAB, [old])
  sheet.seed('news', [{ id: 'n-20250101-1', date: '2025-01-01', category: 'Award', title_zh: '獎一', award_to: 'undergrad', related_id: 'u-2025-1', honor: false }])
  form.open('news', 'n-20250101-1')
  form.input('summary_zh', '改到一半')
  assert.ok(drafts.get('news:n-20250101-1'))
  form.open(TAB, 'u-2025-1')
  await form.remove()
  assert.equal(await form.removeWith(['n-20250101-1']), true)
  assert.equal(drafts.get('news:n-20250101-1'), null)
})

test('打開的那一筆已經不在試算表（被刪除）：回傳 false、草稿不刪，讓使用者自己決定（discardDraft 才刪）', () => {
  const { drafts, form } = setup()
  drafts.set('news:n-gone-1', { opened: { id: 'n-gone-1' }, values: { title_zh: '我打的字' } })
  assert.equal(form.open('news', 'n-gone-1'), false)
  assert.ok(drafts.get('news:n-gone-1'))
  form.discardDraft('news:n-gone-1')
  assert.equal(drafts.get('news:n-gone-1'), null)
})

test('勾了「有獲獎」但存檔是為了離開（換到別的地方）：不打開獲獎消息，提示記得回來新增', async () => {
  const opened = []
  const { form, toasts } = setup({}, { addAward: (id) => opened.push(id) })
  form.open(TAB, null)
  form.input('year', '2026')
  form.input('title_zh', '有獲獎的專題')
  form.input('award_news', true)
  assert.equal(await form.save({ leaving: true }), true)
  assert.deepEqual(opened, [])
  assert.ok(toasts.includes('專題已存好，記得回到這個專題新增獲獎消息'))
})
