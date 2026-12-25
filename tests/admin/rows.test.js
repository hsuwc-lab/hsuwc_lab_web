// 找試算表的列與欄、把值寫成試算表的格式：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rowKey, findRow, cellData, cellRequests } from '../../admin/src/lib/rows.js'
import { TABS } from '../../shared/schema.js'

test('每種型別寫成試算表的值，空白就清空', () => {
  assert.deepEqual(cellData('=1+1', 'text'), { userEnteredValue: { stringValue: '=1+1' } })
  assert.deepEqual(cellData(115, 'number'), { userEnteredValue: { numberValue: 115 } })
  assert.deepEqual(cellData(false, 'bool'), { userEnteredValue: { boolValue: false } })
  assert.deepEqual(cellData('2026-12-24', 'date'), {
    userEnteredValue: { numberValue: 46380 },
    userEnteredFormat: { numberFormat: { type: 'DATE', pattern: 'yyyy-mm-dd' } },
  })
  assert.deepEqual(cellData('', 'text'), {})
  assert.deepEqual(cellData(null, 'number'), {})
  assert.deepEqual(cellData('', 'date'), {})
})

test('列與欄都照試算表當下的位置找', () => {
  const rows = [['備註', 'value_en', 'key', 'value_zh'], ['', '', 'email', 'a'], ['', 'Hi', 'people_intro', '哈囉']]
  const found = findRow(rows, 'settings', 'people_intro')
  assert.equal(found.rowIndex, 2)
  assert.equal(found.record.value_en, 'Hi')
  const [request] = cellRequests({
    sheetId: 7, headers: rows[0], rowIndex: 2, values: { value_zh: '新的' }, fields: TABS.settings.fields,
  })
  assert.deepEqual(request.updateCells.start, { sheetId: 7, rowIndex: 2, columnIndex: 3 })
  assert.equal(request.updateCells.fields, 'userEnteredValue')
  assert.equal(findRow(rows, 'settings', 'none'), null)
})

test('別人插入或刪除列後，照 key 找到新的位置；中間的空白列跳過', () => {
  const rows = [['key', 'value_zh'], ['new_row', 'x'], [], ['', false], ['people_intro', '哈囉']]
  assert.equal(findRow(rows, 'settings', 'people_intro').rowIndex, 4)
})

test('日期欄也寫入日期格式，其他格式不動', () => {
  const [request] = cellRequests({
    sheetId: 1, headers: ['id', 'date'], rowIndex: 3, values: { date: '2026-12-24' }, fields: TABS.news.fields,
  })
  assert.equal(request.updateCells.fields, 'userEnteredValue,userEnteredFormat.numberFormat')
  assert.deepEqual(request.updateCells.rows, [{ values: [cellData('2026-12-24', 'date')] }])
})

test('試算表找不到欄位就不寫（避免寫到錯的欄）', () => {
  assert.throws(() => cellRequests({ sheetId: 1, headers: ['key'], rowIndex: 1, values: { value_zh: 'x' }, fields: TABS.settings.fields }))
})

test('每種分頁用什麼當作一筆的 key', () => {
  assert.equal(rowKey('settings', { key: 'email' }), 'email')
  assert.equal(rowKey('professor', { section: '基本資料', key: 'name', order: 1 }), '基本資料|name')
  assert.equal(rowKey('professor', { section: '學歷', key: '', order: 2 }), '學歷|2')
  assert.equal(rowKey('news', { id: 'n-20261224-1' }), 'n-20261224-1')
})
