// 清單表單：教授完整介紹的一個區塊（經歷、開設課程…）、研究領域。可以新增、刪除、調換順序，整份一次存
// 教授的區塊每一列 order 常常都是 1（前台靠列的先後排序），沒辦法用 section|order 逐列找，
// 所以把整個區塊當成一個單位：打開時的整份清單（opened）和試算表現在的整份比對，一樣才寫入
// 純函式（tests/admin/list.test.js）
import { TABS } from '../../../shared/schema.js'
import { isBlankRow, toRecords } from '../../../shared/convert.js'
import { cellRequests } from './rows.js'
import { normalize } from './save.js'

// 每一項在表單裡可以改的欄位；order 由清單的順序決定，不在這裡
export const LIST_FIELDS = {
  professor: ['period', 'text_zh', 'text_en'],
  research: ['id', 'title_zh', 'title_en', 'desc_zh', 'desc_en', 'icon'],
}

const pickValues = (tab, record) => Object.fromEntries(LIST_FIELDS[tab].map((field) => [field, record[field] ?? '']))

// 依 order 排序，和前台 getProfessorSection、getResearchAreas 相同：空白當 0，相同時照列的先後（sort 是穩定的）
const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0)

// 試算表的列 → 清單（含每一項在試算表的第幾列）
function listRows(rows, tab, section) {
  const [headers = []] = rows
  const found = []
  rows.forEach((row, rowIndex) => {
    if (rowIndex === 0 || isBlankRow(row ?? [])) return
    const [record] = toRecords([headers, row], TABS[tab].fields)
    if (section === undefined || record.section === section) found.push({ rowIndex, record })
  })
  return found.sort((a, b) => byOrder(a.record, b.record))
}

// records（toRecords 的結果）→ [{ origin, values }]；origin 是在這份清單中的位置，新增的項目是 null
export function listItems(records, { tab, section }) {
  return (records ?? [])
    .filter((record) => section === undefined || record.section === section)
    .sort(byOrder)
    .map((record, origin) => ({ origin, values: pickValues(tab, record) }))
}

// 內容與順序都相同（不比 order 數字、不比 origin）
export function sameList(a, b) {
  if (a.length !== b.length) return false
  return a.every((item, i) => {
    const fields = new Set([...Object.keys(item.values), ...Object.keys(b[i].values)])
    return [...fields].every((field) => normalize(item.values[field]) === normalize(b[i].values[field]))
  })
}

// 要怎麼寫：
//   same：試算表已經是我要存的內容（例如上次存到一半斷線，其實已經存進去）
//   conflict：別人在我打開之後改過這一區
//   write：updates（改既有的列，只放有變的格子）、appends（新增的列，寫在空白列）、deletes（要刪的列，rowIndex）
export function planList({ rows, tab, section, opened, items }) {
  const found = listRows(rows, tab, section)
  const current = found.map(({ record }, origin) => ({ origin, values: pickValues(tab, record) }))
  if (sameList(current, items)) return { status: 'same', current, updates: [], appends: [], deletes: [] }
  if (!sameList(current, opened)) return { status: 'conflict', current, updates: [], appends: [], deletes: [] }

  // 現在和打開時一樣，所以 origin（打開時的位置）就是現在的位置
  const updates = []
  const appends = []
  const kept = new Set()
  const blanks = rows.map((row, index) => index).filter((index) => index > 0 && isBlankRow(rows[index] ?? []))
  let next = rows.length
  items.forEach((item, index) => {
    const order = index + 1
    // origin 重複（例如存檔後還按了復原，帶著舊位置）或超出範圍時當成新增，不可以覆蓋別人那一列
    if (!found[item.origin] || kept.has(item.origin)) {
      const rowIndex = blanks.length ? blanks.shift() : next++
      appends.push({ rowIndex, values: { ...(section === undefined ? {} : { section }), ...pickValues(tab, item.values), order } })
      return
    }
    const { rowIndex, record } = found[item.origin]
    kept.add(item.origin)
    const values = {}
    for (const field of LIST_FIELDS[tab]) {
      if (normalize(item.values[field]) !== normalize(record[field])) values[field] = item.values[field] ?? ''
    }
    if (record.order !== order) values.order = order
    if (Object.keys(values).length) updates.push({ rowIndex, values })
  })
  const deletes = found.filter((row, origin) => !kept.has(origin)).map(({ rowIndex }) => rowIndex)
  return { status: 'write', current, updates, appends, deletes }
}

