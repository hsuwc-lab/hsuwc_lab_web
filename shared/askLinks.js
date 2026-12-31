// 小幫手回答下方的連結：問答的 links 欄填「連結代碼」，這裡把代碼換成要去的頁面
// 前台與後台「試問看看」共用；shared/ 不可 import Vue 或 Node 專用模組，所以只回傳一般的物件，
// 由前台交給 RouterLink（沒寫 lang，RouterLink 會沿用目前網址的語言）

// 代碼 → 路由（name、query、hash 和 src/router/index.js 的路由相同）
// email、map 不是頁面，前台在面板裡直接顯示 settings 的 Email 與地址
export const ASK_LINKS = {
  profile: { name: 'home', hash: '#profile' },
  research: { name: 'research' },
  publications: { name: 'research', query: { tab: 'pubs' } },
  column: { name: 'column' },
  undergrad: { name: 'undergrad' },
  'undergrad-join': { name: 'undergrad', hash: '#join' },
  people: { name: 'people' },
  'people-join': { name: 'people', hash: '#join' },
  theses: { name: 'theses' },
  news: { name: 'news' },
  email: 'email',
  map: 'map',
}

// links 欄（半形逗號分隔）→ 認得的代碼；不認得的略過，不會出現壞掉的連結
export function linkCodes(text) {
  return String(text ?? '')
    .split(',')
    .map((code) => code.trim())
    .filter((code) => code in ASK_LINKS)
}

// 只接受 Google 表單：訪客會被帶到這個網址，不能讓設定錯的網址把人帶去奇怪的地方
const FORM_PREFIX = 'https://docs.google.com/forms/'

// settings ask_report_url（Google 表單的預填連結，問題那一格的預填值寫 QUESTION）→ 帶入訪客問題的連結
// 不是 Google 表單或沒有 QUESTION 時回傳空字串，前台就不顯示「把這個問題告訴我們」
// encodeURIComponent：問題裡的 &、#、換行、中文都要編碼，否則會被當成網址的一部分而截斷
export function reportUrl(template, question) {
  const url = String(template ?? '').trim()
  if (!url.startsWith(FORM_PREFIX) || !url.includes('QUESTION')) return ''
  return url.replaceAll('QUESTION', encodeURIComponent(question))
}
