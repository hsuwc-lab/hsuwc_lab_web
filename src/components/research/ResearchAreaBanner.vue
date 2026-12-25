<script setup>
// 研究成果頁清單上方的「研究領域介紹」橫幅：圖示、領域名稱、一句介紹、計畫與著作筆數、近期成果
// 近期成果跟著分頁：研究計畫分頁列近期計畫、研究著作分頁列近期著作
// 顯示哪些領域跟著左欄「本室研究領域」的勾選：
//   沒勾：全部領域輪播；勾一個：固定在那個領域；勾多個：只在勾選的領域之間輪播
// 輪播每 INTERVAL 毫秒換一則；滑鼠移上去、鍵盤焦點在橫幅裡、按了「暫停」時停住，
// 開啟「減少動態效果」時不自動輪播（用圓點手動切換）
// 觸控裝置：點圓點只切換並重新計時，之後繼續輪播；只有按「暫停」才會一直停住
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ResearchIcon from '../ResearchIcon.vue'
import { getAreaSummary, getResearchAreas, paperLink, pick } from '../../utils/content.js'

const props = defineProps({
  selected: { type: Array, required: true },   // 左欄勾選的研究領域 id
  tab: { type: String, required: true },       // 'projects' | 'pubs'：近期成果只列目前分頁的那一種
})

const { t, locale } = useI18n()

const INTERVAL = 6000

// 資料只在建置時決定：每個領域的筆數與近期成果先算好
const AREAS = computed(() => getResearchAreas().map((area) => ({ area, summary: getAreaSummary(area.id) })))
const slides = computed(() => (props.selected.length ? AREAS.value.filter((item) => props.selected.includes(item.area.id)) : AREAS.value))

const index = ref(0)
const paused = ref(false)     // 使用者按了「暫停」，直到再按「播放」
const hovering = ref(false)   // 滑鼠在橫幅上（只算能 hover 的裝置）
const focused = ref(false)    // 鍵盤焦點在橫幅裡
const reduceMotion = ref(false)
const elapsed = ref(0)        // 目前這一則已經顯示多久（毫秒），進度條用

const rotating = computed(() => slides.value.length > 1)
const running = computed(() => rotating.value && !paused.value && !hovering.value && !focused.value && !reduceMotion.value)

// 勾選改變時從第一則重新開始
watch(() => props.selected.join(','), () => {
  index.value = 0
  elapsed.value = 0
})

function go(i) {
  index.value = i
  elapsed.value = 0
}

// 用 requestAnimationFrame 計時：分頁切到背景時瀏覽器會自動停下來，不會在背景一直換
let frame = 0
let last = 0
function tick(now) {
  if (running.value && last) {
    elapsed.value += now - last
    if (elapsed.value >= INTERVAL) go((index.value + 1) % slides.value.length)
  }
  last = now
  frame = requestAnimationFrame(tick)
}

let media = null
let hoverMedia = null
function onMotionChange() { reduceMotion.value = media.matches }
onMounted(() => {
  media = window.matchMedia('(prefers-reduced-motion: reduce)')
  hoverMedia = window.matchMedia('(hover: hover)')
  onMotionChange()
  media.addEventListener('change', onMotionChange)
  frame = requestAnimationFrame(tick)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  media?.removeEventListener('change', onMotionChange)
})

// 滑鼠移入暫停：只在 (hover: hover) 的裝置、而且真的是滑鼠時才算。
// 手機點一下也會觸發 mouseenter，卻不會有 mouseleave，用 mouseenter 的話輪播會一直停住
function onPointerEnter(event) {
  if (hoverMedia?.matches && event.pointerType === 'mouse') hovering.value = true
}

// 鍵盤焦點暫停：只算 :focus-visible（鍵盤移進來的焦點）。
// 手指或滑鼠點圓點時按鈕也會拿到焦點，但不是 focus-visible，所以不會停住輪播
function onFocusIn(event) {
  let visible = true
  try { visible = event.target.matches(':focus-visible') } catch { /* 舊瀏覽器不認得 :focus-visible，當成鍵盤焦點 */ }
  focused.value = visible
}

// 焦點離開整個橫幅（不是在橫幅裡的按鈕之間移動）才恢復輪播
function onFocusOut(event) {
  if (!event.currentTarget.contains(event.relatedTarget)) focused.value = false
}

