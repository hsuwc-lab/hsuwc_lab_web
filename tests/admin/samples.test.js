// 存檔前提醒「內容還是範例」（lib/samples.js）：和範例完全相同、或還有沒填的「」""；不擋存檔，和英文提醒合成一個視窗：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setup, setupBatch } from './helpers/fakeSheet.js'
import { leftoverSamples } from '../../admin/src/lib/samples.js'

const TITLE = '王小明、李小華獲全國大專校院智慧創新競賽佳作'

test('leftoverSamples：和範例相同、還有「」或 "" 才算；空白、打開時就是這樣沒改的不算', () => {
  assert.deepEqual(leftoverSamples([
    { label: '甲', value: ` ${TITLE} `, example: TITLE },
    { label: '乙', value: '恭賀…獲得「」。', example: '' },
    { label: '丙', value: 'winning "" with', example: '' },
    { label: '丁', value: '', example: TITLE },
    { label: '戊', value: '自己寫的', example: TITLE },
    { label: '己', value: TITLE, example: TITLE, was: TITLE },
  ]), ['甲', '乙', '丙'])
})

test('單筆：標題還是範例 → 和英文提醒合成一次詢問；選「回去修改」不存', async () => {
  const asked = []
  const { sheet, form } = setup({}, { ask: async (lists) => { asked.push(lists); return false } })
  form.open('news', null)
  form.input('category', 'Award')
  form.input('award_to', 'ms')
  form.input('title_zh', TITLE)
  assert.equal(await form.save(), false)
  assert.deepEqual(asked, [{ english: ['標題'], samples: ['標題（中文）'] }])
  assert.equal(sheet.records('news').length, 0)
})

test('從專題帶入的範例：重新整理、從草稿找回後也認得出來；摘要還有「」也算', async () => {
  const first = setup()
  const { sheet, drafts } = first
  first.form.open('news', null, { category: 'Award', award_to: 'undergrad', examples: { title_zh: '甲獲', summary_zh: '恭賀甲以「題目」參賽，獲得「」。' } })
  first.form.input('title_zh', '甲獲')
  first.form.input('summary_zh', '恭賀甲以「題目」參賽，獲得「」。')
  const asked = []
  const again = setup({}, { sheet, drafts, ask: async (lists) => { asked.push(lists.samples); return true } }).form
  again.open('news', null)
  assert.equal(await again.save(), true)
  assert.deepEqual(asked, [['標題（中文）', '摘要（中文）']])
})

test('舊資料本來就和範例一樣、這次沒改那一格：不再問', async () => {
  const asked = []
  const { sheet, form } = setup({}, { ask: async (lists) => { asked.push(lists); return true } })
  sheet.seed('news', [{ id: 'n-20260101-1', date: '2026-01-01', category: 'Award', award_to: 'ms', title_zh: TITLE, title_en: 'T', summary_zh: '', summary_en: '', honor: false }])
  form.open('news', 'n-20260101-1')
  form.input('date', '2026-01-02')
  assert.equal(await form.save(), true)
  assert.deepEqual(asked, [])
})

test('新增多筆：寫成「第 N 筆的…」，和英文提醒一起只問一次', async () => {
  const asked = []
  const { batch } = setupBatch({}, { ask: async (lists) => { asked.push(lists); return false } })
  batch.open('news')
  for (const [k, v] of Object.entries({ category: 'Award', award_to: 'ms', title_zh: '自己寫的', title_en: 'Own' })) batch.input(0, k, v)
  batch.addBlank()
  for (const [k, v] of Object.entries({ category: 'Award', award_to: 'ms', title_zh: TITLE })) batch.input(1, k, v)
  assert.equal(await batch.save(), false)
  assert.deepEqual(asked, [{ english: ['第 2 筆的標題'], samples: ['第 2 筆的標題（中文）'] }])
})
