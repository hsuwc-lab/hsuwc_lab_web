// 後台目前的資料與存檔流程
// records 是兩份試算表「現在」的全部內容（含沒公開的成員、草稿專欄），和上次同步的 JSON 不同：
// 等待上線頁就是拿這兩份比對
import { reactive } from 'vue'
import { TABS } from '../../shared/schema.js'
import { toRecords, missingFields } from '../../shared/convert.js'
import { validate } from '../../shared/validate.js'
import { sheetsFor } from './config.js'
import { readTabs, readSheetIds, applyRequests } from './google/sheets.js'
import { findRow } from './lib/rows.js'
import { planOps, applyOps, opRequests, matchesSent } from './lib/ops.js'
import { references } from './lib/refs.js'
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
    if (missing.length) errors.push(`${name}：試算表找不到欄位 ${missing.join('、')}（標題列被改名或輸入錯誤？）`)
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

// 存一個欄位表單：items 是要寫的每一列 [{ tab, key, label, opened, values }]
//   opened 是打開表單時看到的內容（試算表的格式）；values 是要存的欄位；label 是畫面上的名稱（找不到那一列時說明用）
// 回傳 { status: 'saved' }
//    | { status: 'conflict', conflicts: [{ tab, key, label, field, mine, theirs }], current: { 'tab:key': 現在的那一列 } }
//    | { status: 'invalid', errors } | { status: 'failed', kind, message }
// force：衝突的格子也用我的內容覆蓋
export async function saveRecords({ items, force = false }) {
  const result = await saveOps({ ops: items.map(({ key, ...item }) => ({ type: 'update', id: key, ...item })), force })
  if (result.status !== 'conflict') return result
  const labels = Object.fromEntries(items.map((item) => [`${item.tab}:${item.key}`, item.label]))
  const conflicts = result.conflicts.map(({ id, ...c }) => ({ ...c, key: id, label: labels[`${c.tab}:${id}`] }))
  return { ...result, conflicts }
}

// 刪除時要檢查誰還引用它（lib/refs.js）：要多讀的分頁，可能在另一份試算表
const REF_TABS = { members: ['projects', 'undergrad_projects', 'columns', 'news'], undergrad_projects: ['news'], collab_fields: ['projects', 'publications'] }
const TAB_NAMES = { projects: '計畫', undergrad_projects: '專題', columns: '專欄', news: '消息', publications: '著作' }
const DELETE_NAMES = { members: '該成員資料', undergrad_projects: '該專題資料', collab_fields: '這個領域' }

