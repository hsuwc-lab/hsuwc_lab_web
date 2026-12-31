// 小幫手前台用到的資料整理：問答（siteData.faq）怎麼取、怎麼依語言顯示
// 比對規則本身是純函式，放在 shared/ask.js（後台「試問看看」也會用）；這裡只負責接上前台的資料
import { siteData } from './siteData.js'
import { getSetting, pick } from './content.js'
import { ask, buildIndex } from '../../shared/ask.js'
import { reportUrl } from '../../shared/askLinks.js'
import { toDocs } from '../../shared/askDocs.js'
import { faqData } from '../../shared/askData.js'
import meta from '../data/meta.json'

// 開頭的問題按鈕最多幾個（規格：最多 5 個，太多會把輸入框擠到很下面）
const FEATURED_LIMIT = 5

const byOrder = (a, b) => (Number(a.order) || Infinity) - (Number(b.order) || Infinity)

// 答案下方附上的網站資料（問答的 data 欄，見 shared/askData.js）要從哪些資料算：網站資料再加上 meta.json（最後更新日期）
// 「用到時才讀」：後台的中間畫面會換掉 siteData
export function askDataSource() {
  return { ...siteData, meta }
}

// 這一題附上的網站資料；沒填 data 或目前沒有資料時是 null
export function faqDataOf(row, lang, options = {}) {
  return row.data ? faqData(row.data, askDataSource(), { lang, ...options }) : null
}

// 可以顯示的題目：要有問題，而且有答案或有資料
// 沒寫答案、又沒有資料的題目（例如目前沒有任何獲獎消息時的「老師得過什麼獎？」）畫面上沒東西可顯示，
// 在建立比對索引之前就排除，所以不會出現在回答、選項與開頭按鈕裡
function isUsable(row) {
  const hasQuestion = Boolean(row.question_zh || row.question_en)
  const hasAnswer = Boolean(row.answer_zh || row.answer_en)
  return hasQuestion && (hasAnswer || faqDataOf(row, 'zh') !== null)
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

// 其他問法一格裡一行一個
const lines = (text) => String(text ?? '').split('\n').map((line) => line.trim()).filter(Boolean)

// 一題的所有問法：中英文的問題＋其他問法都放進來，所以兩種語言的問法在任何一頁都聽得懂
function phrasesOf(row) {
  return [row.question_zh, ...lines(row.phrases_zh), row.question_en, ...lines(row.phrases_en)].filter(Boolean)
}

// 建索引要把每一種問法、每一筆資料都拆成詞，不必每問一次就重算：記住上次用的是哪幾份資料，都一樣就沿用
// 後台的中間畫面換掉 siteData 的某個分頁時，那個分頁是一份新的陣列，就會重新建立
// professor：開設課程、Office Hours 有沒有資料，會決定那一題能不能顯示
const SOURCES = ['faq', 'publications', 'projects', 'members', 'news', 'undergrad_projects', 'columns', 'research', 'collab_fields', 'professor']
let cached = { sources: [], index: null }
function siteIndex() {
  const sources = SOURCES.map((key) => siteData[key])
  if (sources.some((source, i) => source !== cached.sources[i])) {
    const faqs = getFaqs().map((row) => ({ id: row.id, phrases: phrasesOf(row) }))
    cached = { sources, index: buildIndex({ faqs, docs: toDocs(siteData) }) }
  }
  return cached.index
}

// 訪客打的一句話 → 比對結果（格式見 shared/ask.js 的 ask）
export function askSite(text) {
  return ask(text, siteIndex())
}

// 「把這個問題告訴我們」的連結；settings ask_report_url 空白或格式不對時是空字串（不顯示）
export function askReportLink(question, lang) {
  return reportUrl(getSetting('ask_report_url', lang), question)
}

// 「隨便給我看點什麼」：從專欄、著作、專題隨機挑一筆（shared/askDocs.js 的格式）；except 是上一筆，「再換一個」時不會挑到同一筆
// 一筆都沒有時回傳 null（AskPanel 就照一般問題處理）
const RANDOM_KINDS = ['columns', 'publications', 'undergrad']
const randomPool = () => toDocs(siteData).filter((doc) => RANDOM_KINDS.includes(doc.kind))

// 可以挑的有幾筆：只有一筆時不顯示「再換一個」
export function randomDocCount() {
  return randomPool().length
}

export function randomDoc(except, random = Math.random) {
  const docs = randomPool()
  const candidates = docs.length > 1 ? docs.filter((doc) => `${doc.kind}:${doc.id}` !== except) : docs
  if (!candidates.length) return null
  return candidates[Math.floor(random() * candidates.length) % candidates.length]
}
