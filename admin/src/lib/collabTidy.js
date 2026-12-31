// 整理跨領域合作：每個領域用在哪些計畫與著作、改名稱前的影響篇數、把重複的領域合併成一個
// 純函式（tests/admin/collabTidy.test.js）；存檔流程在 useCollabTidy.js
// 領域的 id 永遠不變：改名稱只改 collab_fields 那一列；合併是把計畫與著作裡的舊 id 換成保留的 id，再刪掉舊領域
import { RECORDS, recordKey } from '../records.js'
import { COLLAB_CLUSTERS } from '../../../shared/clusters.js'

const splitIds = (text) => String(text ?? '').split(',').map((part) => part.trim()).filter(Boolean)
const uses = (row, ids) => splitIds(row.collab_fields).some((id) => ids.includes(id))

// 每個領域的使用情形：[{ field, projects, publications, total }]，用得多的在前，同數依名稱
export function collabUsage(records) {
  return (records.collab_fields ?? [])
    .map((field) => {
      const projects = (records.projects ?? []).filter((row) => uses(row, [field.id]))
      const publications = (records.publications ?? []).filter((row) => uses(row, [field.id]))
      return { field, projects, publications, total: projects.length + publications.length }
    })
    .sort((a, b) => b.total - a.total || String(a.field.name_zh || a.field.name_en).localeCompare(String(b.field.name_zh || b.field.name_en), 'zh-Hant'))
}

// 一格 collab_fields 裡的 fromIds 換成 toId：已經有的不重複，順序是第一次出現的位置；只比對整個 id
export function replaceFields(text, fromIds, toId) {
  const result = []
  for (const id of splitIds(text)) {
    const next = fromIds.includes(id) ? toId : id
    if (!result.includes(next)) result.push(next)
  }
  return result.join(',')
}

// 不同學群（大項）的領域不能合併；學群空白或不認得的都算「其他」（和前台、後台的分組相同）
export const groupOf = (field) => (COLLAB_CLUSTERS.includes(field?.group) ? field.group : '其他')
export function mergeBlock(ids, records) {
  const groups = new Set(ids.map((id) => (records.collab_fields ?? []).find((f) => f.id === id)).filter(Boolean).map(groupOf))
  return groups.size > 1 ? '不同學群的領域不能合併，要合併請先把學群改成一樣' : ''
}

// 合併的操作（saveOps 的格式）：著作在教授試算表、計畫與領域在學生試算表，不能一次寫入
//   publications：先改著作；student：再把計畫和刪除舊領域合成一次寫入（中途失敗時舊領域還在，資料仍然正確）
//   total：合併後用到保留領域的篇數（同一篇原本有兩個要合併的領域只算一篇）；projects、publicationsCount 分開計數
// 不能合併時回傳 { error }
export function mergeSteps({ fromIds, toId, records }) {
  const fields = records.collab_fields ?? []
  if (fromIds.includes(toId)) return { error: '不能把領域合併到自己' }
  if (!fields.some((f) => f.id === toId)) return { error: '要保留的領域已經不在了，請重新整理' }
  const gone = fromIds.find((id) => !fields.some((f) => f.id === id))
  if (gone) return { error: `「${gone}」已經不在了，請重新整理` }
  if (mergeBlock([...fromIds, toId], records)) return { error: mergeBlock([...fromIds, toId], records) }
  // 英文名稱必填：保留的沒有英文就先補（合併後網站上的標籤都用保留的名稱）
  const keep = fields.find((f) => f.id === toId)
  if (!String(keep.name_en ?? '').trim()) {
    // 被合併的有英文時寫出來，使用者可以直接沿用
    const withEn = fromIds.map((id) => fields.find((f) => f.id === id)).find((f) => String(f?.name_en ?? '').trim())
    const hint = withEn ? `（被合併的「${withEn.name_zh || withEn.id}」有英文「${withEn.name_en.trim()}」，可以沿用）` : ''
    return { error: `保留的「${keep.name_zh || toId}」還沒有英文名稱，請先按「編輯」補上英文再合併${hint}` }
  }
  const update = (tab, label) => (row) => ({
    type: 'update', tab, id: row.id, opened: { ...row }, values: { collab_fields: replaceFields(row.collab_fields, fromIds, toId) }, label: label(row),
  })
  const publications = (records.publications ?? []).filter((row) => uses(row, fromIds)).map(update('publications', (row) => row.title || row.id))
  const projects = (records.projects ?? []).filter((row) => uses(row, fromIds)).map(update('projects', (row) => row.title_zh || row.title_en || row.id))
  const deletes = fromIds.map((id) => {
    const row = fields.find((f) => f.id === id)
    return { type: 'delete', tab: 'collab_fields', id, opened: { ...row }, label: row.name_zh || row.name_en || id }
  })
  const all = [...fromIds, toId]
  const projectCount = (records.projects ?? []).filter((row) => uses(row, all)).length
  const publicationCount = (records.publications ?? []).filter((row) => uses(row, all)).length
  return { publications, student: [...projects, ...deletes], total: projectCount + publicationCount, projects: projectCount, publicationsCount: publicationCount }
}

