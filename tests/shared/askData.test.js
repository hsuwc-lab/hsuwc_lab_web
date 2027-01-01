// 小幫手答案下方附上的網站資料（問答的 data 欄）：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DATA_CODES, faqData, formatUpdated } from '../../shared/askData.js'

const award = (id, date, to, title = id) => ({ id, date, category: 'Award', award_to: to, title_zh: title, title_en: '', summary_zh: '', summary_en: '', link: '' })
const news = (id, date) => ({ id, date, category: 'News', title_zh: id, title_en: '', summary_zh: '', summary_en: '', link: '' })
const pub = (id, year, featured = false) => ({ id, year, title: `Paper ${id}`, venue: 'J', doi: '', url: `https://x.tw/${id}`, featured })
const member = (id, status, degree, show = true) => ({ id, name_zh: id, name_en: '', status, degree, show, class_of: status === 'alumni' ? 113 : '' })

const data = {
  news: [
    award('a1', '2026-01-01', 'professor'), award('a2', '2025-01-01', 'professor'), award('a3', '2024-01-01', 'professor'),
    award('a4', '2023-01-01', 'professor'), award('u1', '2026-06-01', 'undergrad'), award('m1', '2026-03-01', 'ms'),
    news('n1', '2026-12-01'), news('n2', '2026-11-01'),
  ],
  publications: [pub('p1', 2020), pub('p2', 2024, true), pub('p3', 2022, true), pub('p4', 2023)],
  projects: [
    { id: 'old', status: 'completed', title_zh: '舊計畫', start: '2019-08', end: '2021-07' },
    { id: 'new', status: 'completed', title_zh: '新結案', start: '2023-08', end: '2024-07' },
    { id: 'run', status: 'ongoing', title_zh: '執行中', start: '2022-08', end: '' },
    { id: 'run2', status: 'ongoing', title_zh: '執行中二', start: '2025-08', end: '' },
  ],
  professor: [
    { section: '開設課程', order: 2, text_zh: '顧客關係管理', text_en: 'CRM' },
    { section: '開設課程', order: 1, text_zh: '管理資訊系統', text_en: '' },
    { section: 'Office Hours', order: 1, text_zh: '週一 16:00', text_en: 'Mon 16:00' },
  ],
  research: [{ id: 'hci', order: 2, title_zh: '人機互動', title_en: 'HCI' }, { id: 'health', order: 1, title_zh: '醫療', title_en: 'Health' }],
  members: [
    member('m-phd', 'current', 'phd'), member('m-ms1', 'current', 'ms'), member('m-ms2', 'current', 'ms'),
    member('m-hidden', 'current', 'exchange', false), member('m-alum', 'alumni', 'ms'), member('m-alum-ug', 'alumni', 'undergrad'),
  ],
  meta: { updated_at: '2026-12-31T19:20:00Z', content_updated_at: '2026-12-31T17:00:00Z' },
}
const ids = (result) => result.items.map((item) => item.doc.id)
const ask = (code, options = {}) => faqData(code, data, { lang: 'zh', ...options })

test('頒給教授的獎：總數，最近 3 項，年份', () => {
  const result = ask('awards-professor')
  assert.equal(result.total, 4)
  assert.equal(result.more, true)
  assert.deepEqual(ids(result), ['a1', 'a2', 'a3'])
  assert.equal(result.items[0].label, '2026')
})

test('全部獲獎：學生的獎有身分標籤，教授的沒有', () => {
  const result = ask('awards-all')
  assert.equal(result.total, 6)
  assert.deepEqual(ids(result), ['u1', 'm1', 'a1'])
  assert.deepEqual(result.items.map((item) => item.tagKey ?? ''), ['home.awardTo.undergrad', 'home.awardTo.ms', ''])
})

test('專題的獎：只有專題生的，不寫總數', () => {
  const result = ask('awards-undergrad')
  assert.equal(result.total, undefined)
  assert.deepEqual(ids(result), ['u1'])
  assert.equal(result.more, false)
})

test('著作：總數，最近 3 篇（年份新到舊）', () => {
  const result = ask('publications')
  assert.equal(result.total, 4)
  assert.deepEqual(ids(result), ['p2', 'p4', 'p3'])
})

test('計畫：總數；執行中的優先，最多 3 項，附期間', () => {
  const result = ask('projects')
  assert.equal(result.total, 4)
  assert.deepEqual(ids(result), ['run2', 'run', 'new'])
  assert.deepEqual(result.items[0].period, { start: '2025-08', end: '' })
})

test('消息：最近 3 則（不分種類），不寫總數', () => {
  const result = ask('news')
  assert.equal(result.total, undefined)
  assert.deepEqual(ids(result), ['n1', 'n2', 'u1'])
  assert.equal(result.more, true)
})

