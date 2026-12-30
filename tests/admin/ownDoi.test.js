// 斷線後重新整理：自己送出、其實已經寫進去的著作，DOI 不能被當成「已經有這篇著作」：npm test
// 自己的＝這張表單或卡片送出紀錄（sent）裡的著作 id；別人的著作照樣擋
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { setup, setupBatch } from './helpers/fakeSheet.js'
import { fromCrossref } from '../../admin/src/lib/doi.js'

const crossref = JSON.parse(readFileSync(new URL('./fixtures/crossref.json', import.meta.url)))
const lookupDoi = async (doi) => (crossref[doi] ? { status: 'found', values: fromCrossref(crossref[doi]) } : { status: 'notFound' })
const JGIM = '10.4018/JGIM.318661'
const JIS = '10.1177/0165551518782824'

test('單筆：帶入 DOI → 存檔時斷線但其實寫進去了 → 重新整理、找回草稿再存：成功、不重複、id 不變', async () => {
  const first = setup({ lookupDoi })
  const { sheet, drafts } = first
  first.form.open('publications', null)
  first.form.input('doi', JGIM)
  await first.form.importDoi()
  sheet.fail = ['after']
  assert.equal(await first.form.save(), false)
  const id = first.form.state.newId
  sheet.refresh()   // 重新整理：試算表裡已經有這一篇

  const again = setup({ lookupDoi }, { sheet, drafts })
  again.form.open('publications', null)
  assert.equal(again.form.state.restored, true)
  assert.equal(again.form.doiDuplicate.value, null)
  assert.equal(await again.form.save(), true)
  assert.deepEqual(sheet.records('publications').map((p) => p.id), [id])
})

test('多筆：帶入 DOI → 存檔時斷線但其實寫進去了 → 重新整理、找回草稿再存：成功、不重複、id 不變', async () => {
  const first = setupBatch({ lookupDoi })
  const { sheet, drafts } = first
  first.batch.open('publications')
  await first.batch.pasteDois(`${JGIM} ${JIS}`)
  sheet.fail = ['after']
  assert.equal(await first.batch.save(), false)
  const ids = first.batch.state.entries.map((e) => e.newId)
  sheet.refresh()

  const again = setupBatch({ lookupDoi }, { sheet, drafts })
  again.batch.open('publications')
  assert.equal(again.batch.state.entries.length, 2)
  // 自己的卡片：再貼一次同樣的 DOI，列為「這一批裡已經有」（沒有「打開」），不是試算表裡的
  await again.batch.pasteDois(JGIM)
  assert.deepEqual(again.batch.state.queue.existing.map((x) => Boolean(x.inBatch)), [true])
  assert.equal(again.batch.state.entries.length, 2)
  assert.equal(await again.batch.save(), true)
  assert.deepEqual(sheet.records('publications').map((p) => p.id).sort(), [...ids].sort())
})

test('別人的著作 DOI 相同：自己有送出紀錄也照樣擋（單筆與多筆）', async () => {
  const first = setup({ lookupDoi })
  const { sheet, drafts } = first
  sheet.seed('publications', [{ id: 'pub-other', year: 2023, type: 'journal', title: '別人的那篇', authors: 'B', venue: 'V', doi: JGIM }])
  first.form.open('publications', null)
  first.form.input('doi', JIS)
  await first.form.importDoi()
  sheet.fail = ['after']
  assert.equal(await first.form.save(), false)
  sheet.refresh()
  const again = setup({ lookupDoi }, { sheet, drafts })
  again.form.open('publications', null)
  again.form.input('doi', JGIM)   // 改成別人那篇的 DOI
  assert.equal(again.form.doiDuplicate.value?.id, 'pub-other')
  assert.equal(await again.form.save(), false)
  assert.equal(again.form.state.fieldErrors.doi, '已經有這篇著作，請打開那一篇修改')

  const { batch } = setupBatch({ lookupDoi }, { sheet })
  batch.open('publications')
  await batch.pasteDois(JGIM)
  assert.deepEqual(batch.state.queue.existing.map((x) => x.id), ['pub-other'])
  batch.input(0, 'doi', JGIM)
  Object.entries({ type: 'journal', title: 'T', authors: 'A', venue: 'V', year: '2023' }).forEach(([k, v]) => batch.input(0, k, v))
  assert.equal(await batch.save(), false)
  assert.equal(Object.values(batch.state.errors)[0].doi, '已經有這篇著作，請打開那一篇修改')
})
