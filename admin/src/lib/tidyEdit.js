// 整理名稱頁（TidyList.vue）的原地編輯：有沒有改過
// 比對去掉前後空白的原文（不轉小寫）：只改大小寫（ai → AI）也算改過、可以存；同名檢查另外做，照樣不分大小寫、排除自己
// 純函式（tests/admin/tidyEdit.test.js）
const trim = (text) => String(text ?? '').trim()
export const nameEdited = (start, values) => ['zh', 'en', 'group'].some((key) => trim(values[key]) !== trim(start[key]))
