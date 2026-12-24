// 在試算表裡找「這一筆」在哪一列、要寫哪一欄，以及把值寫成試算表的格式
// 列號與欄號一律照試算表「當下」的標題列與內容找，不寫死：別人插入列、調換欄位順序都還是寫到對的格子
// 純函式，不碰畫面、不碰網路（tests/admin/rows.test.js）
import { TABS } from '../../../shared/schema.js'
import { isBlankRow, toRecords } from '../../../shared/convert.js'

// 一筆資料的 key：settings 用 key；professor 的基本資料用 section|key，其他區塊沒有 key，用 section|order；其餘用 id
export function rowKey(tab, record) {
  if (tab === 'settings') return record.key
  if (tab === 'professor') {
    return record.section === '基本資料' ? `${record.section}|${record.key}` : `${record.section}|${record.order}`
  }
  return record.id
}

// 找到 key 相同的那一列：{ rowIndex（從 0 起算、含標題列，也就是 Sheets API 的 rowIndex）, record }；找不到回傳 null
// 空白列跳過（同步也不算它們）
export function findRow(rows, tab, key) {
  const [headers = []] = rows
  const fields = TABS[tab].fields
  for (let rowIndex = 1; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex] ?? []
    if (isBlankRow(row)) continue
    const [record] = toRecords([headers, row], fields)
    if (record && rowKey(tab, record) === key) return { rowIndex, record }
  }
  return null
}

// 試算表的日期是「1899-12-30 起算的天數」；'2026-12-24' → 46380
const DAYS_1899_TO_1970 = 25569
function dateSerial(text) {
  const [y, m, d] = String(text).split('-').map(Number)
  return Date.UTC(y, m - 1, d) / 86400000 + DAYS_1899_TO_1970
}

// 一個值寫成 updateCells 的 CellData；空白就是 {}（搭配 fields: userEnteredValue 會清空那一格）
// 文字一律寫 stringValue：開頭是 = 也不會被當成公式；日期寫天數並設定日期格式，和手打的日期同一種型態
export function cellData(value, type) {
  if (type === 'bool') return { userEnteredValue: { boolValue: value === true } }
  if (value === '' || value == null) return {}
  if (type === 'number') return { userEnteredValue: { numberValue: Number(value) } }
  if (type === 'date') {
    return {
      userEnteredValue: { numberValue: dateSerial(value) },
      userEnteredFormat: { numberFormat: { type: 'DATE', pattern: 'yyyy-mm-dd' } },
    }
  }
  return { userEnteredValue: { stringValue: String(value) } }
}

// 一列裡要改的格子 → spreadsheets.batchUpdate 的 requests（每格一個 updateCells）
// fields 只寫 userEnteredValue（日期再加數字格式），不動顏色、框線、資料驗證等其他設定
// 標題列找不到欄位就丟錯，不猜位置
export function cellRequests({ sheetId, headers, rowIndex, values, fields }) {
  return Object.entries(values).map(([field, value]) => {
    const columnIndex = headers.indexOf(field)
    if (columnIndex === -1) throw new Error(`試算表找不到欄位 ${field}`)
    const type = fields[field]
    return {
      updateCells: {
        start: { sheetId, rowIndex, columnIndex },
        rows: [{ values: [cellData(value, type)] }],
        fields: type === 'date' ? 'userEnteredValue,userEnteredFormat.numberFormat' : 'userEnteredValue',
      },
    }
  })
}
