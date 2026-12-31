// 後台可以一筆一筆新增、修改、刪除的資料（消息、成員、研究計畫、研究著作）：一筆資料一個表單，用 id 對應試算表的一列
// 欄位：{ key, label, input, languages, required?, showIf?(values), clearWhenHidden?, hint?, options?, column?, accepts? }
//   input：text 一行、long 多行、url、choice 按鈕單選、select 下拉選單、date 日期、month 年月、check 勾選、
//          pills 按鈕複選、people 成員複選、collab 跨領域合作（後三種在表單裡是陣列，存成半形逗號分隔）、
//          year 民國年（offset 1911：試算表存西元）、urls 多個網址（陣列，存成換行分隔）、photo 照片、
//          doi DOI＋「帶入」按鈕（著作）、doc 專欄內文的 Google 文件（中英文各一份，fields/DocField.vue）、
//          authors 專欄作者（{ list: ['professor' | 成員 id | 姓名], pending }，fields/AuthorsField.vue）、
//          series 專欄系列（中英文一起選，fields/SeriesField.vue）、tags 專欄標籤（{ list, pending }，fields/TagsField.vue）、projectAwards 專題的獲獎消息（不是試算表的欄）、names 專題成員（表單裡是 { list: [成員 id 或姓名], pending: 輸入框還沒加入的字 }）、awards 論文得獎（不是試算表的欄，存檔時新增成獲獎消息，見 useRecordForm.js）
//   languages：2 = 中英文各一格（key_zh、key_en）；1 = 只有一格，寫在 column（沒寫就是 key）
//   required：true 或 (values) => boolean；showIf 為假時不顯示、不檢查；clearWhenHidden：隱藏時存成空白
//   hint：文字或 (values, records) => 文字；options：(records, values) => [{ value, label }]
//   suggest：(records, 欄位) => 用過的值（一行輸入框可以從清單選）；tidy：打字時整理（例如 DOI 去掉網址）
//   noBatch（整種資料的設定）：不提供新增多筆（專欄）
//   copyOnly（整種資料的設定）：新增多筆「複製上一筆」只複製這幾格
//   zhOnly：只在中文分頁顯示（沒有分中英文、英文在別處填的格子，例如專欄的發布日期、系列、標籤、作者、原文連結）
//   lockedWhenSaved：存檔後不能改（成員的身分：id 含身分）；virtual：不是試算表的欄
//   example：(values, 格子) => 灰字範例（空白時顯示，按 Tab 才帶入，見 fields/TextField.vue）
//   warn：(values, records, id) => 提醒文字（不擋存檔）；check：(values, records, own) => 錯誤訊息（擋存檔；own 是自己的 id：編輯中的那一筆與送出過的，lib/doi.js 的 ownPublications）；detail：旁邊放「看詳情頁」
//   columns：一格寫好幾欄時列出來（專欄標籤寫 tags 與 tags_en）
//   column＋accepts：好幾格寫同一欄時（得獎的專題、得獎的學位論文都寫 related_id），讀回來時靠 accepts 分給對的那一格
// 選項文字讀前台的 src/locales/zh.json，不另寫一份
import zh from '../../src/locales/zh.json' with { type: 'json' }
import { isMemberId, isYoutubeUrl } from '../../shared/related.js'
import { duplicateOf } from './lib/doi.js'
import { collabGone } from './lib/collabTidy.js'

const pad = (n) => String(n).padStart(2, '0')
export const today = (now) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
const options = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }))

