// 一組操作（新增、修改、刪除）→ 要寫哪些列、有沒有衝突、batchUpdate 的請求
// 操作：{ type: 'insert', tab, id, values, sent? }、{ type: 'delete', tab, id, opened?, ifMine? }、{ type: 'update', tab, id, opened, values }、{ type: 'delete', tab, id, opened }
//   sent：新增時，這張表單之前每一次送出的這個 id 的內容（陣列；斷線時可能其實已經寫進去）。
//         試算表那一列和任何一次相同就是自己存的，改成修改
//   ifMine：刪除自己之前送出的列（例如成員改了身分、換了 id）：那一列和其中任何一次相同才刪，不是自己的或不在了就跳過
//   id 是 rows.js 的 rowKey（settings 是 key、professor 是 section|key），values 與 opened 是試算表的格式
// 純函式（tests/admin/ops.test.js）
import { TABS } from '../../../shared/schema.js'
import { isBlankRow } from '../../../shared/convert.js'
import { findRow } from './rows.js'
import { planSave, normalize } from './save.js'
import { applyPlan, planRequests } from './list.js'

const blank = (value) => value === '' || value == null

// 新增時要寫的格子：布林欄一律寫 true／false（核取方塊才不會變成空白格），其他空白的格子不寫
function insertValues(tab, values) {
  const fields = TABS[tab].fields
  const result = {}
  for (const [field, type] of Object.entries(fields)) {
    if (type === 'bool') result[field] = values[field] === true
    else if (field in values && !blank(values[field])) result[field] = values[field]
  }
  return result
}

const sameAs = (record, values) => Object.entries(values).every(([field, value]) => normalize(record[field]) === normalize(value))
// 新增時要比的整列內容：空白格也算（使用者清空了某一格，修改時才會寫）、布林欄一律 true／false
const fullValues = (tab, values) => ({ ...values, ...insertValues(tab, values) })

// 上次送出的新增有沒有寫進試算表：同一個 id 的那一列和送出的內容相同（rowsByTab 是剛讀到的列）
export function matchesSent(rowsByTab, tab, id, values) {
  const found = findRow(rowsByTab[tab] ?? [], tab, id)
  return Boolean(found) && sameAs(found.record, fullValues(tab, values))
}

