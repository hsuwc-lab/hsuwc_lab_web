// 後台目前的資料與存檔流程
// records 是兩份試算表「現在」的全部內容（含沒公開的成員、草稿專欄），和上次同步的 JSON 不同：
// 等待上線頁就是拿這兩份比對
import { reactive } from 'vue'
import { TABS } from '../../shared/schema.js'
import { toRecords, missingFields } from '../../shared/convert.js'
import { validate } from '../../shared/validate.js'
import { sheetsFor } from './config.js'
import { readTabs, readSheetIds, applyRequests } from './google/sheets.js'
import { findRow, cellRequests } from './lib/rows.js'
import { planSave, newErrors, normalize } from './lib/save.js'
import { GoogleError } from './lib/errors.js'

export const SHEET_IDS = sheetsFor(location.hostname)

// status：idle（還沒讀）、loading、ready、failed；error 是讀取失敗時的說明
// sheetErrors：試算表本來就有、會讓今晚同步失敗的錯誤（畫面上提醒，但不擋無關的存檔）
export const store = reactive({ status: 'idle', error: '', errorKind: '', records: {}, sheetErrors: [], saving: false })

const sheetIdCache = {}

function tabsOf(source) {
  return Object.entries(TABS).filter(([, tab]) => tab.from === source).map(([name]) => name)
}

function spreadsheetOf(tab) {
  return SHEET_IDS[TABS[tab].from]
}

// 和同步腳本相同的檢查：少了欄位、validate 的錯誤
function checkAll(rowsByTab, data) {
  const errors = []
  for (const [name, rows] of Object.entries(rowsByTab)) {
    const missing = missingFields(rows, TABS[name].fields)
    if (missing.length) errors.push(`${name}：試算表找不到欄位 ${missing.join('、')}（標題列被改名或打錯？）`)
  }
  return [...errors, ...validate(data).errors]
}

// 讀兩份試算表的全部分頁；每份只發一次請求
// quiet：已經有資料時在背景重新讀（等待上線頁），畫面不切到「正在讀取」；失敗時保留舊資料，回傳錯誤說明
export async function loadAll({ quiet = false } = {}) {
  const keep = quiet && store.status === 'ready'
  if (!keep) store.status = 'loading'
  try {
    const rowsByTab = {}
    for (const source of ['student', 'professor']) {
      Object.assign(rowsByTab, await readTabs(SHEET_IDS[source], tabsOf(source)))
    }
    const records = {}
    for (const [name, rows] of Object.entries(rowsByTab)) records[name] = toRecords(rows, TABS[name].fields)
    store.records = records
    store.sheetErrors = checkAll(rowsByTab, records)
    store.status = 'ready'
    store.error = ''
    store.errorKind = ''
    return ''
  } catch (error) {
    const message = error instanceof GoogleError ? error.message : new GoogleError('other').message
    if (keep) return message
    store.status = 'failed'
    store.errorKind = error instanceof GoogleError ? error.kind : 'other'
    store.error = message
    return message
  }
}

async function sheetIdOf(spreadsheetId, tab) {
  // 有人新增或改名分頁時重新讀一次
  if (!(tab in (sheetIdCache[spreadsheetId] ?? {}))) {
    sheetIdCache[spreadsheetId] = await readSheetIds(spreadsheetId)
  }
  const id = sheetIdCache[spreadsheetId][tab]
  if (id === undefined) throw new Error(`試算表找不到分頁 ${tab}`)
  return id
}

// 把要寫的值放進那一列（給檢查用，不是寫入）：值的型態和試算表讀回來的相近，同一套轉換就能用
function withChanges(rows, rowIndex, changes) {
  const headers = rows[0]
  const row = [...(rows[rowIndex] ?? [])]
  while (row.length < headers.length) row.push('')
  for (const [field, value] of Object.entries(changes)) row[headers.indexOf(field)] = value
  return rows.map((r, i) => (i === rowIndex ? row : r))
}

