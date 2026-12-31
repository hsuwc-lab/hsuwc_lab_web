// 整理專欄的系列與標籤：篇數、改名稱、合併、統一英文名稱
// 純函式（tests/admin/columnTidy.test.js）；存檔流程在 useColumnTidy.js
// 系列與標籤沒有自己的分頁，名稱寫在每一篇文章裡：改名稱與合併都是修改用到它的每一篇（全部在 columns，一次寫入）
// 名稱只認完全相同的（只差大小寫的分開列出，和前台的篩選相同），方便把它們合併
import { tagPairs } from '../../../shared/related.js'
import { tagNameError } from './names.js'

const trim = (text) => String(text ?? '').trim()
const seriesKey = (column) => trim(column.series_zh) || trim(column.series_en)   // 和前台的篩選相同
const newestFirst = (columns) => [...columns].sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')))
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

// 一組名稱的使用情形：英文用最新一篇有填的；不同的英文有兩種以上才列在 enVariants（存檔後會統一）
function usage(columns, keysOf) {
  const map = new Map()
  for (const column of newestFirst(columns)) {
    for (const { key, zh, en } of keysOf(column)) {
      const item = map.get(key) ?? { key, zh, en: '', variants: [], rows: [] }
      if (en && !item.en) item.en = en
      if (en && !item.variants.includes(en)) item.variants.push(en)
      if (!item.rows.includes(column)) item.rows.push(column)
      map.set(key, item)
    }
  }
  return [...map.values()]
    .map(({ variants, rows, ...item }) => ({
      ...item, enVariants: variants.length > 1 ? variants : [], rows: columns.filter((c) => rows.includes(c)),
      published: rows.filter((c) => c.publish).length, drafts: rows.filter((c) => !c.publish).length,
    }))
    .sort((a, b) => b.rows.length - a.rows.length || byCode(a.zh, b.zh))
}
export const seriesUsage = (columns) => usage(columns, (c) => (seriesKey(c) ? [{ key: seriesKey(c), zh: trim(c.series_zh), en: trim(c.series_en) }] : []))
export const tagUsage = (columns) => usage(columns, (c) => tagPairs(c.tags, c.tags_en).map(({ zh, en }) => ({ key: zh, zh, en })))

// 只寫有改變的格子
function updateOp(column, values) {
  const changed = Object.fromEntries(Object.entries(values).filter(([field, value]) => trim(column[field]) !== value))
  return Object.keys(changed).length ? [{ type: 'update', tab: 'columns', id: column.id, opened: { ...column }, values: changed, label: column.title_zh || column.title_en || column.id }] : []
}

// 系列：fromKeys 換成 to（改名稱是一個，合併是好幾個）；中英文一起換，英文統一
export function renameSeriesOps(columns, fromKeys, to) {
  return columns.filter((c) => fromKeys.includes(seriesKey(c))).flatMap((c) => updateOp(c, { series_zh: trim(to.zh), series_en: trim(to.en) }))
}

// 標籤：依位置配對的 tags 與 tags_en 一起換；換完同名的只留第一個；全部沒有英文時 tags_en 是空白
// to 是 null 時是刪除（拿掉，英文跟著一起拿掉）
export function swapTags(pairs, fromTags, to) {
  const result = []
  for (const pair of pairs) {
    const next = fromTags.includes(pair.zh) ? (to && { zh: trim(to.zh), en: trim(to.en) }) : pair
    if (next && !result.some((p) => p.zh === next.zh)) result.push(next)
  }
  return result
}
export const tagCells = (pairs) => ({ tags: pairs.map((p) => p.zh).join(','), tags_en: pairs.some((p) => p.en) ? pairs.map((p) => p.en).join(',') : '' })
// ids：只改這幾篇（移除某一篇文章的標籤）；沒給就是用到的每一篇
export function renameTagOps(columns, fromTags, to, ids) {
  return columns.filter((c) => !ids || ids.includes(c.id)).flatMap((column) => {
    const pairs = tagPairs(column.tags, column.tags_en)
    if (!pairs.some((p) => fromTags.includes(p.zh))) return []
    // 和原本的配對結果比（不是和原字串比），逗號後的空白這類寫法不同不算修改
    const before = tagCells(pairs)
    const after = tagCells(swapTags(pairs, fromTags, to))
    const values = Object.fromEntries(['tags', 'tags_en'].filter((f) => before[f] !== after[f]).map((f) => [f, after[f]]))
    return Object.keys(values).length ? updateOp({ ...column, tags: before.tags, tags_en: before.tags_en }, values).map((op) => ({ ...op, opened: { ...column } })) : []
  })
}

