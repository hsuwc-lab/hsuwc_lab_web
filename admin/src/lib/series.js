// 專欄的系列：由現有文章整理成下拉選單（含草稿），選了就同時填好中英文。純函式（tests/admin/columns.test.js）
// 同一個中文名稱有不同英文時，用最新一篇的英文
export function seriesOptions(columns = []) {
  const seen = new Map()
  for (const column of [...columns].sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')))) {
    const zh = String(column.series_zh ?? '').trim()
    if (zh && !seen.has(zh)) seen.set(zh, { zh, en: String(column.series_en ?? '').trim() })
  }
  return [...seen.values()]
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
