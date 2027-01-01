// 小幫手答案下方附上的網站資料：問答的 data 欄填一個代碼，這裡從網站資料即時算出要列什麼
// 例如「老師得過什麼獎？」填 awards-professor，答案下方就列出共幾項、最近 3 項，不用另外填
// 前台與後台（預覽會列出什麼）共用；純函式，shared/ 不可 import Vue 或 Node 專用模組
//
// faqData(code, data, { lang, random, except }) → 要顯示的內容，或 null（沒有資料：畫面上不顯示「共 0 項」）
//   問題與閒聊都能用；menu、tour 是按鈕（畫面在 AskData.vue），不看資料
//   data：siteData 的格式，再加上 meta（meta.json）
//   列出來的每一筆是 { doc, label?, tagKey?, period? }：doc 是 shared/askDocs.js 的一筆，畫面用 docView 顯示標題與連結
import { toDocs } from './askDocs.js'
import { GRADUATE_DEGREES } from './related.js'

// 列出來的最多幾筆
const LIMIT = 3

// 認得的代碼（同步檢查與後台的下拉選單也會用）
export const DATA_CODES = [
  'awards-professor', 'awards-all', 'awards-undergrad', 'publications', 'projects',
  'courses', 'office-hours', 'research-areas', 'members', 'news', 'recommend', 'updated',
  'menu', 'random', 'tour',
]

// 首頁精選獎項也是這樣：學生的獎在標題前加身分標籤
const STUDENT_AWARD = ['undergrad', 'ms', 'phd']
// 現任成員的人數，身分依這個順序列
const DEGREE_ORDER = ['phd', 'ms', 'exchange', 'undergrad']

const pick = (row, field, lang) => row[`${field}_${lang}`] || row[`${field}_${lang === 'zh' ? 'en' : 'zh'}`] || ''
const byDateDesc = (a, b) => String(b.date ?? '').localeCompare(String(a.date ?? ''))

// 一串資料 → 共幾項、最近幾項；more：還有沒列出來的（畫面才寫「近期的有」）
// withTotal 為 false 時不給總數（專題的獎：答案寫的是歷年的次數，網站上不會有全部）
function listOf(rows, toItem, { withTotal = true } = {}) {
  if (!rows.length) return null
  const result = { items: rows.slice(0, LIMIT).map(toItem), more: rows.length > LIMIT }
  if (withTotal) result.total = rows.length
  return result
}

// 某一列資料在搜尋資料裡的那一筆（docView 要用它決定標題與連結）
function docFinder(data) {
  const docs = new Map(toDocs(data).map((doc) => [`${doc.kind}:${doc.id}`, doc]))
  return (kind, row) => docs.get(`${kind}:${row.id}`)
}

function awards(data, filter, options) {
  const find = docFinder(data)
  const rows = (data.news ?? []).filter((n) => n.category === 'Award' && filter(n)).sort(byDateDesc)
  return listOf(rows, (row) => ({
    doc: find('news', row),
    label: String(row.date ?? '').slice(0, 4),
    ...(STUDENT_AWARD.includes(row.award_to) ? { tagKey: `home.awardTo.${row.award_to}` } : {}),
  }), options)
}

function publications(data) {
  const find = docFinder(data)
  const rows = [...(data.publications ?? [])].sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || String(a.title).localeCompare(String(b.title)))
  return listOf(rows, (row) => ({ doc: find('publications', row) }))
}

// 計畫：執行中的優先，同樣執行中（或同樣結案）依開始年月新到舊
function projects(data) {
  const find = docFinder(data)
  const ongoingFirst = (p) => (p.status === 'ongoing' ? 0 : 1)
  const rows = [...(data.projects ?? [])].sort((a, b) => ongoingFirst(a) - ongoingFirst(b) || String(b.start ?? '').localeCompare(String(a.start ?? '')))
  const result = listOf(rows, (row) => ({ doc: find('projects', row), period: { start: row.start ?? '', end: row.end ?? '' } }))
  // 計畫依「執行中優先」排，不是依新舊，所以不寫「近期的有」
  if (result) result.more = false
  return result
}

function latestNews(data) {
  const find = docFinder(data)
  return listOf([...(data.news ?? [])].sort(byDateDesc), (row) => ({ doc: find('news', row) }), { withTotal: false })
}

