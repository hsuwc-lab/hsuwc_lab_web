import { tagPairs } from '../../../shared/related.js'

// 專欄的系列與標籤：由現有文章整理成清單（含草稿），依使用次數多到少（同次數依最新一篇）。純函式（tests/admin/columns.test.js）
const byLatest = (columns) => [...columns].sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')))

// 系列：[{ zh, en }]；同一個中文名稱有不同英文時，用最新一篇的英文
export function seriesOptions(columns = []) {
  const seen = new Map()
  byLatest(columns).forEach((column, latest) => {
    const zh = String(column.series_zh ?? '').trim()
    if (!zh) return
    if (!seen.has(zh)) seen.set(zh, { zh, en: String(column.series_en ?? '').trim(), count: 0, latest })
    seen.get(zh).count++
  })
  return [...seen.values()].sort((a, b) => b.count - a.count || a.latest - b.latest).map(({ zh, en }) => ({ zh, en }))
}

// 標籤：[{ zh, en }]；不分大小寫視為同一個，寫法與英文用最新一篇的（tags 與 tags_en 依位置配對）
export function tagOptions(columns = []) {
  const seen = new Map()
  byLatest(columns).forEach((column, latest) => {
    for (const { zh, en } of tagPairs(column.tags, column.tags_en)) {
      const key = zh.toLowerCase()
      if (!seen.has(key)) seen.set(key, { zh, en, count: 0, latest })
      const tag = seen.get(key)
      if (!tag.en && en) tag.en = en
      tag.count++
    }
  })
  return [...seen.values()].sort((a, b) => b.count - a.count || a.latest - b.latest).map(({ zh, en }) => ({ zh, en }))
}

// 打字搜尋系列：中文或英文名稱包含打的字就列出；exact 是名稱完全相同（不分大小寫）的那一個，沒有就是新系列
export function searchSeries(options, text) {
  const q = String(text ?? '').trim().toLowerCase()
  if (!q) return { matches: options, exact: null }
  const has = (name) => String(name ?? '').toLowerCase()
  return {
    matches: options.filter((o) => has(o.zh).includes(q) || has(o.en).includes(q)),
    exact: options.find((o) => has(o.zh) === q || has(o.en) === q) ?? null,
  }
}
