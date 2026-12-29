// 等待上線：試算表「現在」的公開內容和上次同步的 JSON（外層的 siteData）比對，列出還沒上網站的新增、修改、刪除
// 用試算表的內容比，所以換一台電腦看也一樣，直接在試算表改的也會列出來；同步成功後自然清空
// 純函式（tests/admin/pending.test.js）
import { TABS } from '../../../shared/schema.js'
import { rowKey } from './rows.js'
import { listItems, sameList } from './list.js'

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
  if (tab === 'professor') return `${record.section}｜${record.key}`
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

// 清單（教授完整介紹的一個區塊、研究領域）：整份當成一筆，和後台的清單表單一致
// 教授的區塊每一列 order 常常都是 1，沒辦法逐列配對；只看內容與順序（listItems 的排序和前台相同），
// 所以 order 從 1、1、1 改成 1、2、3 而順序沒變時不算修改；研究領域只調換順序也算（前台的順序變了）
const isList = (tab, record) => tab === 'research' || (tab === 'professor' && record.section !== '基本資料')

function listChanges(tab, current, baseline) {
  // 教授：每個區塊一筆（先照試算表的順序，再列只在上次同步有、已經整個刪掉的區塊）；研究領域：整份一筆
  const sections = tab === 'research' ? [undefined] : [...new Set([...current, ...baseline].map((record) => record.section))]
  const result = []
  for (const section of sections) {
    const before = listItems(baseline, { tab, section })
    const after = listItems(current, { tab, section })
    if (sameList(before, after)) continue
    result.push({
      tab,
      key: section ?? '',
      target: section === undefined ? tab : `${tab}:${section}`,
      kind: !before.length ? 'added' : !after.length ? 'removed' : 'changed',
      title: section ?? '研究領域',
      fields: [],
      list: { before: before.map((item) => item.values), after: after.map((item) => item.values) },
    })
  }
  return result
}

// 等待上線頁並排顯示清單時的每一行：{ text, mark: '' | 'added' | 'removed' | 'changed' }
// 研究領域用 id 配對（同一個 id 內容不同是修改）；教授的區塊沒有 id，內容完全相同才算同一項，改了字就是一刪一增
const lineText = (tab, values) =>
  tab === 'research'
    ? String(values.title_zh || values.title_en || values.id)
    : [values.period, values.text_zh || values.text_en].filter(Boolean).join('　')
const contentOf = (values) => JSON.stringify(Object.keys(values).sort().map((field) => String(values[field] ?? '').trim()))

export function listLines({ tab, list }) {
  if (tab === 'research') {
    const byId = (items) => new Map(items.map((values) => [values.id, contentOf(values)]))
    const before = byId(list.before)
    const after = byId(list.after)
    const mark = (values, other, missing) => (!other.has(values.id) ? missing : other.get(values.id) === contentOf(values) ? '' : 'changed')
    return {
      before: list.before.map((values) => ({ text: lineText(tab, values), mark: mark(values, after, 'removed') })),
      after: list.after.map((values) => ({ text: lineText(tab, values), mark: mark(values, before, 'added') })),
    }
  }
  // 一一配對相同內容（同樣的內容出現兩次時各配一次）
  const unmatched = (items, other) => {
    const pool = other.map(contentOf)
    return items.map((values) => {
      const index = pool.indexOf(contentOf(values))
      if (index === -1) return true
      pool.splice(index, 1)
      return false
    })
  }
  const removed = unmatched(list.before, list.after)
  const added = unmatched(list.after, list.before)
  return {
    before: list.before.map((values, i) => ({ text: lineText(tab, values), mark: removed[i] ? 'removed' : '' })),
    after: list.after.map((values, i) => ({ text: lineText(tab, values), mark: added[i] ? 'added' : '' })),
  }
}

// 回傳 [{ tab, key, target, kind: 'added' | 'changed' | 'removed', title, fields: [{ field, before, after }], list? }]
//   target：和表單、data-edit 相同的寫法（'news:n-1'、'professor:經歷'、'research'）
//   list：清單才有，{ before, after } 是整份清單（每一項的欄位）
// 順序：分頁依 TABS；同一分頁先列試算表裡有的（照試算表順序），再列被刪除的；教授的清單接在基本資料後面
export function pendingChanges(records, baseline) {
  const result = []
  for (const [tab, { keep }] of Object.entries(TABS)) {
    if (!records[tab]) continue
    const all = keep ? records[tab].filter(keep) : records[tab]
    const current = all.filter((record) => !isList(tab, record))
    const base = groupByKey(tab, (baseline[tab] ?? []).filter((record) => !isList(tab, record)))
    const seen = new Map()
    for (const record of current) {
      const key = rowKey(tab, record)
      const index = seen.get(key) ?? 0
      seen.set(key, index + 1)
      const before = base.get(key)?.[index]
      const target = `${tab}:${key}`
      if (!before) {
        result.push({ tab, key, target, kind: 'added', title: titleOf(tab, record), fields: [] })
        continue
      }
      const fields = diffFields(tab, before, record)
      if (fields.length) result.push({ tab, key, target, kind: 'changed', title: titleOf(tab, record), fields })
    }
    for (const [key, list] of base) {
      list.slice(seen.get(key) ?? 0).forEach((record) => result.push({ tab, key, target: `${tab}:${key}`, kind: 'removed', title: titleOf(tab, record), fields: [] }))
    }
    if (tab === 'research' || tab === 'professor') {
      result.push(...listChanges(tab, all.filter((record) => isList(tab, record)), (baseline[tab] ?? []).filter((record) => isList(tab, record))))
    }
  }
  return result
}
