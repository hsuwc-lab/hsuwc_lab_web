import { computed } from 'vue'
import { siteData } from './siteData.js'
import { memberNames, isAwarded, thesisLinks, tagPairs, columnNames, authorNames } from '../../shared/related.js'
import { countStat, parseStats } from '../../shared/stats.js'
import { COLLAB_CLUSTERS } from '../../shared/clusters.js'

// 取出某列資料在指定語言的欄位；該語言空白時改用另一種語言
// 例：pick(row, 'title', 'en') 會先找 title_en，沒有就找 title_zh
export function pick(row, field, lang) {
  if (!row) return ''
  const other = lang === 'zh' ? 'en' : 'zh'
  return row[`${field}_${lang}`] || row[`${field}_${other}`] || ''
}

// 照片網址：同步後的照片在 public/images/<folder>/ 底下
// 後台中間的畫面會傳入還沒上傳的新照片（blob: 網址），直接用它；正式網站不會遇到
export function photoUrl(folder, name) {
  if (String(name).startsWith('blob:')) return name
  return `${import.meta.env.BASE_URL}images/${folder}/${name}`
}

// 取出 settings 中某個 key 的值
export function getSetting(key, lang) {
  const row = siteData.settings.find((item) => item.key === key)
  return pick(row, 'value', lang)
}

// 和 getSetting 一樣，但只有空白字元時也當成沒填、改用另一語言
// 用在多行說明（例如 undergrad_text）：決定整個區塊顯示與否，不能被一格空白騙過
export function getSettingText(key, lang) {
  const row = siteData.settings.find((item) => item.key === key)
  const other = lang === 'zh' ? 'en' : 'zh'
  return [row?.[`value_${lang}`], row?.[`value_${other}`]]
    .map((value) => String(value ?? '').trim())
    .find(Boolean) ?? ''
}

// 取出教授基本資料某一列，不做語言後備
export function getProfessorRow(key) {
  return siteData.professor.find((item) => item.section === '基本資料' && item.key === key)
}

// 取出教授「基本資料」某一項（name、title、photo、tagline…）
export function getProfessor(key, lang) {
  return pick(getProfessorRow(key), 'text', lang)
}

// 教授的職稱清單（首頁 Hero）：roles 以全形直線「｜」分隔，也接受半形「|」
// roles 空白時改用 title（只有一項）；都空白就是 []
export function getProfessorRoles(lang) {
  const roles = getProfessor('roles', lang)
  if (!roles) return [getProfessor('title', lang)].filter(Boolean)
  return roles.split(/[｜|]/).map((part) => part.trim()).filter(Boolean)
}

// 教授的學術連結：key 對應 professor「基本資料」的列，label 是 locales 的 key
// 研究成果頁標題帶使用（AcademicLinks.vue），順序就是畫面上的順序
const ACADEMIC_LINKS = [
  { key: 'orcid_url', label: 'academic.orcid' },
  { key: 'scholar_url', label: 'academic.scholar' },
  { key: 'scopus_url', label: 'academic.scopus' },
  { key: 'cv_url', label: 'academic.cv' },
]

// 只回傳有填的連結：[{ key, label, url }]；都沒填就是 []
// 中英文可以填不同網址（例如中英文 CV），某語言空白時用另一語言的
export function getAcademicLinks(lang) {
  return ACADEMIC_LINKS
    .map((link) => ({ ...link, url: getProfessor(link.key, lang) }))
    .filter((link) => link.url)
}

// 全部身分的排序：博士生 → 碩士生 → 交換生 → 專題生
const DEGREE_ORDER = { phd: 0, ms: 1, exchange: 2, undergrad: 3 }

// 碩博士：首頁團隊與歷屆畢業生都只列這兩種
const GRADUATE_DEGREES = ['phd', 'ms']

// 排序規則：先比身分，同身分再比入學年（早的在前）
function byDegree(a, b) {
  return (DEGREE_ORDER[a.degree] ?? 9) - (DEGREE_ORDER[b.degree] ?? 9) || a.entry_year - b.entry_year
}

// 首頁：現任的博士生與碩士生
export function getCurrentMembers() {
  return siteData.members
    .filter((member) => member.status === 'current' && member.show && GRADUATE_DEGREES.includes(member.degree))
    .sort(byDegree)
}

