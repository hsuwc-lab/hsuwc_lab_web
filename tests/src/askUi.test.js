// 小幫手畫面上的小判斷：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chooseLeadKey, openFocusTarget } from '../../src/utils/askUi.js'

test('打開面板：電腦版焦點在輸入框；720px 以下或觸控裝置在面板本身（不跳出鍵盤）', () => {
  assert.equal(openFocusTarget({ narrow: false, touch: false }), 'input')
  assert.equal(openFocusTarget({ narrow: true, touch: false }), 'panel')
  assert.equal(openFocusTarget({ narrow: false, touch: true }), 'panel')   // 平板橫放：比 720px 寬，但是用手指
  assert.equal(openFocusTarget({ narrow: true, touch: true }), 'panel')
})

test('讓訪客選：只有一個選項時問「是這個嗎」，兩個以上問「哪一個」', () => {
  assert.equal(chooseLeadKey(1), 'ask.isThisOne')
  assert.equal(chooseLeadKey(2), 'ask.whichOne')
  assert.equal(chooseLeadKey(3), 'ask.whichOne')
})
