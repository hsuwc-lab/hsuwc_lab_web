import { TABS } from './schema.js'
import { STAT_KEYS } from './stats.js'
import { COLLAB_CLUSTERS } from './clusters.js'
import { splitUrls, isHttpUrl, isYoutubeUrl, splitNames, isMemberId } from './related.js'

const DEGREES = ['phd', 'ms', 'exchange', 'undergrad']
const ICONS = ['users', 'chip', 'heart', 'chart', 'book', 'cart']
const AWARD_TO = ['professor', 'phd', 'ms', 'undergrad'] // news 的 award_to：獲獎者身分
const PROFESSOR_BASICS = ['name', 'title', 'photo'] // 教授「基本資料」一定要有的 3 列
// 教授「基本資料」的學術連結（選填）；和前端 src/utils/content.js 的 ACADEMIC_LINKS 對應
const PROFESSOR_URLS = ['orcid_url', 'scholar_url', 'scopus_url', 'cv_url']
// settings home_stats 可用的代碼：和首頁、後台同一份（shared/stats.js）
const HOME_STATS = STAT_KEYS
// collab_fields 不能用的 id：網址 ?fields=none 代表「我的領域不在這裡」，other 保留給「其他」
const COLLAB_RESERVED_IDS = ['other', 'none']
// 檢查全部資料，回傳 { errors: […], warnings: […] }
export function validate(data) {
  const errors = []
  const warnings = []

  // 1. 每個分頁：數字欄不能是 NaN；有 id 的分頁，id 不能空白或重複
  for (const [tab, { fields, hasId }] of Object.entries(TABS)) {
    const rows = data[tab]
    for (const row of rows) {
      for (const [name, type] of Object.entries(fields)) {
        if (type === 'number' && Number.isNaN(row[name])) {
          errors.push(`${tab}：${describe(row)} 的 ${name} 不是數字`)
        }
      }
    }
    if (hasId) {
      rows.filter((row) => !row.id).forEach((row) => errors.push(`${tab}：有一列沒有 id（${describe(row)}）`))
      findDuplicates(rows.map((row) => row.id)).forEach((id) => errors.push(`${tab}：id 重複 ${id}`))
    }
  }

  // 2. members：id 結尾的學位要和 degree 一致
  for (const m of data.members) {
    if (!DEGREES.includes(m.degree)) warnings.push(`members：${m.id} 的 degree「${m.degree}」不在選項裡`)
    else if (m.id && !m.id.endsWith(`-${m.degree}`)) errors.push(`members：${m.id} 的結尾和 degree「${m.degree}」不一致`)
  }

  // 3. projects：member_ids 都要找得到成員（包含未公開的，因為這時還沒拿掉）
  const memberIds = new Set(data.members.map((m) => m.id))
  for (const p of data.projects) {
    splitList(p.member_ids)
      .filter((id) => !memberIds.has(id))
      .forEach((id) => errors.push(`projects：${p.id} 的 member_ids 有不存在的成員 ${id}`))
  }

  // 4. area 對不到 research 只警告：前端會歸在「其他領域」
  const areaIds = new Set(data.research.map((r) => r.id))
  for (const tab of ['projects', 'publications']) {
    for (const row of data[tab]) {
      splitList(row.area)
        .filter((id) => !areaIds.has(id))
        .forEach((id) => warnings.push(`${tab}：${row.id} 的 area「${id}」不在 research 裡，會顯示為其他領域`))
    }
  }
  for (const r of data.research) {
    if (!ICONS.includes(r.icon)) warnings.push(`research：${r.id} 的 icon「${r.icon}」不在選項裡`)
  }

  // 5. professor：「基本資料」的 name、title、photo 三列一定要存在（內容可以空白）
  const basics = data.professor.filter((row) => row.section === '基本資料').map((row) => row.key)
  PROFESSOR_BASICS.filter((key) => !basics.includes(key)).forEach((key) =>
    errors.push(`professor：「基本資料」少了 key 為 ${key} 的那一列`),
  )

  // 6. news、columns：日期必須是 YYYY-MM-DD（排序靠它）
  for (const tab of ['news', 'columns']) {
    for (const row of data[tab]) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date)) {
        errors.push(`${tab}：${row.id} 的日期「${row.date}」格式不對，要寫成 2026-11-18`)
      }
    }
  }

  // 7. columns：author_ids 裡的成員 id 要找得到成員（空白代表教授；professor 與直接打的姓名不檢查）
  for (const c of data.columns) {
    splitNames(c.author_ids)
      .filter((id) => isMemberId(id) && !memberIds.has(id))
      .forEach((id) => warnings.push(`columns：${c.id} 的作者 ${id} 不在 members 裡`))
  }

  // 8. news：獲獎消息要標明頒給誰，專題研究頁靠 award_to 為 undergrad 挑出專題獲獎
  for (const n of data.news) {
    if (n.category === 'Award' && !AWARD_TO.includes(n.award_to)) {
      warnings.push(`news：${n.id} 是 Award，但 award_to「${n.award_to}」空白或不在選項裡（professor／phd／ms／undergrad）`)
    }
  }

  // 9. undergrad_projects：year 一定要填，頁面依年份分組
  //    （id 空白或重複、year 不是數字，已由第 1 項的通用檢查涵蓋）
  for (const u of data.undergrad_projects) {
    if (u.year === null) errors.push(`undergrad_projects：${describe(u)} 的 year 空白`)
  }

  // 10. professor：學術連結有填時要是完整網址，否則前端會被當成站內相對路徑，連到不存在的頁面
  for (const key of PROFESSOR_URLS) {
    const row = data.professor.find((r) => r.section === '基本資料' && r.key === key)
    for (const lang of ['zh', 'en']) {
      const url = row?.[`text_${lang}`]
      if (url && !/^https?:\/\//.test(url)) {
        warnings.push(`professor：「基本資料」${key} 的 text_${lang}「${url}」不是 http:// 或 https:// 開頭`)
      }
    }
  }

  // 11. settings：home_stats 有不認得的代碼只警告，前端會略過那一項
  const homeStats = data.settings.find((r) => r.key === 'home_stats')?.value_zh
  splitList(homeStats)
    .filter((code) => !HOME_STATS.includes(code))
    .forEach((code) => warnings.push(`settings：home_stats 的「${code}」不在選項裡（${HOME_STATS.join('／')}），首頁會略過`))

  // 12. collab_fields：id 不能用保留字（id 空白或重複已由第 1 項的通用檢查涵蓋）
  //     group（大學學群）有填但不在選項裡只警告：前端歸到「其他」
  for (const f of data.collab_fields) {
    if (COLLAB_RESERVED_IDS.includes(f.id)) {
      errors.push(`collab_fields：id 不能取名「${f.id}」（${COLLAB_RESERVED_IDS.join('、')} 是網址保留字）`)
    }
    if (f.group && !COLLAB_CLUSTERS.includes(f.group)) {
      warnings.push(`collab_fields：${f.id} 的 group「${f.group}」不是大學學群（${COLLAB_CLUSTERS.join('／')}），會歸到「其他」`)
    }
  }

  // 13. projects、publications 的 collab_fields 對不到 collab_fields 只警告：前端會略過那個主題
  const collabIds = new Set(data.collab_fields.map((f) => f.id))
  for (const tab of ['projects', 'publications']) {
    for (const row of data[tab]) {
      splitList(row.collab_fields)
        .filter((id) => !collabIds.has(id))
        .forEach((id) => warnings.push(`${tab}：${row.id} 的 collab_fields「${id}」不在 collab_fields 分頁裡，會被略過`))
    }
  }

  // 14～17：資料關聯與網址格式只警告，不停止同步：一個連結斷掉不該讓整個網站停在舊內容

  // 14. news：related_id 要找得到專題或成員（前台的「獲獎」標籤靠它）
  const relatedIds = new Set([...memberIds, ...data.undergrad_projects.map((u) => u.id)])
  for (const n of data.news) {
    if (n.related_id && !relatedIds.has(n.related_id)) {
      warnings.push(`news：${n.id} 的 related_id「${n.related_id}」找不到對應的專題或成員，不會顯示獲獎標籤`)
    }
  }

  // 15. undergrad_projects：影片只接受 https 的 YouTube 網址，其他的前台不顯示
  for (const u of data.undergrad_projects) {
    if (u.video_url && !isYoutubeUrl(u.video_url)) {
      warnings.push(`undergrad_projects：${u.id} 的 video_url「${u.video_url}」不是 YouTube 網址（https://youtu.be/… 或 https://www.youtube.com/…），不會顯示`)
    }
  }

  // 16. news：相關連結每一行都要是完整網址，不完整的那一行前台略過
  for (const n of data.news) {
    splitUrls(n.link)
      .filter((url) => !isHttpUrl(url))
      .forEach((url) => warnings.push(`news：${n.id} 的 link「${url}」不是 http:// 或 https:// 開頭，不會顯示`))
  }

  // 16-1. members：論文網址每一行都要是完整網址，不完整的那一行前台略過
  for (const m of data.members) {
    splitUrls(m.thesis_url)
      .filter((url) => !isHttpUrl(url))
      .forEach((url) => warnings.push(`members：${m.id} 的 thesis_url「${url}」不是 http:// 或 https:// 開頭，不會顯示`))
  }

  // 17. undergrad_projects：members 裡的成員 id 要找得到、而且勾了 show；否則前台略過這個人
  //     （這時 members 還包含未公開的人，所以分得出「找不到」和「未公開」）
  const membersById = new Map(data.members.map((m) => [m.id, m]))
  for (const u of data.undergrad_projects) {
    for (const token of splitNames(u.members).filter(isMemberId)) {
      const member = membersById.get(token)
      if (!member) warnings.push(`undergrad_projects：${u.id} 的成員 ${token} 不在 members 裡，前台會略過`)
      else if (!member.show) warnings.push(`undergrad_projects：${u.id} 的成員 ${token} 沒有勾 show（未公開），前台會略過`)
    }
  }

  return { errors, warnings }
}

// 報錯時用來說明「是哪一筆」：有 id 用 id，沒有就用名稱或標題
function describe(row) {
  return row.id || row.name_zh || row.title_zh || row.title || row.key || row.section || '（無法辨識的列）'
}

// 「a, b,c」→ ['a', 'b', 'c']
function splitList(text) {
  return String(text ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

// 找出重複出現的值（空白不算，空白由「沒有 id」那條報）
function findDuplicates(values) {
  const seen = new Set()
  const dup = new Set()
  for (const v of values) {
    if (!v) continue
    if (seen.has(v)) dup.add(v)
    seen.add(v)
  }
  return [...dup]
}