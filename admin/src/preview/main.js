// 後台中間的前台畫面（admin/preview.html，放在 iframe 裡）
// 跑的是真正的前台元件與樣式，只是資料由外層用 postMessage 傳進來（setSiteData），網址用記憶體裡的 history
// 只有這裡可以呼叫 setSiteData；外層的 siteData 是上次同步的內容，等待上線頁拿它當比對基準
import { createApp } from 'vue'
import { createMemoryHistory } from 'vue-router'
import '../../../src/styles/tokens.css'
import '../../../src/styles/base.css'
import '../../../src/styles/transitions.css'
import '../../../src/utils/theme.js'
import App from '../../../src/App.vue'
import { createSiteRouter } from '../../../src/router/index.js'
import i18n from '../../../src/locales/index.js'
import { setSiteData } from '../../../src/utils/siteData.js'
import { SOURCE, isOurMessage } from '../lib/messages.js'
import { COLLAPSE_QUERY, collapsedTop, navHeight } from '../../../src/utils/homeCollapse.js'
import './preview.css'

const BASE = import.meta.env.BASE_URL
let router = null
let startPath = '/zh/'
let emptyTargets = []
let offTargets = []     // 沒公開的成員（data-edit 的值）
let editing = []        // 正在編輯的表單有哪些格子（data-edit 的值）
let scrollTarget = ''   // 等那一格出現在畫面上（例如剛換頁）再捲過去

const send = (message) => window.parent.postMessage({ source: SOURCE, ...message }, location.origin)

window.addEventListener('message', (event) => {
  if (!isOurMessage(event, location.origin)) return
  const message = event.data
  if (message.type === 'data') {
    setSiteData(message.data)
    emptyTargets = message.emptyTargets ?? []
    offTargets = message.offTargets ?? []
    if (!router) start()
    else scheduleMark()
  } else if (message.type === 'go') {
    if (!router) startPath = message.path
    else if (router.currentRoute.value.fullPath !== message.path) router.push(message.path)
  } else if (message.type === 'focus') {
    editing = message.targets ?? []
    scrollTarget = message.scrollTo ?? ''
    markAll()
  }
})

// 收到第一份資料才掛載：沒有資料時前台元件會顯示建置時的 JSON，畫面會先閃一下舊內容
async function start() {
  // 和正式網站同一個 base：連結的 href 才會一樣（滑鼠移上去看到的網址、複製連結都和正式網站相同）
  router = createSiteRouter(createMemoryHistory(BASE))
  router.afterEach((to) => send({ type: 'moved', path: to.fullPath }))
  router.push(startPath)
  await router.isReady()
  createApp(App).use(router).use(i18n).mount('#app')
  new MutationObserver(scheduleMark).observe(document.getElementById('app'), { childList: true, subtree: true, characterData: true })
  scheduleMark()
}

// ===== 可以編輯的地方：前台元件上有 data-edit 屬性的元素 =====
// 標記用 data 屬性而不是 class：Vue 重新渲染時會覆蓋 class，但不會動它不認得的屬性
// data-edit="sheet:分頁"（目前只剩專欄的 sheet:columns）是只能在試算表改的區塊：不標成可以編輯、不擋連結，點了只提示去試算表
const EDITABLE = '[data-edit]:not([data-edit^="sheet:"])'
const SHEET_ONLY = '[data-edit^="sheet:"]'
let markQueued = false
function scheduleMark() {
  if (markQueued) return
  markQueued = true
  requestAnimationFrame(() => { markQueued = false; markAll() })
}

function markAll() {
  for (const el of document.querySelectorAll(EDITABLE)) {
    el.tabIndex = 0
    el.setAttribute('role', 'button')
    el.toggleAttribute('data-edit-empty', emptyTargets.includes(el.dataset.edit))
    el.toggleAttribute('data-edit-off', offTargets.includes(el.dataset.edit))
    el.toggleAttribute('data-edit-now', editing.includes(el.dataset.edit))
  }
  placeBadge()
  if (scrollTarget) {
    const el = document.querySelector(`[data-edit="${CSS.escape(scrollTarget)}"]`)
    if (el) { scrollTarget = ''; scrollToEdit(el) }
  }
}