// 文字存進去前整理成同步後的樣子：換行一律 \n、去掉前後空白
function cleanValues(tab, values) {
  const fields = TABS[tab].fields
  return Object.fromEntries(Object.entries(values).map(([field, value]) => [field, fields[field] === 'text' ? normalize(value) : value]))
}

// Google 的錯誤用中文說明；其他（例如找不到分頁）直接用訊息
function failed(error) {
  if (error instanceof GoogleError) return { status: 'failed', kind: error.kind, message: error.message }
  return { status: 'failed', kind: 'other', message: error.message || new GoogleError('other').message }
}

// 存一筆：tab、key 找到那一列；opened 是打開表單時看到的內容；values 是要存的欄位
// 回傳 { status: 'saved' } | { status: 'conflict', conflicts, current } | { status: 'invalid', errors } | { status: 'failed', kind, message }
// force：衝突的格子也用我的內容覆蓋
export async function saveRecord({ tab, key, opened, values, force = false }) {
  if (store.saving) return { status: 'failed', kind: 'busy', message: '正在存檔，請稍候' }
  store.saving = true
  try {
    const spreadsheetId = spreadsheetOf(tab)
    const fields = TABS[tab].fields
    values = cleanValues(tab, values)

    // 1. 重新讀這個分頁，用 key 找到「現在」的位置
    const rows = (await readTabs(spreadsheetId, [tab]))[tab]
    const found = findRow(rows, tab, key)
    if (!found) return { status: 'failed', kind: 'deleted', message: '這一筆在試算表裡已經被刪除' }
    const missing = Object.keys(values).filter((field) => !(rows[0] ?? []).includes(field))
    if (missing.length) return { status: 'failed', kind: 'other', message: `試算表找不到欄位 ${missing.join('、')}，請先在試算表補上標題` }

    // 2. 和打開時比對
    const plan = planSave({ opened, current: found.record, values })
    if (plan.conflicts.length && !force) return { status: 'conflict', conflicts: plan.conflicts, current: found.record }
    const changes = { ...plan.changes }
    if (force) for (const { field, mine } of plan.conflicts) changes[field] = mine
    if (!Object.keys(changes).length) {
      store.records = { ...store.records, [tab]: toRecords(rows, fields) }
      return { status: 'saved' }
    }

    // 3. 用改過的整份資料跑同步的檢查，只擋這次新造成的錯誤
    const before = { ...store.records, [tab]: toRecords(rows, fields) }
    const changedRows = withChanges(rows, found.rowIndex, changes)
    const after = { ...store.records, [tab]: toRecords(changedRows, fields) }
    const errors = newErrors(checkAll({ [tab]: rows }, before), checkAll({ [tab]: changedRows }, after))
    if (errors.length) return { status: 'invalid', errors }

    // 4. 一次寫入
    const sheetId = await sheetIdOf(spreadsheetId, tab)
    await applyRequests(spreadsheetId, cellRequests({ sheetId, headers: rows[0], rowIndex: found.rowIndex, values: changes, fields }))

    // 5. 再讀一次確認真的存進去了
    const savedRows = (await readTabs(spreadsheetId, [tab]))[tab]
    const saved = findRow(savedRows, tab, key)
    const same = saved && Object.entries(changes).every(([field, value]) => normalize(saved.record[field]) === normalize(value))
    store.records = { ...store.records, [tab]: toRecords(savedRows, fields) }
    if (!same) return { status: 'failed', kind: 'other', message: '存檔後讀回來的內容不一致，請再按一次儲存' }
    // 剛存的內容可能修好了原本的錯誤：重新檢查（少了欄位的錯誤這裡看不出來，沿用讀取時的結果）
    store.sheetErrors = [...store.sheetErrors.filter((e) => e.includes('試算表找不到欄位')), ...validate(store.records).errors]
    return { status: 'saved' }
  } catch (error) {
    return failed(error)
  } finally {
    store.saving = false
  }
}
