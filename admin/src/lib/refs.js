// 誰引用了這一筆：刪除前檢查，還有人引用就擋下並列出是哪幾筆
// 純函式（tests/admin/refs.test.js）
import { splitNames } from '../../../shared/related.js'

const splitList = (text) => String(text ?? '').split(',').map((part) => part.trim()).filter(Boolean)

// 被引用的分頁 → [引用它的分頁, 那一列裡的 id 有哪些]；比對整個 id，只有開頭相同的不算
const USES = {
  members: [
    ['projects', (row) => splitList(row.member_ids)],
    ['undergrad_projects', (row) => splitNames(row.members)],   // 可能混著純姓名，姓名不會等於 id
    ['columns', (row) => splitList(row.author_ids)],
    ['news', (row) => [row.related_id]],
  ],
  undergrad_projects: [['news', (row) => [row.related_id]]],
  // 跨領域合作：還有計畫或著作用到就不能刪（要刪請用「整理跨領域合作」的合併）
  collab_fields: [
    ['projects', (row) => splitList(row.collab_fields)],
    ['publications', (row) => splitList(row.collab_fields)],
  ],
}

// 回傳 [{ tab, id, title }]；沒有人引用是 []
export function references(tab, id, records) {
  return (USES[tab] ?? []).flatMap(([from, idsOf]) => (records[from] ?? [])
    .filter((row) => idsOf(row).includes(id))
    .map((row) => ({ tab: from, id: row.id, title: row.title_zh || row.title || row.title_en || row.id })))
}