// 捲到正在編輯的地方。首頁的 Hero 黏在畫面上、往下捲會收合淡出，不能用 scrollIntoView：
// Hero 裡的東西捲到最上面；完整介紹捲到收合完成的位置；頁尾捲到底；其他區塊讓頂端對齊導覽列下緣
// 這些都是首頁捲動的停靠點（homeSnap.js），程式捲動時沒有記錄方向，停下來後也不會被拉走
function scrollToEdit(el) {
  const top = (y) => window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' })
  if (el.closest('footer')) return top(document.documentElement.scrollHeight)
  if (!document.documentElement.classList.contains('home-page')) return el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  if (el.closest('.hero')) return top(0)
  if (el.closest('#profile') && matchMedia(COLLAPSE_QUERY).matches) return top(collapsedTop())
  const section = el.closest('section') ?? el
  top(section.getBoundingClientRect().top + window.scrollY - navHeight())
}

// 「編輯」標籤：一個浮在頁面上的小標籤。說明文字有行數限制（overflow: hidden），用 ::after 會被裁掉
const badge = document.createElement('div')
badge.id = 'hwc-edit-badge'
badge.setAttribute('aria-hidden', 'true')
document.body.appendChild(badge)
let hovered = null

function placeBadge() {
  const el = (hovered?.isConnected && hovered) || document.querySelector('[data-edit-now]')
  if (!el) { badge.hidden = true; return }
  const rect = el.getBoundingClientRect()
  badge.textContent = el.hasAttribute('data-edit-now') ? '編輯中' : '編輯'
  badge.toggleAttribute('data-now', el.hasAttribute('data-edit-now'))
  badge.hidden = false
  badge.style.top = `${rect.top + window.scrollY - 14}px`
  badge.style.left = `${rect.right + window.scrollX - badge.offsetWidth}px`
}

const editTarget = (event) => event.target.closest?.(EDITABLE)
document.addEventListener('pointerover', (event) => { hovered = editTarget(event); placeBadge() })
document.addEventListener('focusin', (event) => { hovered = editTarget(event); placeBadge() })
window.addEventListener('resize', placeBadge)

// ===== 點擊 =====
// 點到可以編輯的地方：通知外層打開表單，不換頁；站外連結不開啟（後台裡不要跳到別的網站）
document.addEventListener('click', (event) => {
  const el = editTarget(event)
  if (el) {
    event.preventDefault()
    event.stopPropagation()
    send({ type: 'edit', target: el.dataset.edit })
    return
  }
  // 只能在試算表改的區塊：通知外層顯示提示，連結照常（站內連結會換頁）
  const sheet = event.target.closest?.(SHEET_ONLY)
  if (sheet) send({ type: 'sheet', tab: sheet.dataset.edit.slice('sheet:'.length) })
  const link = event.target.closest?.('a[href]')
  if (link && new URL(link.href, location.href).origin !== location.origin) {
    event.preventDefault()
    event.stopPropagation()
  }
}, true)

// 站內連結：RouterLink 自己會換頁（並呼叫 preventDefault）。其他站內連結也交給 router，不讓 iframe 真的離開預覽頁
// 只有 # 開頭的頁內連結照瀏覽器原本的行為
document.addEventListener('click', (event) => {
  if (event.defaultPrevented || !router) return
  const link = event.target.closest?.('a[href]')
  if (!link || link.getAttribute('href').startsWith('#')) return
  event.preventDefault()
  const url = new URL(link.href, location.href)
  const path = url.pathname.startsWith(BASE) ? `/${url.pathname.slice(BASE.length)}` : url.pathname
  router.push(path + url.search + url.hash)
})

// 鍵盤：停在可以編輯的地方按 Enter 或空白鍵，和點擊一樣
document.addEventListener('keydown', (event) => {
  const el = editTarget(event)
  if (!el || (event.key !== 'Enter' && event.key !== ' ')) return
  event.preventDefault()
  send({ type: 'edit', target: el.dataset.edit })
}, true)

send({ type: 'ready' })
