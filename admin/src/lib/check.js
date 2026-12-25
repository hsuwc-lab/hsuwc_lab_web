// 儲存前的檢查：必填、網址、Email。只看這個表單的格子；會讓同步失敗的錯誤另外由 store.js 用同步的規則檢查
// 純函式（tests/admin/check.test.js）
import { fieldColumns } from '../forms.js'

const blank = (value) => !String(value ?? '').trim()

// values：{ target: { 欄位: 表單裡的值 } }
// 回傳 { 'target.欄位': 訊息 }；沒有錯誤是 {}
export function checkFields(fields, values) {
  const errors = {}
  for (const field of fields) {
    const [first] = fieldColumns(field)
    for (const column of fieldColumns(field)) {
      const value = values[field.target]?.[column]
      const at = `${field.target}.${column}`
      // 必填只看中文：英文空白時前台會顯示中文
      if (field.required && column === first && blank(value)) errors[at] = '必填'
      else if (blank(value)) continue
      else if (field.input === 'url' && !/^https?:\/\//i.test(String(value).trim())) errors[at] = '請貼上完整網址，開頭是 https://'
      else if (field.input === 'email' && !String(value).includes('@')) errors[at] = 'Email 格式不對'
    }
  }
  return errors
}
