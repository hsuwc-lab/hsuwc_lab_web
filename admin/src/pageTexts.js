// 後台可以改的頁面文字，以及左邊選單的六頁
// 這個階段只開放四段頁面說明；其他內容在之後的階段加進來
import zh from '../../src/locales/zh.json'

// 頁面說明的共同提示（和 README「頁面說明的字數」一致）
const INTRO_HINT = '最多顯示 2 行，建議中文 36 字、英文 12 個單字以內'
const INTRO_PLACEHOLDER = '＋ 填寫頁面說明'

// target 是「分頁:key」，和前台元件的 data-edit 屬性相同（PageHeader 的 leadEdit）
export const PAGE_TEXTS = [
  { target: 'settings:collab_intro', page: 'research', tab: 'settings', key: 'collab_intro', label: '研究成果頁說明', hint: INTRO_HINT, placeholder: INTRO_PLACEHOLDER },
  { target: 'settings:column_intro', page: 'column', tab: 'settings', key: 'column_intro', label: '教授專欄頁說明', hint: INTRO_HINT, placeholder: INTRO_PLACEHOLDER },
  { target: 'settings:undergrad_intro', page: 'undergrad', tab: 'settings', key: 'undergrad_intro', label: '專題研究頁說明', hint: INTRO_HINT, placeholder: INTRO_PLACEHOLDER },
  { target: 'settings:people_intro', page: 'people', tab: 'settings', key: 'people_intro', label: '研究團隊頁說明（成員與學位論文共用）', hint: INTRO_HINT, placeholder: INTRO_PLACEHOLDER },
]

// 和前台導覽列同名同順序（名稱讀前台的介面文字，不另寫一份）；path 不含語言
export const PAGES = [
  { id: 'home', path: '/' },
  { id: 'research', path: '/research' },
  { id: 'column', path: '/column' },
  { id: 'undergrad', path: '/undergrad' },
  { id: 'people', path: '/people' },
  { id: 'news', path: '/news' },
].map((page) => ({
  ...page,
  label: zh.nav[page.id],
  sections: PAGE_TEXTS.filter((text) => text.page === page.id).map((text) => text.target),
}))

// 前台網址（/zh/people/theses）屬於哪一頁：詳情頁、子頁面歸到上層，和前台導覽列的判斷相同
export function pageOfPath(path) {
  const first = String(path).split(/[?#]/)[0].split('/').filter(Boolean)[1] ?? ''
  return PAGES.find((page) => page.path === `/${first}`)?.id ?? 'home'
}

export function textOf(target) {
  return PAGE_TEXTS.find((text) => text.target === target)
}
