<script setup>
import HomeHero from '../components/home/HomeHero.vue'
import HomeProfile from '../components/home/HomeProfile.vue'
import HomeHonors from '../components/home/HomeHonors.vue'
import HomeGuide from '../components/home/HomeGuide.vue'
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { COLLAPSE_QUERY, collapseDistance, collapsedTop, navHeight } from '../utils/homeCollapse.js'
import { startHomeSnap } from '../utils/homeSnap.js'

// 收合進度超過這個值時，標語、職稱、照片與往下箭頭改為不可點擊（和 HomeHero 淡出結束的時間點相同）
const HIDE_AT = 0.4

const stage = ref(null)

let media = null
let observer = null
let frame = 0
let stopHomeSnap = null   // 一區塊一頁的對齊（utils/homeSnap.js）；離開首頁時要移除監聽
let start = 0      // 開始收合時的捲動位置（JS 備援用）
let distance = 1   // 從開始到收合完成要捲動的距離（JS 備援用）
// 瀏覽器支援 CSS scroll-driven animations 時，--progress 全部交給 CSS；不支援才用 JS 算
const needsFallback = !CSS.supports('animation-timeline: view()')

// 量測位置：只在尺寸改變時做，捲動時不讀版面，避免卡頓
function measure() {
  // Footer 高度：④ 訪客導覽和 Footer 合為一頁，④ 的高度是一個畫面扣掉它（HomeGuide.vue）
  const footer = document.querySelector('.footer')
  if (footer) document.documentElement.style.setProperty('--home-footer-height', `${footer.offsetHeight}px`)
  // ④ 的高度會跟著改變、Footer 的位置也跟著變，要重新判斷要不要浮上來
  // （按上一頁回到頁面底部時，捲動位置在這之前就還原了，之後不會再有捲動事件）
  onFooterScroll()

  const el = stage.value
  if (!el) return
  measureName()
  if (!media.matches) return
  const stickyTop = parseFloat(getComputedStyle(el.querySelector('.hero')).top) || 0

  if (needsFallback) {
    start = el.getBoundingClientRect().top + window.scrollY - stickyTop
    distance = Math.max(1, collapseDistance())
    update()
  }
}

// 依捲動位置算出 0～1 的進度，寫進 CSS 變數（JS 備援）
function update() {
  frame = 0
  const el = stage.value
  if (!el || !media.matches) return
  const progress = Math.min(1, Math.max(0, (window.scrollY - start) / distance))
  el.style.setProperty('--progress', progress.toFixed(4))
  el.toggleAttribute('data-collapsed', progress >= HIDE_AT)
}

// 捲動事件可能一秒觸發上百次，用 requestAnimationFrame 合併成每個畫面最多算一次
function onScroll() {
  if (!frame) frame = requestAnimationFrame(update)
}

// ===== 收合時教授姓名從 Hero 移到完整介紹的標題位置 =====
// Hero 黏在畫面上、完整介紹從下方蓋上來，Hero 裡的姓名一定會被蓋掉，所以由完整介紹標題那一份（.profile-name）接手：
// 收合一開始，它被放大、移到 Hero 姓名的位置疊在上面（Hero 那份改為透明）；
// 往下捲時一路縮回原本大小、移回標題位置；完整介紹蓋滿畫面時剛好歸位（transform 歸零），之後跟著內容一起捲動
// 只寫 transform，捲動時不會觸發重排；位置在 measureName 量好，捲動時不讀版面
let nameFrame = 0
let fly = null   // { from, to, scale, start, distance }：量測結果；收合效果沒啟用時是 null

// 元素相對某個祖先的位置（offsetTop／offsetLeft 不受 transform 影響，量到的是原本的位置）
function offsetWithin(node, ancestor) {
  let top = 0
  let left = 0
  for (let n = node; n && n !== ancestor; n = n.offsetParent) {
    top += n.offsetTop
    left += n.offsetLeft
  }
  return { top, left }
}

function measureName() {
  const el = stage.value
  const copy = document.querySelector('#profile .profile-name')
  if (!el || !copy) return
  if (!media.matches) {
    fly = null
    el.removeAttribute('data-name-fly')
    copy.style.removeProperty('transform')
    return
  }
  const hero = el.querySelector('.hero')
  const head = el.querySelector('.hero-head')
  const profile = document.getElementById('profile')
  const stickyTop = parseFloat(getComputedStyle(hero).top) || 0
  // 起點：Hero 姓名在畫面上的位置（Hero 黏在導覽列下方，位置固定）
  const heroPos = offsetWithin(head, hero)
  // 終點：完整介紹蓋滿畫面時（頂端對齊導覽列下緣），標題那一份在畫面上的位置
  const copyPos = offsetWithin(copy, profile)
  const start = el.getBoundingClientRect().top + window.scrollY - stickyTop
  fly = {
    from: { top: stickyTop + heroPos.top, left: heroPos.left },
    to: { top: navHeight() + copyPos.top, left: copyPos.left },
    // 兩份用同一個元件、只差 --pname-k，高度比就是放大倍率
    scale: head.offsetHeight / Math.max(1, copy.offsetHeight),
    start,
    distance: Math.max(1, collapsedTop() - start),
  }
  el.setAttribute('data-name-fly', '')
  updateName()
}

