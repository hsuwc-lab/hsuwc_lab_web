// 著作表單的 DOI 帶入（useRecordForm.js）：不蓋掉使用者填的、晚到的結果不能填進去、鎖定存進草稿：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { setup } from './helpers/fakeSheet.js'
import { fromCrossref } from '../../admin/src/lib/doi.js'

const crossref = JSON.parse(readFileSync(new URL('./fixtures/crossref.json', import.meta.url)))
const found = (doi) => ({ status: 'found', values: fromCrossref(crossref[doi]) })
const JGIM = '10.4018/JGIM.318661'

test('新增著作：先打了標題再帶入 → 標題保留並提示，其他欄位帶入並鎖定；預設的類型、年份會被換掉', async () => {
  const { form } = setup({ lookupDoi: async (doi) => found(doi) })
  form.open('publications', null)
  form.input('title', '我自己打的標題')
  form.input('doi', `https://doi.org/${JGIM}`)
  await form.importDoi()
  const { values, locked, doi } = form.state
  assert.equal(values.doi, JGIM)
  assert.equal(values.title, '我自己打的標題')
  assert.equal(values.authors, 'Wen-Chin Hsu, Mu-Heng Lee')
  assert.equal(values.year, '2023')
  assert.equal(values.details, 'Vol. 31, No. 1, pp. 1–21')
  assert.deepEqual([...locked].sort(), ['authors', 'details', 'type', 'venue', 'year'])
  assert.match(doi.message, /已保留你填的：論文標題/)
})

test('查詢途中改了 DOI：晚到的結果不能填進去', async () => {
  let resolveFirst
  const { form } = setup({ lookupDoi: (doi) => (doi === JGIM ? new Promise((resolve) => { resolveFirst = resolve }) : Promise.resolve({ status: 'notFound' })) })
  form.open('publications', null)
  form.input('doi', JGIM)
  const pending = form.importDoi()
  assert.equal(form.state.doi.loading, true)
  form.input('doi', '10.1234/other')
  resolveFirst(found(JGIM))
  await pending
  assert.equal(form.state.values.venue, '')
  assert.deepEqual(form.state.locked, [])
  assert.equal(form.state.doi.loading, false)
})

test('編輯已存檔的著作：帶入的資料覆蓋原本的內容，六個欄位全部鎖住並提示取代了哪些', async () => {
  const { sheet, form } = setup({ lookupDoi: async (doi) => found(doi) })
  sheet.seed('publications', [{ id: 'pub-1', year: 2020, type: 'journal', title: '原本的標題', authors: 'A', venue: '原本的期刊', details: '', doi: '' }])
  form.open('publications', 'pub-1')
  form.input('doi', JGIM)
  await form.importDoi()
  const { values, locked, doi } = form.state
  assert.match(values.title, /^Semantic Technology and Anthropomorphism: /)
  assert.equal(values.authors, 'Wen-Chin Hsu, Mu-Heng Lee')
  assert.equal(values.venue, 'Journal of Global Information Management')
  assert.equal(values.year, '2023')
  assert.equal(values.details, 'Vol. 31, No. 1, pp. 1–21')
  assert.deepEqual([...locked].sort(), ['authors', 'details', 'title', 'type', 'venue', 'year'])
  assert.match(doi.message, /已用 DOI 的資料取代：論文標題、作者、期刊或會議、年份/)
  assert.ok(form.dirty.value)   // 不要的話按「放棄」就回到原本的內容
})

test('鎖定狀態存進草稿，重新打開還在；「資料有錯，我要修改」整批解鎖', async () => {
  const { form, drafts } = setup({ lookupDoi: async (doi) => found(doi) })
  form.open('publications', null)
  form.input('doi', JGIM)
  await form.importDoi()
  assert.ok(drafts.get('publications:new').locked.includes('venue'))
  form.close()
  form.open('publications', null)
  assert.ok(form.state.locked.includes('venue'))
  form.unlock()
  assert.deepEqual(form.state.locked, [])
  assert.deepEqual(drafts.get('publications:new').locked ?? [], [])
})

test('查不到、連不上、DOI 和現有著作相同的提示', async () => {
  let answer = { status: 'notFound' }
  const { sheet, form } = setup({ lookupDoi: async () => answer })
  sheet.seed('publications', [{ id: 'pub-9', year: 2023, type: 'journal', title: '已經有的那篇', doi: '10.4018/jgim.318661' }])
  form.open('publications', null)
  form.input('doi', '10.6656/MR.202101_40(1).CNI021')
  await form.importDoi()
  assert.equal(form.state.doi.message, '這個 DOI 查不到，請直接填寫')
  answer = { status: 'network' }
  await form.importDoi()
  assert.equal(form.state.doi.message, '連不上 Crossref，可以稍後再按「帶入」，或直接填寫')
  form.input('doi', JGIM)
  assert.deepEqual(form.doiDuplicate.value, { id: 'pub-9', title: '已經有的那篇' })
})

test('DOI 和現有著作相同：不查 Crossref、不帶入任何欄位', async () => {
  let asked = 0
  const { sheet, form } = setup({ lookupDoi: async (doi) => { asked++; return found(doi) } })
  sheet.seed('publications', [{ id: 'pub-9', year: 2023, type: 'journal', title: '已經有的那篇', doi: '10.4018/jgim.318661' }])
  form.open('publications', null)
  form.input('doi', `https://doi.org/${JGIM}`)
  await form.importDoi()
  assert.equal(asked, 0)
  assert.equal(form.state.values.venue, '')
  assert.deepEqual(form.state.locked, [])
  assert.equal(form.state.doi.loading, false)
})

test('DOI 和現有著作相同：存檔也擋下；編輯那一篇自己不算重複', async () => {
  const { sheet, form } = setup()
  sheet.seed('publications', [{ id: 'pub-9', year: 2023, type: 'journal', title: '已經有的那篇', authors: 'A', venue: 'V', doi: '10.4018/jgim.318661' }])
  form.open('publications', null)
  for (const [k, v] of Object.entries({ title: '另一篇', authors: 'B', venue: 'W', year: '2024', doi: JGIM })) form.input(k, v)
  assert.equal(await form.save(), false)
  assert.equal(form.state.fieldErrors.doi, '已經有這篇著作，請打開那一篇修改')
  assert.equal(sheet.records('publications').length, 1)
  form.open('publications', 'pub-9')
  form.input('title', '已經有的那篇（改）')
  assert.equal(await form.save(), true)
})
