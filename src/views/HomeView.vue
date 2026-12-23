<script setup>
import HomeHero from '../components/home/HomeHero.vue'
import HomeProfile from '../components/home/HomeProfile.vue'
import HomeResearch from '../components/home/HomeResearch.vue'
import HomeHonors from '../components/home/HomeHonors.vue'
import HomeTeam from '../components/home/HomeTeam.vue'
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { COLLAPSE_QUERY, collapseDistance } from '../utils/homeCollapse.js'

// 收合進度超過這個值時，介紹、學術連結與照片改為不可點擊（和 HomeHero 淡出結束的時間點相同）
const HIDE_AT = 0.4

const stage = ref(null)

let media = null
let observer = null
let frame = 0
let start = 0      // 開始收合時的捲動位置（JS 備援用）
let distance = 1   // 從開始到收合完成要捲動的距離（JS 備援用）
// 瀏覽器支援 CSS scroll-driven animations 時，--progress 全部交給 CSS；不支援才用 JS 算
const needsFallback = !CSS.supports('animation-timeline: view()')

// 量測位置：只在尺寸改變時做，捲動時不讀版面，避免卡頓
function measure() {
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
  // 姓名下面的介紹、學術連結有幾行不固定，起始位置只能實際量；offsetTop 不受 transform 影響，量到的是收合前的位置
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

onMounted(() => {
  document.documentElement.classList.add('snap-page')

  media = window.matchMedia(COLLAPSE_QUERY)
  media.addEventListener('change', measure)
  // 視窗大小、語言切換造成高度改變時，重新量測；姓名區與下方介紹的高度改變也會影響移動距離
  observer = new ResizeObserver(measure)
  observer.observe(stage.value)
  stage.value.querySelectorAll('.hero-head, .hero-extra').forEach((node) => observer.observe(node))

  if (needsFallback) window.addEventListener('scroll', onScroll, { passive: true })
})

onBeforeUnmount(() => {
  document.documentElement.classList.remove('snap-page')
  media?.removeEventListener('change', measure)
  window.removeEventListener('scroll', onScroll)
  observer?.disconnect()
  cancelAnimationFrame(frame)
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

/* 對齊點：舞台頂端 = Hero 頂端（Hero 收合時是 sticky，不適合當對齊點，交給外層的舞台）
   和 base.css 的 .snap-full 一樣放在 1px 的標記上：舞台包含很長的完整介紹，整個舞台當對齊區塊會捲不過去 */
@media (min-width: 961px) and (min-height: 640px) {
  .home-stage { position: relative; }
  .home-stage::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    width: 1px;
    height: 1px;
    scroll-snap-align: start;
    pointer-events: none;
  }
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