// 名稱檢查：中文、英文都必填（維護者決定）；標籤不能有逗號（中文也不能有頓號，同新增時）；和另一個完全同名（中文或英文）時引導去合併
// items：[{ key, zh, en }]；回傳 null 或 { message, mergeWith }
export function tidyNameError(kind, item, values, items) {
  if (!trim(values.zh)) return { message: '請填中文名稱' }
  if (!trim(values.en)) return { message: '請填英文名稱' }
  if (kind === 'tag' && tagNameError(values)) return { message: tagNameError(values) }
  const names = [trim(values.zh), trim(values.en)].filter(Boolean)
  const other = items.find((it) => it.key !== item.key && [it.zh, it.en].some((name) => name && names.includes(trim(name))))
  return other ? { message: `已經有「${other.zh || other.en}」，要合併嗎？`, mergeWith: other } : null
}

// ===== 新增系列、標籤（沒有自己的分頁，新增時一起選要套用到哪幾篇文章）=====
// 系列：勾到的文章換成新系列（一篇只能有一個系列）；只寫有改變的格子
export function addSeriesOps(columns, ids, to) {
  return columns.filter((c) => ids.includes(c.id)).flatMap((c) => updateOp(c, { series_zh: trim(to.zh), series_en: trim(to.en) }))
}
// 勾到的文章裡，原本有別的系列的（換之前先確認）
export function replacedSeries(columns, ids) {
  return columns.filter((c) => ids.includes(c.id) && seriesKey(c)).map((c) => ({ id: c.id, title: c.title_zh || c.title_en || c.id, series: seriesKey(c) }))
}
// 標籤：加在原本標籤的後面（英文依位置配對）；已經有這個標籤的文章不重複加
export function addTagOps(columns, ids, to) {
  return columns.filter((c) => ids.includes(c.id)).flatMap((column) => {
    const pairs = tagPairs(column.tags, column.tags_en)
    if (pairs.some((p) => p.zh === trim(to.zh))) return []
    const after = tagCells([...pairs, { zh: trim(to.zh), en: trim(to.en) }])
    const before = tagCells(pairs)
    const values = Object.fromEntries(['tags', 'tags_en'].filter((f) => before[f] !== after[f]).map((f) => [f, after[f]]))
    return [{ type: 'update', tab: 'columns', id: column.id, opened: { ...column }, values, label: column.title_zh || column.title_en || column.id }]
  })
}

// ===== 刪除系列、標籤（從用到的文章拿掉；給 ids 時只拿掉那幾篇，也就是把文章從系列或標籤移除）=====
export function removeSeriesOps(columns, keys, ids) {
  return columns.filter((c) => keys.includes(seriesKey(c)) && (!ids || ids.includes(c.id))).flatMap((c) => updateOp(c, { series_zh: '', series_en: '' }))
}
export const removeTagOps = (columns, tags, ids) => renameTagOps(columns, tags, null, ids)

// 合併時保留的系列或標籤沒有英文名稱就擋下（英文必填），請先補上；others 是被合併的，有英文時寫出來可以沿用
export function mergeKeepError(item, others = []) {
  if (trim(item?.en)) return ''
  const withEn = others.find((other) => trim(other.en))
  const hint = withEn ? `（被合併的「${withEn.zh}」有英文「${trim(withEn.en)}」，可以沿用）` : ''
  return `保留的「${item?.zh}」還沒有英文名稱，請先按「編輯」補上英文再合併${hint}`
}
