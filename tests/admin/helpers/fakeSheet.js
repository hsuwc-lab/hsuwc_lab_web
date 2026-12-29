// 測試用：記憶體裡的假試算表，讓 useRecordForm 的整個存檔流程可以在 Node 跑（不連 Google）
// fail 是接下來每一次存檔的結果：'before'（沒寫就斷線）、'after'（寫進去了，但回應失敗）、''（成功）
import { TABS } from '../../../shared/schema.js'
import { toRecords } from '../../../shared/convert.js'
import { planOps, applyOps, matchesSent } from '../../../admin/src/lib/ops.js'
import { createDrafts } from '../../../admin/src/lib/drafts.js'

globalThis.location = { hostname: 'localhost' }   // store.js 載入時要用（測試不會真的連 Google）
const { useRecordForm } = await import('../../../admin/src/useRecordForm.js')

const header = (tab) => Object.keys(TABS[tab].fields)

export function fakeSheet() {
  let rows = Object.fromEntries(['news', 'members', 'projects', 'collab_fields', 'research', 'professor', 'publications'].map((tab) => [tab, [header(tab)]]))
  const store = { records: {}, saving: false }
  const refresh = () => { store.records = Object.fromEntries(Object.entries(rows).map(([tab, r]) => [tab, toRecords(r, TABS[tab].fields)])) }
  refresh()
  const sheet = {
    store, fail: [], uploads: 0, readFails: false,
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
      rows = applyOps(rows, plan.writes)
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
    async uploadPhoto() { sheet.uploads++ },
  }
  return sheet
}
export function memoryStorage() {
  const map = new Map()
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), key: (i) => [...map.keys()][i] ?? null, get length() { return map.size } }
}
// deps：再換掉其他東西（例如查 DOI 的 lookupDoi）
export function setup(deps = {}) {
  const sheet = fakeSheet()
  const drafts = createDrafts(memoryStorage(), 'test')
  let unsaved = []
  const toasts = []
  const notify = { toast: (t) => toasts.push(t.text), unsaved: () => { unsaved = drafts.keys() }, focus() {}, lang() {} }
  const form = useRecordForm({ drafts, notify, deps: { store: sheet.store, saveOps: sheet.saveOps, findSent: sheet.findSent, reload: sheet.reload, uploadPhoto: sheet.uploadPhoto, ...deps } })
  return { sheet, drafts, form, toasts, unsaved: () => unsaved }
}
