// 後台可以改的內容：一個「表單」對應右側打開的一個編輯面板
// 欄位表單（kind: 'fields'）：一個表單可以有好幾格，可以跨 settings 與 professor（同一份試算表，一次寫入）
// 清單表單（kind: 'list'）：教授完整介紹的一個區塊、研究領域，可以新增、刪除、排序，整份一次存（lib/list.js）
// 每一格的 target 是「分頁:列的 key」，和前台元件的 data-edit 屬性相同：點到哪一格就打開它所屬的表單
// 清單表單只有一個 target（'professor:經歷'、'research'），點到那一區就打開整份清單
// 照片表單（kind: 'photo'）：在瀏覽器裁切後上傳到雲端硬碟，再把新檔名寫進試算表
// 介面上的名稱一律用中文，不出現試算表的欄位名稱或 key（tests/admin/forms.test.js）
import zh from '../../src/locales/zh.json' with { type: 'json' }
import { parseStats } from '../../shared/stats.js'
import { splitRecordKey } from './records.js'

// 頁面說明的共同提示（和 README「頁面說明的字數」一致）
const INTRO_HINT = '最多顯示 2 行，建議中文 36 字、英文 12 個單字以內'
const INTRO_PLACEHOLDER = '＋ 填寫Hero處說明欄'

const S = (key) => `settings:${key}`
const P = (key) => `professor:基本資料|${key}`

// input：text 一行、long 多行、rich 多行＋小標題與列點按鈕、lines 一行一個（存成「｜」分隔）、url、email、
//        stats 首頁成就數字（核取方塊＋排序，存成半形逗號分隔的代碼）
// languages：2 = 中英文各一格；1 = 只有一格（網址、Email），寫在中文那一欄
// placeholder：中英文都空白時，中間畫面顯示這段提示當作入口（前台空白就整塊不顯示的地方才需要）；
//              網址類不補提示，從左邊選單進入
const intro = (key, page, label) => ({
  id: S(key), // 沿用階段 3 的 id，已經存在瀏覽器裡的草稿才接得上
  page,
  label,
  kind: 'fields',
  fields: [{ target: S(key), label, input: 'long', languages: 2, hint: INTRO_HINT, placeholder: INTRO_PLACEHOLDER }],
})

// 清單每一項的欄位：key 是欄位名稱的開頭（languages 2 → text_zh、text_en；1 → 就是 key 本身）
const ITEM_TEXT = { key: 'text', label: '內容', input: 'long', languages: 2, required: true }
const ITEM_PERIOD = { key: 'period', label: '期間', input: 'text', languages: 1, hint: '選填，例如 2015–2020' }
const section = (name, id, label, more = {}) => ({
  id, page: 'home', label, kind: 'list', tab: 'professor', section: name, target: `professor:${name}`,
  placeholder: `＋ 新增${label}`, fields: [ITEM_TEXT], ...more,
})

// 研究領域的圖示：代碼和前台 ResearchIcon.vue、試算表「選項」分頁相同，畫面上只顯示中文名稱
export const ICONS = [
  { id: 'users', label: '人' },
  { id: 'chip', label: '晶片' },
  { id: 'heart', label: '醫療' },
  { id: 'chart', label: '圖表' },
  { id: 'book', label: '書本' },
  { id: 'cart', label: '購物車' },
]

