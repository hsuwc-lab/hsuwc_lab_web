// 共用檢查規則的測試：npm test
// 用 Node 內建的 node:test，不另外裝測試套件
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TABS } from '../../shared/schema.js'
import { validate } from '../../shared/validate.js'

// 每個分頁都是空陣列；professor 放「基本資料」必要的 3 列，否則一定有錯誤
function emptyData() {
  const data = Object.fromEntries(Object.keys(TABS).map((tab) => [tab, []]))
  data.professor = ['name', 'title', 'photo'].map((key) => ({ section: '基本資料', key, text_zh: '', text_en: '' }))
  return data
}

test('基本資料齊全時沒有錯誤', () => {
  assert.deepEqual(validate(emptyData()).errors, [])
})

test('成員 id 結尾和身分不一致是錯誤', () => {
  const data = emptyData()
  data.members = [{ id: 'm-2025-chen-pohan-ms', degree: 'phd', name_zh: '陳柏翰' }]
  assert.equal(validate(data).errors.length, 1)
})

test('計畫列了不存在的成員是錯誤', () => {
  const data = emptyData()
  data.projects = [{ id: 'p-202608-1', member_ids: 'm-none' }]
  assert.match(validate(data).errors[0], /m-none/)
})

// 下面四種只警告、不停止同步：資料關聯斷掉不該讓整個網站停在舊內容
function warnsOnce(data, id) {
  const { errors, warnings } = validate(data)
  assert.deepEqual(errors, [])
  assert.equal(warnings.length, 1, warnings.join('\n'))
  assert.match(warnings[0], new RegExp(id))
}

test('news 的 related_id 找不到對象是警告', () => {
  const data = emptyData()
  data.news = [{ id: 'n-20261224-1', date: '2026-12-24', category: 'Award', award_to: 'undergrad', related_id: 'u-9999-1' }]
  warnsOnce(data, 'n-20261224-1')
})

test('news 的 related_id 對到專題或成員就沒有警告', () => {
  const data = emptyData()
  data.members = [{ id: 'm-2025-chen-pohan-ms', degree: 'ms', show: true }]
  data.undergrad_projects = [{ id: 'u-2026-1', year: 2026 }]
  data.news = [
    { id: 'n-20261224-1', date: '2026-12-24', category: 'Award', award_to: 'undergrad', related_id: 'u-2026-1' },
    { id: 'n-20261224-2', date: '2026-12-24', category: 'Award', award_to: 'ms', related_id: 'm-2025-chen-pohan-ms' },
  ]
  assert.deepEqual(validate(data), { errors: [], warnings: [] })
})

test('專題的 video_url 不是 YouTube 是警告', () => {
  const data = emptyData()
  data.undergrad_projects = [{ id: 'u-2026-1', year: 2026, video_url: 'https://vimeo.com/1' }]
  warnsOnce(data, 'u-2026-1')
})

test('成員的論文網址有不完整的是警告', () => {
  const data = emptyData()
  data.members = [{ id: 'm-2025-chen-pohan-ms', degree: 'ms', show: true, thesis_url: 'https://a.tw/1\nabc' }]
  warnsOnce(data, 'm-2025-chen-pohan-ms')
})

test('專題的成員 id 找不到是警告', () => {
  const data = emptyData()
  data.undergrad_projects = [{ id: 'u-2026-1', year: 2026, members: 'm-2099-none-ms、許家瑜' }]
  warnsOnce(data, 'u-2026-1')
})

test('專題的成員 id 對到未公開的成員是警告', () => {
  const data = emptyData()
  data.members = [{ id: 'm-2025-chen-pohan-ms', degree: 'ms', show: false }]
  data.undergrad_projects = [{ id: 'u-2026-1', year: 2026, members: 'm-2025-chen-pohan-ms' }]
  warnsOnce(data, 'u-2026-1')
})

test('消息的相關連結有不完整的一行是警告', () => {
  const data = emptyData()
  data.news = [{ id: 'n-20260101-1', date: '2026-01-01', category: 'News', link: 'https://a.tw/1\nabc' }]
  warnsOnce(data, 'n-20260101-1')
})

test('專欄作者：直接打的姓名、professor 不警告；成員 id 找不到才警告', () => {
  const data = emptyData()
  data.columns = [{ id: 'c-1', date: '2026-01-01', author_ids: 'professor,王小明', publish: true }]
  assert.equal(validate(data).warnings.filter((w) => w.includes('c-1')).length, 0)
  data.columns = [{ id: 'c-2', date: '2026-01-01', author_ids: 'm-2099-none-ms', publish: true }]
  warnsOnce(data, 'c-2')
})