// 研究團隊頁：全部現任成員，依身分分組
// 回傳 [{ key: 'phd', items: [...] }, { key: 'ms', items: [...] }, ...]
export function getMemberGroups() {
  const current = siteData.members.filter((member) => member.status === 'current' && member.show).sort(byDegree)
  return groupBy(current, (member) => member.degree)
}

// 研究團隊頁：碩博士校友，依畢業級別分組（新到舊）
export function getAlumniGroups() {
  const alumni = siteData.members
    .filter((member) => member.status === 'alumni' && member.show && GRADUATE_DEGREES.includes(member.degree))
    .sort((a, b) => (b.class_of ?? 0) - (a.class_of ?? 0) || byDegree(a, b))
  return groupBy(alumni, (member) => member.class_of)
}

// 校友分組標題用的年份：中文用民國級別（115），英文換算成西元（2026）
export function classYear(classOf, lang) {
  return lang === 'zh' ? classOf : classOf + 1911
}

// 這位成員有沒有學位論文可列：碩博士校友，且中英文題目至少有一個
export function hasThesis(member) {
  return (
    member.status === 'alumni' &&
    member.show &&
    GRADUATE_DEGREES.includes(member.degree) &&
    Boolean(member.thesis_title_zh || member.thesis_title_en)
  )
}

// 學位論文：依畢業級別分組（新到舊）；同屆博士在前，同學位依英文姓名（沒有就用中文姓名）
// 成員頁判斷某屆要不要顯示「學位論文 →」、論文頁列清單都用這個，規則只寫在這裡
export function getThesisGroups() {
  const nameOf = (member) => member.name_en || member.name_zh
  const list = siteData.members
    .filter(hasThesis)
    .sort((a, b) =>
      (b.class_of ?? 0) - (a.class_of ?? 0) ||
      DEGREE_ORDER[a.degree] - DEGREE_ORDER[b.degree] ||
      nameOf(a).localeCompare(nameOf(b)),
    )
  return groupBy(list, (member) => member.class_of)
}

// 教授某個區塊（簡介、學歷…）的全部項目，依 order 排序；內容空白的列不要
export function getProfessorSection(section, lang) {
  return siteData.professor
    .filter((item) => item.section === section)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((item) => ({ period: item.period, text: pick(item, 'text', lang) }))
    .filter((item) => item.text)
}

// 把「a,b,c」拆成 ['a', 'b', 'c']；空白就是 []
export function splitList(value) {
  if (!value) return []
  return value.split(',').map((part) => part.trim()).filter(Boolean)
}

// 已上架的專欄，由新到舊
export function getColumns() {
  return siteData.columns
    .filter((column) => column.publish)
    .sort((a, b) => b.date.localeCompare(a.date))
}

// 依 id 取一篇專欄；找不到（或未上架）回傳 undefined
// 專欄的標籤與系列：顯示用目前語言（同一個名稱用最新一篇有填的英文，shared/related.js 的 columnNames），
// 篩選與網址用中文（key，不隨語言改變）。列表、篩選選單、文章頁都用這兩個函式，三個地方才一致
const columnNameRules = computed(() => columnNames(getColumns()))
// 專欄作者：空白代表教授；professor、成員 id、直接打的姓名可以混用（shared/related.js 的 authorNames）
export function getColumnAuthors(column) {
  return authorNames(column?.author_ids, { members: siteData.members.filter((m) => m.show !== false), professor: getProfessorRow('name') })
}
export function getColumnTags(column, lang) {
  return tagPairs(column?.tags, column?.tags_en).map((tag) => ({ key: tag.zh, label: columnNameRules.value.tag(tag.zh, lang) }))
}
export function getColumnSeries(column, lang) {
  const zh = String(column?.series_zh ?? '').trim()
  if (!zh) return String(column?.series_en ?? '').trim()
  return columnNameRules.value.series(zh, lang)
}

export function getColumn(id) {
  return getColumns().find((column) => column.id === id)
}

// 依 id 取一位成員（專欄作者、計畫成員會用到）
export function getMember(id) {
  return siteData.members.find((member) => member.id === id)
}

