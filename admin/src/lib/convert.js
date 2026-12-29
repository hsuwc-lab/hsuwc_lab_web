// 一筆資料：試算表的值 ↔ 表單的值、有沒有改過、儲存前的檢查
// 表單的值是 { 表單的格子: 值 }（雙語的是 key_zh、key_en；勾選是布林；其他是文字）
// 純函式（tests/admin/convert.test.js）
import { TABS } from '../../../shared/schema.js'
import { fieldsOf, columnsOf } from '../records.js'
import { normalize } from './save.js'

const shown = (field, values) => !field.showIf || field.showIf(values)
const blank = (value) => !String(value ?? '').trim()

// 試算表的一列 → 表單
export function recordToForm(tab, record) {
  const form = {}
  for (const field of fieldsOf(tab)) {
    for (const column of columnsOf(field)) {
      const value = record?.[column]
      const formKey = field.languages === 2 ? column : field.key
      if (field.input === 'check') form[formKey] = value === true
      else if (field.accepts && !blank(value) && !field.accepts(value)) form[formKey] = ''
      else form[formKey] = value == null ? '' : String(value)
    }
  }
  return form
}

// 隱藏的格子（clearWhenHidden）清空；打字時就清，表單上的值和存進去的才會一致
export function clearHidden(tab, values) {
  const result = { ...values }
  for (const field of fieldsOf(tab)) {
    if (!field.clearWhenHidden || shown(field, values)) continue
    for (const column of columnsOf(field)) result[field.languages === 2 ? column : field.key] = field.input === 'check' ? false : ''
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
      else if (types[column] === 'number') record[column] = blank(value) ? '' : Number(value)
      else if (column in record && blank(value)) continue
      else record[column] = String(value ?? '').trim()
    }
  }
  return record
}

// 和打開時比，改了哪幾欄：兩邊都經過同一套轉換，試算表裡的寫法（例如多了空白）沒動過就不算改
export function changedFields(tab, values, opened) {
  const mine = formToRecord(tab, values)
  const was = formToRecord(tab, recordToForm(tab, opened))
  return Object.keys(mine).filter((column) => normalize(mine[column]) !== normalize(was[column]))
}

// 儲存前的檢查：必填（只看中文那一格，英文空白時前台顯示中文）、網址。隱藏的格子不檢查
// 回傳 { 表單的格子: 訊息 }
export function checkRecord(tab, values) {
  const errors = {}
  for (const field of fieldsOf(tab)) {
    if (!shown(field, values)) continue
    const at = field.languages === 2 ? `${field.key}_zh` : field.key
    const value = values[at]
    const required = typeof field.required === 'function' ? field.required(values) : field.required
    if (required && (field.input === 'check' ? !value : blank(value))) errors[at] = '必填'
    else if (field.input === 'url' && !blank(value) && !/^https?:\/\//i.test(String(value).trim())) errors[at] = '請貼上完整網址，開頭是 https://'
    if (field.check && !errors[at]) {
      const message = field.check(values)
      if (message) errors[at] = message
    }
  }
  return errors
}
