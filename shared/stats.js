// 首頁「成就與榮譽」的統計數字：從現有資料計算，不另外填數字
// 前台（src/utils/content.js 的 getHomeStats，用上次同步的 JSON）與後台（用試算表現在的內容）共用同一套算法
// 試算表 settings 的 home_stats 決定顯示哪些、什麼順序（只填 value_zh，半形逗號分隔）

// 指導學生的獎：award_to 是這三種身分
const STUDENT_AWARD_TO = ['phd', 'ms', 'undergrad']

// 舊 JSON 沒有的欄位（例如 with_students）是 undefined，自然不會被算進去
const COUNTS = {
  pubs: (data) => (data.publications ?? []).filter((p) => p.type === 'journal' || p.type === 'conference').length,
  projects: (data) => (data.projects ?? []).length,
  student_awards: (data) => (data.news ?? []).filter((n) => n.category === 'Award' && STUDENT_AWARD_TO.includes(n.award_to)).length,
  student_journals: (data) => (data.publications ?? []).filter((p) => p.type === 'journal' && p.with_students === true).length,
}

export const STAT_KEYS = Object.keys(COUNTS)

export function countStat(key, data) {
  return COUNTS[key] ? COUNTS[key](data) : 0
}

// home_stats 的文字 → 認得的代碼（依填寫順序）；不認得的略過
export function parseStats(text) {
  return String(text ?? '').split(',').map((part) => part.trim()).filter((key) => COUNTS[key])
}
