// 資料之間的關聯與多值欄位的拆法：同步腳本的檢查、前台、後台都用這一份
// shared/ 不可 import Node 專用模組或 JSON（瀏覽器也要能直接用）

// 成員 id 的格式：m-入學年-…（例如 m-2025-chen-pohan-ms、沒有英文姓名時的 m-2026-1-ms）
// 專題的 members 一格裡可以混著成員 id 與純姓名，靠這個分辨
const MEMBER_ID = /^m-\d{4}(-[a-z0-9]+)+$/

// YouTube 只認這幾個主機；用 hostname 比對整個主機名，youtube.com.evil.tw 這種才不會混過去
const YOUTUBE_HOSTS = ['youtu.be', 'youtube.com', 'www.youtube.com', 'm.youtube.com']

// 論文網址一格可以放多個，以換行分隔（網址裡可能有逗號，所以不用逗號）
export function splitUrls(text) {
  return String(text ?? '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
}

// 完整網址：http:// 或 https:// 開頭、有主機名。不完整的網址前台會被當成站內路徑，連到不存在的頁面
export function isHttpUrl(url) {
  try {
    const { protocol, hostname } = new URL(String(url ?? '').trim())
    return (protocol === 'http:' || protocol === 'https:') && hostname !== ''
  } catch {
    return false
  }
}

// 專題影片只收 https 的 YouTube 連結（前台只放文字連結，不內嵌播放器）
export function isYoutubeUrl(url) {
  try {
    const { protocol, hostname } = new URL(String(url ?? '').trim())
    return protocol === 'https:' && YOUTUBE_HOSTS.includes(hostname)
  } catch {
    return false
  }
}

// 專題成員：半形逗號、全形逗號、頓號都可以分隔（填中文姓名時打頓號最自然）
export function splitNames(text) {
  return String(text ?? '')
    .split(/[,，、]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function isMemberId(token) {
  return MEMBER_ID.test(String(token ?? ''))
}

// 專題的成員依語言換成顯示的姓名：成員 id 換成中文或英文姓名（英文空白時用中文），純姓名照原樣。
// members 傳進來的是「公開的成員」：找不到的 id（打錯、已刪除、沒勾 show）整個略過，
// 畫面上不能出現 id，也不能多出空的頓號
export function memberNames(text, members, lang) {
  const byId = new Map((members ?? []).map((m) => [m.id, m]))
  return splitNames(text).flatMap((token) => {
    if (!isMemberId(token)) return [token]
    const member = byId.get(token)
    if (!member) return []
    return [(lang === 'en' && member.name_en) || member.name_zh]
  })
}

// 獲獎與否只看獲獎消息（category 為 Award 且 related_id 指到它），不另外勾選，兩邊才不會不一致。
// 舊的 news.json 沒有 related_id 時當成沒有連結
export function isAwarded(id, news) {
  if (!id) return false
  return (news ?? []).some((n) => n.category === 'Award' && n.related_id === id)
}

// 論文網址 → 每個有效網址一個連結；臺灣博碩士論文（主機 ndltd.ncl.edu.tw，或 hdl.handle.net/11296/ 的永久網址）
// 顯示固定名稱，其他網站顯示網域。不完整的網址略過（同步時已經警告過）
export function thesisLinks(text) {
  return splitUrls(text)
    .filter(isHttpUrl)
    .map((url) => {
      const { hostname, pathname } = new URL(url)
      const isNdltd = hostname === 'ndltd.ncl.edu.tw' || (hostname === 'hdl.handle.net' && pathname.startsWith('/11296/'))
      return { url, host: hostname, isNdltd }
    })
}

// 消息的相關連結：一行一個（舊資料只有一個網址，照樣能用）。標題連到第一個，其他列在摘要下方；
// 不完整的那一行略過（同步時警告）；YouTube 標成影片，其他顯示網域
export function newsLinks(text) {
  return splitUrls(text)
    .filter(isHttpUrl)
    .map((url) => ({ url, host: new URL(url).hostname, isVideo: isYoutubeUrl(url) }))
}

// 專欄標籤：tags（中文）與 tags_en（英文）依位置配對 → [{ zh, en }]；英文缺的是空字串（前端顯示中文）
// 舊資料沒有 tags_en 時都沒有英文。半形、全形逗號都可以分隔
export function tagPairs(tags, tagsEn) {
  const split = (text) => String(text ?? '').split(/[,，]/).map((part) => part.trim())
  const en = split(tagsEn)
  return split(tags).map((zh, index) => ({ zh, en: en[index] ?? '' })).filter((pair) => pair.zh)
}

// 專欄的標籤與系列在前台顯示的名稱：同一個標籤（系列）用「最新一篇有填英文」的英文名稱，
// 較舊的文章沒填英文也照樣顯示英文；中文頁一律顯示中文。列表、篩選選單、文章頁都用這一份，才會一致
// 回傳 { tag(中文名稱, 語言), series(系列的中文名稱, 語言) }
export function columnNames(columns = []) {
  const latest = [...columns].sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')))
  const tagEn = new Map()
  const seriesEn = new Map()
  for (const column of latest) {
    for (const { zh, en } of tagPairs(column.tags, column.tags_en)) if (en && !tagEn.has(zh)) tagEn.set(zh, en)
    const zh = String(column.series_zh ?? '').trim()
    const en = String(column.series_en ?? '').trim()
    if (zh && en && !seriesEn.has(zh)) seriesEn.set(zh, en)
  }
  return {
    tag: (zh, lang) => (lang === 'en' && tagEn.get(zh)) || zh,
    series: (zh, lang) => (lang === 'en' && seriesEn.get(zh)) || zh,
  }
}

// 專欄作者（author_ids）：一格裡可以混著 professor（教授）、成員 id、直接輸入的姓名（不必是研究室成員；
// 可以帶英文名字，寫成「中文｜英文」，半形「|」也認得），
// 逗號或頓號分隔；空白代表教授（舊資料與 Google 表單）。回傳顯示用的姓名 [「中文 英文」]
// members 傳公開的成員：找不到的成員 id 略過、不顯示 id；「~」開頭是後台中間畫面用來藏未公開成員的，也略過
export function authorNames(text, { members = [], professor = null } = {}) {
  const person = (zh, en) => [zh, en].filter(Boolean).join(' ')
  const prof = professor ? person(professor.text_zh, professor.text_en) : ''
  const tokens = splitNames(text)
  if (!tokens.length) return prof ? [prof] : []
  return tokens.flatMap((token) => {
    if (token === 'professor') return prof ? [prof] : []
    if (token.startsWith('~')) return []
    if (isMemberId(token)) {
      const member = members.find((m) => m.id === token)
      return member ? [person(member.name_zh, member.name_en)] : []
    }
    const [zh, en] = token.split(/[｜|]/).map((part) => part.trim())
    return [person(zh, en)]
  })
}

// 碩博士：首頁團隊、歷屆畢業生、學位論文都只列這兩種（交換生、專題生不算）
export const GRADUATE_DEGREES = ['phd', 'ms']

// 這位成員有沒有學位論文可列：碩博士校友，且中英文題目至少有一個
// 成員頁、學位論文頁與小幫手的搜尋都用這一份
export function hasThesis(member) {
  return (
    member.status === 'alumni' &&
    member.show &&
    GRADUATE_DEGREES.includes(member.degree) &&
    Boolean(member.thesis_title_zh || member.thesis_title_en)
  )
}

// 「閱讀論文」連結：有 doi 用 doi.org，否則用 url，都沒有回傳空字串
export function paperLink(publication) {
  if (publication.doi) return `https://doi.org/${publication.doi}`
  return publication.url || ''
}
