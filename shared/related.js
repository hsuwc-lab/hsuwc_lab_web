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