// 著作：年份新到舊，同年依標題
export function getPublications() {
  return [...siteData.publications].sort((a, b) => b.year - a.year || a.title.localeCompare(b.title))
}

// 代表著作：publications 勾選 featured 的（年份新到舊）；舊 JSON 沒有 featured 欄時是 undefined，當成沒勾
export function getFeaturedPublications() {
  return getPublications().filter((item) => item.featured === true)
}

// 「閱讀論文」連結：有 doi 用 doi.org，否則用 url，都沒有回傳空字串
export function paperLink(publication) {
  if (publication.doi) return `https://doi.org/${publication.doi}`
  return publication.url || ''
}

// 把「已經排好序」的陣列，依 getKey 的結果分組：[{ key, items: [...] }]
export function groupBy(list, getKey) {
  const groups = []
  for (const item of list) {
    const key = getKey(item)
    const last = groups[groups.length - 1]
    if (last && last.key === key) {
      last.items.push(item)
    } else {
      groups.push({ key, items: [item] })
    }
  }
  return groups
}

// 2024-08 → 2024.08；空白回傳空字串
export function formatMonth(value) {
  return value ? value.replace('-', '.') : ''
}

// 研究領域：依 order 排序；依 id 取一個
export function getResearchAreas() {
  return [...siteData.research].sort((a, b) => a.order - b.order)
}
export function getResearchArea(id) {
  return siteData.research.find((area) => area.id === id)
}

// 一筆計畫或著作屬於哪些研究領域：area 可以填多個（半形逗號分隔），只留 research 裡有的；
// 一個都沒有就算「其他」（網址 ?area=other）。研究計畫與研究著作兩個分頁共用
export function areaKeys(row) {
  const keys = splitList(row.area).filter((id) => getResearchArea(id))
  return keys.length ? keys : ['other']
}

// ===== 研究領域（研究成果頁左欄「本室研究領域」、清單上方的領域介紹橫幅） =====
// 解析網址上勾選的研究領域：?area=hci,healthcare（舊連結的單一 ?area=hci 也一樣）
// 只認得 research 裡有的 id，依 research 的順序；「其他」（area 沒填）不能勾選，網址的 other 也略過
export function parseAreaQuery(query) {
  const raw = new Set(splitList(typeof query.area === 'string' ? query.area : ''))
  return getResearchAreas().map((area) => area.id).filter((id) => raw.has(id))
}

// 領域介紹橫幅的內容：這個領域有幾項計畫、幾篇著作，以及最近的計畫、最近的著作（各最多 limit 筆，新到舊）
// 橫幅依目前分頁只顯示其中一種：研究計畫分頁顯示近期計畫、研究著作分頁顯示近期著作
// 回傳 { projects, publications, recent: { projects: [row…], pubs: [row…] } }
export function getAreaSummary(id, limit = 3) {
  const inArea = (row) => areaKeys(row).includes(id)
  const areaProjects = getProjects().filter(inArea)   // 已依開始年月新到舊
  const areaPubs = getPublications().filter(inArea)   // 已依年份新到舊
  return {
    projects: areaProjects.length,
    publications: areaPubs.length,
    recent: { projects: areaProjects.slice(0, limit), pubs: areaPubs.slice(0, limit) },
  }
}

// ===== 合作主題（研究成果頁左欄「跨領域合作」、每筆下方的標籤） =====
// collab_fields 的 group 欄填大學學群（中文，見 COLLAB_CLUSTERS），左欄「依學群查看全部」的浮動框靠它分欄
// 每筆下方的標籤依 order 排序，空白排最後；左欄的選項另外依標記數排序（getCollabOptions）
function byCollabOrder(a, b) {
  const orderOf = (field) => field.order ?? Number.MAX_SAFE_INTEGER
  return orderOf(a) - orderOf(b)
}
// 載入時不能先算好：後台預覽會換掉 siteData，所以用 computed，資料換了才會重算
const COLLAB_FIELDS = computed(() => [...siteData.collab_fields].sort(byCollabOrder))
const COLLAB_BY_ID = computed(() => new Map(COLLAB_FIELDS.value.map((field) => [field.id, field])))

