// 訪客導覽的三個頁面（首頁與小幫手共用）：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { VISITOR_GUIDE } from '../../src/utils/visitorGuide.js'

test('三個頁面都有標題、要去的頁面名稱（more）與連結；小幫手顯示成「標題：頁面 →」', () => {
  assert.equal(VISITOR_GUIDE.length, 3)
  for (const item of VISITOR_GUIDE) {
    assert.ok(item.label && item.more && item.to?.name, JSON.stringify(item))
  }
})
