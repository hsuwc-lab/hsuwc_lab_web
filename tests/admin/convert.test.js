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

const project = {
  id: 'p-202508-pt', status: 'ongoing', title_zh: '計畫', title_en: '', start: '2025-08', end: '', pi_zh: '', pi_en: '',
  funder_zh: '', funder_en: '', project_no: '', area: 'hci,healthcare, consumer-behavior', summary_zh: '', summary_en: '',
  description_zh: '', description_en: '', outcomes_zh: '', outcomes_en: '', member_ids: 'm-2022-li-muheng-phd', collab_fields: 'gone,health',
}
test('多選：逗號後有空格也讀成三項；沒動過不算變更；存檔時不加空格；不認得的 id 保留', () => {
  const form = recordToForm('projects', project)
  assert.deepEqual(form.area, ['hci', 'healthcare', 'consumer-behavior'])
  assert.deepEqual(changedFields('projects', form, project), [])
  assert.equal(formToRecord('projects', { ...form, area: [...form.area, 'ai'] }).area, 'hci,healthcare,consumer-behavior,ai')
  assert.equal(formToRecord('projects', form).collab_fields, 'gone,health')
})
test('研究計畫：結束年月早於開始時擋下', () => {
  const form = { ...recordToForm('projects', project), end: '2025-07' }
  assert.deepEqual(checkRecord('projects', form), { end: '結束年月不能早於開始年月' })
})
test('研究著作來回轉換一次內容不變；年份要西元四位數', () => {
  const pub = {
    id: 'pub-1', year: 2024, type: 'journal', title: 'T', authors: 'A, B', venue: 'V', details: '', doi: '10.1/x', url: '',
    author_role: '', index: 'SCI,Q1', area: 'ecommerce', tags: '', with_students: false, collab_fields: '', featured: true,
  }
  const form = recordToForm('publications', pub)
  const { id, ...rest } = pub
  assert.deepEqual(formToRecord('publications', form), rest)
  assert.deepEqual(changedFields('publications', form, pub), [])
  assert.deepEqual(checkRecord('publications', { ...form, year: '113' }), { year: '請填西元四位數，例如 2024' })
})