test('開設課程、Office Hours：依 order 全部列出，依語言（沒填用另一語言）', () => {
  assert.deepEqual(ask('courses').lines, ['管理資訊系統', '顧客關係管理'])
  assert.deepEqual(ask('courses', { lang: 'en' }).lines, ['管理資訊系統', 'CRM'])
  assert.deepEqual(ask('office-hours', { lang: 'en' }).lines, ['Mon 16:00'])
})

test('研究領域：依 order，每個連到研究成果頁並勾選那個領域', () => {
  assert.deepEqual(ask('research-areas').areas, [
    { id: 'health', title: '醫療', to: { name: 'research', query: { area: 'health' } } },
    { id: 'hci', title: '人機互動', to: { name: 'research', query: { area: 'hci' } } },
  ])
})

test('成員：現任各身分的人數（不含未公開、沒有人的身分不列）＋碩博士畢業生', () => {
  assert.deepEqual(ask('members'), { current: [{ degree: 'phd', n: 1 }, { degree: 'ms', n: 2 }], graduates: 1 })
})

test('推薦論文：從代表著作挑一篇；換一篇不會換到同一篇；只有一篇時不能換', () => {
  for (const random of [0, 0.5, 0.99]) {
    const result = ask('recommend', { random: () => random, except: 'p2' })
    assert.deepEqual(ids(result), ['p3'])
    assert.equal(result.canChange, true)
  }
  const one = faqData('recommend', { publications: [pub('p9', 2020, true)] }, { lang: 'zh', except: 'p9' })
  assert.deepEqual(ids(one), ['p9'])
  assert.equal(one.canChange, false)
})

test('最後更新：讀 content_updated_at，日期用台灣時間、依語言寫法', () => {
  // 17:00Z 是台灣時間隔天凌晨 1 點
  assert.deepEqual(ask('updated'), { date: '2027 年 1 月 1 日' })
  assert.deepEqual(ask('updated', { lang: 'en' }), { date: 'January 1, 2027' })
  assert.equal(formatUpdated('不是日期', 'zh'), '')
})

test('每個代碼沒有資料時回傳 null（畫面就不顯示「共 0 項」）；menu、tour 是按鈕，一定有', () => {
  for (const code of DATA_CODES.filter((c) => !['menu', 'tour'].includes(c))) assert.equal(faqData(code, {}, { lang: 'zh' }), null, code)
  assert.deepEqual(faqData('menu', {}, { lang: 'zh' }), { menu: true })
  assert.deepEqual(faqData('tour', {}, { lang: 'zh' }), { tour: true })
  // 只有 updated_at、沒有 content_updated_at（第三段之前的 meta.json）
  assert.equal(faqData('updated', { meta: { updated_at: '2026-12-31T00:00:00Z' } }, { lang: 'zh' }), null)
  // 只有沒公開的成員、也沒有校友
  assert.equal(faqData('members', { members: [member('x', 'current', 'ms', false)] }, { lang: 'zh' }), null)
  // 沒有代表著作
  assert.equal(faqData('recommend', { publications: [pub('p1', 2020)] }, { lang: 'zh' }), null)
})

test('不認得的代碼、空白：null', () => {
  assert.equal(faqData('', data, { lang: 'zh' }), null)
  assert.equal(faqData('weather', data, { lang: 'zh' }), null)
})

test('舊 JSON 缺欄位不報錯', () => {
  const old = {
    news: [{ id: 'x', category: 'Award' }],
    publications: [{ id: 'p', title: 'Old' }],
    projects: [{ id: 'q' }],
    professor: [{ section: '開設課程' }],
    members: [{ id: 'm', show: true }],
  }
  for (const code of DATA_CODES) faqData(code, old, { lang: 'en' })
  assert.equal(faqData('awards-all', old, { lang: 'zh' }).total, 1)
})

test('隨便看看：從專欄、著作、專題隨機一筆；再換一個不會換到同一筆；只有一筆時不能換', () => {
  const pool = {
    publications: [pub('p1', 2020)],
    columns: [{ id: 'c1', title_zh: '專欄', publish: true }],
    undergrad_projects: [{ id: 'u1', title_zh: '專題', show: true }],
    news: [news('n1', '2026-01-01')],   // 消息不在隨機的範圍
  }
  for (const random of [0, 0.4, 0.99]) {
    const result = faqData('random', pool, { lang: 'zh', random: () => random, except: 'publications:p1' })
    assert.notEqual(`${result.items[0].doc.kind}:${result.items[0].doc.id}`, 'publications:p1')
    assert.ok(['columns', 'undergrad'].includes(result.items[0].doc.kind))
    assert.equal(result.canChange, true)
  }
  const one = faqData('random', { publications: [pub('p1', 2020)] }, { lang: 'zh', except: 'publications:p1' })
  assert.equal(one.items[0].doc.id, 'p1')
  assert.equal(one.canChange, false)
  assert.equal(faqData('random', { news: [news('n1', '2026-01-01')] }, { lang: 'zh' }), null)
})
