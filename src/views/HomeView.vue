<script setup>
import HomeHero from '../components/home/HomeHero.vue'
import HomeProfile from '../components/home/HomeProfile.vue'
import HomeResearch from '../components/home/HomeResearch.vue'
import HomeHonors from '../components/home/HomeHonors.vue'
import HomeTeam from '../components/home/HomeTeam.vue'
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { COLLAPSE_QUERY, collapseDistance } from '../utils/homeCollapse.js'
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
  // Footer 高度：⑤ 訪客導覽＋研究團隊和 Footer 合為一頁，⑤ 的高度是一個畫面扣掉它（HomeTeam.vue）
  const footer = document.querySelector('.footer')
  if (footer) document.documentElement.style.setProperty('--home-footer-height', `${footer.offsetHeight}px`)
  // ⑤ 的高度會跟著改變、Footer 的位置也跟著變，要重新判斷要不要浮上來
  // （按上一頁回到頁面底部時，捲動位置在這之前就還原了，之後不會再有捲動事件）
  onFooterScroll()

  const el = stage.value
  if (!el) return
  if (!media.matches) {
    el.style.removeProperty('--head-shift')
    return
  }
  const hero = el.querySelector('.hero')
  const head = el.querySelector('.hero-head')
  const stickyTop = parseFloat(getComputedStyle(hero).top) || 0

  // 姓名與職稱要移動多少：收合後的中心點落在上方 1/3 的正中央（Hero 頂端往下 1/6 個畫面）
  // 標語、職稱的行數不固定，Hero 內容又是上下置中，姓名的起始位置只能實際量；offsetTop 不受 transform 影響，量到的是收合前的位置
  let headTop = 0
  for (let node = head; node && node !== hero; node = node.offsetParent) headTop += node.offsetTop
  const headCenter = headTop + head.offsetHeight / 2
  const viewHeight = window.innerHeight - stickyTop
  el.style.setProperty('--head-shift', `${(viewHeight / 6 - headCenter).toFixed(1)}px`)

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

onMounted(() => {
  document.documentElement.classList.add('home-page')

  media = window.matchMedia(COLLAPSE_QUERY)
  media.addEventListener('change', measure)
  // 視窗大小、語言切換造成高度改變時，重新量測；Hero 內容上下置中，右欄（姓名、標語、簡介）高度改變、
  // 字體載入後換字也會改變姓名的起始位置
  observer = new ResizeObserver(measure)
  observer.observe(stage.value)
  observer.observe(stage.value.querySelector('.hero-intro'))
  const footer = document.querySelector('.footer')
  if (footer) observer.observe(footer)

  if (needsFallback) window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('scroll', onFooterScroll, { passive: true })
  media.addEventListener('change', updateFooter)
  updateFooter()   // 直接開啟停在頁面底部的網址（例如上一頁回來）時，Footer 要立刻顯示
  // 依捲動方向對齊停靠點；啟用條件（COLLAPSE_QUERY）由 homeSnap 自己在每次處理時檢查，視窗縮放後會自動停用或恢復
  stopHomeSnap = startHomeSnap()
})

onBeforeUnmount(() => {
  document.documentElement.classList.remove('home-page')
  document.documentElement.style.removeProperty('--home-footer-height')
  media?.removeEventListener('change', measure)
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('scroll', onFooterScroll)
  media?.removeEventListener('change', updateFooter)
  cancelAnimationFrame(footerFrame)
  document.querySelector('.footer')?.classList.remove('is-risen')   // 離開首頁：Footer 回到一般樣式
  observer?.disconnect()
  cancelAnimationFrame(frame)
  stopHomeSnap?.()
})
</script>

<template>
  <!-- 舞台：包住 Hero 與完整介紹，電腦版在這裡做收合效果 -->
  <div ref="stage" class="home-stage">
    <HomeHero />
    <HomeProfile />
  </div>
  <HomeResearch />
  <HomeHonors />
  <HomeTeam />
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
