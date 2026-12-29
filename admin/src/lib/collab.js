// 跨領域合作：先選學群、再選這個學群已有的領域名稱，或新增一個名稱
// 純函式（tests/admin/collab.test.js）
import { COLLAB_CLUSTERS } from '../../../shared/clusters.js'
import { makeId } from './ids.js'

const OTHER = '其他'
const sameName = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase()

// 18 個學群（和前台同一份）＋「其他」（學群空白或不認得的）；每個學群列出已有的領域
export function collabGroups(records) {
  const groupOf = (field) => (COLLAB_CLUSTERS.includes(field.group) ? field.group : OTHER)
  const groups = [...COLLAB_CLUSTERS, OTHER].map((group) => ({
    group,
    fields: (records ?? []).filter((field) => groupOf(field) === group).map((field) => ({ id: field.id, name: field.name_zh || field.name_en })),
  }))
  return groups.filter((g) => g.group !== OTHER || g.fields.length)
}

// 存檔前把新增的名稱換成 id：和現有的同名（不分大小寫與前後空白）就用現有的，否則產生新 id 並列進 inserts
// chosen：已選的 id；added：新增的 [{ name_zh, name_en, group }]；回傳 { ids, inserts }（inserts 要寫進 collab_fields 分頁）
export function resolveCollab({ chosen, added, records }) {
  const ids = [...chosen]
  const inserts = []
  for (const item of added) {
    const found = [...(records ?? []), ...inserts].find((field) => sameName(field.name_zh, item.name_zh))
    const id = found?.id ?? makeId('collab_fields', item, [...(records ?? []), ...inserts].map((field) => field.id))
    if (!found) inserts.push({ id, name_zh: item.name_zh.trim(), name_en: String(item.name_en ?? '').trim(), group: item.group })
    if (!ids.includes(id)) ids.push(id)
  }
  return { ids, inserts }
}

// ===== 避免重複新增：打名稱時列出相近的既有領域，同名的直接帶入原本的 =====
const norm = (text) => String(text ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
const bigrams = (text) => {
  const pairs = new Set()
  for (const run of text.match(/[㐀-鿿]{2,}/g) ?? []) for (let i = 0; i < run.length - 1; i++) pairs.add(run.slice(i, i + 2))
  return pairs
}
const words = (text) => text.split(/[^a-z0-9]+/).filter((word) => word.length >= 3)

// 兩個名稱相近：去掉空白後互相包含、中文有連續兩個字相同，或英文有一個字（3 個字母以上）出現在另一邊
function similar(a, b) {
  const [x, y] = [norm(a), norm(b)]
  if (!x || !y) return false
  const [cx, cy] = [x.replaceAll(' ', ''), y.replaceAll(' ', '')]
  if (cx.includes(cy) || cy.includes(cx)) return true
  const pairs = bigrams(y)
  if ([...bigrams(x)].some((pair) => pairs.has(pair))) return true
  return words(x).some((word) => y.includes(word)) || words(y).some((word) => x.includes(word))
}

// 名稱完全相同（不分大小寫、多餘空白）的既有領域；比中文與英文名稱
export function sameField(text, list) {
  const name = norm(text)
  return name ? (list ?? []).find((field) => norm(field.name_zh) === name || norm(field.name_en) === name) : undefined
}

// 相近的既有領域（不分學群），完全相同的排最前面；少於 2 個字不找（一個字幾乎都會中）
export function similarFields(text, list) {
  if (norm(text).replaceAll(' ', '').length < 2) return []
  const found = (list ?? []).filter((field) => similar(text, field.name_zh) || similar(text, field.name_en))
  const same = sameField(text, found)
  return same ? [same, ...found.filter((field) => field !== same)] : found
}
