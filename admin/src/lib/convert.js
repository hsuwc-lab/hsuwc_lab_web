// 一筆資料：試算表的值 ↔ 表單的值、有沒有改過、儲存前的檢查
// 表單的值是 { 表單的格子: 值 }（雙語的是 key_zh、key_en；勾選是布林；複選是陣列；其他是文字）
// 純函式（tests/admin/convert.test.js）
import { TABS } from '../../../shared/schema.js'
import { fieldsOf, columnsOf } from '../records.js'
import { normalize } from './save.js'
import { splitUrls, isHttpUrl, splitNames, tagPairs } from '../../../shared/related.js'
import { docIdOf } from './doc.js'
import { tagNameError } from './names.js'

// 複選的格子：表單裡是陣列，試算表是半形逗號分隔（讀的時候逗號後的空白也認得）
const MULTI = ['pills', 'people', 'collab']
const splitList = (text) => String(text ?? '').split(',').map((part) => part.trim()).filter(Boolean)
// 跨領域合作新增、還沒存的名稱是物件 { name_zh, name_en, group }（存檔時才換成 id，見 lib/collab.js）；
// 比對與中間畫面先用「new:名稱」代表，才看得出有變更
const listItem = (item) => (typeof item === 'string' ? item : `new:${item.name_zh}`)

const shown = (field, values) => !field.showIf || field.showIf(values)
// 一格是清單＋輸入框的（表單的值是 { list, pending }）：專題成員、專欄標籤。pending 是輸入框還沒加入的字，不寫進試算表
const PENDING_LISTS = {
  names: { split: splitNames, message: '輸入框還有字，請從名單選一位，或把字清掉' },
  // 標籤清單的每一項是 { zh, en }（寫 tags 與 tags_en 兩欄，見 recordToForm／formToRecord）
  tags: { split: (text) => tagPairs(text), message: '輸入框還有字，請從清單選一個或按 Enter 加入，或把字清掉' },
  // 專欄作者：空白代表教授，表單上顯示成 ['professor']；只有教授時存回空白（舊資料、Google 表單送來的都不變）
  authors: { split: (text) => (splitNames(text).length ? splitNames(text) : ['professor']), message: '輸入框還有字，請按 Enter 加入，或把字清掉' },
}
const blank = (value) => !String(value ?? '').trim()

// 試算表的一列 → 表單
export function recordToForm(tab, record) {
  const form = {}
  for (const field of fieldsOf(tab)) {
    if (field.virtual) form[field.key] = []
    if (field.input === 'urls') form[field.key] = splitUrls(record?.[field.key])
    if (field.input === 'tags') form[field.key] = { list: tagPairs(record?.tags, record?.tags_en), pending: '' }
    else if (PENDING_LISTS[field.input]) form[field.key] = { list: PENDING_LISTS[field.input].split(record?.[field.key]), pending: '' }
    if (field.virtual || field.input === 'urls' || PENDING_LISTS[field.input]) continue
    for (const column of columnsOf(field)) {
      const value = record?.[column]
      const formKey = field.languages === 2 ? column : field.key
      if (field.input === 'check') form[formKey] = value === true
      else if (MULTI.includes(field.input)) form[formKey] = splitList(value)
      else if (field.offset) form[formKey] = value == null || value === '' ? '' : String(value - field.offset)
      else if (field.accepts && !blank(value) && !field.accepts(value)) form[formKey] = ''
      else form[formKey] = value == null ? '' : String(value)
    }
  }
  return form
}

// 草稿是舊版表單存的：欄位換了輸入方式（例如消息的相關連結從一個網址改成一行一個）時，值的格式不同，
// 打開前先換成現在的格式，不然表單與存檔會壞掉
export function upgradeValues(tab, values) {
  const result = { ...values }
  for (const field of fieldsOf(tab)) {
    const value = result[field.key]
    if (field.input === 'urls' && !Array.isArray(value)) result[field.key] = splitUrls(value)
    if (PENDING_LISTS[field.input] && (value == null || typeof value !== 'object')) result[field.key] = { list: PENDING_LISTS[field.input].split(value), pending: '' }
    // 舊草稿的標籤是字串清單：換成 { zh, en }
    if (field.input === 'tags' && (result[field.key]?.list ?? []).some((t) => typeof t === 'string')) {
      result[field.key] = { ...result[field.key], list: result[field.key].list.map((t) => (typeof t === 'string' ? { zh: t, en: '' } : t)) }
    }
  }
  return result
}

// 隱藏的格子（clearWhenHidden）清空；打字時就清，表單上的值和存進去的才會一致
export function clearHidden(tab, values) {
  const result = { ...values }
  for (const field of fieldsOf(tab)) {
    if (!field.clearWhenHidden || shown(field, values)) continue
    for (const column of columnsOf(field)) {
      result[field.languages === 2 ? column : field.key] = field.input === 'check' ? false : MULTI.includes(field.input) || field.input === 'urls' ? [] : ''
    }
    if (field.virtual) result[field.key] = []
  }
  return result
}