const used = (records, tab, column) => [...new Set((records[tab] ?? []).map((row) => String(row[column] ?? '').trim()).filter(Boolean))]
const splitList = (text) => String(text ?? '').split(',').map((part) => part.trim()).filter(Boolean)
const areaOptions = (records) => [...(records.research ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((r) => ({ value: r.id, label: r.title_zh || r.title_en }))
const professorName = (records, column) => records.professor?.find((row) => row.section === '基本資料' && row.key === 'name')?.[column] ?? ''
// 收錄等級：常用的幾個，加上現有資料用過的
const INDEXES = ['SSCI', 'SCI', 'TSSCI', 'EI', 'Scopus', 'Q1', 'Q2', 'Q3', 'Q4']

const isAlumni = (values) => values.status === 'alumni'
const hasThesis = (values) => isAlumni(values) && ['phd', 'ms'].includes(values.degree)
const urlsOf = (text) => String(text ?? '').split(/\r?\n/).map((url) => url.trim()).filter(Boolean)

const isAward = (values) => values.category === 'Award'
// 獲獎的人：學生的身分和成員的學籍同一套代碼（前台精選獎項、專題獲獎都靠它挑）；教授在 zh.json 沒有這個詞
// 消息摘要的範例提示，依分類
const SUMMARY_HINTS = {
  Award: '只顯示於消息頁面，首頁不顯示。\n內容可自由填寫隊名、作品名稱、指導教授或評審評語...等',
  Event: '選填，消息頁會顯示在標題下方。例如：活動時間、地點與一兩句說明',
  News: '選填，一兩句說明，消息頁會顯示在標題下方',
  Publication: '選填，一兩句說明，消息頁會顯示在標題下方',
}
const AWARD_TO = [{ value: 'professor', label: '教授' }, ...['phd', 'ms', 'undergrad'].map((value) => ({ value, label: zh.degrees[value] }))]

export const RECORDS = {
  news: {
    label: '消息',
    page: 'news',
    path: () => '/news',
    titleOf: (record) => record.title_zh || record.title_en || '（沒有標題）',
    // 「全部消息」清單：新到舊，每列前面是日期與分類
    sort: (a, b) => String(b.date).localeCompare(String(a.date)),
    metaOf: (record) => [record.date, zh.categories[record.category] ?? record.category],
    // 好幾格寫同一欄時，等待上線頁用這個名稱
    columnLabels: { related_id: '得獎對象' },
    fields: [
      { key: 'category', label: '分類', input: 'choice', languages: 1, required: true, options: () => options(zh.categories) },
      { key: 'date', label: '日期', input: 'date', languages: 1, required: true },
      {
        key: 'award_to', label: '獲獎的人', input: 'choice', languages: 1, required: true, showIf: isAward, clearWhenHidden: true, options: () => AWARD_TO,
        hint: (values) => (values.award_to === 'undergrad' ? '專題研究頁的「專題獲獎」只先顯示最新 5 則，其他的在「顯示全部」裡' : ''),
      },
      {
        key: 'title', label: '標題', input: 'text', languages: 2, required: true,
        hint: (values) => (isAward(values) ? '範例：王小明、李小華獲全國大專校院智慧創新競賽佳作。\n注意：不用寫年份和碩士生、專題生這類身分，網站會自動加上' : ''),
        example: (values, column) => (isAward(values) && column === 'title_zh' ? '王小明、李小華獲全國大專校院智慧創新競賽佳作' : ''),
      },
      {
        key: 'related_project', column: 'related_id', accepts: (id) => !isMemberId(id), label: '得獎的專題', input: 'select', languages: 1,
        showIf: (values) => isAward(values) && values.award_to === 'undergrad', clearWhenHidden: true,
        hint: '選了之後，專題研究頁的這個專題會顯示「獲獎」',
        options: (records) => [...(records.undergrad_projects ?? [])]
          .sort((a, b) => (b.year ?? 0) - (a.year ?? 0))
          .map((p) => ({ value: p.id, label: `${p.year ?? ''}　${p.title_zh || p.title_en}` })),
      },
      {
        key: 'related_thesis', column: 'related_id', accepts: isMemberId, label: '得獎的學位論文', input: 'select', languages: 1,
        showIf: (values) => isAward(values) && ['phd', 'ms'].includes(values.award_to), clearWhenHidden: true,
        hint: '選了之後，學位論文頁的這篇論文會顯示「獲獎」',
        options: (records, values) => (records.members ?? [])
          .filter((m) => m.status === 'alumni' && m.degree === values.award_to)
          .map((m) => ({ value: m.id, label: [m.name_zh, m.thesis_title_zh || m.thesis_title_en].filter(Boolean).join('　') })),
      },
      {
        key: 'summary', label: '摘要', input: 'long', languages: 2, hint: (values) => SUMMARY_HINTS[values.category] ?? SUMMARY_HINTS.News,
        example: (values, column) => (isAward(values) && column === 'summary_zh' ? '恭賀團隊成員王小明、李小華以「AI 語音助理的擬人化設計」參賽，獲得「大專校院資訊應用服務創新競賽」佳作。' : ''),
      },
      {
        key: 'honor', label: '放到首頁「成就與榮譽」', input: 'check', languages: 1, showIf: isAward, clearWhenHidden: true,
        hint: (values, records) => `首頁最多顯示 5 則，目前已勾 ${(records.news ?? []).filter((n) => n.category === 'Award' && n.honor).length} 則`,
      },
      { key: 'link', label: '相關連結', input: 'urls', languages: 1, hint: '一行一個網址；標題會連到第一個，其他列在摘要下方（YouTube 顯示「觀看影片」，其他顯示網域）' },
    ],
    defaults: (records, now) => ({ category: 'News', date: today(now) }),
  },
  projects: {
    label: '研究計畫',
    page: 'research',
    path: () => '/research',
    detailPath: (id) => `/research/projects/${id ?? 'new'}`,
    titleOf: (record) => record?.title_zh || record?.title_en || '（沒有名稱）',
    sort: (a, b) => String(b.start).localeCompare(String(a.start)),
    metaOf: (record) => [[record.start, record.end || '迄今'].join('～'), zh.projects.status[record.status] ?? record.status],
    fields: [
      { key: 'status', label: '狀態', input: 'choice', languages: 1, required: true, options: () => options(zh.projects.status) },
      { key: 'title', label: '計畫名稱', input: 'text', languages: 2, required: true },
      { key: 'start', label: '開始年月', input: 'month', languages: 1, required: true },
      {
        key: 'end', label: '結束年月', input: 'month', languages: 1, hint: '空白顯示「迄今」',
        check: (values) => (values.end && values.start && values.end < values.start ? '結束年月不能早於開始年月' : ''),
      },
      { key: 'pi', label: '主持人', input: 'text', languages: 2 },
      { key: 'funder', label: '補助單位', input: 'text', languages: 2, suggest: (records, column) => used(records, 'projects', column) },
      { key: 'project_no', label: '計畫編號', input: 'text', languages: 1 },
      { key: 'area', label: '本室研究領域', input: 'pills', languages: 1, options: areaOptions },
      { key: 'collab_fields', label: '跨領域合作', input: 'collab', languages: 1, check: (values, records) => collabGone(values, records) },
      { key: 'summary', label: '摘要', input: 'long', languages: 2 },
      { key: 'description', label: '詳細介紹', input: 'long', languages: 2, detail: true },
      { key: 'outcomes', label: '研究成果', input: 'long', languages: 2, detail: true },
      { key: 'member_ids', label: '參與成員', input: 'people', languages: 1 },
    ],
    defaults: (records) => ({ status: 'ongoing', pi_zh: professorName(records, 'text_zh'), pi_en: professorName(records, 'text_en') }),
  },
  publications: {
    label: '研究著作',
    page: 'research',
    path: () => '/research?tab=pubs',
    titleOf: (record) => record?.title || '（沒有標題）',
    sort: (a, b) => (b.year ?? 0) - (a.year ?? 0),
    metaOf: (record) => [record.year, zh.publications.types[record.type] ?? record.type, record.venue],
    fields: [
      // DOI 放最上面：貼上後由 Crossref 帶入其他欄位（useRecordForm 的 importDoi）；和現有著作相同時由 DoiField 提醒
      {
        key: 'doi', label: 'DOI', input: 'doi', languages: 1, hint: '華藝登記的中文期刊查不到，無法自動帶入搜尋，請直接填寫。',
        tidy: (text) => String(text).trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, ''),
        // 已經有這篇著作就不能再存一篇（使用者決定，2026-12-29）；編輯那一篇自己不算
        check: (values, records, own) => (duplicateOf(values.doi, records.publications, own) ? '已經有這篇著作，請打開那一篇修改' : ''),
      },
      { key: 'type', label: '類型', input: 'choice', languages: 1, required: true, options: () => options(zh.publications.types) },
      {
        key: 'title', label: '論文標題', input: 'text', languages: 1, required: true,
        warn: (values, records, id) => {
          const same = (records.publications ?? []).find((p) => p.id !== id && String(values.title ?? '').trim() && p.title.trim().toLowerCase() === values.title.trim().toLowerCase())
          return same ? `已經有同樣標題的著作（${same.year}）` : ''
        },
      },
      { key: 'authors', label: '作者', input: 'text', languages: 1, required: true, hint: '英文用半形逗號加空格分隔，中文用頓號' },
      { key: 'venue', label: '期刊或會議', input: 'text', languages: 1, required: true, suggest: (records) => used(records, 'publications', 'venue') },
      {
        key: 'year', label: '年份', input: 'text', languages: 1, required: true, hint: '西元，例如 2024',
        check: (values) => (/^\d{4}$/.test(String(values.year ?? '').trim()) ? '' : '請填西元四位數，例如 2024'),
      },
      { key: 'details', label: '卷期頁', input: 'text', languages: 1, hint: '例如 Vol. 76, 103604' },
      { key: 'url', label: '論文網址', input: 'url', languages: 1, hint: '沒有 DOI 時才需要' },
      { key: 'author_role', label: '教授的作者角色', input: 'choice', languages: 1, options: () => [{ value: '', label: '不填' }, ...options(zh.publications.roles)] },
      {
        key: 'index', label: '收錄等級', input: 'pills', languages: 1,
        options: (records) => [...new Set([...INDEXES, ...(records.publications ?? []).flatMap((p) => splitList(p.index))])].map((value) => ({ value, label: value })),
      },
      { key: 'area', label: '本室研究領域', input: 'pills', languages: 1, options: areaOptions },
      { key: 'collab_fields', label: '跨領域合作', input: 'collab', languages: 1, check: (values, records) => collabGone(values, records) },
      { key: 'tags', label: '標籤', input: 'text', languages: 1, hint: '論文的關鍵字，以分號分隔' },
      { key: 'with_students', label: '有研究生共同作者', input: 'check', languages: 1, hint: '首頁「指導研究生期刊論文」的數字靠它計算' },
      { key: 'featured', label: '列為代表著作', input: 'check', languages: 1, hint: '研究著作分頁最上方的「代表著作」' },
    ],
    defaults: (records, now) => ({ type: 'journal', year: String(now.getFullYear()) }),
  },
  members: {
    label: '成員',
    page: 'people',
    path: () => '/people',
    titleOf: (record) => record?.name_zh || record?.name_en || '（沒有姓名）',
    // 在學在前，同一組依入學年新到舊
    sort: (a, b) => Number(a.status === 'alumni') - Number(b.status === 'alumni') || (b.entry_year ?? 0) - (a.entry_year ?? 0),
    metaOf: (record) => [
      zh.degrees[record.degree] ?? record.degree,
      record.status === 'alumni' ? `${record.class_of ?? ''} 級畢業` : '在學',
      record.show ? '' : '未公開',
    ],
    fields: [
      { key: 'photo', label: '照片', input: 'photo', languages: 1, folder: 'memberPhotos', ratio: 1, round: true, min: { width: 600, height: 600 }, max: { width: 1200, height: 1200 } },
      {
        key: 'name_zh', label: '中文姓名', input: 'text', languages: 1, required: true,
        warn: (values, records, id) => {
          const name = String(values.name_zh ?? '').trim()
          const same = name && (records.members ?? []).filter((m) => m.id !== id && m.name_zh === name)
          return same?.length ? `已經有同名的成員（${same.map((m) => `${zh.degrees[m.degree] ?? ''}・${m.entry_year ?? ''} 入學`).join('、')}）。同一個人碩士畢業後讀博士，要另外新增一筆` : ''
        },
      },
      { key: 'name_en', label: '英文姓名', input: 'text', languages: 1, hint: '例如 Yi-Pei Lu。空白時網站只顯示中文' },
      {
        key: 'degree', label: '身分', input: 'choice', languages: 1, required: true, lockedWhenSaved: true,
        hint: '身分存檔後不能改。碩士畢業後讀博士，請另外新增一筆',
        options: () => ['phd', 'ms', 'exchange', 'undergrad'].map((value) => ({ value, label: zh.degrees[value] })),
      },
      { key: 'status', label: '狀態', input: 'choice', languages: 1, required: true, options: () => [{ value: 'current', label: '在學' }, { value: 'alumni', label: '已畢業' }] },
      { key: 'entry_year', label: '入學年', input: 'year', offset: 1911, languages: 1, required: true, hint: '民國年，例如 114' },
      {
        key: 'class_of', label: '畢業年', input: 'year', languages: 1, required: true, showIf: isAlumni, clearWhenHidden: true, hint: '民國年，例如 115',
        // 入學年格式不對時只報入學年那一格
        check: (values) => (/^\d{1,3}$/.test(String(values.entry_year).trim()) && Number(values.class_of) < Number(values.entry_year) ? '畢業年不能早於入學年' : ''),
      },
      // 論文改回在學時保留（不 clearWhenHidden）：只是暫時藏起來，改回已畢業還在
      { key: 'thesis_title_zh', label: '論文題目（中文）', input: 'text', languages: 1, showIf: hasThesis },
      { key: 'thesis_title_en', label: '論文題目（英文）', input: 'text', languages: 1, showIf: hasThesis },
      {
        key: 'thesis_url', label: '論文網址', input: 'urls', languages: 1, showIf: hasThesis, hint: '臺灣博碩士論文或學校典藏的網址',
        warn: (values, records, id) => {
          const mine = new Set((values.thesis_url ?? []).map((url) => url.trim()).filter(Boolean))
          const same = (records.members ?? []).filter((m) => m.id !== id && urlsOf(m.thesis_url).some((url) => mine.has(url)))
          return same.length ? `這個網址和 ${same.map((m) => m.name_zh).join('、')} 的論文網址相同，請確認沒有貼錯` : ''
        },
      },
      { key: 'awards', label: '論文得獎', input: 'awards', languages: 1, virtual: true, showIf: hasThesis, clearWhenHidden: true },
      { key: 'show', label: '顯示在網站上', input: 'check', languages: 1, hint: '姓名與照片會公開，請先取得本人同意' },
    ],
    defaults: (records, now) => ({ status: 'current', entry_year: String(now.getFullYear() - 1911), show: true }),
  },
  undergrad_projects: {
    label: '專題',
    page: 'undergrad',
    path: () => '/undergrad',
    titleOf: (record) => record?.title_zh || record?.title_en || '（沒有題目）',
    sort: (a, b) => (b.year ?? 0) - (a.year ?? 0),
    metaOf: (record) => [record.year, record.show ? '' : '未公開'],
    // 每個專題的題目、介紹、成員、影片都不同，複製上一筆只帶年份與公開與否
    copyOnly: ['year', 'show'],
    // order 不放進表單：修改時不寫那一格，新增時空白
    fields: [
      {
        key: 'year', label: '年份', input: 'text', languages: 1, required: true, hint: '西元，例如 2025',
        check: (values) => (/^\d{4}$/.test(String(values.year ?? '').trim()) ? '' : '請填西元四位數，例如 2025'),
      },
      { key: 'title', label: '題目', input: 'text', languages: 2, required: true },
      { key: 'desc', label: '介紹', input: 'long', languages: 2 },
      { key: 'members', label: '成員', input: 'names', languages: 1 },
      {
        key: 'video_url', label: 'YouTube 影片連結', input: 'text', languages: 1, hint: '例如 https://youtu.be/…；空白時不顯示',
        check: (values) => (!String(values.video_url ?? '').trim() || isYoutubeUrl(values.video_url) ? '' : '請貼上 YouTube 網址，開頭是 https://'),
      },
      // 不是試算表的欄：列出連到這個專題的獲獎消息，並可以從這裡新增（fields/ProjectAwardsField.vue）
      { key: 'award_news', label: '獲獎消息', input: 'projectAwards', languages: 1, virtual: true },
      { key: 'show', label: '顯示在網站上', input: 'check', languages: 1 },
    ],
    defaults: (records, now) => ({ year: String(now.getFullYear()), show: true }),
  },
  columns: {
    label: '專欄',
    page: 'column',
    path: () => '/column',
    detailPath: (id) => `/column/${id ?? 'new'}`,
    detailLabel: '看文章頁',
    titleOf: (record) => record?.title_zh || record?.title_en || '（沒有標題）',
    sort: (a, b) => String(b.date).localeCompare(String(a.date)),
    metaOf: (record) => [record.date, record.publish ? '' : '草稿'],
    // 一篇一篇寫，內文在各自的 Google 文件：不提供新增多筆
    noBatch: true,
    fields: [
      { key: 'title', label: '標題', input: 'text', languages: 2, required: true },
      { key: 'date', label: '發布日期', input: 'date', languages: 1, required: true, zhOnly: true },
      {
        key: 'doc', label: '內文（Google 文件）', input: 'doc', languages: 2, detail: true,
        // 公開的文章要有內文；草稿不擋。連結格式在 lib/convert.js 的 checkRecord 檢查（中英文各自）
        check: (values) => (values.publish && !String(values.doc_zh ?? '').trim() && !String(values.doc_en ?? '').trim() ? '公開前至少要有一份 Google 文件' : ''),
      },
      { key: 'summary', label: '摘要', input: 'long', languages: 2 },
      // 發布日期、系列、標籤、作者、原文連結：英文分頁不顯示（系列與標籤的英文在新增時一起填，作者的英文名字在加入時填）
      { key: 'series', label: '系列', input: 'series', languages: 2, zhOnly: true },
      // 寫兩欄：tags（中文）與 tags_en（英文），依位置配對（shared/related.js 的 tagPairs）
      { key: 'tags', label: '標籤', input: 'tags', languages: 1, columns: ['tags', 'tags_en'], zhOnly: true },
      // 預設是教授；可以增加或刪除，直接打姓名（不必是研究室成員）。只有教授時試算表存空白（lib/convert.js）
      { key: 'author_ids', label: '作者', input: 'authors', languages: 1, zhOnly: true },
      { key: 'original_url', label: '原文連結', input: 'url', languages: 1, zhOnly: true },
      { key: 'publish', label: '公開這篇文章', input: 'check', languages: 1, hint: '未勾選時會存為草稿，不正式公開。' },
    ],
    defaults: (records, now) => ({ date: today(now), publish: false }),
  },
}

export const fieldsOf = (tab) => RECORDS[tab].fields

// 一格寫試算表的哪幾欄
export function columnsOf(field) {
  if (field.virtual) return []
  if (field.columns) return field.columns
  return field.languages === 2 ? [`${field.key}_zh`, `${field.key}_en`] : [field.column ?? field.key]
}

// 中間畫面的 data-edit 與草稿的 key：「分頁:id」；新增還沒存的是「分頁:new」
export const recordKey = (tab, id) => `${tab}:${id ?? 'new'}`
export function splitRecordKey(key) {
  const index = String(key).indexOf(':')
  const tab = String(key).slice(0, index)
  if (index === -1 || !RECORDS[tab]) return null
  const id = key.slice(index + 1)
  return { tab, id: id === 'new' ? null : id }
}
