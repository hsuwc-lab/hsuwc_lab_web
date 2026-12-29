// Google 回應的狀態碼 → 錯誤種類 → 畫面上的中文說明
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { kindOf, messageOf, GoogleError, alertTitle } from '../../admin/src/lib/errors.js'

test('Google 的狀態碼對應到錯誤種類', () => {
  assert.equal(kindOf(401), 'expired')
  assert.equal(kindOf(403), 'forbidden')
  assert.equal(kindOf(429), 'quota')
  assert.equal(kindOf(500), 'other')
})

test('每種錯誤都有中文說明', () => {
  assert.equal(messageOf('expired'), '登入已過期，請重新登入。你填的內容還在')
  assert.equal(messageOf('forbidden'), '這個帳號沒有編輯權限，請改用研究室共用帳號')
  assert.equal(messageOf('quota'), 'Google 暫時限制讀寫次數，請等一分鐘再試')
  assert.equal(messageOf('network'), '連不上 Google，請檢查網路後再試')
  assert.equal(messageOf('other'), 'Google 沒有回應，請稍後再試')
  assert.equal(messageOf('不認得'), 'Google 沒有回應，請稍後再試')
})

test('GoogleError 帶著種類，說明就是中文', () => {
  const error = new GoogleError('quota')
  assert.ok(error instanceof Error)
  assert.equal(error.kind, 'quota')
  assert.equal(error.message, 'Google 暫時限制讀寫次數，請等一分鐘再試')
})

test('畫面中間的錯誤標題：刪除被引用擋下是「不能刪除」，其他是「儲存失敗」', () => {
  assert.equal(alertTitle({ refs: [{ tab: 'projects', id: 'p-1', title: '計畫' }] }), '不能刪除')
  assert.equal(alertTitle({ refs: [] }), '儲存失敗')
  assert.equal(alertTitle({}), '儲存失敗')
})
