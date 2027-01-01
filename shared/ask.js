// 小幫手的比對規則（純函式，不連網路）：把訪客打的一句話，對到問答、頁面或網站上的資料
// 前台的小幫手與後台的「試問看看」共用這一份；詞表在 askVocabulary.js
// shared/ 不可 import Node 專用模組或 JSON（瀏覽器也要能直接用）
//
// 原則：不確定就不要直接回答。只有「問題裡每個重要的詞」都在某一題的問法裡，而且明顯比第二名好，才直接回答；
// 答錯（問 A 答 B）比讓訪客多選一次更糟
//
// 搬自 docs/admin/ask/match.js（維護者測過 320 題的版本），只拆開與加註解，結果相同：
//   node docs/admin/ask/check.mjs shared/ask.js
import { CONCEPTS, EN_NOISE, KINDS, NOISE, TOPICS } from './askVocabulary.js'

// ── 一、把句子整理成好比對的樣子 ───────────────────────────────

// 全形轉半形、小寫、標點換成空白（保留英文單字裡的 - . '，例如 ph.d.、master's、e-mail）
export function normalize(text) {
  return String(text ?? '')
    .normalize('NFKC')                                          // 全形轉半形：Ａ→A、１→1、？→?
    .toLowerCase()
    .replace(/[’]/g, "'")                                       // 彎的單引號換成直的
    .replace(/(?<=[a-z])(n't|'(d|ve|ll|re|m))(?![a-z])/g, ' ')  // 去掉縮寫的尾巴：don't → do、i'm → i
    .replace(/[^\p{L}\p{N}.'\-]+/gu, ' ')                       // 文字、數字、. ' - 以外的都換成空白
    .replace(/(^|\s)[.'\-]+|[.'\-]+(?=\s|$)/g, ' ')             // 單字頭尾多出來的 . ' - 去掉
    .replace(/\s+/g, ' ')
    .trim()
}

// 英文詞要整個單字相同才算（不然 ai 會比對到 email 裡的 ai）；中文沒有空白分詞，直接找
const isLatin = (word) => /^[a-z0-9]/.test(word)
// 詞裡的 . ( ) 這類符號在正規表示式有特殊意思，要先跳脫
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function wordPattern(word) {
  const escaped = escapeRegExp(word)
  return new RegExp(isLatin(word) ? `(?<![a-z0-9])${escaped}(?![a-z0-9])` : escaped, 'g')
}

// 所有認得的詞，整理成一張表：{ word, type: 'concept' | 'kind' | 'noise', id, re }
// 長的先比（「碩士論文」要先於「碩士」「論文」），比到的部分就挖掉，短的詞不會再重複算
function buildPhrases() {
  const concepts = { ...CONCEPTS, ...TOPICS }
  const list = [
    ...Object.entries(concepts).flatMap(([id, words]) => words.map((word) => ({ word, type: 'concept', id }))),
    ...Object.entries(KINDS).flatMap(([id, words]) => words.map((word) => ({ word, type: 'kind', id }))),
    ...NOISE.map((word) => ({ word, type: 'noise' })),
  ]
  return list
    .map((phrase) => ({ ...phrase, word: normalize(phrase.word) }))
    .sort((a, b) => b.word.length - a.word.length)
    .map((phrase) => ({ ...phrase, re: wordPattern(phrase.word) }))
}
const PHRASES = buildPhrases()

// 研究主題的代號（#health、#ai…）
const TOPIC_TERMS = new Set(Object.keys(TOPICS).map((id) => `#${id}`))

// ── 二、一句話 → 重要的詞＋指定的資料種類 ──────────────────────

// 回傳 { terms: 重要的詞, kinds: 指定的資料種類 }
// 認得的詞變成「#概念」（例如「碩士班」「master」都變成 #master，中英文就對得起來）；
// 不認得的部分：中文切成兩個字一組、英文以單字為單位
export function analyze(text) {
  let rest = normalize(text)
  const terms = new Set()
  const kinds = new Set()
  for (const { re, type, id } of PHRASES) {
    rest = rest.replace(re, () => {
      if (type === 'concept') terms.add(`#${id}`)
      if (type === 'kind') kinds.add(id)
      return ' '   // 雜訊詞也挖掉，但什麼都不記
    })
  }
  addLeftoverTerms(rest, terms)
  return { terms: [...terms], kinds: [...kinds] }
}

// 詞表沒有的部分：中文每兩個字一組（「卡皮巴拉」→ 卡皮、皮巴、巴拉），英文一個單字一個詞
function addLeftoverTerms(rest, terms) {
  const parts = rest.match(/[\p{Script=Han}]+|[a-z0-9][a-z0-9.'\-]*/gu) ?? []
  for (const part of parts) {
    if (/\p{Script=Han}/u.test(part)) {
      const chars = [...part]
      // 剩一個字也留著：「上課很有趣」剩下「趣」，代表還有沒看懂的部分，就不會直接回答
      if (chars.length === 1) terms.add(part)
      for (let i = 0; i < chars.length - 1; i++) terms.add(chars[i] + chars[i + 1])
    } else if (part.length > 1 && !EN_NOISE.includes(part)) {
      terms.add(part.replace(/(?<=[a-z]{3})s$/, ''))   // 簡單去掉複數的 s：papers → paper（三個字母以上才去，避免 ms 變 m）
    }
  }
}

// ── 三、和每一題問答比 ─────────────────────────────────────

// a 裡面有幾成在 b 裡
const share = (part, whole) => (whole.length ? part.filter((t) => whole.includes(t)).length / whole.length : 0)
// list 裡面也在 set 裡的
const common = (list, set) => list.filter((t) => set.includes(t))

// 身分（碩士、博士、在職專班、專題生、交換生）要完全相同：問「老師得過什麼獎」不能回答「專題得過什麼獎」
const AUDIENCE = ['#master', '#phd', '#parttime', '#undergrad', '#exchange']
const audienceOf = (terms) => AUDIENCE.filter((a) => terms.includes(a)).join()
// 指定的資料種類也要在這一題的問法裡：問「怎麼聯絡學長姐」不能回答「怎麼聯絡老師」
// 老師、研究這兩種太常見，不同也沒關係
const LOOSE_KINDS = ['professor', 'research']
const strictKinds = (kinds) => kinds.filter((k) => !LOOSE_KINDS.includes(k))

// 一題問答的分數：和它的每一種問法比，取最好的
//   score：和最像的那種問法有多像（0～1 多一點）
//   covered：問題裡重要的詞，有幾成出現在這一題的「所有問法」裡（1 代表每個詞都有）
//   sure：最像的那種問法身分也相同，而且指定的種類這一題都有
function scoreFaq(query, faq) {
  const allTerms = [...new Set(faq.phrases.flatMap((p) => p.terms))]
  const allKinds = faq.phrases.flatMap((p) => p.kinds)
  const covered = query.terms.length ? common(query.terms, allTerms).length / query.terms.length : 0
  const kindsOk = strictKinds(query.kinds).every((k) => allKinds.includes(k))
  let score = 0
  let sure = false
  for (const phrase of faq.phrases) {
    const before = score
    if (query.terms.length && phrase.terms.length) {
      // Dice 係數：兩邊共同的詞 × 2 ÷ 兩邊詞數的和；種類也相同的話稍微加分
      const hit = common(query.terms, phrase.terms).length
      const kindBonus = share(query.kinds, phrase.kinds) * 0.1
      score = Math.max(score, (2 * hit) / (query.terms.length + phrase.terms.length) + (hit ? kindBonus : 0))
    } else if (!query.terms.length && !phrase.terms.length && query.kinds.length) {
      // 兩邊都只有「論文」「老師」這種詞：種類完全相同才算
      const same = phrase.kinds.length
        && strictKinds(query.kinds).join() === strictKinds(phrase.kinds).join()
        && query.kinds.includes('research') === phrase.kinds.includes('research')
      if (same) score = Math.max(score, 1)
    }
    if (score > before) sure = audienceOf(query.terms) === audienceOf(phrase.terms)
  }
  return { faq, score, covered: query.terms.length ? covered : score, sure: sure && kindsOk }
}

// 門檻：分數 0.6 以上、比第二名多 0.15 以上才直接回答；0.3 以上才列為可能的選項
const SURE = 0.6
const GAP = 0.15
const MAYBE = 0.3

// ── 四、建立索引（問答與資料先整理好，每次問的時候就不用重算） ────────

// faqs：[{ id, phrases: [文字…] }]（一題的所有問法，中英文都放進來）
// docs：[{ id, kind, title, body }]（網站上的資料，第二段才會傳進來）
export function buildIndex({ faqs = [], docs = [] }) {
  return {
    faqs: faqs.map((f) => ({
      ...f,
      raw: f.phrases.map(normalize),                    // 整句比對用
      phrases: f.phrases.filter(Boolean).map(analyze),  // 拆成詞
    })),
    docs: docs.map((d) => ({
      ...d,
      titleTerms: analyze(d.title).terms,
      bodyTerms: analyze(d.body).terms,
      text: normalize(`${d.title} ${d.body}`),
    })),
  }
}

// ── 五、搜尋網站上的資料 ────────────────────────────────────

const DOC_KINDS = ['publications', 'projects', 'theses', 'members', 'news', 'columns', 'undergrad']

// 回傳符合的資料（依分數由高到低）：重要的詞至少一半出現在資料裡才算
export function searchDocs(query, raw, index) {
  let wanted = query.kinds.filter((k) => DOC_KINDS.includes(k))
  // 「碩士論文」「學位論文」：只找學位論文
  if (wanted.includes('theses')) wanted = ['theses']
  let terms = query.terms
  // 「專題」也可能是在指定種類（專題、獲獎消息），不當成要比對的詞
  if (terms.length > 1 && terms.includes('#undergrad')) {
    wanted = [...wanted, 'undergrad', 'news']
    terms = terms.filter((t) => t !== '#undergrad')
  }
  if (!terms.length) return []
  const plain = normalize(raw)
  return index.docs
    .map((doc) => scoreDoc(doc, terms, plain))
    .filter(({ doc, covered }) => covered >= 0.5 && (!wanted.length || wanted.includes(doc.kind)))
    .sort((a, b) => b.score - a.score)
}

// 標題裡的詞算兩倍；整句（例如人名、完整標題）直接出現在資料裡最優先
function scoreDoc(doc, terms, plain) {
  const inTitle = common(terms, doc.titleTerms).length
  const inBody = common(terms, doc.bodyTerms.filter((t) => !doc.titleTerms.includes(t))).length
  const exact = plain.length >= 2 && doc.text.includes(plain) ? 1 : 0
  return {
    doc,
    covered: exact ? 1 : (inTitle + inBody) / terms.length,
    score: exact * 3 + (inTitle * 2 + inBody) / terms.length,
  }
}

// ── 六、回答 ────────────────────────────────────────────

// 回傳四種結果之一，每一種都有 kinds（訪客指定的資料種類，例如只打「論文」時，前台可以給研究著作頁的連結）：
//   { type: 'answer', faq, others, docs, kinds }   很確定是這一題；others 是其他可能（最多 3 個），給「不是這個？」用
//   { type: 'choose', faqs, docs, kinds }          有幾個可能，讓訪客選（最多 3 個）
//   { type: 'found', docs, kinds }                 沒有對到問答，但找到資料
//   { type: 'none', kinds }                        都沒有
// others 不叫 faqs：check.mjs 把 faqs 當成「列出的選項」，直接回答時也有 faqs 會讓檢查變寬鬆
export function ask(text, index) {
  const query = analyze(text)
  const kinds = query.kinds
  const docs = searchDocs(query, text, index).map(({ doc }) => doc)
  const ranked = index.faqs
    .map((faq) => scoreFaq(query, faq))
    .filter((r) => r.score >= MAYBE)
    .sort((a, b) => b.score - a.score)
  const othersThan = (faq) => ranked.map((r) => r.faq).filter((f) => f !== faq).slice(0, 3)

  // 和某一題的某種問法一字不差（不管空白、開頭的「請問」）：直接回答
  const whole = withoutPolite(normalize(text)).replaceAll(' ', '')
  const same = whole && index.faqs.find((f) => f.raw.some((p) => p.replaceAll(' ', '') === whole))
  if (same) return { type: 'answer', faq: same, others: othersThan(same), docs, kinds }

  const [first, second] = ranked
  if (first && isSure(first, second, query, docs)) return { type: 'answer', faq: first.faq, others: othersThan(first.faq), docs, kinds }
  if (ranked.length) return { type: 'choose', faqs: ranked.slice(0, 3).map((r) => r.faq), docs, kinds }
  if (docs.length) return { type: 'found', docs, kinds }
  return { type: 'none', kinds }
}

// 開頭的客套話：「請問有收博士生嗎」和問法「有收博士生嗎」是同一句
// 只用在「一字不差」的比對；拆詞時這些本來就是雜訊詞（askVocabulary.js 的 NOISE）
const POLITE = /^(想請問|請問一下|請問|不好意思|請教一下|請教)\s*/
function withoutPolite(text) {
  return text.replace(POLITE, '')
}

// 第一名夠不夠確定，可以直接回答
function isSure(first, second, query, docs) {
  // 只打「專題」「碩士」這種身分，看不出想問什麼：列出選項
  const onlyAudience = query.terms.length > 0 && query.terms.every((t) => AUDIENCE.includes(t))
  // 只打一個主題（「chatbot」「AI」），而且網站上有相關資料：比較像是在找資料
  const onlyTopic = query.terms.length === 1 && TOPIC_TERMS.has(query.terms[0]) && docs.length > 0
  return first.sure
    && !onlyAudience
    && !onlyTopic
    && first.covered === 1
    && first.score >= SURE
    && first.score - (second?.score ?? 0) >= GAP
}
