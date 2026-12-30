// 儲存途中鎖住表單（useRecordForm.js、useBatch.js）：途中改的內容不能默默遺失、連按兩次只寫一次、
// 查詢中的 DOI 先取消、結束後（成功、失敗、例外）解除鎖定：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { setup, setupBatch, fakeSheet } from './helpers/fakeSheet.js'
import { fromCrossref } from '../../admin/src/lib/doi.js'

const crossref = JSON.parse(readFileSync(new URL('./fixtures/crossref.json', import.meta.url)))
const JGIM = '10.4018/JGIM.318661'

// 存檔要等 open() 之後才會寫：測「儲存途中」
function slowSheet() {
  const sheet = fakeSheet()
  let open
  const gate = { calls: 0, ready: new Promise((resolve) => { open = resolve }), open: () => open() }
  const saveOps = async (args) => { gate.calls++; await gate.ready; return sheet.saveOps(args) }
  return { sheet, gate, saveOps }
}
// 等存檔流程跑到送出（saveOps 被呼叫）
const until = async (check) => { for (let i = 0; i < 50 && !check(); i++) await new Promise((r) => setImmediate(r)) }

test('單筆：儲存途中 input、setPhoto、unlock、discard、remove 都不會改變內容；連按兩次只寫入一次', async () => {
  const { sheet, gate, saveOps } = slowSheet()
  const { form } = setup({ saveOps }, { sheet })
  form.open('news', null)
  form.input('title_zh', '原本的標題')
  const first = form.save()
  await until(() => gate.calls > 0)
  assert.equal(form.state.saving, true)
  const second = form.save()
  form.input('title_zh', '儲存途中改的')
  form.setPhoto({ blob: {}, url: 'blob:x' })
  form.unlock()
  await form.discard()
  await form.remove()
  assert.equal(form.state.values.title_zh, '原本的標題')
  gate.open()
  assert.deepEqual(await Promise.all([first, second]), [true, true])
  assert.equal(gate.calls, 1)
  assert.equal(form.state.saving, false)
  assert.deepEqual(sheet.records('news').map((n) => n.title_zh), ['原本的標題'])
})

test('單筆：失敗或發生例外後解除鎖定，可以繼續修改', async () => {
  const { sheet, form } = setup()
  form.open('news', null)
  form.input('title_zh', '甲')
  sheet.fail = ['before']
  assert.equal(await form.save(), false)
  assert.equal(form.state.saving, false)
  form.input('title_zh', '乙')
  assert.equal(form.state.values.title_zh, '乙')

  const broken = setup({ saveOps: async () => { throw new Error('壞掉') } })
  broken.form.open('news', null)
  broken.form.input('title_zh', '丙')
  assert.equal(await broken.form.save(), false)
  assert.equal(broken.form.state.saving, false)
  assert.ok(broken.form.state.message)
  broken.form.input('title_zh', '丁')
  assert.equal(broken.form.state.values.title_zh, '丁')
})

test('單筆：按下儲存時 DOI 還在查詢 → 取消查詢，晚到的結果不填', async () => {
  let resolve
  const { form } = setup({ lookupDoi: () => new Promise((r) => { resolve = r }) })
  form.open('publications', null)
  Object.entries({ type: 'journal', title: '自己填的', authors: 'A', venue: 'V', year: '2023' }).forEach(([k, v]) => form.input(k, v))
  form.input('doi', JGIM)
  const query = form.importDoi()
  const saving = form.save()
  assert.equal(form.state.doi.loading, false)
  resolve({ status: 'found', values: fromCrossref(crossref[JGIM]) })
  await query
  assert.equal(await saving, true)
  assert.equal(form.state.values.venue, 'V')
  assert.deepEqual(form.state.locked, [])
})

test('多筆：儲存途中 input、addBlank、copyLast、remove、undoRemove、confirm、setPhoto、discardAll 都不會改變內容；連按兩次只寫入一次', async () => {
  const { sheet, gate, saveOps } = slowSheet()
  const { batch } = setupBatch({ saveOps }, { sheet })
  batch.open('news')
  batch.input(0, 'title_zh', '一')
  batch.copyLast()
  batch.input(1, 'title_zh', '二')
  const first = batch.save()
  await until(() => gate.calls > 0)
  assert.equal(batch.state.saving, true)
  const second = batch.save()
  const before = JSON.stringify(batch.state.entries.map((e) => [e.key, e.values, e.copied]))
  batch.input(0, 'title_zh', '途中改的')
  assert.equal(batch.addBlank(), null)
  assert.equal(batch.copyLast(), null)
  batch.remove(0)
  batch.undoRemove()
  batch.confirm(1)
  batch.setPhoto(0, { blob: {}, url: 'blob:x' })
  await batch.discardAll()
  assert.equal(JSON.stringify(batch.state.entries.map((e) => [e.key, e.values, e.copied])), before)
  gate.open()
  assert.deepEqual(await Promise.all([first, second]), [true, true])
  assert.equal(gate.calls, 1)
  assert.equal(batch.state.saving, false)
  assert.deepEqual(sheet.records('news').map((n) => n.title_zh), ['一', '二'])
})

test('多筆：失敗或發生例外後解除鎖定，可以繼續修改', async () => {
  const { sheet, batch } = setupBatch()
  batch.open('news')
  batch.input(0, 'title_zh', '甲')
  sheet.fail = ['before']
  assert.equal(await batch.save(), false)
  assert.equal(batch.state.saving, false)
  batch.input(0, 'title_zh', '乙')
  assert.ok(batch.addBlank())
  assert.equal(batch.state.entries[0].values.title_zh, '乙')

  const broken = setupBatch({ saveOps: async () => { throw new Error('壞掉') } })
  broken.batch.open('news')
  broken.batch.input(0, 'title_zh', '丙')
  assert.equal(await broken.batch.save(), false)
  assert.equal(broken.batch.state.saving, false)
  assert.ok(broken.batch.state.message)
  broken.batch.input(0, 'title_zh', '丁')
  assert.equal(broken.batch.state.entries[0].values.title_zh, '丁')
})

test('多筆：按下儲存時一次貼多個 DOI 還在查 → 停止，晚到的結果不填、剩下的不再查', async () => {
  const waiting = []
  const { batch } = setupBatch({ lookupDoi: (doi) => new Promise((r) => waiting.push(() => r({ status: 'found', values: fromCrossref(crossref[doi]) }))) })
  batch.open('publications')
  const paste = batch.pasteDois(`${JGIM} 10.1177/0165551518782824`)
  await until(() => waiting.length > 0)
  await batch.save()   // 只有 DOI、必填沒填：擋下，但查詢照樣先停
  assert.equal(batch.state.queue.running, false)
  waiting.forEach((r) => r())
  await paste
  assert.equal(batch.state.entries.length, 1)
  assert.equal(batch.state.entries[0].values.title, '')
  assert.equal(waiting.length, 1)
})
