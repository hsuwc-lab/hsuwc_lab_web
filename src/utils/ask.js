// 小幫手前台用到的資料整理：問答（siteData.faq）怎麼取、怎麼依語言顯示
// 比對規則本身是純函式，放在 shared/ask.js（後台「試問看看」也會用）；這裡只負責接上前台的資料
import { siteData } from './siteData.js'
import { pick } from './content.js'

// 開頭的問題按鈕最多幾個（規格：最多 5 個，太多會把輸入框擠到很下面）
const FEATURED_LIMIT = 5

const byOrder = (a, b) => (Number(a.order) || Infinity) - (Number(b.order) || Infinity)

// 問題與答案的中英文都空白的題目，畫面上沒東西可顯示，直接略過
function isUsable(row) {
  return Boolean((row.question_zh || row.question_en) && (row.answer_zh || row.answer_en))
}

// 可以顯示的問答，依 order 排序
// 「用到時才讀 siteData.faq」：後台的中間畫面會換掉 siteData，不能在載入時就存成常數
export function getFaqs() {
  return siteData.faq.filter(isUsable).sort(byOrder)
}

export function getFaq(id) {
  return getFaqs().find((row) => row.id === id)
}

export function getFeaturedFaqs() {
  return getFaqs().filter((row) => row.featured).slice(0, FEATURED_LIMIT)
}

// 某語言沒填時顯示另一語言（pick 會處理），只填中文的題目在英文頁也看得到
export function faqQuestion(row, lang) {
  return pick(row, 'question', lang)
}

export function faqAnswer(row, lang) {
  return pick(row, 'answer', lang)
}
