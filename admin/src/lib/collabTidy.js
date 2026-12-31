// 整理跨領域合作：每個領域用在哪些計畫與著作、改名稱前的影響篇數、把重複的領域合併成一個
// 純函式（tests/admin/collabTidy.test.js）；存檔流程在 useCollabTidy.js
// 領域的 id 永遠不變：改名稱只改 collab_fields 那一列；合併是把計畫與著作裡的舊 id 換成保留的 id，再刪掉舊領域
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