// 把計畫套在列上（給同步的檢查用，也用來測試）：先改格子、補列，最後刪列
export function applyPlan(rows, plan) {
  const headers = rows[0]
  const result = rows.map((row) => [...(row ?? [])])
  const put = (rowIndex, values) => {
    while (result.length <= rowIndex) result.push([])
    const row = result[rowIndex]
    while (row.length < headers.length) row.push('')
    for (const [field, value] of Object.entries(values)) row[headers.indexOf(field)] = value
  }
  plan.updates.forEach(({ rowIndex, values }) => put(rowIndex, values))
  plan.appends.forEach(({ rowIndex, values }) => put(rowIndex, values))
  const deletes = new Set(plan.deletes)
  return result.filter((row, index) => !deletes.has(index))
}

// spreadsheets.batchUpdate 的 requests：先加列（空白列不夠時）、再改格子與寫新的列，最後由下往上刪列
// 刪列放最後、由下往上：前面的請求用的列號才不會因為刪列而跑掉
export function planRequests({ sheetId, rowCount, headers, plan, fields }) {
  const requests = []
  const lastRow = Math.max(-1, ...plan.appends.map((a) => a.rowIndex))
  if (lastRow >= rowCount) requests.push({ appendDimension: { sheetId, dimension: 'ROWS', length: lastRow + 1 - rowCount } })
  for (const { rowIndex, values } of [...plan.updates, ...plan.appends]) {
    requests.push(...cellRequests({ sheetId, headers, rowIndex, values, fields }))
  }
  for (const rowIndex of [...plan.deletes].sort((a, b) => b - a)) {
    requests.push({ deleteDimension: { range: { sheetId, dimension: 'ROWS', startIndex: rowIndex, endIndex: rowIndex + 1 } } })
  }
  return requests
}

// 「用我的」：以對方現在的清單（current）為新的基準，把我的清單整份寫進去
// 研究領域依 id 對回原本的列（id 不能變）；教授的區塊沒有 id，依位置一一覆蓋，多的新增、少的刪除
export function rebase(items, current, tab) {
  if (tab === 'research') {
    return items.map((item) => {
      const origin = current.findIndex((row) => row.values?.id && row.values.id === item.values.id)
      return { ...item, origin: origin === -1 ? null : origin }
    })
  }
  return items.map((item, index) => ({ ...item, origin: index < current.length ? index : null }))
}

// 新的研究領域 id：英文名稱轉小寫、非英數字換成「-」；沒有英文或是網址保留字（other、none）時用 area-流水號
const RESERVED = ['other', 'none']
export function newAreaId(titleEn, usedIds) {
  const used = new Set(usedIds)
  const slug = String(titleEn ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  if (!slug || RESERVED.includes(slug)) {
    let n = 1
    while (used.has(`area-${n}`)) n++
    return `area-${n}`
  }
  if (!used.has(slug)) return slug
  let n = 2
  while (used.has(`${slug}-${n}`)) n++
  return `${slug}-${n}`
}

// 哪些計畫、著作用了這個研究領域（還有人用就不能刪）；area 是半形逗號分隔，和 validate.js 的讀法相同
const splitList = (text) => String(text ?? '').split(',').map((part) => part.trim()).filter(Boolean)
export function usedBy(areaId, records) {
  const result = []
  for (const tab of ['projects', 'publications']) {
    for (const row of records[tab] ?? []) {
      if (splitList(row.area).includes(areaId)) result.push({ tab, id: row.id, title: row.title_zh || row.title || row.title_en || row.id })
    }
  }
  return result
}
