// 後台可以新增、修改的資料（records.js）：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RECORDS, fieldsOf, columnsOf, recordKey, splitRecordKey } from '../../admin/src/records.js'
import { TABS } from '../../shared/schema.js'

test('每個欄位都寫進試算表真的有的欄；介面上沒有英文代碼', () => {
  for (const [tab, record] of Object.entries(RECORDS)) {
    for (const field of fieldsOf(tab)) {
      for (const column of columnsOf(field)) assert.ok(column in TABS[tab].fields, `${tab}.${column}`)
      assert.doesNotMatch(field.label, /[a-z]_|^[a-z]+$/, field.label)
    }
    assert.ok(record.label && record.page)
  }
})
test('消息新增時預設今天、分類是消息', () => {
  const values = RECORDS.news.defaults({ news: [] }, new Date(2026, 11, 29, 14, 5))
  assert.equal(values.date, '2026-12-29')
  assert.equal(values.category, 'News')
})
test('首頁精選的提示算出目前已勾幾則', () => {
  const honor = fieldsOf('news').find((field) => field.key === 'honor')
  const records = { news: [{ category: 'Award', honor: true }, { category: 'Award', honor: false }, { category: 'News', honor: true }] }
  assert.equal(honor.hint({}, records), '首頁最多顯示 5 則，目前已勾 1 則')
})
test('得獎的學位論文只列出該身分的畢業生', () => {
  const thesis = fieldsOf('news').find((field) => field.key === 'related_thesis')
  const records = { members: [
    { id: 'm-2020-a-ms', name_zh: '甲', status: 'alumni', degree: 'ms', thesis_title_zh: '論文甲' },
    { id: 'm-2020-b-phd', name_zh: '乙', status: 'alumni', degree: 'phd' },
    { id: 'm-2025-c-ms', name_zh: '丙', status: 'current', degree: 'ms' },
  ] }
  assert.deepEqual(thesis.options(records, { award_to: 'ms' }), [{ value: 'm-2020-a-ms', label: '甲　論文甲' }])
})
test('預覽的 data-edit：分頁:id；新增的是分頁:new', () => {
  assert.equal(recordKey('news', 'n-1'), 'news:n-1')
  assert.deepEqual(splitRecordKey('news:new'), { tab: 'news', id: null })
  assert.deepEqual(splitRecordKey('news:n-1'), { tab: 'news', id: 'n-1' })
  assert.equal(splitRecordKey('settings:email'), null)
})
