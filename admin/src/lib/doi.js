// DOI 帶入：從貼上的文字拆出 DOI、Crossref 的資料轉成著作欄位、帶入時不蓋掉使用者填的
// 轉換規則見 docs/admin/spike-results.md「和 publications.json 比對」。純函式（tests/admin/doi.test.js）

// 分隔：換行、空白、半形與全形逗號、頓號、分號（DOI 本身不會有這些字）
const SEPARATORS = /[\s,，、;；]+/
// 前後可能黏著的標點；括號另外處理，DOI 裡成對的括號（10.6656/MR.202101_40(1).CNI021）要保留
const EDGE = /^[(（「『【《<\[]+|[.。,，:：;；」』】》>\]）]+$/
const DOI = /^10\.\d{4,9}\/\S+$/

function trimDoi(token) {
  let doi = token.replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)/i, '')
  const start = doi.indexOf('10.')
  if (start === -1) return ''
  doi = doi.slice(start)
  for (;;) {
    const next = doi.replace(EDGE, '')
    // 結尾的半形「)」：多出來（沒有配對的「(」）才是外圍的括號
    const open = (next.match(/\(/g) ?? []).length
    const close = (next.match(/\)/g) ?? []).length
    const trimmed = next.endsWith(')') && close > open ? next.slice(0, -1) : next
    if (trimmed === doi) return doi
    doi = trimmed
  }
}

// 回傳 DOI 的陣列（保留原本的大小寫，重複的不分大小寫只留第一個）
export function parseDois(text) {
  const seen = new Set()
  const result = []
  for (const token of String(text ?? '').split(SEPARATORS)) {
    const doi = trimDoi(token)
    if (!DOI.test(doi) || seen.has(doi.toLowerCase())) continue
    seen.add(doi.toLowerCase())
    result.push(doi)
  }
  return result
}

const TYPES = { 'journal-article': 'journal', 'proceedings-article': 'conference', book: 'book', 'book-chapter': 'chapter' }

// Crossref 的文字可能有 HTML 標籤（<i>、<sub>）與實體（&amp;）
function clean(text) {
  return String(text ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}
const first = (list) => clean(Array.isArray(list) ? list[0] : list)
const yearOf = (date) => String(date?.['date-parts']?.[0]?.[0] ?? '')

// Crossref 的 message → 著作表單的值（都是文字）；缺的欄位是空字串，不認得的類型也是空字串（讓使用者自己選）
export function fromCrossref(message) {
  const m = message ?? {}
  const subtitle = first(m.subtitle)
  const title = [first(m.title), subtitle].filter(Boolean).join(': ')
  const authors = (m.author ?? [])
    .map((a) => (a.given && a.family ? `${a.given} ${a.family}` : a.name || a.literal || a.family || a.given || ''))
    .map(clean).filter(Boolean).join(', ')
  // 頁碼有「-」是起訖頁（換成 en dash、加 pp.），沒有就是文章編號
  const page = clean(m.page || m['article-number'])
  const pages = page.includes('-') ? `pp. ${page.replace(/-+/g, '–')}` : page
  const type = TYPES[m.type] ?? ''
  const parts = type === 'conference'
    ? [clean(m.event?.location), pages]
    : [m.volume && `Vol. ${clean(m.volume)}`, m.issue && `No. ${clean(m.issue)}`, pages]
  return {
    type,
    title,
    authors,
    venue: first(m['container-title']),
    year: yearOf(m['published-print']) || yearOf(m.issued),
    details: parts.filter(Boolean).join(', '),
  }
}

const blank = (value) => !String(value ?? '').trim()

// 帶入：空白的格子、replaceable（之前帶入的、複製來還沒改的、新增時的預設值）換成帶入的值並鎖定；
// 使用者自己填的保留，列在 kept。帶入值是空白的不鎖定（之前帶入的那格清空）
// 回傳 { values, locked: 鎖定的欄位, kept: 保留使用者內容的欄位 }
export function mergeImported({ values, imported, replaceable = [] }) {
  const result = { ...values }
  const locked = []
  const kept = []
  for (const [key, value] of Object.entries(imported)) {
    const mayReplace = blank(values[key]) || replaceable.includes(key)
    if (blank(value)) {
      if (replaceable.includes(key)) result[key] = ''
      continue
    }
    if (!mayReplace) {
      if (String(values[key]).trim() !== String(value).trim()) kept.push(key)
      continue
    }
    result[key] = value
    locked.push(key)
  }
  return { values: result, locked, kept }
}

// ===== 單筆表單與新增多筆共用：提示文字、重複的著作、帶入表單 =====
export const DOI_MESSAGES = {
  empty: '請先貼上 DOI，例如 10.4018/JGIM.318661',
  notFound: '這個 DOI 查不到，請直接填寫',
  network: '連不上 Crossref，可以稍後再按「帶入」，或直接填寫',
}

// 和現有的其他著作 DOI 相同（不分大小寫）：{ id, title }
// own：自己的著作 id（正在編輯的那一篇，以及這張表單或卡片送出過的，見 ownPublications），不算重複
export function duplicateOf(doi, publications, own = []) {
  const key = String(doi ?? '').trim().toLowerCase()
  const skip = [own].flat()
  const same = key && (publications ?? []).find((p) => !skip.includes(p.id) && String(p.doi ?? '').trim().toLowerCase() === key)
  return same ? { id: same.id, title: same.title } : null
}
// 自己的著作 id：正在編輯的那一篇＋送出紀錄（sent）裡的著作。斷線時可能其實已經寫進去了，
// 重新整理後試算表裡就有這一篇；它是自己的，不能當成重複擋下（再存時 saveNew 會改成修改那一列）
export const ownPublications = (id, sent) => [id, ...(sent ?? []).filter((s) => s.tab === 'publications').map((s) => s.id)].filter(Boolean)

// 把 Crossref 的結果帶進表單：
//   新增：空白的、之前帶入的（locked）、預設值（defaults）、extra（複製來還沒改的）換成帶入的；使用者自己打的保留並提示
//   editing（編輯已存檔的著作）：帶入的資料覆蓋原本的內容，提示取代了哪些
// labelOf(欄位) → 畫面上的名稱；回傳 { values（表單的全部值）, locked, message }
export function applyDoi({ values, locked = [], imported, defaults = {}, extra = [], editing = false, labelOf }) {
  const keys = Object.keys(imported)
  const replaceable = editing ? keys : [...locked, ...extra, ...keys.filter((k) => values[k] === defaults[k])]
  const before = Object.fromEntries(keys.map((k) => [k, values[k]]))
  const merged = mergeImported({ values: before, imported, replaceable })
  const names = (list) => list.map(labelOf).join('、')
  // 原本有內容、被換掉的（類型這種按鈕也算）
  const replaced = merged.locked.filter((k) => String(before[k] ?? '').trim() && String(before[k]).trim() !== String(merged.values[k]).trim())
  const message = editing
    ? (replaced.length ? `已用 DOI 的資料取代：${names(replaced)}；不要的話按「放棄」` : '')
    : (merged.kept.length ? `已保留你填的：${names(merged.kept)}` : '')
  return { values: { ...values, ...merged.values }, locked: merged.locked, message }
}