// 表單 → 試算表的格式（只有表單有的欄，不含 id）
export function formToRecord(tab, values) {
  const clean = clearHidden(tab, values)
  const types = TABS[tab].fields
  const record = {}
  // 好幾格寫同一欄時，顯示中的那一格優先：先寫隱藏的，再寫顯示中的
  const fields = [...fieldsOf(tab)].sort((a, b) => Number(shown(a, clean)) - Number(shown(b, clean)))
  for (const field of fields) {
    for (const column of columnsOf(field)) {
      const value = clean[field.languages === 2 ? column : field.key]
      if (field.input === 'check') record[column] = value === true
      else if (MULTI.includes(field.input)) record[column] = (value ?? []).map(listItem).join(',')
      else if (field.input === 'urls') record[column] = (value ?? []).map((url) => url.trim()).filter(Boolean).join('\n')
      // 標籤：中文寫 tags；英文寫 tags_en（依位置，缺的留空；全部沒有英文時整格空白）
      else if (field.input === 'tags' && column.endsWith('_en')) record[column] = (value?.list ?? []).some((t) => t.en) ? value.list.map((t) => t.en).join(',') : ''
      else if (field.input === 'tags') record[column] = (value?.list ?? []).map((t) => t.zh).join(',')
      else if (field.input === 'authors') record[column] = (value?.list ?? []).length === 1 && value.list[0] === 'professor' ? '' : (value?.list ?? []).join(',')
      else if (PENDING_LISTS[field.input]) record[column] = (value?.list ?? []).join(',')
      else if (types[column] === 'number') record[column] = blank(value) ? '' : Number(value) + (field.offset ?? 0)
      else if (column in record && blank(value)) continue
      else record[column] = String(value ?? '').trim()
    }
  }
  return record
}

// 和打開時比，改了哪幾欄：兩邊都經過同一套轉換，試算表裡的寫法（例如多了空白）沒動過就不算改
// 不是試算表欄的格子（論文得獎）：有新增的項目就算有變更
export function changedFields(tab, values, opened) {
  const mine = formToRecord(tab, values)
  const was = formToRecord(tab, recordToForm(tab, opened))
  const virtual = fieldsOf(tab).filter((field) => field.virtual && values[field.key]?.length).map((field) => field.key)
  // 專題成員輸入框還有字沒加入：也算有變更（不然關掉時不會問，打的字就不見了）
  const pending = fieldsOf(tab).filter((field) => PENDING_LISTS[field.input] && !blank(values[field.key]?.pending)).map((field) => field.key)
  return [...new Set([...Object.keys(mine).filter((column) => normalize(mine[column]) !== normalize(was[column])), ...virtual, ...pending])]
}

// 儲存前的檢查：必填（只看中文那一格，英文空白時前台顯示中文）、網址。隱藏的格子不檢查
// 回傳 { 表單的格子: 訊息 }
// context：{ records, own }，給要比對現有資料的檢查用（例如著作的 DOI 不能和別篇相同；own 是自己的 id，不算別篇）
export function checkRecord(tab, values, context = {}) {
  const errors = {}
  for (const field of fieldsOf(tab)) {
    if (!shown(field, values)) continue
    const at = field.languages === 2 ? `${field.key}_zh` : field.key
    const value = values[at]
    const required = typeof field.required === 'function' ? field.required(values) : field.required
    const empty = field.input === 'check' ? !value : Array.isArray(value) ? !value.length : blank(value)
    if (required && empty) errors[at] = '必填'
    else if (field.input === 'url' && !blank(value) && !/^https?:\/\//i.test(String(value).trim())) errors[at] = '請貼上完整網址，開頭是 https://'
    else if (PENDING_LISTS[field.input] && !blank(value?.pending)) errors[at] = PENDING_LISTS[field.input].message
    else if (field.input === 'urls' && (value ?? []).some((url) => !blank(url) && !isHttpUrl(url))) errors[at] = '請貼上完整網址，開頭是 https://'
    else if (field.input === 'year' && !blank(value) && !/^\d{1,3}$/.test(String(value).trim())) {
      errors[at] = /^\d{4}$/.test(String(value).trim()) ? '請填民國年，例如 114' : '請填數字，例如 114'
    }
    if (field.check && !errors[at]) {
      const message = field.check(values, context.records ?? {}, context.own ?? [])
      if (message) errors[at] = message
    }
  }
  // 專欄作者：至少要有一位（全部刪掉時網站會當成教授，不如說清楚）
  for (const field of fieldsOf(tab).filter((f) => f.input === 'authors')) {
    if (!errors[field.key] && !(values[field.key]?.list ?? []).length) errors[field.key] = '至少要有一位作者'
  }
  // 專欄標籤：名稱不能有逗號（存檔前再檢查一次，tags 與 tags_en 才不會錯位）
  for (const field of fieldsOf(tab).filter((f) => f.input === 'tags')) {
    const bad = (values[field.key]?.list ?? []).map(tagNameError).find(Boolean)
    if (!errors[field.key] && bad) errors[field.key] = bad
  }
  // 專欄的內文連結：中英文各自檢查，要是 Google 文件的網址
  for (const field of fieldsOf(tab).filter((f) => f.input === 'doc')) {
    for (const column of [`${field.key}_zh`, `${field.key}_en`]) {
      if (!errors[column] && !blank(values[column]) && !docIdOf(values[column])) errors[column] = '請貼上 Google 文件的連結'
    }
  }
  return errors
}

// 論文得獎 → 一則獲獎消息（不含 id）：標題「姓名獲獎項」，英文姓名與英文獎名都有才有英文標題
// award：{ title_zh, title_en, date, honor }
export function awardNews(member, award) {
  const titleEn = member.name_en && award.title_en ? `${member.name_en} Received ${award.title_en.trim()}` : ''
  return {
    date: award.date, category: 'Award', title_zh: `${member.name_zh}獲${award.title_zh.trim()}`, title_en: titleEn,
    award_to: member.degree, related_id: member.id, honor: award.honor === true,
  }
}
