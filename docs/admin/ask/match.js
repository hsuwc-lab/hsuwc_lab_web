// 小幫手的比對規則（純函式，不連網路）：把訪客打的一句話，對到問答、頁面或網站上的資料
// 原則：不確定就不要直接回答。只有「問題裡每個重要的詞」都在某一題的問法裡，而且明顯比第二名好，才直接回答
//
// 同一組的詞當成同一個意思；一個詞只放在一組。key 只給程式用，不會顯示
const CONCEPTS = {
  master: ['碩士班', '碩士生', '碩士', '碩班', '研究所', '研究生', '推甄', '甄試', '考研', '碩一', "master's", 'masters', 'master', 'graduate', 'grad school', 'grad', 'admissions', 'admission'],
  phd: ['博士班', '博士生', '博士', '博班', 'ph.d.', 'ph.d', 'phds', 'phd', 'doctoral', 'doctorate'],
  undergrad: ['大學部專題', '專題研究', '專題生', '專題', '大學部', '大學生', '大三', '大二', '大四', '大一', 'undergraduates', 'undergraduate', 'undergrads', 'undergrad', 'capstone', 'senior project', 'bachelor'],
  // 在職專班
  parttime: ['碩士在職專班', '在職專班', '在職碩士', '在職生', '碩專班', '在職', '上班族', 'part-time master', 'executive master', 'working professionals', 'working professional', 'in-service', 'emba'],
  exchange: ['交換學生', '交換生', '外籍生', '國際學生', '外國學生', '外籍', 'international students', 'international student', 'international', 'exchange student', 'exchange', 'foreign'],
  join: ['加入', '報名', '申請', '招生', '招募', '收學生', '想進', '進入', '錄取', 'join', 'joining', 'apply', 'applying', 'application', 'recruiting', 'recruit', 'openings', 'opening', 'enroll'],
  contact: ['聯絡', '聯繫', '連絡', '信箱', '寄信', '電子郵件', '郵件', '電話', 'e-mail', 'email', 'mail', 'contact', 'reach', 'phone'],
  place: ['地址', '在哪裡', '在哪', '位置', '怎麼去', '怎麼走', '地圖', '地點', '幾樓', '哪一間', 'address', 'location', 'located', 'where', 'map', 'directions', 'get to the lab', 'get to your lab', 'get there', 'office location', 'office', 'building'],
  award: ['得過獎', '得獎', '獲獎', '獎項', '比賽', '競賽', '獎', 'awards', 'award', 'prizes', 'prize', 'competitions', 'competition', 'won'],
  collab: ['產學合作', '合作', '產學', '共同研究', 'collaborations', 'collaboration', 'collaborate', 'collaborating', 'partnership', 'partner', 'cooperate', 'work with your lab', 'work with you', 'work together'],
  course: ['開設課程', '課程', '開課', '上課', '修課', '哪些課', '什麼課', 'courses', 'course', 'classes', 'class', 'teaches', 'teach'],
  hours: ['office hours', 'office hour', '辦公時間', '會談時間', '約時間', '面談', '預約', '有空', 'appointments', 'appointment', 'book a meeting', 'schedule a meeting', 'meetings', 'meeting', 'meet'],
  code: ['寫程式', '程式設計', '程式', 'programming', 'coding', 'code'],
  duration: ['多久', '幾年', '多長', '時程', 'how long', 'duration'],
  howmany: ['多少人', '幾個人', '幾個', '幾組', '幾位', '名額', '人數', '多少', 'how many', 'quota'],
  when: ['什麼時候', '何時', '幾月', '截止', '時間', 'when', 'deadline'],
  salary: ['薪水', '獎學金', '補助', '費用', '助理費', '工讀', '學費', 'salary', 'stipend', 'scholarship', 'funding', 'tuition', 'paid'],
  download: ['下載', '全文', 'pdf', 'download', 'full text'],
  cv: ['履歷', '簡歷', 'cv', 'resume'],
  learn: ['學到', '學會', '收穫', 'learn'],
  // 主題詞：讓中文問題也找得到英文論文（反過來也可以）
  health: ['醫療資訊', '醫療', '醫院', '醫學', '健康', '照護', '病患', '病人', '牙科', '牙醫', '衛教', 'healthcare', 'health', 'medical', 'medicine', 'hospitals', 'hospital', 'dental', 'patients', 'patient', 'clinical'],
  ai: ['人工智慧', '生成式', '機器學習', '深度學習', 'artificial intelligence', 'generative ai', 'machine learning', 'deep learning', 'ai', 'genai'],
  voice: ['語音助理', '語音', 'voice assistants', 'voice assistant', 'voice', 'siri'],
  bot: ['聊天機器人', '對話式', '機器人', 'bots', 'bot', 'chatbots', 'chatbot', 'conversational'],
  trust: ['信任', 'trust', 'trustworthy'],
  shopping: ['電子商務', '電商', '網路購物', '線上購物', '購物', '購買', 'e-commerce', 'ecommerce', 'online shopping', 'shopping', 'purchases', 'purchase', 'impulsive'],
  vr: ['虛擬實境', '擴增實境', '元宇宙', 'virtual reality', 'augmented reality', 'vr', 'ar'],
  social: ['社群媒體', '社群', '社交媒體', '臉書', '粉絲專頁', 'social media', 'facebook'],
  wom: ['口碑', '評論', 'word of mouth', 'word-of-mouth', 'ewom', 'reviews'],
  fraud: ['詐欺', '詐騙', '盜刷', '信用卡', '金融', '銀行', 'fraud', 'credit card', 'finance', 'financial', 'fintech'],
  hci: ['人機互動', '使用者體驗', '介面', 'human-computer interaction', 'human-ai', 'hci', 'ux', 'interfaces', 'interface'],
  consumer: ['消費者行為', '消費者', '消費', 'consumer behavior', 'consumer behaviour', 'consumers', 'consumer'],
  recommend: ['推薦系統', '推薦', 'recommendation', 'recommender'],
  rumor: ['謠言', '假訊息', '假新聞', '不實訊息', 'rumors', 'rumor', 'misinformation', 'fake news'],
  explain: ['可解釋', 'explainable', 'xai'],
  cognitive: ['認知負荷', 'cognitive load'],
  bigdata: ['大數據', '巨量資料', 'big data'],
}
// 從 health 開始都是研究主題
const CONCEPT_IDS = Object.keys(CONCEPTS)
const TOPICS = new Set(CONCEPT_IDS.slice(CONCEPT_IDS.indexOf('health')).map((id) => `#${id}`))
// 指定要找哪一種資料的詞：不當成重要的詞，只用來挑種類
const KINDS = {
  publications: ['期刊論文', '研討會論文', '研究著作', '論文', '著作', '期刊', '文章', 'publications', 'publication', 'papers', 'paper', 'journal', 'articles', 'article'],
  projects: ['研究計畫', '計畫', 'projects', 'project', 'grants', 'grant'],
  theses: ['碩士論文', '博士論文', '學位論文', '碩論', '博論', '畢業論文', 'theses', 'thesis', 'dissertations', 'dissertation'],
  members: ['畢業生', '學長姐', '學長姊', '學長', '學姐', '學姊', '成員', '校友', '團隊', '學生', 'alumni', 'members', 'member', 'team', 'students', 'student'],
  news: ['最新消息', '消息', '公告', '新聞', 'news', 'announcements'],
  columns: ['教授專欄', '專欄', '部落格', 'column', 'blog', 'essays', 'perspectives'],
  professor: ['指導教授', '許文錦', '教授', '老師', 'professor', 'prof.', 'prof', 'wen-chin hsu', 'hsu', 'advisor', 'supervisor'],
  research: ['擅長', '專長', '研究領域', '研究主題', '研究方向', '研究', '領域', '主題', 'research areas', 'research interests', 'research', 'topics', 'topic', 'areas', 'area'],
}
// 幾乎每一句都會出現、沒有辨別力的詞：直接去掉
const NOISE = ['人機共生與智慧服務研究室', '有沒有', '是不是', '可不可以', '能不能', '要不要', '會不會', '不好意思', '想知道', '想請問', '請問', '你們', '我們', '他們', '研究室', '實驗室', '關於', '相關', '有關', '方面', '哪裡', '哪一', '哪些', '哪個', '什麼', '怎麼樣', '怎麼', '如何', '為什麼', '可以', '需要', '一定', '應該', '目前', '現在', '最近', '曾經', '以前', '或是', '或者', '還是', '以及', '一些', '這個', '那個', '這裡', '網站', '想要', '想找', '想看', '想做', '想讀', '看看', '找到', '找', '看', '讀', '做', '要', '想', '有', '是', '的', '了', '嗎', '呢', '吧', '啊', '呀', '喔', '我', '你', '您', '他', '在', '會', '能', '收', '跟', '和', '與', '及', '到', '去', '嗨', '你好', '您好', '謝謝', '哈囉', '請', '給', '用', '被', '把', '對', '從', '或', '就', '都', '也', '很', '過', '一下', '一']
const EN_NOISE = new Set('a an the is are was were be been do does did have has had i me my we our us you your he she they them it its this that these those of in on at to for from with by about as and or not no any some there here what which who whom whose how why can could would should will may might want wants need needs like get find see show tell know look looking please thanks hello hi lab laboratory website related work works working s re m'.split(' ').concat(["what's", "who's", "where's", "i'm"]))