// 存一組操作（lib/ops.js）：新增、修改、刪除，全部在同一份試算表，合成一次 batchUpdate：要嘛全部寫進去、要嘛都不寫
//   操作可以帶 label（畫面上的名稱，說明用）
// 回傳 { status: 'saved' }
//    | { status: 'conflict', conflicts: [{ tab, id, field, mine, theirs }], idTaken, current }
//      （idTaken：新增的 id 已經被別人用掉，換一個 id 再存；field 是 null 的是整筆被別人改過或 id 被占用）
//    | { status: 'invalid', errors, refs } （refs：刪除被擋下時，引用它的 [{ tab, id, title }]）
//    | { status: 'failed', kind, message }
export async function saveOps({ ops, force = false }) {
  if (store.saving) return { status: 'failed', kind: 'busy', message: '正在存檔，請稍候' }
  store.saving = true
  try {
    const spreadsheets = new Set(ops.map((op) => spreadsheetOf(op.tab)))
    if (spreadsheets.size !== 1) throw new Error('一次存檔只能存同一份試算表')
    const [spreadsheetId] = spreadsheets
    const tabs = [...new Set(ops.map((op) => op.tab))]

    // 1. 重新讀要寫的分頁；有刪除時，連引用它的分頁一起重新讀（不寫，只拿來檢查）
    const rowsByTab = await readTabs(spreadsheetId, tabs)
    const refTabs = [...new Set(ops.filter((op) => op.type === 'delete').flatMap((op) => REF_TABS[op.tab] ?? []))].filter((tab) => !tabs.includes(tab))
    const fresh = {}
    for (const source of ['student', 'professor']) {
      const wanted = refTabs.filter((tab) => TABS[tab].from === source)
      if (wanted.length) Object.assign(fresh, await readTabs(SHEET_IDS[source], wanted))
    }
    const freshRecords = Object.fromEntries(Object.entries(fresh).map(([tab, rows]) => [tab, toRecords(rows, TABS[tab].fields)]))
    const records = (rowsOf) => ({ ...store.records, ...freshRecords, ...Object.fromEntries(tabs.map((tab) => [tab, toRecords(rowsOf[tab], TABS[tab].fields)])) })

    const clean = ops.map((op) => (op.values ? { ...op, values: cleanValues(op.tab, op.values) } : op))
    for (const op of clean) {
      const missing = Object.keys(op.values ?? {}).filter((field) => !(rowsByTab[op.tab][0] ?? []).includes(field))
      if (missing.length) return { status: 'failed', kind: 'other', message: `試算表找不到欄位 ${missing.join('、')}，請先在試算表補上標題` }
    }

    // 2. 用 id 找到每一列現在的位置，和打開時比對
    const plan = planOps({ rowsByTab, ops: clean, force })
    // 少了這一列時不自動新增（不知道別人是不是故意刪的）
    if (plan.status === 'missing') {
      const [op] = plan.missing
      return { status: 'failed', kind: 'missing', message: missingRowMessage({ tab: op.tab, key: op.id, label: op.label ?? op.id }) }
    }
    if (plan.status === 'conflict') return { status: 'conflict', conflicts: plan.conflicts, idTaken: plan.idTaken, current: plan.current }
    if (plan.status === 'same') {
      store.records = records(rowsByTab)
      return { status: 'saved' }
    }

    // 3. 刪除的那一筆還有人引用就擋下（用寫完之後的資料算：同一次存檔一起移除引用的不算）
    const changedRows = applyOps(rowsByTab, plan.writes)
    const after = records(changedRows)
    const refs = []
    const errors = []
    for (const write of plan.writes.filter((w) => w.type === 'delete')) {
      const found = references(write.tab, write.id, after)
      if (!found.length) continue
      const label = ops.find((op) => op.tab === write.tab && op.id === write.id)?.label ?? write.id
      refs.push(...found)
      errors.push(`「${label}」還列在${found.map((ref) => `${TAB_NAMES[ref.tab]}「${ref.title}」`).join('、')}，需移除後才能刪除${DELETE_NAMES[write.tab]}`)
    }
    if (errors.length) return { status: 'invalid', errors, refs }

    // 4. 用改過的整份資料跑同步的檢查，只擋這次新造成的錯誤
    const invalid = newErrors(checkAll(rowsByTab, records(rowsByTab)), checkAll(changedRows, after))
    if (invalid.length) return { status: 'invalid', errors: invalid, refs: [] }

    // 5. 一次寫入（總列數每次重新讀：別人可能剛加過列）
    sheetIdCache[spreadsheetId] = await readSheetIds(spreadsheetId)
    await applyRequests(spreadsheetId, opRequests({ info: sheetIdCache[spreadsheetId], rowsByTab, writes: plan.writes }))

    // 6. 再讀一次確認真的存進去了
    const savedRows = await readTabs(spreadsheetId, tabs)
    store.records = records(savedRows)
    const same = plan.writes.every((write) => {
      const saved = findRow(savedRows[write.tab], write.tab, write.id)
      if (write.type === 'delete') return !saved
      return saved && Object.entries(write.values).every(([field, value]) => normalize(saved.record[field]) === normalize(value))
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

// 之前送出、沒收到結果的內容，哪些其實已經寫進試算表：重新讀用到的分頁（每份試算表讀一次），
// 同一個 id 的那一列和送出的內容相同就算。entries：[{ tab, id, values }]；回傳其中已經寫進去的
// 讀不到時丟出錯誤（GoogleError），由呼叫端說明
export async function findSent(entries) {
  const rows = {}
  for (const source of ['student', 'professor']) {
    const tabs = [...new Set(entries.map((e) => e.tab))].filter((tab) => TABS[tab].from === source)
    if (tabs.length) Object.assign(rows, await readTabs(SHEET_IDS[source], tabs))
  }
  return entries.filter(({ tab, id, values }) => matchesSent(rows, tab, id, values))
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