export const FORMS = [
  // ===== 首頁 =====
  {
    id: 'home-name', page: 'home', label: '姓名、職稱與標語', kind: 'fields',
    fields: [
      { target: P('name'), label: '姓名', input: 'text', languages: 2, required: true, hint: '首頁中文姓名在上、英文姓名在下，不隨語言切換', placeholder: '＋ 填寫姓名' },
      { target: P('title'), label: '職稱', input: 'text', languages: 2, required: true, hint: '顯示在姓名前面，例如「教授」' },
      { target: P('roles'), label: '其他職稱', input: 'lines', languages: 2, hint: '一行一個，例如「教授」「研究中心主任」；空白時不顯示', placeholder: '＋ 填寫其他職稱' },
      { target: P('tagline'), label: '標語', input: 'long', languages: 2, hint: '一句話；放不下時只在逗號後面換行。空白時不顯示', placeholder: '＋ 填寫標語' },
    ],
  },
  {
    id: 'home-photo', page: 'home', label: '教授照片', kind: 'photo', target: P('photo'),
    folder: 'professorPhotos', prefix: 'professor', ratio: 4 / 5,
    min: { width: 800, height: 1000 },   // 比這個小時提醒可能模糊（同步會轉成 800×1000）
    max: { width: 1600, height: 2000 },  // 上傳的檔案最大這麼大
  },
  section('簡介', 'home-bio', '簡介', { note: '首頁標語下方的介紹，可以分好幾段。首頁要放進一個畫面，請保持簡短（中文約 70 字）' }),
  section('學歷', 'home-education', '學歷', { fields: [ITEM_PERIOD, ITEM_TEXT] }),
  section('經歷', 'home-experience', '經歷', { fields: [ITEM_PERIOD, ITEM_TEXT] }),
  section('開設課程', 'home-courses', '開設課程'),
  section('學術服務', 'home-service', '學術服務'),
  section('Office Hours', 'home-hours', 'Office Hours'),
  section('聯絡資訊', 'home-contact', '聯絡資訊', {
    fields: [{ ...ITEM_TEXT, hint: '寫成「名稱：內容」，例如「電話：03-1234567」。Email 也要修改時，頁尾的 Email 請到「網站名稱與頁尾」改' }],
  }),
  {
    id: 'home-links', page: 'home', label: '學術連結', kind: 'fields',
    fields: [
      { target: P('orcid_url'), label: 'ORCID', input: 'url', languages: 1 },
      { target: P('scholar_url'), label: 'Google Scholar', input: 'url', languages: 1 },
      { target: P('scopus_url'), label: 'Scopus', input: 'url', languages: 1 },
      { target: P('cv_url'), label: 'CV 下載連結', input: 'url', languages: 2, hint: '中英文可以放不同的 CV；英文空白時用中文的' },
    ],
    note: '只顯示有填的連結，首頁完整介紹與研究成果頁都會出現',
  },
  {
    id: 'home-stats', page: 'home', label: '成就與榮譽', kind: 'fields',
    fields: [{ target: S('home_stats'), label: '要顯示的數字', input: 'stats', languages: 1 }],
    note: '勾選的數字依順序顯示在首頁；數字由網站資料自動計算',
  },
  {
    id: 'home-guide', page: 'home', label: '訪客導覽', kind: 'fields',
    fields: [
      { target: S('guide_collab_text'), label: '學術合作的說明', input: 'long', languages: 2, hint: '一句話；空白時不顯示', placeholder: '＋ 填寫學術合作的說明' },
      { target: S('guide_admissions_text'), label: '研究生招募的說明', input: 'long', languages: 2, hint: '一句話；空白時不顯示', placeholder: '＋ 填寫研究生招募的說明' },
      { target: S('guide_undergrad_text'), label: '大學部專題的說明', input: 'long', languages: 2, hint: '一句話；空白時不顯示', placeholder: '＋ 填寫大學部專題的說明' },
    ],
  },

  // ===== 研究成果 =====
  intro('collab_intro', 'research', 'Hero處說明欄'),
  {
    id: 'research-areas', page: 'research', alsoOn: ['home'], label: '研究領域', kind: 'list', tab: 'research', target: 'research',
    placeholder: '＋ 新增研究領域',
    note: '首頁的研究專長和研究成果頁的研究領域是同一份',
    fields: [
      { key: 'title', label: '名稱', input: 'text', languages: 2, required: true },
      { key: 'desc', label: '介紹', input: 'long', languages: 2 },
      { key: 'icon', label: '圖示', input: 'icon', languages: 1, required: true },
    ],
  },
  {
    id: 'research-open', page: 'research', path: '/research?fields=none', label: '無相關合作領域說明', kind: 'fields',
    fields: [
      { target: S('collab_open_text'), label: '說明', input: 'rich', languages: 2, hint: '訪客選了「我的領域不在這裡」時顯示，可以加小標題與列點，下方會接著顯示 Email。空白時不顯示這個選項', placeholder: '＋ 填寫無相關合作領域說明' },
    ],
  },

  // ===== 教授專欄 =====
  intro('column_intro', 'column', 'Hero處說明欄'),

  // ===== 專題研究 =====
  intro('undergrad_intro', 'undergrad', 'Hero處說明欄'),
  {
    id: 'undergrad-join', page: 'undergrad', label: '加入專題', kind: 'fields',
    fields: [
      { target: S('undergrad_text'), label: '內容', input: 'rich', languages: 2, hint: '中英文都空白時不顯示這個區塊', placeholder: '＋ 填寫加入專題的內容' },
    ],
  },

  // ===== 研究團隊 =====
  intro('people_intro', 'people', 'Hero處說明欄'),
  {
    id: 'people-join', page: 'people', label: '想加入實驗室？', kind: 'fields',
    fields: [
      { target: S('join_text'), label: '說明', input: 'long', languages: 2, hint: '下方會接著顯示 Email。空白時不顯示這個區塊', placeholder: '＋ 填寫想加入實驗室的說明' },
    ],
  },

  // ===== Footer =====
  {
    id: 'site-footer', page: 'shared', label: '網站名稱與頁尾', kind: 'fields',
    fields: [
      { target: S('lab_name'), label: '研究室全名', input: 'text', languages: 2, required: true, placeholder: '＋ 填寫研究室全名' },
      { target: S('lab_short_name'), label: '研究室簡稱', input: 'text', languages: 2, hint: '導覽列、頁尾與分頁標題用；空白時顯示全名' },
      { target: S('department'), label: '學校與系所', input: 'text', languages: 2, hint: '顯示在進站畫面' },
      { target: S('email'), label: 'Email', input: 'email', languages: 1, hint: '頁尾、各頁標題下方、想加入實驗室都用這一個', placeholder: '＋ 填寫 Email' },
      { target: S('address'), label: '地址', input: 'text', languages: 2, placeholder: '＋ 填寫地址' },
      { target: S('map_url'), label: 'Google 地圖連結', input: 'url', languages: 1, hint: '有填時地址旁邊會出現地圖圖示' },
      { target: S('copyright'), label: '版權文字', input: 'text', languages: 2, hint: '前面會自動加上 © 與今年的年份', placeholder: '＋ 填寫版權文字' },
    ],
  },
]

