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
import { planList, applyPlan, planRequests, listItems, sameList, usedBy } from './lib/list.js'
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
  const info = sheetIdCache[spreadsheetId][tab]
  if (info === undefined) throw new Error(`試算表找不到分頁 ${tab}`)
  return info.sheetId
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

// 存一個表單：items 是要寫的每一列 [{ tab, key, label, opened, values }]
//   opened 是打開表單時看到的內容（試算表的格式）；values 是要存的欄位；label 是畫面上的名稱（找不到那一列時說明用）
// 全部的列必須在同一份試算表，合成一次 batchUpdate：要嘛全部寫進去、要嘛都不寫
// 回傳 { status: 'saved' }
//    | { status: 'conflict', conflicts: [{ tab, key, label, field, mine, theirs }], current: { 'tab:key': 現在的那一列 } }
//    | { status: 'invalid', errors } | { status: 'failed', kind, message }
// force：衝突的格子也用我的內容覆蓋
export async function saveRecords({ items, force = false }) {
  if (store.saving) return { status: 'failed', kind: 'busy', message: '正在存檔，請稍候' }
  store.saving = true
  try {
    const spreadsheets = new Set(items.map((item) => spreadsheetOf(item.tab)))
    if (spreadsheets.size !== 1) throw new Error('一個表單只能存同一份試算表')
    const [spreadsheetId] = spreadsheets
    const tabs = [...new Set(items.map((item) => item.tab))]

    // 1. 重新讀這幾個分頁，用 key 找到每一列「現在」的位置
    const rowsByTab = await readTabs(spreadsheetId, tabs)
    const conflicts = []
    const current = {}
    const writes = []
    for (const item of items) {
      const rows = rowsByTab[item.tab]
      const found = findRow(rows, item.tab, item.key)
      // 少了這一列時不自動新增（不知道別人是不是故意刪的），請使用者先補上
      if (!found) return { status: 'failed', kind: 'missing', message: missingRowMessage(item) }
      const values = cleanValues(item.tab, item.values)
      const missing = Object.keys(values).filter((field) => !(rows[0] ?? []).includes(field))
      if (missing.length) return { status: 'failed', kind: 'other', message: `試算表找不到欄位 ${missing.join('、')}，請先在試算表補上標題` }
      current[`${item.tab}:${item.key}`] = found.record

      // 2. 和打開時比對
      const plan = planSave({ opened: item.opened, current: found.record, values })
      for (const conflict of plan.conflicts) conflicts.push({ tab: item.tab, key: item.key, label: item.label, ...conflict })
      const changes = { ...plan.changes }
      if (force) for (const { field, mine } of plan.conflicts) changes[field] = mine
      if (Object.keys(changes).length) writes.push({ tab: item.tab, key: item.key, rowIndex: found.rowIndex, changes })
    }
    if (conflicts.length && !force) return { status: 'conflict', conflicts, current }
    const records = (rowsOf) => ({ ...store.records, ...Object.fromEntries(tabs.map((tab) => [tab, toRecords(rowsOf[tab], TABS[tab].fields)])) })
    if (!writes.length) {
      store.records = records(rowsByTab)
      return { status: 'saved' }
    }

    // 3. 用改過的整份資料跑同步的檢查，只擋這次新造成的錯誤
    const changedRows = { ...rowsByTab }
    for (const write of writes) changedRows[write.tab] = withChanges(changedRows[write.tab], write.rowIndex, write.changes)
    const errors = newErrors(checkAll(rowsByTab, records(rowsByTab)), checkAll(changedRows, records(changedRows)))
    if (errors.length) return { status: 'invalid', errors }

    // 4. 一次寫入
    const requests = []
    for (const write of writes) {
      const sheetId = await sheetIdOf(spreadsheetId, write.tab)
      requests.push(...cellRequests({ sheetId, headers: rowsByTab[write.tab][0], rowIndex: write.rowIndex, values: write.changes, fields: TABS[write.tab].fields }))
    }
    await applyRequests(spreadsheetId, requests)

    // 5. 再讀一次確認真的存進去了
    const savedRows = await readTabs(spreadsheetId, tabs)
    store.records = records(savedRows)
    const same = writes.every((write) => {
      const saved = findRow(savedRows[write.tab], write.tab, write.key)
      return saved && Object.entries(write.changes).every(([field, value]) => normalize(saved.record[field]) === normalize(value))
    })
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

// 試算表少了某一列：說明用畫面上的名稱，括號裡附上試算表裡要補的位置（補的人是在試算表裡找）
export function missingRowMessage({ tab, key, label }) {
  return `試算表少了「${label}」這一列，請先補上（${tab} 分頁，${tab === 'professor' ? `section「${key.split('|')[0]}」、key「${key.split('|')[1]}」` : `key「${key}」`}）`
}

// 存一份清單（教授的一個區塊、研究領域）：整份比對、整份寫入，一次 batchUpdate
// opened：打開時的整份清單；items：要存的整份清單 [{ origin, values }]（新的研究領域要先有正式 id）
// 回傳 { status: 'saved' } | { status: 'conflict', current } | { status: 'invalid', errors } | { status: 'failed', kind, message }
export async function saveList({ tab, section, opened, items }) {
  if (store.saving) return { status: 'failed', kind: 'busy', message: '正在存檔，請稍候' }
  store.saving = true
  try {
    const spreadsheetId = spreadsheetOf(tab)
    const fields = TABS[tab].fields
    const clean = items.map((item) => ({ origin: item.origin, values: cleanValues(tab, item.values) }))

    // 1. 重新讀這個分頁，和打開時的整份清單比對
    const rows = (await readTabs(spreadsheetId, [tab]))[tab]
    const missing = Object.keys(clean[0]?.values ?? {}).filter((field) => !(rows[0] ?? []).includes(field))
    if (missing.length) return { status: 'failed', kind: 'other', message: `試算表找不到欄位 ${missing.join('、')}，請先在試算表補上標題` }
    const plan = planList({ rows, tab, section, opened, items: clean })
    const refresh = (from) => { store.records = { ...store.records, [tab]: toRecords(from, fields) } }
    if (plan.status === 'conflict') return { status: 'conflict', current: plan.current }
    if (plan.status === 'same') {
      refresh(rows)
      return { status: 'saved' }
    }

    // 2. 刪掉的研究領域還有計畫或著作在用：擋下並列出是哪幾筆
    const errors = tab === 'research' ? stillUsed(opened, clean) : []
    // 3. 用改過的整份資料跑同步的檢查，只擋這次新造成的錯誤
    const changedRows = applyPlan(rows, plan)
    const before = { ...store.records, [tab]: toRecords(rows, fields) }
    const after = { ...store.records, [tab]: toRecords(changedRows, fields) }
    errors.push(...newErrors(checkAll({ [tab]: rows }, before), checkAll({ [tab]: changedRows }, after)))
    if (errors.length) return { status: 'invalid', errors }

    // 4. 一次寫入（總列數每次重新讀：別人可能剛加過列）
    sheetIdCache[spreadsheetId] = await readSheetIds(spreadsheetId)
    const info = sheetIdCache[spreadsheetId][tab]
    if (!info) throw new Error(`試算表找不到分頁 ${tab}`)
    await applyRequests(spreadsheetId, planRequests({ sheetId: info.sheetId, rowCount: info.rowCount, headers: rows[0], plan, fields }))

    // 5. 再讀一次確認
    const savedRows = (await readTabs(spreadsheetId, [tab]))[tab]
    refresh(savedRows)
    if (!sameList(listItems(store.records[tab], { tab, section }), clean)) {
      return { status: 'failed', kind: 'other', message: '存檔後讀回來的內容不一致，請再按一次儲存' }
    }
    store.sheetErrors = [...store.sheetErrors.filter((e) => e.includes('試算表找不到欄位')), ...validate(store.records).errors]
    return { status: 'saved' }
  } catch (error) {
    return failed(error)
  } finally {
    store.saving = false
  }
}

// 這次要刪掉、但還有計畫或著作使用的研究領域
function stillUsed(opened, items) {
  const keep = new Set(items.map((item) => item.values.id))
  return opened.filter((item) => !keep.has(item.values.id)).flatMap((item) => {
    const uses = usedBy(item.values.id, store.records)
    return uses.length ? [`${usedMessage(item.values.title_zh || item.values.id, uses)}`] : []
  })
}

// 「有 3 項計畫、12 篇著作使用這個領域，不能刪除」
export function usedMessage(name, uses) {
  const projects = uses.filter((use) => use.tab === 'projects').length
  const pubs = uses.filter((use) => use.tab === 'publications').length
  const parts = [projects && `${projects} 項計畫`, pubs && `${pubs} 篇著作`].filter(Boolean).join('、')
  return `「${name}」有 ${parts}使用這個領域，不能刪除`
}
