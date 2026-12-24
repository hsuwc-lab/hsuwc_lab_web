// 等待上線：試算表「現在」的公開內容和上次同步的 JSON（外層的 siteData）比對，列出還沒上網站的新增、修改、刪除
// 用試算表的內容比，所以換一台電腦看也一樣，直接在試算表改的也會列出來；同步成功後自然清空
// 純函式（tests/admin/pending.test.js）
import { TABS } from '../../../shared/schema.js'
import { rowKey } from './rows.js'

// JSON 裡沒有、不能比的欄位：專欄的 Google 文件連結（JSON 放的是轉出來的內文）
const SKIP = { columns: ['doc_zh', 'doc_en'] }

// 空白一律相同：上次同步的 JSON 少了新欄位（undefined）、試算表空白（''）、數字空白（null）、沒勾（false）
const blank = (value) => value == null || value === '' || value === false
const same = (a, b) => (blank(a) && blank(b)) || String(a ?? '').trim() === String(b ?? '').trim()

// 照片：試算表填的是雲端的原始檔名，同步後轉成 .jpg，只比主檔名；
// 上次同步找不到檔案時 JSON 是空字串，這不是使用者改的，不算修改
const stem = (name) => String(name ?? '').replace(/\.[^.]+$/, '')
function samePhoto(before, after) {
  if (blank(before)) return true
  return stem(before) === stem(after)
}
const isPhoto = (tab, record, field) =>
  (tab === 'members' && field === 'photo') ||
  (tab === 'professor' && record.section === '基本資料' && record.key === 'photo' && field.startsWith('text_'))

// 畫面上的名稱：有標題用標題、有姓名用姓名，其他用 key；教授簡介這種長文字只取前 40 字
const short = (text) => (text.length > 40 ? `${text.slice(0, 40)}…` : text)
function titleOf(tab, record) {
  if (tab === 'settings') return record.key
  if (tab === 'professor') {
    const text = String(record.text_zh || record.text_en || '')
    return `${record.section}｜${record.section === '基本資料' ? record.key : short(text)}`
  }
  return short(String(record.title_zh || record.title || record.name_zh || record.title_en || record.name_en || record.id))
}

// 依 key 分組（保留順序）：professor 的區塊可能有兩列 order 相同，同一個 key 底下依出現順序一一配對，不能互相蓋掉
function groupByKey(tab, list) {
  const groups = new Map()
  for (const record of list) {
    const key = rowKey(tab, record)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(record)
  }
  return groups
}

function diffFields(tab, before, after) {
  const skip = SKIP[tab] ?? []
  return Object.keys(TABS[tab].fields)
    .filter((field) => !skip.includes(field))
    .filter((field) => (isPhoto(tab, after, field) ? !samePhoto(before[field], after[field]) : !same(before[field], after[field])))
    .map((field) => ({ field, before: before[field] ?? '', after: after[field] ?? '' }))
}

// 回傳 [{ tab, key, kind: 'added' | 'changed' | 'removed', title, fields: [{ field, before, after }] }]
// 順序：分頁依 TABS；同一分頁先列試算表裡有的（照試算表順序），再列被刪除的
export function pendingChanges(records, baseline) {
  const result = []
  for (const [tab, { keep }] of Object.entries(TABS)) {
    if (!records[tab]) continue
    const current = keep ? records[tab].filter(keep) : records[tab]
    const base = groupByKey(tab, baseline[tab] ?? [])
    const seen = new Map()
    for (const record of current) {
      const key = rowKey(tab, record)
      const index = seen.get(key) ?? 0
      seen.set(key, index + 1)
      const before = base.get(key)?.[index]
      if (!before) {
        result.push({ tab, key, kind: 'added', title: titleOf(tab, record), fields: [] })
        continue
      }
      const fields = diffFields(tab, before, record)
      if (fields.length) result.push({ tab, key, kind: 'changed', title: titleOf(tab, record), fields })
    }
    for (const [key, list] of base) {
      list.slice(seen.get(key) ?? 0).forEach((record) => result.push({ tab, key, kind: 'removed', title: titleOf(tab, record), fields: [] }))
    }
  }
  return result
}
