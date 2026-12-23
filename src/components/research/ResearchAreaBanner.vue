<script setup>
// 研究成果頁清單上方的「研究領域介紹」橫幅：圖示、領域名稱、一句介紹、計畫與著作筆數、近期成果
// 顯示哪些領域跟著左欄「本室研究領域」的勾選：
//   沒勾：全部領域輪播；勾一個：固定在那個領域；勾多個：只在勾選的領域之間輪播
// 輪播每 INTERVAL 毫秒換一則；滑鼠移上去、鍵盤焦點在橫幅裡、按了「暫停」時停住，
// 開啟「減少動態效果」時不自動輪播（用圓點手動切換）
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ResearchIcon from '../ResearchIcon.vue'
import { getAreaSummary, getResearchAreas, paperLink, pick } from '../../utils/content.js'

const props = defineProps({
  selected: { type: Array, required: true },   // 左欄勾選的研究領域 id
})
const emit = defineEmits(['only'])             // 「只看這個領域」：請 ResearchView 改成只勾這一個

const { t, locale } = useI18n()

const INTERVAL = 6000

// 資料只在建置時決定：每個領域的筆數與近期成果先算好
const AREAS = getResearchAreas().map((area) => ({ area, summary: getAreaSummary(area.id) }))
const slides = computed(() => (props.selected.length ? AREAS.filter((item) => props.selected.includes(item.area.id)) : AREAS))

const index = ref(0)
const paused = ref(false)     // 使用者按了「暫停」
const holding = ref(false)    // 滑鼠或鍵盤焦點在橫幅上
const reduceMotion = ref(false)
const elapsed = ref(0)        // 目前這一則已經顯示多久（毫秒），進度條用

const rotating = computed(() => slides.value.length > 1)
const running = computed(() => rotating.value && !paused.value && !holding.value && !reduceMotion.value)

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
function onMotionChange() { reduceMotion.value = media.matches }
onMounted(() => {
  media = window.matchMedia('(prefers-reduced-motion: reduce)')
  onMotionChange()
  media.addEventListener('change', onMotionChange)
  frame = requestAnimationFrame(tick)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  media?.removeEventListener('change', onMotionChange)
})

// 焦點離開整個橫幅（不是在橫幅裡的按鈕之間移動）才恢復輪播
function onFocusOut(event) {
  if (!event.currentTarget.contains(event.relatedTarget)) holding.value = false
}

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
    @mouseenter="holding = true"
    @mouseleave="holding = false"
    @focusin="holding = true"
    @focusout="onFocusOut"
  >
    <div class="banner-top">
      <span class="banner-mode">{{ modeLabel }}</span>
      <span v-if="rotating" class="banner-pos">{{ index + 1 }} / {{ slides.length }}</span>
    </div>

    <!-- 每一則疊在同一格（grid-area 相同），高度取最高的那則，換的時候版面不會跳 -->
    <div class="slides">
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
            <b>{{ item.summary.projects }}</b> {{ t('areas.projects', item.summary.projects) }}
            <span aria-hidden="true">·</span>
            <b>{{ item.summary.publications }}</b> {{ t('areas.publications', item.summary.publications) }}
          </p>
          <div class="recent">
            <p class="recent-heading">{{ t('areas.recent') }}</p>
            <ul v-if="item.summary.recent.length" class="recent-list">
              <li v-for="entry in item.summary.recent" :key="`${entry.type}-${entry.row.id}`">
                <span class="recent-year">{{ entry.year || '' }}</span>
                <span class="recent-kind">{{ t(`areas.kind.${entry.type}`) }}</span>
                <RouterLink
                  v-if="entry.type === 'project'"
                  :to="{ name: 'project-detail', params: { id: entry.row.id } }"
                  :tabindex="i === index ? null : -1"
                >{{ pick(entry.row, 'title', locale) }}</RouterLink>
                <a
                  v-else-if="paperLink(entry.row)"
                  :href="paperLink(entry.row)"
                  target="_blank"
                  rel="noopener"
                  :tabindex="i === index ? null : -1"
                >{{ entry.row.title }}</a>
                <span v-else>{{ entry.row.title }}</span>
              </li>
            </ul>
            <p v-else class="recent-none">{{ t('areas.none') }}</p>
          </div>
          <!-- 已經只勾這一個領域時不用再顯示 -->
          <p v-if="!(selected.length === 1)" class="slide-only">
            <button type="button" class="link-button" :tabindex="i === index ? null : -1" @click="emit('only', item.area.id)">
              {{ t('areas.only') }} →
            </button>
          </p>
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
.slide-stats b { font-family: var(--font-display); font-size: 1.05rem; font-weight: 400; color: var(--color-navy); }

.recent { margin-top: 12px; }
.recent-heading { font-size: 0.75rem; font-weight: 600; letter-spacing: 0.1em; color: var(--color-blue); }
.recent-list { margin-top: 4px; padding: 0; list-style: none; }
.recent-list li { display: flex; gap: 10px; padding: 3px 0; font-size: 0.92rem; }
.recent-year { flex: none; width: 3.2em; color: var(--color-text-muted); font-variant-numeric: tabular-nums; }
.recent-kind {
  flex: none;
  align-self: flex-start;
  margin-top: 3px;
  padding: 0 6px;
  font-size: 0.72rem;
  font-weight: 600;
  line-height: 1.5;
  color: var(--color-text-muted);
  border: 1px solid var(--color-rule);
  border-radius: 3px;
}
.recent-list a { min-width: 0; overflow-wrap: anywhere; }
.recent-none { margin-top: 4px; font-size: 0.85rem; color: var(--color-text-muted); }

.slide-only { margin-top: 10px; font-size: 0.88rem; }
.link-button { padding: 0; font: inherit; color: var(--color-blue); text-decoration: underline; background: none; border: 0; cursor: pointer; }
.link-button:hover { color: var(--color-navy); }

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
@media (max-width: 720px) {
  .slide { grid-template-columns: minmax(0, 1fr); gap: 10px; padding: 8px 16px 16px; }
  .slide .slide-icon { width: 30px; height: 30px; }
  .banner-top { padding: 12px 16px 0; }
  .banner-controls { padding: 0 16px 12px; }
}
</style>
