// 小幫手的搜尋資料：把網站上的著作、計畫、成員、學位論文、消息、專題、專欄整理成同一種格式，
// 交給 shared/ask.js 的比對規則搜尋；也負責把搜尋到的一筆變成畫面上要顯示的標題與連結
// 前台與後台「試問看看」共用；shared/ 不可 import Vue 或 Node 專用模組
//
// 一筆的格式：{ id, kind, title, body, item }
//   title、body：給比對規則用的文字。中英文都放進同一筆，所以用哪一種語言問都找得到
//   item：原本那一列資料，docView 依語言顯示時用
import { GRADUATE_DEGREES, hasThesis, memberNames, newsLinks, paperLink, tagPairs } from './related.js'

// 把幾段文字接成一段，空白的略過
const join = (...parts) => parts.map((part) => String(part ?? '').trim()).filter(Boolean).join(' ')
// 一格裡用半形逗號分隔的多個 id（研究領域、合作主題）
const ids = (text) => String(text ?? '').split(',').map((id) => id.trim()).filter(Boolean)
// 依語言取欄位，該語言空白時用另一語言（同 src/utils/content.js 的 pick；shared 不能 import 前台的檔案）
const pick = (row, field, lang) => row[`${field}_${lang}`] || row[`${field}_${lang === 'zh' ? 'en' : 'zh'}`] || ''

// 研究領域、合作主題的 id → 中英文名稱：讓「醫療」「healthcare」都找得到標了這個領域的著作
function areaNames(row, data) {
  return ids(row.area).map((id) => (data.research ?? []).find((area) => area.id === id))
    .filter(Boolean).map((area) => join(area.title_zh, area.title_en))
}
function collabNames(row, data) {
  return ids(row.collab_fields).map((id) => (data.collab_fields ?? []).find((field) => field.id === id))
    .filter(Boolean).map((field) => join(field.name_zh, field.name_en))
}