// 一筆計畫或著作標記的合作主題 id：只留 collab_fields 裡有的，去掉重複
// 舊 JSON 沒有 collab_fields 欄時是 undefined，splitList 會當成空白
export function collabKeys(row) {
  return [...new Set(splitList(row.collab_fields))].filter((id) => COLLAB_BY_ID.value.has(id))
}

// 一筆計畫或著作的合作主題標籤：[{ id, name_zh, name_en, … }]，依 order 排序
export function getCollabTags(row) {
  return collabKeys(row).map((id) => COLLAB_BY_ID.value.get(id)).sort(byCollabOrder)
}

// 篩選選項：只列出至少有一筆計畫或著作標記的主題（兩個分頁的選項相同，筆數各自計算）
// 依「全部計畫＋著作的總標記數」多到少排（最常合作的在前），同數依 order、再依名稱
// 用總數而不是畫面上跟著篩選變動的筆數：勾選時清單才不會重新排列、要點的選項跑走
const COLLAB_TOTALS = computed(() => {
  const totals = new Map()
  for (const id of [...siteData.projects, ...siteData.publications].flatMap(collabKeys)) totals.set(id, (totals.get(id) ?? 0) + 1)
  return totals
})
const COLLAB_OPTIONS = computed(() => {
  const totals = COLLAB_TOTALS.value
  return COLLAB_FIELDS.value.filter((field) => totals.has(field.id))
    .sort((a, b) => totals.get(b.id) - totals.get(a.id) || byCollabOrder(a, b) || a.name_zh.localeCompare(b.name_zh, 'zh-Hant'))
})
export function getCollabOptions() {
  return COLLAB_OPTIONS.value
}

// 大學學群的清單在 shared/clusters.js（同步的檢查、後台共用；英文在 locales 的 clusters）
// 合作主題屬於哪個學群：group 空白或不在清單裡的歸到「其他」（other）
export function collabCluster(field) {
  return COLLAB_CLUSTERS.includes(field.group) ? field.group : 'other'
}

// 依學群分組：[{ cluster, options: [...] }]；options 是傳進來的選項（保持原本的順序，也就是標記數多到少）
// 學群依組內的總標記數多到少，「其他」排最後；options 每一項要有 id（對到 collab_fields）
export function groupCollabOptions(options) {
  const groups = new Map()
  for (const option of options) {
    const cluster = collabCluster(COLLAB_BY_ID.value.get(option.id) ?? {})
    if (!groups.has(cluster)) groups.set(cluster, [])
    groups.get(cluster).push(option)
  }
  const total = (list) => list.reduce((sum, option) => sum + (COLLAB_TOTALS.value.get(option.id) ?? 0), 0)
  return [...groups.entries()]
    .map(([cluster, list]) => ({ cluster, options: list, total: total(list) }))
    .sort((a, b) => (a.cluster === 'other') - (b.cluster === 'other') || b.total - a.total)
}

// 解析網址上的合作主題條件：?fields=a,b&match=all；「我的領域不在這裡」是 ?fields=none
// 只認得篩選選項裡有的 id；有任何認得的主題時 none 不算（勾主題會取消「不在這裡」）
// allowNone：settings collab_open_text 空白時不顯示「不在這裡」，網址的 none 也不算
// areaCount：左欄勾了幾個本室研究領域。match 管的是左欄全部的勾選（研究領域＋合作主題），合計少於兩個時一律是 any
// 回傳 { ids（依選項順序）, none, match: 'any' | 'all' }
export function parseCollabQuery(query, allowNone, areaCount = 0) {
  const raw = new Set(splitList(typeof query.fields === 'string' ? query.fields : ''))
  const ids = getCollabOptions().map((field) => field.id).filter((id) => raw.has(id))
  const none = !ids.length && allowNone && raw.has('none')
  const match = ids.length + areaCount >= 2 && query.match === 'all' ? 'all' : 'any'
  return { ids, none, match }
}

// 把合作主題條件寫回網址的樣子（undefined 代表不寫這個參數）；parseCollabQuery 的反向
export function collabQuery({ ids, none, match }, areaCount = 0) {
  if (none) return { fields: 'none', match: undefined }
  return {
    fields: ids.length ? ids.join(',') : undefined,
    match: ids.length + areaCount >= 2 && match === 'all' ? 'all' : undefined,   // any 是預設，不寫
  }
}

