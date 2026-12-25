// 存檔前比對：只寫改過的格子、同一格被別人改過才算衝突：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { planSave, newErrors } from '../../admin/src/lib/save.js'

const opened = { value_zh: '舊', value_en: 'old' }
test('只寫改過的格子；對方改別格不算衝突', () => {
  assert.deepEqual(planSave({ opened, current: { value_zh: '舊', value_en: 'theirs' }, values: { value_zh: '新', value_en: 'old' } }),
    { changes: { value_zh: '新' }, conflicts: [] })
})
test('同一格被別人改過才是衝突', () => {
  assert.deepEqual(planSave({ opened, current: { value_zh: '對方', value_en: 'old' }, values: { value_zh: '新', value_en: 'old' } }).conflicts,
    [{ field: 'value_zh', mine: '新', theirs: '對方' }])
})
test('試算表已經是我要存的內容，就沒有要寫的，也不是衝突', () => {
  const values = { value_zh: '新', value_en: 'old' }
  assert.deepEqual(planSave({ opened, current: values, values }), { changes: {}, conflicts: [] })
})
test('換行與前後空白不算不同', () => {
  assert.deepEqual(planSave({ opened: { value_zh: 'a\r\nb ' }, current: { value_zh: ' a\nb' }, values: { value_zh: 'a\nb' } }),
    { changes: {}, conflicts: [] })
})
test('清空一格也是修改', () => {
  assert.deepEqual(planSave({ opened, current: opened, values: { value_zh: '', value_en: 'old' } }),
    { changes: { value_zh: '' }, conflicts: [] })
})
test('只擋這次存檔新造成的錯誤', () => {
  assert.deepEqual(newErrors(['A'], ['A']), [])
  assert.deepEqual(newErrors(['A'], ['A', 'B']), ['B'])
})