// 專欄內文是 HTML：去掉標籤、換回常見的符號，只留文字
function stripHtml(html) {
  return String(html ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
}

// 只搜尋公開的資料：同步時已經只輸出公開的，但後台的中間畫面可能放進還沒公開的，這裡再擋一次
const published = (data) => ({
  members: (data.members ?? []).filter((m) => m.show),
  undergrad: (data.undergrad_projects ?? []).filter((p) => p.show !== false),
  columns: (data.columns ?? []).filter((c) => c.publish),
})

function publicationDocs(data) {
  return (data.publications ?? []).map((item) => ({
    id: item.id,
    kind: 'publications',
    title: String(item.title ?? ''),
    body: join(item.authors, item.venue, item.tags, ...areaNames(item, data), ...collabNames(item, data), item.year),
    item,
  }))
}

function projectDocs(data) {
  return (data.projects ?? []).map((item) => ({
    id: item.id,
    kind: 'projects',
    title: join(item.title_zh, item.title_en),
    body: join(
      item.summary_zh, item.summary_en, ...areaNames(item, data), ...collabNames(item, data),
      item.pi_zh, item.pi_en, item.funder_zh, item.funder_en, item.project_no,
    ),
    item,
  }))
}

function thesisDocs(members) {
  return members.filter(hasThesis).map((item) => ({
    id: item.id,
    kind: 'theses',
    title: join(item.thesis_title_zh, item.thesis_title_en),
    body: join(item.name_zh, item.name_en),
    item,
  }))
}

function memberDocs(members) {
  return members.map((item) => ({ id: item.id, kind: 'members', title: join(item.name_zh, item.name_en), body: '', item }))
}

function newsDocs(data) {
  return (data.news ?? []).map((item) => ({
    id: item.id,
    kind: 'news',
    title: join(item.title_zh, item.title_en),
    body: join(item.summary_zh, item.summary_en),
    item,
  }))
}

// 專題成員一格裡可以混著成員 id 與姓名；id 換成中英文姓名，找不到或沒公開的略過（同專題研究頁）
function undergradDocs(projects, members) {
  return projects.map((item) => {
    const names = [...new Set([...memberNames(item.members, members, 'zh'), ...memberNames(item.members, members, 'en')])]
    return {
      id: item.id,
      kind: 'undergrad',
      title: join(item.title_zh, item.title_en),
      body: join(item.desc_zh, item.desc_en, ...names),
      item,
    }
  })
}

function columnDocs(columns) {
  return columns.map((item) => ({
    id: item.id,
    kind: 'columns',
    title: join(item.title_zh, item.title_en),
    body: join(
      item.summary_zh, item.summary_en, item.series_zh, item.series_en,
      ...tagPairs(item.tags, item.tags_en).flatMap((tag) => [tag.zh, tag.en]),
      stripHtml(item.content_zh), stripHtml(item.content_en),
    ),
    item,
  }))
}

// 網站資料（siteData 的格式）→ 搜尋用的每一筆；舊 JSON 缺欄位、缺整個分頁都當成空白
export function toDocs(data = {}) {
  const { members, undergrad, columns } = published(data)
  return [
    ...publicationDocs(data),
    ...projectDocs(data),
    ...thesisDocs(members),
    ...memberDocs(members),
    ...newsDocs(data),
    ...undergradDocs(undergrad, members),
    ...columnDocs(columns),
  ]
}

// ── 顯示 ──────────────────────────────────────────────

// 搜尋到的一筆 → 畫面上的一列：{ title, meta, metaKey?, metaParams?, to?, href? }
//   title：計畫、專題、專欄、消息、學位論文用目前語言（沒填用另一語言）；論文標題保留原文；成員中英文姓名都顯示
//   meta：標題下方的小字；metaKey：要翻譯的小字（學籍身分），由前台用 i18n 換成文字
//   to：站內頁面（交給 RouterLink，不含語言）；href：站外網址（開新分頁）
export function docView(doc, lang) {
  const item = doc.item
  switch (doc.kind) {
    case 'publications': {
      const href = paperLink(item)
      return {
        title: doc.title,
        meta: join(item.venue, item.year),
        ...(href ? { href } : { to: { name: 'research', query: { tab: 'pubs' } } }),
      }
    }
    case 'projects':
      return { title: pick(item, 'title', lang), meta: String(item.start ?? '').slice(0, 4), to: { name: 'project-detail', params: { id: item.id } } }
    case 'theses':
      return { title: pick(item, 'thesis_title', lang), meta: join(item.name_zh, item.name_en), to: { name: 'theses', hash: `#class-${item.class_of}` } }
    case 'members':
      return { title: doc.title, meta: '', ...memberMeta(item, lang), to: { name: 'people' } }
    case 'news': {
      const [first] = newsLinks(item.link)
      return { title: pick(item, 'title', lang), meta: String(item.date ?? ''), ...(first ? { href: first.url } : { to: { name: 'news' } }) }
    }
    case 'undergrad':
      return { title: pick(item, 'title', lang), meta: String(item.year ?? ''), to: { name: 'undergrad', hash: '#projects' } }
    case 'columns':
      return { title: pick(item, 'title', lang), meta: String(item.date ?? ''), to: { name: 'column-detail', params: { id: item.id } } }
    default:
      return { title: doc.title, meta: '' }
  }
}

// 成員的小字：現任寫學籍身分（博士生…），碩博士校友寫「115 級校友」（英文換成西元年，同研究團隊頁）
function memberMeta(member, lang) {
  if (member.status === 'alumni' && GRADUATE_DEGREES.includes(member.degree) && member.class_of) {
    const year = lang === 'zh' ? member.class_of : Number(member.class_of) + 1911
    return { metaKey: 'degrees.alumni', metaParams: { year } }
  }
  return member.degree ? { metaKey: `degrees.${member.degree}` } : {}
}

// 依種類分組，種類的順序照第一次出現（比對規則已經把最相關的排在前面）
export function groupDocs(docs) {
  const groups = []
  for (const doc of docs) {
    let group = groups.find((g) => g.kind === doc.kind)
    if (!group) {
      group = { kind: doc.kind, docs: [] }
      groups.push(group)
    }
    group.docs.push(doc)
  }
  return groups
}

// 訪客只打了「論文」「最新消息」「老師」這種種類詞（askVocabulary.js 的 KINDS）時，給那一頁的連結
// 回傳 shared/askLinks.js 的連結代碼，不重複
const KIND_PAGE = {
  publications: 'publications',
  projects: 'research',
  research: 'research',
  theses: 'theses',
  members: 'people',
  news: 'news',
  columns: 'column',
  professor: 'profile',
}
export function kindPages(kinds) {
  return [...new Set((kinds ?? []).map((kind) => KIND_PAGE[kind]).filter(Boolean))]
}