// 左欄全部的勾選（本室研究領域＋合作主題）一起比對：
//   any：符合任一個勾選就算（聯集），例如「醫療資訊管理」或「有醫療照護合作」的都列出
//   all：每個勾選都要符合（交集），例如「醫療資訊管理」裡「有醫療照護合作」的
// 外領域的學者勾自己的領域＋本室領域，切到 all 就看得到雙方真的一起做過的成果；什麼都沒勾時一律符合
export function matchesSide(row, areaIds, fieldIds, match) {
  if (!areaIds.length && !fieldIds.length) return true
  const areas = areaKeys(row)
  const fields = collabKeys(row)
  if (match === 'all') return areaIds.every((id) => areas.includes(id)) && fieldIds.every((id) => fields.includes(id))
  return areaIds.some((id) => areas.includes(id)) || fieldIds.some((id) => fields.includes(id))
}

// 研究計畫：開始日期新到舊；依 id 取一個
export function getProjects() {
  return [...siteData.projects].sort((a, b) => b.start.localeCompare(a.start))
}
export function getProject(id) {
  return siteData.projects.find((project) => project.id === id)
}

// 全部消息：新到舊
export function getNews() {
  return [...siteData.news].sort((a, b) => b.date.localeCompare(a.date))
}
// 專題研究頁：頒給專題生的獎（award_to 為 undergrad），新到舊
// 舊資料沒有 award_to 欄位時是 undefined，自然不會被選到
export function getUndergradAwards() {
  return getNews().filter((item) => item.category === 'Award' && item.award_to === 'undergrad')
}

// 專題研究頁：歷屆專題依年份分組（新到舊）；同年依 order，order 空白的排在最後
export function getUndergradProjectGroups() {
  const orderOf = (item) => item.order ?? Number.MAX_SAFE_INTEGER
  const list = [...siteData.undergrad_projects].sort((a, b) => b.year - a.year || orderOf(a) - orderOf(b))
  return groupBy(list, (item) => item.year)
}

// 專題成員的顯示姓名：成員 id 依語言換成姓名，純姓名照原樣；未公開或找不到的人略過
// members.json 只有勾了 show 的人，所以未公開的成員自然找不到
export function getUndergradMembers(project, lang) {
  return memberNames(project.members, siteData.members, lang)
}

// 專題或學位論文（成員 id）有沒有獲獎：只看獲獎消息的 related_id，舊 news.json 沒有這欄時都是 false
export function isAwardedItem(id) {
  return isAwarded(id, siteData.news)
}

// 學位論文的連結：一格可以放多個網址（換行分隔），每個有效網址一個連結
export function getThesisLinks(member) {
  return thesisLinks(member.thesis_url)
}

// 首頁「成就與榮譽」的數字：算法在 shared/stats.js（後台設定數字時用同一套）
// 依 settings home_stats（只看 value_zh，半形逗號分隔）決定顯示哪些、什麼順序
// 不認得的代碼與數字為 0 的項目略過；回傳 [{ key, count }]
export function getHomeStats() {
  return parseStats(getSetting('home_stats', 'zh'))
    .map((key) => ({ key, count: countStat(key, siteData) }))
    .filter((stat) => stat.count > 0)
}

// 首頁精選獎項：勾選 honor 的獲獎消息，新到舊，最多 5 則
// 一則都沒勾時，改列最新 3 則頒給教授的獎；還是沒有就回傳 []
export function getFeaturedAwards() {
  const awards = getNews().filter((item) => item.category === 'Award')
  const honors = awards.filter((item) => item.honor === true)
  if (honors.length) return honors.slice(0, 5)
  return awards.filter((item) => item.award_to === 'professor').slice(0, 3)
}

// 首頁「成就與榮譽」有沒有東西可以顯示：數字和精選獎項都沒有時，整個區塊不顯示
// HomeHonors 決定要不要顯示，完整介紹的往下箭頭靠它決定要捲到 ③ 還是 ④
export function hasHomeHonors() {
  return getHomeStats().length > 0 || getFeaturedAwards().length > 0
}
