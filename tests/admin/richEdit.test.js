// 「加入專題」的小標題、列點按鈕：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { toggleLines } from '../../admin/src/lib/richEdit.js'

test('游標所在的一行加上小標題，再按一次取消', () => {
  const text = '報名方式\n寄信給老師'
  const on = toggleLines(text, 2, 2, '# ')
  assert.equal(on.text, '# 報名方式\n寄信給老師')
  assert.deepEqual([on.start, on.end], [0, 6])
  assert.equal(toggleLines(on.text, 3, 3, '# ').text, text)
})

test('選取多行：每一行都加列點，空白行不動；全部都有才取消', () => {
  const text = 'a\n\nb\n- c'
  assert.equal(toggleLines(text, 0, text.length, '- ').text, '- a\n\n- b\n- c')
  assert.equal(toggleLines('- a\n- b', 0, 7, '- ').text, 'a\nb')
})

test('小標題改成列點；全形符號也認得', () => {
  assert.equal(toggleLines('# a', 0, 0, '- ').text, '- a')
  assert.equal(toggleLines('＃ a', 0, 0, '# ').text, 'a')
  assert.equal(toggleLines('－　a', 0, 0, '- ').text, 'a')
})

test('空白的一行：直接放上符號，游標在符號後面', () => {
  const result = toggleLines('a\n', 2, 2, '- ')
  assert.equal(result.text, 'a\n- ')
  assert.deepEqual([result.start, result.end], [4, 4])
})

test('選取結束在下一行的開頭時，不算下一行', () => {
  assert.equal(toggleLines('a\nb', 0, 2, '- ').text, '- a\nb')
})
