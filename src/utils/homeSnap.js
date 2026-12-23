// 首頁「一區塊一頁」：捲動停下來後，依使用者剛才的捲動方向，平滑捲到下一個（或上一個）停靠點
//
// 為什麼不用 CSS scroll-snap：試過 scroll-snap-type: y proximity，Chrome 用滑鼠滾輪在對齊點附近
// 往下滾 1～3 格會被拉回原位、捲不動。這裡改成只在「知道使用者想往哪個方向」時才動作，
// 沒有方向（拖曳捲軸、點 hash 連結、按上一頁、切換語言）就完全不動，不會把人拉走
//
// 由 HomeView 在 onMounted 呼叫 startHomeSnap()，onBeforeUnmount 呼叫它回傳的函式移除所有監聽與計時器
import { COLLAPSE_QUERY, collapsedTop, navHeight } from './homeCollapse.js'

const IDLE = 150          // 捲動停止多久後才處理（毫秒）；不用 scrollend：實測連續滑動時會跳過區塊
const NEAR = 2            // 離停靠點 2px 內就當作已經在停靠點上
const STALE = 1500        // 記錄的方向超過這麼久沒用到就作廢，避免很久以前的滾輪影響之後的捲動
const GESTURE_GAP = 120   // 滾輪事件間隔小於這個值，當作同一次滑動（觸控板慣性會連續送出很多事件）

// 按鍵與方向；Space 另外看有沒有按 Shift
const KEY_DIRECTION = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }
// 焦點在這些元素上時，按鍵是給它們用的（例如下拉選單的上下鍵、按鈕的空白鍵、成員頭像列的左右捲動）
const KEY_IGNORE = 'input, textarea, select, button, a, [contenteditable="true"], .scroll-row'

// 元素頂端對齊導覽列下緣時的捲動位置
function topOf(el) {
  return el.getBoundingClientRect().top + window.scrollY - navHeight()
}
// 元素底部對齊畫面底部時的捲動位置
function bottomOf(el) {
  return el.getBoundingClientRect().bottom + window.scrollY - window.innerHeight
}

// 每次停下時重新計算（圖片載入、語言切換、視窗大小都會改變位置，不快取）
// stops：停靠點；free：自由捲動區 [起點, 終點]，在裡面停在哪裡就是哪裡
function layout() {
  const stops = []
  const free = []
  const stage = document.querySelector('.home-stage')
  const profile = document.getElementById('profile')
  if (stage && profile) {
    const collapsed = collapsedTop()
    // ② 完整介紹：收合完成時 ② 頂端對齊導覽列下緣；② 比畫面高時，到 ② 底部對齊畫面底部都是自由捲動區
    const profileEnd = Math.max(collapsed, bottomOf(profile))
    stops.push(topOf(stage), collapsed, profileEnd)
    free.push([collapsed, profileEnd])
  }
  const max = document.documentElement.scrollHeight - window.innerHeight
  // ③ 研究領域、④ 成就與榮譽（可能不顯示）、⑤ 訪客導覽＋研究團隊
  for (const id of ['research', 'honors', 'team']) {
    const el = document.getElementById(id)
    if (!el) continue
    const start = topOf(el)
    // ⑤ 和 Footer 合為一頁：它的「底部」是頁面最底部
    const end = id === 'team' ? max : bottomOf(el)
    stops.push(start)
    // 比畫面高：從頂端到底部對齊畫面底部是自由捲動區，底部也是停靠點
    if (end > start + NEAR) {
      stops.push(end)
      free.push([start, end])
    }
  }
  // 頁面最底部（⑤＋Footer 放得下一個畫面時，和 ⑤ 的頂端是同一個位置）
  stops.push(max)

  const clamp = (y) => Math.round(Math.min(max, Math.max(0, y)))
  const sorted = [...new Set(stops.map(clamp))].sort((a, b) => a - b)
  return { stops: sorted, free: free.map(([a, b]) => [clamp(a), clamp(b)]) }
}

// 平滑捲到某個位置（往下箭頭也用這個）
function scrollToY(y) {
  window.scrollTo({ top: y, behavior: 'smooth' })
}

// 往下箭頭：捲到某個區塊頂端對齊導覽列下緣（'#profile' 是收合完成的位置，也就是 ② 的頂端）
export function scrollToSection(hash) {
  if (hash === '#profile') return scrollToY(collapsedTop())
  const el = document.querySelector(hash)
  if (el) scrollToY(topOf(el))
}

export function startHomeSnap() {
  const media = window.matchMedia(COLLAPSE_QUERY)
  let direction = 0        // 1 往下、-1 往上、0 沒有記錄
  let directionAt = 0
  let timer = 0
  let lastWheel = 0
  let gesture = 0          // 第幾次滑動（滾輪事件中斷超過 GESTURE_GAP 就算新的一次）
  let pending = null       // 正在進行的對齊要去的位置
  let snapped = null       // 最近一次對齊是由哪一次滑動、哪個方向觸發的：{ gesture, direction }

  function record(value) {
    direction = value
    directionAt = Date.now()
  }

  function onWheel(event) {
    if (!media.matches) return
    const now = Date.now()
    if (now - lastWheel > GESTURE_GAP) gesture++
    lastWheel = now
    // 縮放（ctrl＋滾輪、觸控板捏合）與以橫向為主的滑動不算
    if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.deltaY === 0) return
    const value = Math.sign(event.deltaY)
    // 這次滑動已經觸發過對齊：同方向的後續事件是觸控板的慣性，不再記錄，否則對齊完會再往下跳一個區塊
    if (snapped && snapped.gesture === gesture && snapped.direction === value) return
    pending = null
    record(value)
  }

  function onKeydown(event) {
    if (!media.matches || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.target instanceof Element && event.target.closest(KEY_IGNORE)) return
    const value = event.key === ' ' ? (event.shiftKey ? -1 : 1) : KEY_DIRECTION[event.key]
    if (!value) return
    pending = null
    record(value)
  }

  // 按下滑鼠（例如拖曳捲軸、點連結）或觸控：之前記錄的方向作廢
  function onPointerDown() {
    direction = 0
    pending = null
  }

  function onScroll() {
    clearTimeout(timer)
    timer = setTimeout(settle, IDLE)
  }

  function settle() {
    timer = 0
    if (!media.matches) return
    const y = window.scrollY
    // 對齊被慣性打斷、沒停在目標上：補完這次對齊（使用者這次滑動要去的就是那裡）
    if (pending !== null) {
      const target = pending
      pending = null
      if (Math.abs(y - target) > NEAR && !direction) {
        pending = target
        return scrollToY(target)
      }
    }
    if (!direction || Date.now() - directionAt > STALE) {
      direction = 0
      return
    }
    const value = direction
    direction = 0

    const { stops, free } = layout()
    if (stops.some((stop) => Math.abs(stop - y) <= NEAR)) return
    if (free.some(([start, end]) => y >= start - NEAR && y <= end + NEAR)) return

    const target = value > 0 ? stops.find((stop) => stop > y) : stops.findLast((stop) => stop < y)
    if (target === undefined) return
    pending = target
    snapped = { gesture, direction: value }
    scrollToY(target)
  }

  window.addEventListener('wheel', onWheel, { passive: true })
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('pointerdown', onPointerDown, { passive: true })
  window.addEventListener('scroll', onScroll, { passive: true })

  return function stopHomeSnap() {
    window.removeEventListener('wheel', onWheel)
    window.removeEventListener('keydown', onKeydown)
    window.removeEventListener('pointerdown', onPointerDown)
    window.removeEventListener('scroll', onScroll)
    clearTimeout(timer)
  }
}
