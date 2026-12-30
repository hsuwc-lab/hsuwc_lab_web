// 說明要不要移進格子裡當灰字（lib/hint.js）：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hintInside } from '../../admin/src/lib/hint.js'

test('多行的框一律移進去；一行的框 30 字以內、沒有換行才移進去；沒有說明是空字串', () => {
  assert.equal(hintInside('最多顯示 2 行，建議中文 36 字、英文 12 個單字以內，再長會被截掉', true), '最多顯示 2 行，建議中文 36 字、英文 12 個單字以內，再長會被截掉')
  assert.equal(hintInside('第一行\n第二行', true), '第一行\n第二行')
  assert.equal(hintInside('西元，例如 2025', false), '西元，例如 2025')
  assert.equal(hintInside('第一行\n第二行', false), '')
  assert.equal(hintInside('一'.repeat(31), false), '')
  assert.equal(hintInside('', true), '')
  assert.equal(hintInside(undefined, false), '')
})
