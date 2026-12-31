// 整理名稱頁的原地編輯：有沒有改過（lib/tidyEdit.js）：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nameEdited } from '../../admin/src/lib/tidyEdit.js'

test('nameEdited：比對去掉前後空白的原文，只改大小寫也算改過；只多了前後空白不算', () => {
  const start = { zh: '健康', en: 'Health', group: '醫藥衛生' }
  assert.equal(nameEdited(start, { ...start, en: 'HEALTH' }), true)
  assert.equal(nameEdited({ zh: 'ai', en: '', group: '' }, { zh: 'AI', en: '', group: '' }), true)
  assert.equal(nameEdited(start, { ...start, zh: ' 健康 ', en: 'Health ' }), false)
  assert.equal(nameEdited(start, { ...start, group: '' }), true)
})