// 教授完整介紹的某個區塊（開設課程、Office Hours），依 order、依語言
function professorLines(data, section, lang) {
  const lines = (data.professor ?? [])
    .filter((row) => row.section === section)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((row) => pick(row, 'text', lang))
    .filter(Boolean)
  return lines.length ? { lines } : null
}

function researchAreas(data, lang) {
  const areas = [...(data.research ?? [])]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((area) => ({ id: area.id, title: pick(area, 'title', lang), to: { name: 'research', query: { area: area.id } } }))
  return areas.length ? { areas } : null
}

// 成員：只算公開的；現任依身分數人數（沒有人的身分不列），校友只算碩博士（同研究團隊頁的歷屆畢業生）
function members(data) {
  const shown = (data.members ?? []).filter((m) => m.show)
  const current = DEGREE_ORDER
    .map((degree) => ({ degree, n: shown.filter((m) => m.status === 'current' && m.degree === degree).length }))
    .filter((group) => group.n > 0)
  const graduates = shown.filter((m) => m.status === 'alumni' && GRADUATE_DEGREES.includes(m.degree)).length
  return current.length || graduates ? { current, graduates } : null
}

// 推薦論文：從代表著作（featured）隨機挑一篇；except 是上一篇，「換一篇」時不會挑到同一篇
// random 可以傳進來（測試時用固定的值），預設 Math.random
function recommend(data, { random = Math.random, except } = {}) {
  const find = docFinder(data)
  const featured = (data.publications ?? []).filter((p) => p.featured === true)
  if (!featured.length) return null
  const candidates = featured.length > 1 ? featured.filter((p) => p.id !== except) : featured
  const row = candidates[Math.floor(random() * candidates.length) % candidates.length]
  return { items: [{ doc: find('publications', row) }], more: false, canChange: featured.length > 1 }
}

// 「網站內容最後更新於 …」的日期：台灣時間，中文「2027 年 1 月 1 日」、英文「January 1, 2027」；看不懂的日期回傳空字串
export function formatUpdated(iso, lang) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  if (lang === 'en') {
    return new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Taipei', year: 'numeric', month: 'long', day: 'numeric' }).format(date)
  }
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Taipei', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(date)
  const part = (type) => parts.find((p) => p.type === type).value
  return `${part('year')} 年 ${part('month')} 月 ${part('day')} 日`
}

// 內容最後更新的日期：meta.json 的 content_updated_at（第三段才有；沒有時當成沒有資料）
function updated(data, lang) {
  const date = formatUpdated(data.meta?.content_updated_at, lang)
  return date ? { date } : null
}

// 隨便看看：從專欄、著作、專題隨機挑一筆（只挑公開的，toDocs 已經擋掉沒公開的）
// except 是上一筆（「kind:id」），「再換一個」時不會挑到同一筆；一筆都沒有時當成沒有資料
const RANDOM_KINDS = ['columns', 'publications', 'undergrad']
function randomPick(data, { random = Math.random, except } = {}) {
  const pool = toDocs(data).filter((doc) => RANDOM_KINDS.includes(doc.kind))
  if (!pool.length) return null
  const candidates = pool.length > 1 ? pool.filter((doc) => `${doc.kind}:${doc.id}` !== except) : pool
  const doc = candidates[Math.floor(random() * candidates.length) % candidates.length]
  return { items: [{ doc }], more: false, canChange: pool.length > 1 }
}

export function faqData(code, data = {}, { lang = 'zh', random, except } = {}) {
  switch (code) {
    case 'awards-professor': return awards(data, (n) => n.award_to === 'professor')
    case 'awards-all': return awards(data, () => true)
    case 'awards-undergrad': return awards(data, (n) => n.award_to === 'undergrad', { withTotal: false })
    case 'publications': return publications(data)
    case 'projects': return projects(data)
    case 'courses': return professorLines(data, '開設課程', lang)
    case 'office-hours': return professorLines(data, 'Office Hours', lang)
    case 'research-areas': return researchAreas(data, lang)
    case 'members': return members(data)
    case 'news': return latestNews(data)
    case 'recommend': return recommend(data, { random, except })
    case 'updated': return updated(data, lang)
    // menu：「帶我逛網站」與開頭的問題按鈕；tour：選身分的四個按鈕。都是按鈕，不看資料，一定有
    case 'menu': return { menu: true }
    case 'tour': return { tour: true }
    case 'random': return randomPick(data, { random, except })
    default: return null
  }
}