const isLatin = (word) => /^[a-z0-9]/.test(word)
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// 全形轉半形、小寫、標點換成空白（保留英文單字裡的 - . '）
export const normalize = (text) => String(text ?? '').normalize('NFKC').toLowerCase().replace(/[’]/g, "'")
  .replace(/(?<=[a-z])(n't|'(d|ve|ll|re|m))(?![a-z])/g, ' ').replace(/[^\p{L}\p{N}.'\-]+/gu, ' ').replace(/(^|\s)[.'\-]+|[.'\-]+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim()

// 所有認得的詞，長的先比（「碩士論文」要先於「碩士」「論文」）
const PHRASES = [
  ...Object.entries(CONCEPTS).flatMap(([id, words]) => words.map((word) => ({ word, type: 'concept', id }))),
  ...Object.entries(KINDS).flatMap(([id, words]) => words.map((word) => ({ word, type: 'kind', id }))),
  ...NOISE.map((word) => ({ word, type: 'noise' })),
].map((p) => ({ ...p, word: normalize(p.word) })).sort((a, b) => b.word.length - a.word.length)
  .map((p) => ({ ...p, re: new RegExp(isLatin(p.word) ? `(?<![a-z0-9])${escape(p.word)}(?![a-z0-9])` : escape(p.word), 'g') }))

// 一句話 → { terms: 重要的詞, kinds: 指定的資料種類 }
// 認得的詞變成 #概念；不認得的中文切成兩個字一組、英文以單字為單位
export function analyze(text) {
  let rest = normalize(text)
  const terms = new Set()
  const kinds = new Set()
  for (const { re, type, id } of PHRASES) {
    rest = rest.replace(re, () => {
      if (type === 'concept') terms.add(`#${id}`)
      if (type === 'kind') kinds.add(id)
      return ' '
    })
  }
  for (const part of rest.match(/[\p{Script=Han}]+|[a-z0-9][a-z0-9.'\-]*/gu) ?? []) {
    if (/\p{Script=Han}/u.test(part)) {
      const chars = [...part]
      if (chars.length === 1) terms.add(part) // 剩一個字也留著：「上課很有趣」剩下「趣」，代表還有沒看懂的部分，就不會直接回答
      for (let i = 0; i < chars.length - 1; i++) terms.add(chars[i] + chars[i + 1])
    } else if (part.length > 1 && !EN_NOISE.has(part)) terms.add(part.replace(/(?<=[a-z]{3})s$/, ''))
  }
  return { terms: [...terms], kinds: [...kinds] }
}

const share = (part, whole) => (whole.length ? part.filter((t) => whole.includes(t)).length / whole.length : 0)
const has = (list, set) => list.filter((t) => set.includes(t))

// 一題問答的分數：和它的每一種問法比，取最好的
// covered：問題裡重要的詞，有多少在這一題的「所有問法」裡；score：和最像的那種問法有多像
//
// 身分（碩士、博士、在職專班、專題生、交換生）要完全相同：問「老師得過什麼獎」不能回答「專題得過什麼獎」
// 指定的資料種類也要在這一題的問法裡：問「怎麼聯絡學長姐」不能回答「怎麼聯絡老師」
// 老師、研究、最新消息這幾個詞太常見，不同也沒關係
const AUDIENCE = ['#master', '#phd', '#parttime', '#undergrad', '#exchange']
const LOOSE_KINDS = ['professor', 'research']
const strictKinds = (kinds) => kinds.filter((k) => !LOOSE_KINDS.includes(k))
const audienceOf = (terms) => AUDIENCE.filter((a) => terms.includes(a)).join()

function scoreFaq(query, faq) {
  const all = [...new Set(faq.phrases.flatMap((p) => p.terms))]
  const covered = query.terms.length ? has(query.terms, all).length / query.terms.length : 0
  const allKinds = faq.phrases.flatMap((p) => p.kinds)
  const kindsOk = strictKinds(query.kinds).every((k) => allKinds.includes(k))
  let score = 0
  let sure = false // 最像的那種問法，身分也相同
  for (const phrase of faq.phrases) {
    const before = score
    if (query.terms.length && phrase.terms.length) {
      const hit = has(query.terms, phrase.terms).length
      const kind = share(query.kinds, phrase.kinds) * 0.1
      score = Math.max(score, (2 * hit) / (query.terms.length + phrase.terms.length) + (hit ? kind : 0))
    } else if (!query.terms.length && !phrase.terms.length && query.kinds.length) {
      // 兩邊都只有「論文」「老師」這種詞：種類完全相同才算
      const same = phrase.kinds.length && strictKinds(query.kinds).join() === strictKinds(phrase.kinds).join()
        && query.kinds.includes('research') === phrase.kinds.includes('research')
      if (same) score = Math.max(score, 1)
    }
    if (score > before) sure = audienceOf(query.terms) === audienceOf(phrase.terms)
  }
  return { faq, score, covered: query.terms.length ? covered : score, sure: sure && kindsOk }
}

const SURE = 0.6, GAP = 0.15, MAYBE = 0.3

// faqs：[{ id, phrases: [文字…] }]；docs：[{ id, kind, title, body }]
export function buildIndex({ faqs = [], docs = [] }) {
  return {
    faqs: faqs.map((f) => ({ ...f, raw: f.phrases.map(normalize), phrases: f.phrases.filter(Boolean).map(analyze) })),
    docs: docs.map((d) => ({ ...d, titleTerms: analyze(d.title).terms, bodyTerms: analyze(d.body).terms, text: normalize(`${d.title} ${d.body}`) })),
  }
}

const DOC_KINDS = ['publications', 'projects', 'theses', 'members', 'news', 'columns', 'undergrad']

export function searchDocs(query, raw, index) {
  // 「專題」「碩士」也可能是在指定種類
  const wanted = query.kinds.filter((k) => DOC_KINDS.includes(k))
  if (wanted.includes('theses')) wanted.splice(0, wanted.length, 'theses')
  let terms = query.terms
  if (terms.length > 1 && terms.includes('#undergrad')) { wanted.push('undergrad', 'news'); terms = terms.filter((t) => t !== '#undergrad') }
  const plain = normalize(raw)
  if (!terms.length) return []
  return index.docs.map((doc) => {
    const inTitle = has(terms, doc.titleTerms).length
    const inBody = has(terms, doc.bodyTerms.filter((t) => !doc.titleTerms.includes(t))).length
    // 整句（例如人名、完整標題）直接出現在資料裡
    const exact = plain.length >= 2 && doc.text.includes(plain) ? 1 : 0
    return { doc, covered: exact ? 1 : (inTitle + inBody) / terms.length, score: exact * 3 + (inTitle * 2 + inBody) / terms.length }
  }).filter(({ doc, covered }) => covered >= 0.5 && (!wanted.length || wanted.includes(doc.kind)))
    .sort((a, b) => b.score - a.score)
}

// 結果：
//   { type: 'answer', faq }             很確定
//   { type: 'choose', faqs, docs }      有幾個可能，讓訪客選
//   { type: 'found', docs }             沒有對到問答，但找到資料
//   { type: 'none' }                    都沒有
export function ask(text, index) {
  const query = analyze(text)
  const docs = searchDocs(query, text, index).map(({ doc }) => doc)
  const whole = normalize(text).replaceAll(' ', '')
  const same = whole && index.faqs.find((f) => f.raw.some((p) => p.replaceAll(' ', '') === whole))
  if (same) return { type: 'answer', faq: same, docs }
  const ranked = index.faqs.map((faq) => scoreFaq(query, faq)).filter((r) => r.score >= MAYBE).sort((a, b) => b.score - a.score)
  const [first, second] = ranked
  // 只打「專題」「碩士」這種身分，看不出想問什麼：列出選項
  const onlyAudience = query.terms.length > 0 && query.terms.every((t) => AUDIENCE.includes(t))
  // 只打一個主題（「chatbot」「AI」），而且網站上有相關資料：比較像是在找資料
  const onlyTopic = query.terms.length === 1 && TOPICS.has(query.terms[0]) && docs.length > 0
  if (first && first.sure && !onlyAudience && !onlyTopic && first.covered === 1 && first.score >= SURE && first.score - (second?.score ?? 0) >= GAP) return { type: 'answer', faq: first.faq, docs }
  if (ranked.length) return { type: 'choose', faqs: ranked.slice(0, 3).map((r) => r.faq), docs }
  if (docs.length) return { type: 'found', docs }
  return { type: 'none', kinds: query.kinds }
}
