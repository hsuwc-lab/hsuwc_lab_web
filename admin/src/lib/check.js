// 儲存前的檢查：必填、網址、Email。只看這個表單的格子；會讓同步失敗的錯誤另外由 store.js 用同步的規則檢查
// 純函式（tests/admin/check.test.js）
import { fieldColumns, itemColumns } from '../forms.js'

const blank = (value) => !String(value ?? '').trim()

// values：{ target: { 欄位: 表單裡的值 } }
// 回傳 { 'target.欄位': 訊息 }；沒有錯誤是 {}
export function checkFields(fields, values) {
  const errors = {}
  for (const field of fields) {
    const columns = fieldColumns(field)
    for (const column of columns) check(errors, `${field.target}.${column}`, field, column === columns[0], values[field.target]?.[column])
  }
  return errors
}

// 清單：items 是 [{ key, values }]；回傳 { '項目的 key.欄位': 訊息 }
export function checkList(fields, items) {
  const errors = {}
  for (const item of items) {
    for (const field of fields) {
      const columns = itemColumns(field)
      for (const column of columns) check(errors, `${item.key}.${column}`, field, column === columns[0], item.values[column])
    }
  }
  return errors
}

// 必填只看第一欄（中文）：英文空白時前台會顯示中文
function check(errors, at, field, first, value) {
  if (field.required && first && blank(value)) errors[at] = field.input === 'icon' ? '請選一個圖示' : '必填'
  else if (blank(value)) return
  else if (field.input === 'url' && !/^https?:\/\//i.test(String(value).trim())) errors[at] = '請貼上完整網址，開頭是 https://'
  else if (field.input === 'email' && !String(value).includes('@')) errors[at] = 'Email 格式不對'
}