function updateName() {
  nameFrame = 0
  const copy = document.querySelector('#profile .profile-name')
  if (!fly || !copy) return
  const scrolled = window.scrollY - fly.start
  const p = Math.min(1, Math.max(0, scrolled / fly.distance))
  if (p >= 1) return copy.style.removeProperty('transform')
  const e = p * p * (3 - 2 * p)   // 前後放慢、中間較快，起步與歸位都比較柔和
  // 標題那一份「原本」在畫面上的位置：完整介紹還沒蓋滿時，它在終點下方「還沒捲完的距離」
  const naturalTop = fly.to.top + (fly.distance - scrolled)
  const top = fly.from.top + (fly.to.top - fly.from.top) * e
  const left = fly.from.left + (fly.to.left - fly.from.left) * e
  const scale = fly.scale + (1 - fly.scale) * e
  copy.style.transform = `translate(${(left - fly.to.left).toFixed(1)}px, ${(top - naturalTop).toFixed(1)}px) scale(${scale.toFixed(4)})`
}
function onNameScroll() {
  if (!nameFrame) nameFrame = requestAnimationFrame(updateName)
}

// Footer 浮動上升（樣式在 base.css 第 11 節）：Footer 整個進入畫面時加上 is-risen，完全離開畫面時拿掉
// 用 offsetTop 判斷（不受 transform 影響），Footer 往下移的 24px 不會干擾判斷
let footerFrame = 0
function updateFooter() {
  footerFrame = 0
  const footer = document.querySelector('.footer')
  if (!footer) return
  if (!media.matches) return footer.classList.remove('is-risen')
  const top = footer.offsetTop - window.scrollY
  if (top + footer.offsetHeight <= window.innerHeight + 2) footer.classList.add('is-risen')
  else if (top >= window.innerHeight) footer.classList.remove('is-risen')
}
function onFooterScroll() {
  if (!footerFrame) footerFrame = requestAnimationFrame(updateFooter)
}

// 字體載入後重算完整介紹標題那一份姓名的寬度
// Safari：宋體換上來之後，不會重算這一份（width: fit-content）的寬度，沿用系統字體時量到的較窄寬度，
// 姓名與職稱就被擠成兩行（ResizeObserver 也不會觸發，因為寬度根本沒變）。暫時拿掉再放回來，逼它重新排版
function onFontsLoaded() {
  const copy = document.querySelector('#profile .profile-name')
  if (!copy) return
  copy.style.display = 'none'
  void copy.offsetWidth   // 讀一次版面，讓「拿掉」生效
  copy.style.removeProperty('display')
  measure()
}

onMounted(() => {
  document.documentElement.classList.add('home-page')

  media = window.matchMedia(COLLAPSE_QUERY)
  media.addEventListener('change', measure)
  // 視窗大小、語言切換造成高度改變時，重新量測；字體載入後換字也會改變兩份姓名的大小與位置
  observer = new ResizeObserver(measure)
  observer.observe(stage.value)
  observer.observe(stage.value.querySelector('.hero-head'))
  observer.observe(document.querySelector('#profile .profile-name'))
  const footer = document.querySelector('.footer')
  if (footer) observer.observe(footer)

  if (needsFallback) window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('scroll', onFooterScroll, { passive: true })
  window.addEventListener('scroll', onNameScroll, { passive: true })
  media.addEventListener('change', updateFooter)
  updateFooter()   // 直接開啟停在頁面底部的網址（例如上一頁回來）時，Footer 要立刻顯示
  // 依捲動方向對齊停靠點；啟用條件（COLLAPSE_QUERY）由 homeSnap 自己在每次處理時檢查，視窗縮放後會自動停用或恢復
  stopHomeSnap = startHomeSnap()

  // 宋體依用到的字分批下載，每批載入完都會觸發；已經載入完的（從別頁回到首頁）由 ready 補一次
  document.fonts?.addEventListener('loadingdone', onFontsLoaded)
  document.fonts?.ready.then(onFontsLoaded)
})

onBeforeUnmount(() => {
  document.documentElement.classList.remove('home-page')
  document.documentElement.style.removeProperty('--home-footer-height')
  media?.removeEventListener('change', measure)
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('scroll', onFooterScroll)
  window.removeEventListener('scroll', onNameScroll)
  cancelAnimationFrame(nameFrame)
  media?.removeEventListener('change', updateFooter)
  cancelAnimationFrame(footerFrame)
  document.querySelector('.footer')?.classList.remove('is-risen')   // 離開首頁：Footer 回到一般樣式
  observer?.disconnect()
  cancelAnimationFrame(frame)
  stopHomeSnap?.()
  document.fonts?.removeEventListener('loadingdone', onFontsLoaded)
})
</script>

<template>
  <!-- 舞台：包住 Hero 與完整介紹，電腦版在這裡做收合效果 -->
  <div ref="stage" class="home-stage">
    <HomeHero />
    <HomeProfile />
  </div>
  <HomeHonors />
  <HomeGuide />
</template>

<style scoped>
/* 註冊 --progress 為數字，CSS 動畫才能在 0～1 之間平滑變化（未註冊的變數只能跳換） */
@property --progress {
  syntax: '<number>';
  inherits: true;
  initial-value: 0;
}

@keyframes stage-progress {
  from { --progress: 0; }
  to { --progress: 1; }
}

/* 收合效果：只在電腦版、且使用者沒有開啟「減少動態效果」時啟用（條件同 utils/homeCollapse.js） */
@media (min-width: 961px) and (min-height: 640px) and (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: view()) {
    .home-stage {
      /* 以舞台本身在畫面中的位置作為時間軸；上方扣掉導覽列高度 */
      view-timeline: --stage block;
      view-timeline-inset: var(--nav-height) 0px;
      /* 從舞台頂端碰到導覽列下緣開始，捲動固定距離（畫面高度扣掉導覽列的 2/3）就收合完成
         不能用整個舞台的高度：完整介紹很長，越長動畫就越慢 */
      animation: stage-progress linear both;
      animation-timeline: --stage;
      animation-range: contain 0% contain calc((100vh - var(--nav-height)) * 2 / 3);
    }
  }
}
</style>
