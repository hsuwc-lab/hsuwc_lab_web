// 測試用：記憶體裡的假試算表，讓 useRecordForm 的整個存檔流程可以在 Node 跑（不連 Google）
// fail 是接下來每一次存檔的結果：'before'（沒寫就斷線）、'after'（寫進去了，但回應失敗）、''（成功）
import { TABS } from '../../../shared/schema.js'
import { toRecords } from '../../../shared/convert.js'
import { planOps, applyOps, matchesSent } from '../../../admin/src/lib/ops.js'
import { createDrafts } from '../../../admin/src/lib/drafts.js'
import { validate } from '../../../shared/validate.js'
import { newErrors } from '../../../admin/src/lib/save.js'
import { references } from '../../../admin/src/lib/refs.js'

globalThis.location = { hostname: 'localhost' }   // store.js 載入時要用（測試不會真的連 Google）
const { useRecordForm } = await import('../../../admin/src/useRecordForm.js')
const { useBatch } = await import('../../../admin/src/useBatch.js')

const header = (tab) => Object.keys(TABS[tab].fields)

export function fakeSheet() {
  let rows = Object.fromEntries(Object.keys(TABS).map((tab) => [tab, [header(tab)]]))
  const recordsOf = (from) => Object.fromEntries(Object.entries(from).map(([tab, r]) => [tab, toRecords(r, TABS[tab].fields)]))
  const store = { records: {}, saving: false }
  const refresh = () => { store.records = recordsOf(rows) }
  refresh()
  const sheet = {
    store, fail: [], uploads: 0, readFails: false,
    // 重新整理：store 換成試算表現在的內容（像重新整理頁面後的 loadAll）
    refresh,
    records: (tab) => toRecords(rows[tab], TABS[tab].fields),
    // 先放進試算表的資料（例如已經存在的著作）
    seed(tab, list) {
      rows = { ...rows, [tab]: [...rows[tab], ...list.map((record) => header(tab).map((field) => record[field] ?? ''))] }
      refresh()
    },
    async saveOps({ ops }) {
      const fail = sheet.fail.shift() ?? ''
      if (fail === 'before') return { status: 'failed', kind: 'network', message: '連不上' }
      const plan = planOps({ rowsByTab: rows, ops })
      if (plan.status === 'missing') return { status: 'failed', kind: 'missing', message: '少了' }
      if (plan.status === 'conflict') return { status: 'conflict', conflicts: plan.conflicts, idTaken: plan.idTaken, current: plan.current }
      // 和 store.js 一樣：用同步的規則檢查，只擋這次新造成的錯誤（全部不寫）
      const changed = applyOps(rows, plan.writes)
      // 和 store.js 一樣：刪除的那一筆還有人引用就擋下（用寫完之後的資料算，同一次一起移除引用的不算）
      const refs = plan.writes.filter((w) => w.type === 'delete').flatMap((w) => references(w.tab, w.id, recordsOf(changed)))
      if (refs.length) return { status: 'invalid', errors: ['還有引用，不能刪除'], refs }
      const errors = newErrors(validate(recordsOf(rows)).errors, validate(recordsOf(changed)).errors)
      if (errors.length) return { status: 'invalid', errors, refs: [] }
      rows = changed
      // 回應失敗時畫面上的資料沒有更新（真的 store.js 也是）
      if (fail === 'after') return { status: 'failed', kind: 'network', message: '連不上' }
      refresh()
      return { status: 'saved' }
    },
    async findSent(entries) {
      if (sheet.readFails) throw new Error('讀不到')
      return entries.filter(({ tab, id, values }) => matchesSent(rows, tab, id, values))
    },
    reloads: 0,
    async reload() { sheet.reloads++ },
    uploadFails: 0,   // 接下來幾次上傳要失敗
    async uploadPhoto() {
      if (sheet.uploadFails > 0) { sheet.uploadFails--; throw new Error('上傳失敗') }
      sheet.uploads++
    },
  }
  return sheet
}
export function memoryStorage() {
  const map = new Map()
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), key: (i) => [...map.keys()][i] ?? null, get length() { return map.size } }
}
// deps：再換掉其他東西（例如查 DOI 的 lookupDoi）
// shared：{ sheet, drafts } 沿用另一次 setup 的（像重新整理頁面：試算表和瀏覽器的草稿還在，表單是新的）
//   ask：存檔前的提醒（{ english: 只有中文的格子, samples: 還是範例的格子 }）的回答（沒給就不問，當成繼續）；addAward：新增專題勾了「有獲獎」，存好後呼叫
export function setup(deps = {}, { sheet = fakeSheet(), drafts = createDrafts(memoryStorage(), 'test'), ask, addAward } = {}) {
  let unsaved = []
  const toasts = []
  const docsLeft = []   // 刪除或放棄專欄時，要提醒去刪的 Google 文件
  const moves = []      // 存檔被擋下時切到哪個語言（lang）、游標放進哪一格（focus）
  const notify = { toast: (t) => toasts.push(t.text), unsaved: () => { unsaved = drafts.keys() }, focus: (at) => moves.push(['focus', at]), lang: (l) => moves.push(['lang', l]), askBeforeSave: ask, addAward, docsLeft: (list) => docsLeft.push(list) }
  const form = useRecordForm({ drafts, notify, deps: { store: sheet.store, saveOps: sheet.saveOps, findSent: sheet.findSent, reload: sheet.reload, uploadPhoto: sheet.uploadPhoto, ...deps } })
  return { sheet, drafts, form, toasts, docsLeft, moves, unsaved: () => unsaved }
}

// 新增多筆（useBatch.js）
export function setupBatch(deps = {}, { sheet = fakeSheet(), drafts = createDrafts(memoryStorage(), 'test'), ask } = {}) {
  const toasts = []
  const notify = { toast: (t) => toasts.push(t.text), unsaved() {}, askBeforeSave: ask }
  const batch = useBatch({ drafts, notify, deps: { store: sheet.store, saveOps: sheet.saveOps, findSent: sheet.findSent, reload: sheet.reload, uploadPhoto: sheet.uploadPhoto, ...deps } })
  return { sheet, drafts, batch, toasts }
}
