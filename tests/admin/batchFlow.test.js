// 新增多筆的流程（useBatch.js）：晚到的 DOI 結果、一次貼多個 DOI、空白卡片、移除與復原、草稿：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { setupBatch } from './helpers/fakeSheet.js'
import { fromCrossref } from '../../admin/src/lib/doi.js'

const crossref = JSON.parse(readFileSync(new URL('./fixtures/crossref.json', import.meta.url)))
const found = (doi) => (crossref[doi] ? { status: 'found', values: fromCrossref(crossref[doi]) } : { status: 'notFound' })
const fill = (batch, index, values) => { for (const [k, v] of Object.entries(values)) batch.input(index, k, v) }

test('一次貼多個 DOI：第一張空白卡片先用掉；已經有的不加入、另外列出；查不到的留一張只有 DOI 的卡片', async () => {
  const { sheet, batch } = setupBatch({ lookupDoi: async (doi) => found(doi) })
  sheet.seed('publications', [{ id: 'pub-9', year: 2019, type: 'journal', title: '已經有的那篇', doi: '10.1177/0165551518782824' }])
  batch.open('publications')
  await batch.pasteDois('10.4018/JGIM.318661\n10.1177/0165551518782824，10.6656/MR.202101_40(1).CNI021、10.1109/InCIT60207.2023.10413100')
  const { entries, queue } = batch.state
  assert.deepEqual(entries.map((e) => e.values.doi), ['10.4018/JGIM.318661', '10.6656/MR.202101_40(1).CNI021', '10.1109/InCIT60207.2023.10413100'])
  assert.equal(entries[0].values.venue, 'Journal of Global Information Management')
  assert.equal(entries[1].values.title, '')
  assert.equal(entries[1].doi.message, '這個 DOI 查不到，請直接填寫')
  assert.equal(entries[2].values.type, 'conference')
  assert.deepEqual(queue.existing.map((x) => x.title), ['已經有的那篇'])
  assert.deepEqual([queue.done, queue.total, queue.running], [3, 3, false])
})

test('查詢途中移除那張卡片或改了 DOI：晚到的結果不能填進別張卡片', async () => {
  const waiting = []
  const { batch } = setupBatch({ lookupDoi: (doi) => new Promise((resolve) => waiting.push(() => resolve(found(doi)))) })
  batch.open('publications')
  batch.addBlank()
  batch.input(0, 'doi', '10.4018/JGIM.318661')
  batch.input(1, 'doi', '10.1177/0165551518782824')
  const [k0, k1] = batch.state.entries.map((e) => e.key)
  const a = batch.importDoi(k0)
  const b = batch.importDoi(k1)
  batch.remove(0)                                  // 第一張移除：第二張變成第 0 張
  batch.input(0, 'doi', '10.1109/InCIT60207.2023.10413100')   // 第二張改了 DOI
  waiting.forEach((resolve) => resolve())
  await Promise.all([a, b])
  assert.equal(batch.state.entries.length, 1)
  assert.equal(batch.state.entries[0].values.title, '')
  assert.deepEqual(batch.state.entries[0].locked, [])
})

test('存檔：空白卡片略過；全部空白時不能存；有必填沒填時指出是哪幾張', async () => {
  const { sheet, batch } = setupBatch()
  batch.open('news')
  assert.equal(await batch.save(), false)
  assert.equal(batch.state.message, '還沒有填任何一筆')
  fill(batch, 0, { title_zh: '甲' })
  batch.addBlank()                    // 第 2 張空白
  batch.copyLast()                    // 第 3 張複製空白的第 2 張，也算空白
  batch.addBlank()
  batch.input(3, 'summary_zh', '只填了摘要')   // 第 4 張沒有標題
  assert.equal(await batch.save(), false)
  assert.deepEqual(batch.errorCards.value.map(batch.numberOf), [4])
  fill(batch, 3, { title_zh: '乙' })
  assert.equal(await batch.save(), true)
  assert.deepEqual(sheet.records('news').map((n) => n.title_zh), ['甲', '乙'])
  assert.equal(batch.state.entries.length, 1)
})

test('移除後可以復原，放回原本的位置；存檔後復原消失', async () => {
  const { batch } = setupBatch()
  batch.open('news')
  fill(batch, 0, { title_zh: '一' })
  batch.addBlank(); fill(batch, 1, { title_zh: '二' })
  batch.addBlank(); fill(batch, 2, { title_zh: '三' })
  batch.remove(1)
  assert.deepEqual(batch.state.entries.map((e) => e.values.title_zh), ['一', '三'])
  batch.undoRemove()
  assert.deepEqual(batch.state.entries.map((e) => e.values.title_zh), ['一', '二', '三'])
  batch.remove(1)
  await batch.save()
  assert.equal(batch.state.undo, null)
})

test('最多 30 筆，到了就不能再新增', () => {
  const { batch } = setupBatch()
  batch.open('news')
  for (let i = 0; i < 40; i++) batch.addBlank()
  assert.equal(batch.state.entries.length, 30)
  assert.equal(batch.full.value, true)
})

test('草稿：重新整理後找回；選過的照片要重新選', () => {
  const { drafts, batch, sheet } = setupBatch()
  batch.open('members')
  fill(batch, 0, { name_zh: '呂', degree: 'ms', entry_year: '114' })
  batch.setPhoto(0, { blob: {}, url: 'blob:x' })
  const again = setupBatch()
  // 同一份草稿換一個新的 useBatch（像重新整理）
  const restored = again.batch
  again.drafts.set('batch:members', drafts.get('batch:members'))
  restored.open('members')
  assert.equal(restored.state.entries[0].values.name_zh, '呂')
  assert.equal(restored.state.entries[0].values.photo, '')
  assert.equal(restored.state.photoLost, true)
  assert.ok(sheet)
})

test('寫進去但回應失敗後按「全部不要」：提示已經存進試算表', async () => {
  const { sheet, batch, toasts } = setupBatch()
  batch.open('news')
  fill(batch, 0, { title_zh: '甲' })
  sheet.fail = ['after']
  assert.equal(await batch.save(), false)
  await batch.discardAll()
  assert.ok(toasts.some((t) => t.includes('其實已經存進試算表')))
  assert.equal(batch.dirty.value, false)
})
