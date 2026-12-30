// 新增多筆：一張卡片一筆。卡片 { key, values, copied, locked, newId, basis, sent, photo, uploaded, uploadedFor }
//   values：表單的值（lib/convert.js）；copied：複製上一筆來、還沒改也還沒按「確認相同」的格子
//   locked：由 DOI 帶入而鎖住的格子；其餘欄位給 saveNew.js 用
// 純函式（tests/admin/batch.test.js）
import { RECORDS, fieldsOf } from '../records.js'
import { recordToForm, formToRecord, changedFields } from './convert.js'

let count = 0
const newKey = () => `b${Date.now().toString(36)}${(++count).toString(36)}`

// 一格在表單裡的名字：雙語的中英文分開（title_zh、title_en），其他就是 key
const formKeys = (field) => (field.languages === 2 ? [`${field.key}_zh`, `${field.key}_en`] : [field.key])
const hasContent = (value) => (Array.isArray(value) ? value.length > 0 : value === true || (typeof value === 'string' && value.trim() !== ''))

// 不複製：每一筆都不同的（照片、論文得獎、得獎對象、論文題目與網址、DOI），以及由 DOI 帶入的
const NO_COPY = ['photo', 'awards', 'related_project', 'related_thesis', 'thesis_title_zh', 'thesis_title_en', 'thesis_url', 'doi']

// 新增時的預設內容（和單筆新增相同：RECORDS[tab].defaults，例如今天的日期、教授姓名）
function defaults(tab, records, now) {
  return recordToForm(tab, formToRecord(tab, { ...recordToForm(tab, {}), ...RECORDS[tab].defaults(records, now) }))
}

export function blankEntry(tab, records, now = new Date()) {
  return { key: newKey(), values: defaults(tab, records, now), copied: [], locked: [], newId: '', basis: '', sent: [], photo: null, uploaded: '', uploadedFor: '' }
}

// 複製一張卡片：有內容的格子都列在 copied（之後改過或確認相同就拿掉）
export function copyEntry(tab, entry, records, now = new Date()) {
  const blank = blankEntry(tab, records, now)
  const skip = [...NO_COPY, ...(entry.locked ?? [])]
  const only = RECORDS[tab].copyOnly
  const values = { ...blank.values }
  const copied = []
  for (const field of fieldsOf(tab)) {
    for (const key of formKeys(field)) {
      if (skip.includes(field.key) || skip.includes(key) || (only && !only.includes(field.key))) continue
      const value = entry.values[key]
      values[key] = Array.isArray(value) ? [...value] : value
      if (hasContent(value)) copied.push(key)
    }
  }
  return { ...blank, values, copied }
}

// 改了某一格：不再算複製來的
export const touch = (entry, key) => ({ ...entry, copied: entry.copied.filter((k) => k !== key) })
// 「確認相同」：某一格，沒給就整張卡片
export const confirmSame = (entry, key) => ({ ...entry, copied: key ? entry.copied.filter((k) => k !== key) : [] })

// 複製來、還沒改的格子（畫面上的名稱，依表單的順序；隱藏的格子不列）
export function copiedFields(tab, entry) {
  const result = []
  for (const field of fieldsOf(tab)) {
    if (field.showIf && !field.showIf(entry.values)) continue
    for (const key of formKeys(field)) {
      if (!entry.copied.includes(key)) continue
      const label = field.languages === 2 ? `${field.label}（${key.endsWith('_en') ? 'English' : '中文'}）` : field.label
      result.push({ key, label })
    }
  }
  return result
}

// 沒填過任何東西的卡片（預設值不算填過）：存檔時略過
export function isEmptyEntry(tab, entry, records, now = new Date()) {
  if (entry.photo) return false
  return changedFields(tab, entry.values, formToRecord(tab, defaults(tab, records, now))).length === 0
}

// 卡片上一格是不是空白（「更多欄位」有內容才自動展開）：複選是陣列、勾選是布林、專題成員是 { list, pending }
export function blankValue(value) {
  if (Array.isArray(value)) return !value.length
  if (value && typeof value === 'object') return !(value.list ?? []).length && !String(value.pending ?? '').trim()
  return value === false || !String(value ?? '').trim()
}