// 回傳 { status, writes, conflicts, missing, idTaken, current }
//   status：write（有要寫的）、same（試算表已經是這個內容）、conflict、missing（要修改的那一列不見了）
//   writes：[{ type, tab, id, rowIndex, values }]；conflicts：[{ tab, id, field, mine, theirs }]（刪除的衝突 field 是 null）
//   current：{ 'tab:id': 現在的那一列 }（衝突時給畫面顯示對方的內容）
// force：衝突的格子用我的內容；刪除時不管別人改過什麼
export function planOps({ rowsByTab, ops, force = false }) {
  const writes = []
  const conflicts = []
  const missing = []
  const current = {}
  let idTaken = false
  const blanks = {}   // 每個分頁還沒用掉的空白列
  const nextRow = {}
  const freeRow = (tab) => {
    const rows = rowsByTab[tab]
    blanks[tab] ??= rows.map((row, i) => i).filter((i) => i > 0 && isBlankRow(rows[i] ?? []))
    nextRow[tab] ??= rows.length
    return blanks[tab].length ? blanks[tab].shift() : nextRow[tab]++
  }

  for (const op of ops) {
    const found = findRow(rowsByTab[op.tab], op.tab, op.id)
    if (found) current[`${op.tab}:${op.id}`] = found.record
    if (op.type === 'insert') {
      const values = insertValues(op.tab, op.values)
      if (found) {
        const full = fullValues(op.tab, op.values)
        if (sameAs(found.record, full)) continue   // 上次存到一半斷線、其實已經存進去，內容也一樣：不再寫
        // 和之前某一次送出的相同：那一列是自己存的，這次改了內容，改成修改（只寫不同的格子）
        if ((op.sent ?? []).some((sent) => sameAs(found.record, fullValues(op.tab, sent)))) {
          const changes = Object.fromEntries(Object.entries(full).filter(([field, value]) => normalize(found.record[field]) !== normalize(value)))
          writes.push({ type: 'update', tab: op.tab, id: op.id, rowIndex: found.rowIndex, values: changes })
          continue
        }
        // 和每一次送出的都不同：id 被別人用掉了
        idTaken = true
        conflicts.push({ tab: op.tab, id: op.id, field: null, mine: values, theirs: found.record })
        continue
      }
      writes.push({ type: 'insert', tab: op.tab, id: op.id, rowIndex: freeRow(op.tab), values })
    } else if (op.type === 'update') {
      if (!found) { missing.push(op); continue }
      const plan = planSave({ opened: op.opened, current: found.record, values: op.values })
      for (const conflict of plan.conflicts) conflicts.push({ tab: op.tab, id: op.id, ...conflict })
      const changes = { ...plan.changes }
      if (force) for (const { field, mine } of plan.conflicts) changes[field] = mine
      if (Object.keys(changes).length) writes.push({ type: 'update', tab: op.tab, id: op.id, rowIndex: found.rowIndex, values: changes })
    } else if (op.type === 'delete') {
      if (!found) continue   // 已經不在了，當成已刪除
      if (op.ifMine) {
        if (op.ifMine.some((sent) => sameAs(found.record, fullValues(op.tab, sent)))) writes.push({ type: 'delete', tab: op.tab, id: op.id, rowIndex: found.rowIndex, values: {} })
        continue
      }
      if (!force && !sameAs(found.record, op.opened)) {
        conflicts.push({ tab: op.tab, id: op.id, field: null, mine: null, theirs: found.record })
        continue
      }
      writes.push({ type: 'delete', tab: op.tab, id: op.id, rowIndex: found.rowIndex, values: {} })
    }
  }
  // id 被用掉時 force 也不能蓋（那是別人的資料），由呼叫端換一個 id
  const blocking = force ? conflicts.filter((c) => c.field === null && c.mine) : conflicts
  const status = missing.length ? 'missing' : blocking.length ? 'conflict' : writes.length ? 'write' : 'same'
  return { status, writes, conflicts, missing, idTaken, current }
}

// 每個分頁的寫入 → list.js 的計畫格式（updates、appends、deletes），套用與產生請求都沿用清單的做法
function plansByTab(writes) {
  const plans = {}
  for (const w of writes) {
    const plan = (plans[w.tab] ??= { updates: [], appends: [], deletes: [] })
    if (w.type === 'delete') plan.deletes.push(w.rowIndex)
    else (w.type === 'insert' ? plan.appends : plan.updates).push({ rowIndex: w.rowIndex, values: w.values })
  }
  return plans
}

// 把寫入套在列上（給同步的檢查用）：回傳新的 rowsByTab，沒動到的分頁照舊
export function applyOps(rowsByTab, writes) {
  const result = { ...rowsByTab }
  for (const [tab, plan] of Object.entries(plansByTab(writes))) result[tab] = applyPlan(rowsByTab[tab], plan)
  return result
}

// info：{ 分頁: { sheetId, rowCount } }（readSheetIds 的結果）
// 加列、改格子、新增在前，刪除最後且由下往上：前面的請求用的列號才不會因為刪列而跑掉
export function opRequests({ info, rowsByTab, writes }) {
  const requests = Object.entries(plansByTab(writes)).flatMap(([tab, plan]) => {
    if (!info[tab]) throw new Error(`試算表找不到分頁 ${tab}`)
    return planRequests({ ...info[tab], headers: rowsByTab[tab][0], plan, fields: TABS[tab].fields })
  })
  return [...requests.filter((r) => !r.deleteDimension), ...requests.filter((r) => r.deleteDimension)]
}