// 目前分頁的近期成果：計畫連到詳情頁，著作有 doi／url 才連外
const recentKey = computed(() => (props.tab === 'pubs' ? 'pubs' : 'projects'))

const modeLabel = computed(() => {
  const n = props.selected.length
  if (!n) return t('areas.all')
  return n === 1 ? t('areas.one') : t('areas.many', { n })
})
</script>

<template>
  <section
    v-if="slides.length"
    class="area-banner"
    :aria-label="t('areas.label')"
    @pointerenter="onPointerEnter"
    @pointerleave="hovering = false"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
  >
    <div class="banner-top">
      <span class="banner-mode">{{ modeLabel }}</span>
      <span v-if="rotating" class="banner-pos">{{ index + 1 }} / {{ slides.length }}</span>
    </div>

    <!-- 每一則疊在同一格（grid-area 相同），高度取最高的那則，換的時候版面不會跳 -->
    <div class="slides" data-edit="research">
      <div
        v-for="(item, i) in slides"
        :key="item.area.id"
        class="slide"
        :class="{ 'is-on': i === index }"
        role="group"
        :aria-label="`${i + 1} / ${slides.length}：${pick(item.area, 'title', locale)}`"
        :aria-hidden="i === index ? null : 'true'"
      >
        <ResearchIcon :name="item.area.icon" class="slide-icon" />
        <div class="slide-body">
          <h2 class="slide-title">{{ pick(item.area, 'title', locale) }}</h2>
          <p v-if="pick(item.area, 'desc', locale)" class="slide-desc">{{ pick(item.area, 'desc', locale) }}</p>
          <p class="slide-stats">
            <!-- 間隔點左右的空白交給 CSS（.stats-sep 的 margin）：模板換行處的空白會被 Vue 壓掉，兩邊才會一樣寬 -->
            <span><b>{{ item.summary.projects }}</b> {{ t('areas.projects', item.summary.projects) }}</span><span class="stats-sep" aria-hidden="true">·</span><span><b>{{ item.summary.publications }}</b> {{ t('areas.publications', item.summary.publications) }}</span>
          </p>
          <div class="recent">
            <p class="recent-heading">{{ t(`areas.recent.${recentKey}`) }}</p>
            <ul v-if="item.summary.recent[recentKey].length" class="recent-list">
              <li v-for="row in item.summary.recent[recentKey]" :key="row.id">
                <template v-if="recentKey === 'projects'">
                  <span class="recent-year">{{ String(row.start).slice(0, 4) }}</span>
                  <RouterLink
                    class="recent-title"
                    :title="pick(row, 'title', locale)"
                    :to="{ name: 'project-detail', params: { id: row.id } }"
                    :tabindex="i === index ? null : -1"
                  >{{ pick(row, 'title', locale) }}</RouterLink>
                </template>
                <template v-else>
                  <span class="recent-year">{{ row.year || '' }}</span>
                  <a
                    v-if="paperLink(row)"
                    class="recent-title"
                    :title="row.title"
                    :href="paperLink(row)"
                    target="_blank"
                    rel="noopener"
                    :tabindex="i === index ? null : -1"
                  >{{ row.title }}</a>
                  <span v-else class="recent-title" :title="row.title">{{ row.title }}</span>
                </template>
              </li>
            </ul>
            <p v-else class="recent-none">{{ t(`areas.none.${recentKey}`) }}</p>
          </div>
        </div>
      </div>
    </div>

    <div v-if="rotating" class="banner-controls">
      <div class="dots">
        <button
          v-for="(item, i) in slides"
          :key="item.area.id"
          type="button"
          class="dot"
          :aria-label="pick(item.area, 'title', locale)"
          :aria-current="i === index ? 'true' : null"
          @click="go(i)"
        ></button>
      </div>
      <div v-if="!reduceMotion" class="progress" aria-hidden="true">
        <i :style="{ width: `${Math.min(100, (elapsed / INTERVAL) * 100)}%` }"></i>
      </div>
      <button v-if="!reduceMotion" type="button" class="banner-btn" @click="paused = !paused">
        {{ paused ? t('areas.play') : t('areas.pause') }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.area-banner {
  margin-bottom: 28px;
  background: var(--color-bg-soft);
  border-left: 3px solid var(--color-blue);
  border-radius: 0 var(--radius) var(--radius) 0;
}
.banner-top {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 20px 0 24px;
  font-size: 0.78rem;
  color: var(--color-text-muted);
}
.banner-mode { font-weight: 600; letter-spacing: 0.08em; color: var(--color-blue); }
.banner-pos { font-variant-numeric: tabular-nums; }

.slides { display: grid; }
.slide {
  grid-area: 1 / 1;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 20px;
  padding: 10px 24px 18px;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.5s, visibility 0.5s;
}
.slide.is-on { opacity: 1; visibility: visible; }
.slide .slide-icon { width: 40px; height: 40px; }   /* 蓋過 ResearchIcon.vue 預設的大小 */
.slide-title { font-size: 1.4rem; }
.slide-desc { margin-top: 6px; }
.slide-stats { margin-top: 8px; font-size: 0.85rem; color: var(--color-text-muted); }
.stats-sep { margin: 0 0.5em; }
.slide-stats b { font-family: var(--font-display); font-size: 1.05rem; font-weight: 400; color: var(--color-navy); }

.recent { margin-top: 12px; }
.recent-heading { font-size: 0.75rem; font-weight: 600; letter-spacing: 0.1em; color: var(--color-blue); }
.recent-list { margin-top: 4px; padding: 0; list-style: none; }
/* 近期成果固定佔三行的高度：每筆只顯示一行，標題太長時截斷成「…」（滑鼠移上去看完整標題）；
   不滿三筆、或沒有成果時也留三行的空間，所以研究計畫與研究著作兩個分頁的橫幅一樣高、切換時不跳動 */
.recent-list, .recent-none { min-height: calc(3 * var(--recent-row)); }
.recent { --recent-row: calc(0.92rem * 1.6 + 6px); }
.recent-list li { display: flex; gap: 10px; padding: 3px 0; font-size: 0.92rem; line-height: 1.6; }
.recent-year { flex: none; width: 3.2em; color: var(--color-text-muted); font-variant-numeric: tabular-nums; }
.recent-title { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.recent-none { margin-top: 4px; font-size: 0.85rem; color: var(--color-text-muted); }


.banner-controls { display: flex; align-items: center; gap: 10px; padding: 0 24px 14px; }
.dots { display: flex; gap: 2px; }
/* 點擊範圍 24px，畫出來的圓點 8px */
.dot { display: grid; place-items: center; width: 24px; height: 24px; padding: 0; background: none; border: 0; cursor: pointer; }
.dot::before { content: ''; width: 8px; height: 8px; border: 1px solid var(--color-blue); border-radius: 50%; }
.dot[aria-current='true']::before { background: var(--color-blue); }
.progress { flex: 1; height: 2px; background: var(--color-rule); }
.progress i { display: block; height: 100%; background: var(--color-blue); }
.banner-btn {
  padding: 2px 10px;
  font: inherit;
  font-size: 0.8rem;
  color: var(--color-navy);
  background: var(--color-bg);
  border: 1px solid var(--color-rule);
  border-radius: var(--radius);
  cursor: pointer;
}
.banner-btn:hover { background: var(--color-blue-soft); }

@media (prefers-reduced-motion: reduce) {
  .slide { transition: none; }
}
/* 720px 以下：圖示和領域名稱排在同一行，介紹、筆數、近期成果在下方用整個寬度。
   .slide-body 設成 display: contents，裡面的元素直接排進 .slide 的格線，電腦版的 HTML 結構不用改 */
@media (max-width: 720px) {
  .area-banner { margin-bottom: 20px; }
  .banner-top { padding: 10px 16px 0; }
  .slide { grid-template-columns: 28px minmax(0, 1fr); column-gap: 10px; row-gap: 0; padding: 6px 16px 12px; }
  .slide-body { display: contents; }
  .slide .slide-icon { grid-column: 1; grid-row: 1; align-self: center; width: 28px; height: 28px; }
  /* 英文名稱過長時換行，不截斷 */
  .slide-title { grid-column: 2; grid-row: 1; align-self: center; font-size: 1.2rem; overflow-wrap: break-word; }
  .slide-desc, .slide-stats, .recent { grid-column: 1 / -1; }
  .slide-desc { margin-top: 8px; }
  .recent { margin-top: 10px; }
  .banner-controls { padding: 0 16px 10px; }
}
</style>
