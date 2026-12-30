// 只填中文、英文空白：存檔前問「尚未填寫英文內容，是否繼續」，可以繼續存、不擋（lib/english.js）：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setup, setupBatch } from './helpers/fakeSheet.js'
import { missingEnglish, recordCells } from '../../admin/src/lib/english.js'

test('missingEnglish：中文有、英文空白才算；打開時就是這樣、這次沒改的不再問', () => {
  assert.deepEqual(missingEnglish([
    { label: '標題', zh: '甲', en: '' },
    { label: '摘要', zh: '乙', en: 'B' },
    { label: '空白', zh: '', en: '' },
    { label: '只有空格', zh: '丙', en: '  ' },
  ]), ['標題', '只有空格'])
  assert.deepEqual(missingEnglish([{ label: '標題', zh: '甲', en: '', was: { zh: '甲', en: '' } }]), [])
  assert.deepEqual(missingEnglish([{ label: '標題', zh: '甲改', en: '', was: { zh: '甲', en: '' } }]), ['標題'])
})

test('recordCells：只看雙語、目前有顯示的欄位', () => {
  const labels = (values) => missingEnglish(recordCells('news', { title_zh: '甲', summary_zh: '乙', ...values }, null))
  assert.deepEqual(labels({}), ['標題', '摘要'])
  assert.deepEqual(labels({ title_en: 'A' }), ['摘要'])
})

test('單筆：只填中文 → 先問；選「回去填寫」不存，選「繼續儲存」照存', async () => {
  const asked = []
  let answer = false
  const { sheet, form } = setup({}, { askEnglish: async (labels) => { asked.push(labels); return answer } })
  form.open('news', null)
  form.input('title_zh', '只有中文')
  assert.equal(await form.save(), false)
  assert.deepEqual(asked, [['標題']])
  assert.equal(sheet.records('news').length, 0)
  answer = true
  assert.equal(await form.save(), true)
  assert.equal(sheet.records('news').length, 1)
  // 已存檔、英文還是空白：改別的地方（日期）不再問
  form.input('date', '2026-01-02')
  assert.equal(await form.save(), true)
  assert.equal(asked.length, 2)
})

test('單筆：中英文都填了就不問', async () => {
  const asked = []
  const { form } = setup({}, { askEnglish: async (labels) => { asked.push(labels); return false } })
  form.open('news', null)
  form.input('title_zh', '中文')
  form.input('title_en', 'English')
  assert.equal(await form.save(), true)
  assert.deepEqual(asked, [])
})

test('多筆：列出哪幾筆缺英文，只問一次；選「回去填寫」不存', async () => {
  const asked = []
  const { sheet, batch } = setupBatch({}, { askEnglish: async (labels) => { asked.push(labels); return false } })
  batch.open('news')
  batch.input(0, 'title_zh', '一')
  batch.input(0, 'title_en', 'One')
  batch.addBlank()
  batch.input(1, 'title_zh', '二')
  assert.equal(await batch.save(), false)
  assert.deepEqual(asked, [['第 2 筆的標題']])
  assert.equal(sheet.records('news').length, 0)
  assert.equal(batch.state.saving, false)
})
