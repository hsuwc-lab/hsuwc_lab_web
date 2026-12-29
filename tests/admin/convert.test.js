// 試算表的值 ↔ 表單的值、有沒有改過、儲存前的檢查：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recordToForm, formToRecord, changedFields, checkRecord } from '../../admin/src/lib/convert.js'

const award = {
  id: 'n-20261224-1', date: '2026-12-24', category: 'Award', title_zh: '獲獎', title_en: '', summary_zh: '', summary_en: '',
  link: '', award_to: 'undergrad', honor: true, related_id: 'u-2025-1',
}

test('消息來回轉換一次內容不變；沒動過時 changedFields 是空的', () => {
  const form = recordToForm('news', award)
  assert.equal(form.related_project, 'u-2025-1')
  assert.equal(form.related_thesis, '')
  const { id, ...rest } = award
  assert.deepEqual(formToRecord('news', form), rest)
  assert.deepEqual(changedFields('news', form, award), [])
})
test('得獎的學位論文和得獎的專題寫同一欄', () => {
  const form = recordToForm('news', { ...award, award_to: 'ms', related_id: 'm-2024-lin-ms' })
  assert.equal(form.related_thesis, 'm-2024-lin-ms')
  assert.equal(form.related_project, '')
  assert.equal(formToRecord('news', form).related_id, 'm-2024-lin-ms')
})
test('分類從獲獎改成別的：獲獎的人、得獎對象、首頁精選一起清空', () => {
  const form = { ...recordToForm('news', award), category: 'News' }
  const record = formToRecord('news', form)
  assert.equal(record.award_to, '')
  assert.equal(record.related_id, '')
  assert.equal(record.honor, false)
  assert.deepEqual(changedFields('news', form, award).sort(), ['award_to', 'category', 'honor', 'related_id'])
})
test('獲獎的人改成碩士生：原本選的專題不適用就清空', () => {
  const record = formToRecord('news', { ...recordToForm('news', award), award_to: 'ms' })
  assert.equal(record.related_id, '')
})
test('必填：出現時才檢查；網址要完整', () => {
  const form = recordToForm('news', { ...award, category: 'News', award_to: '', title_zh: '', link: 'www.x.tw' })
  assert.deepEqual(checkRecord('news', form), { title_zh: '必填', link: '請貼上完整網址，開頭是 https://' })
  assert.deepEqual(checkRecord('news', { ...form, category: 'Award', title_zh: '甲', link: '' }), { award_to: '必填' })
})