// 左邊選單：和前台導覽列同名同順序（名稱讀前台的介面文字，不另寫一份）；path 不含語言
// 最後一組「Footer」不是頁面，點了不換頁
export const PAGES = [
  { id: 'home', path: '/' },
  { id: 'research', path: '/research' },
  { id: 'column', path: '/column' },
  { id: 'undergrad', path: '/undergrad' },
  { id: 'people', path: '/people' },
  { id: 'news', path: '/news' },
].map((page) => ({ ...page, label: zh.nav[page.id], forms: FORMS.filter((form) => form.page === page.id).map((form) => form.id) }))

// 整理名稱的整頁（網址 #/<hash>），放在所屬頁面選單的「編輯」組；畫面在 App.vue 依 id 切換
export const TIDY = [
  { id: 'collab', page: 'research', hash: 'collab', label: '整理跨領域合作' },
  { id: 'column', page: 'column', hash: 'column-tidy', label: '整理系列與標籤' },
]

export const SHARED = { id: 'shared', label: 'Footer', forms: FORMS.filter((form) => form.page === 'shared').map((form) => form.id) }

// 前台網址（/zh/people/theses）屬於哪一頁：詳情頁、子頁面歸到上層，和前台導覽列的判斷相同
export function pageOfPath(path) {
  const first = String(path).split(/[?#]/)[0].split('/').filter(Boolean)[1] ?? ''
  return PAGES.find((page) => page.path === `/${first}`)?.id ?? 'home'
}

export function formOf(id) {
  return FORMS.find((form) => form.id === id) ?? null
}

// 前台點到的 data-edit → { form, field }；不認得的回傳 null
// 清單、照片表單的 field 是 null（打開整個表單）
export function formOfTarget(target) {
  for (const form of FORMS) {
    if (form.kind !== 'fields') {
      if (form.target === target) return { form, field: null }
      continue
    }
    const field = form.fields.find((item) => item.target === target)
    if (field) return { form, field }
  }
  return null
}

// 清單每一項的一個欄位要寫哪幾欄
export function itemColumns(field) {
  return field.languages === 1 ? [field.key] : [`${field.key}_zh`, `${field.key}_en`]
}

// 草稿的 key 是表單 id、一筆資料的「分頁:id」，或新增多筆的「batch:分頁」；之前的版本留下、現在不認得的不算「未儲存」
export function knownDrafts(keys) {
  return keys.filter((key) => formOf(key) || splitRecordKey(key) || (key.startsWith('batch:') && splitRecordKey(`${key.slice('batch:'.length)}:new`)))
}

// 一格要寫試算表的哪幾欄：settings 是 value_*、教授基本資料是 text_*；只有一種語言的只寫中文那一欄
export function fieldColumns(field) {
  const prefix = field.target.startsWith('settings:') ? 'value' : 'text'
  return field.languages === 1 ? [`${prefix}_zh`] : [`${prefix}_zh`, `${prefix}_en`]
}

// target → { tab, key }
export function splitTarget(target) {
  const index = target.indexOf(':')
  return { tab: target.slice(0, index), key: target.slice(index + 1) }
}

// 試算表的值 ↔ 表單裡顯示的值。「一行一個」：試算表用「｜」分隔（半形「|」也認得）
// 表單裡一直保留使用者打的樣子（含空白行），存檔時才轉回試算表的格式，否則按 Enter 換行會立刻被吃掉
export function toForm(field, cell) {
  const text = String(cell ?? '')
  // 成就數字：只留認得的代碼；沒動過表單時，試算表裡不認得的代碼不會讓它變成「有變更」
  if (field.input === 'stats') return parseStats(text).join(',')
  if (field.input !== 'lines') return text
  return text.split(/[｜|]/).map((part) => part.trim()).filter(Boolean).join('\n')
}

export function toCell(field, value) {
  const text = String(value ?? '')
  if (field.input !== 'lines') return text
  return text.split('\n').map((part) => part.trim()).filter(Boolean).join('｜')
}

// 階段 3 的草稿只有一格：{ opened: { value_zh, value_en }, values: {…} }；換成 { opened: { target: {…} }, values: {…} }
export function upgradeDraft(form, draft) {
  if (form.kind !== 'fields') return draft
  const target = form.fields[0].target
  if (!draft?.values || target in draft.values || !('value_zh' in draft.values || 'value_en' in draft.values)) return draft
  return { opened: { [target]: draft.opened }, values: { [target]: draft.values } }
}
