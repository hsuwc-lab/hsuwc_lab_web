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