// 名稱和另一個領域相同（中文或英文，不分大小寫與前後空白；自己不算）：回傳那個領域，引導去合併
export function nameTaken(name, id, records) {
  const key = String(name ?? '').trim().toLowerCase()
  if (!key) return undefined
  return (records.collab_fields ?? []).find((f) => f.id !== id && [f.name_zh, f.name_en].some((n) => String(n ?? '').trim().toLowerCase() === key))
}

// ===== 這台電腦還沒存的草稿：合併前列出用到舊領域的，合併後一起換成保留的領域 =====
// 單筆的草稿 key 是「分頁:id」，新增多筆是「batch:分頁」（lib/drafts.js）；只看計畫與著作
const DRAFT_TABS = ['projects', 'publications']
const draftIds = (list) => (list ?? []).filter((item) => typeof item === 'string')   // 還沒存的新名稱是物件，不算
function draftsOf(drafts) {
  return drafts.keys().flatMap((key) => {
    const [tab, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)]
    if (tab === 'batch' && DRAFT_TABS.includes(id)) return [{ key, tab: id, batch: true }]
    return DRAFT_TABS.includes(tab) ? [{ key, tab }] : []
  })
}
export function draftsUsing(drafts, fromIds) {
  return draftsOf(drafts).flatMap(({ key, tab, batch }) => {
    const draft = drafts.get(key)
    const label = RECORDS[tab].label
    if (batch) return (draft?.values?.entries ?? []).some((entry) => draftIds(entry.values?.collab_fields).some((id) => fromIds.includes(id))) ? [`新增多筆${label}`] : []
    if (!draftIds(draft?.values?.collab_fields).some((id) => fromIds.includes(id))) return []
    // 新增的草稿（key 是「分頁:new」）寫成「新增…」
    return [key === recordKey(tab, null) ? `新增${label}` : `${label}「${RECORDS[tab].titleOf({ ...draft.opened, ...draft.values })}」`]
  })
}
// 只換跨領域合作那一格（表單的值是陣列；打開時的內容 opened 是試算表的字串，也要換，不然再存時會被當成別人改過）
export function replaceInDrafts(drafts, fromIds, toId) {
  const swap = (list) => {
    const result = []
    for (const item of list ?? []) {
      const next = typeof item === 'string' && fromIds.includes(item) ? toId : item
      if (!result.includes(next)) result.push(next)
    }
    return result
  }
  for (const { key, batch } of draftsOf(drafts)) {
    const draft = drafts.get(key)
    if (!draft) continue
    if (batch) {
      const fix = (entry) => ({ ...entry, values: { ...entry.values, collab_fields: swap(entry.values?.collab_fields) } })
      drafts.set(key, { ...draft, values: { ...draft.values, entries: (draft.values.entries ?? []).map(fix), removed: (draft.values.removed ?? []).map(fix) } })
    } else if (draftIds(draft.values?.collab_fields).some((id) => fromIds.includes(id))) {
      const opened = draft.opened?.collab_fields == null ? draft.opened : { ...draft.opened, collab_fields: replaceFields(draft.opened.collab_fields, fromIds, toId) }
      drafts.set(key, { ...draft, opened, values: { ...draft.values, collab_fields: swap(draft.values.collab_fields) } })
    }
  }
}

// 存檔前的檢查（records.js 的 check）：選的領域已經被合併或刪除（另一台電腦）就擋下；還沒存的新名稱不算
export function collabGone(values, records) {
  if (!records.collab_fields) return ''   // 還沒讀到領域清單時不判斷
  return draftIds(values.collab_fields).some((id) => !(records.collab_fields ?? []).some((f) => f.id === id))
    ? '有一個跨領域合作已經被合併或刪除，請重新選' : ''
}
