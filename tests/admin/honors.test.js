// 首頁精選獎項最多 5 則（lib/honors.js、useRecordForm 的 honorAsk）：勾第 6 則時彈出清單，原地取消別則：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { honorRows, overLimit } from '../../admin/src/lib/honors.js'
import { setup } from './helpers/fakeSheet.js'

const award = (n, honor = true) => ({ id: `n-2026010${n}-1`, date: `2026-01-0${n}`, category: 'Award', title_zh: `獎${n}`, award_to: 'ms', honor })
const five = [1, 2, 3, 4, 5].map((n) => award(n))

test('overLimit：別則已經勾滿 5 則才算；自己那一則不算', () => {
  assert.equal(overLimit(five.slice(0, 4), null), false)
  assert.equal(overLimit(five, null), true)
  assert.equal(overLimit(five, five[0].id), false)
  assert.equal(overLimit([...five.slice(0, 4), award(6, false)], null), false)
})

test('honorRows：新到舊，勾著的前 5 則標「首頁顯示中」；取消勾選的讓後面的補上', () => {
  const rows = honorRows(five, { id: null, date: '2026-01-09', title_zh: '新的獎' })
  assert.deepEqual(rows.map((r) => [r.title, r.shown]), [['新的獎', true], ['獎5', true], ['獎4', true], ['獎3', true], ['獎2', true], ['獎1', false]])
  const after = honorRows(five, { id: null, date: '2026-01-09', title_zh: '新的獎' }, { [five[3].id]: false })
  assert.deepEqual(after.map((r) => r.shown), [true, true, false, true, true, true])
})

test('勾第 6 則時彈出清單；取消別則勾選會寫進試算表，不動那則的分類（獲獎次數不變）', async () => {
  const { sheet, form } = setup()
  sheet.seed('news', five)
  form.open('news', null)
  form.input('category', 'Award')
  form.input('award_to', 'ms')
  form.input('title_zh', '新的獎')
  form.input('honor', true)
  assert.equal(form.state.honorAsk, true)
  assert.equal(await form.answerHonors({ unchecked: [five[0].id], mine: true }), true)
  assert.equal(form.state.honorAsk, false)
  const news = sheet.records('news')
  assert.equal(news.find((n) => n.id === five[0].id).honor, false)
  assert.equal(news.filter((n) => n.category === 'Award').length, 5)
  assert.equal(form.state.values.honor, true)   // 這一則照樣勾著，按「儲存」才寫
})

test('清單裡取消這一則：表單的勾選跟著拿掉；沒有改別則時不寫試算表', async () => {
  const { sheet, form } = setup()
  sheet.seed('news', five)
  form.open('news', null)
  form.input('category', 'Award')
  form.input('honor', true)
  assert.equal(await form.answerHonors({ unchecked: [], mine: false }), true)
  assert.equal(form.state.values.honor, false)
  assert.ok(sheet.records('news').every((n) => n.honor))
})

test('沒滿 5 則、或打開已勾選的那一則：不彈出', () => {
  const { sheet, form } = setup()
  sheet.seed('news', five.slice(0, 4))
  form.open('news', null)
  form.input('category', 'Award')
  form.input('honor', true)
  assert.equal(form.state.honorAsk, false)
})
