<script setup>
// 網站導覽：選身分 → 一站一站換頁，每站一兩句說明，「上一站」「結束」「下一站」與「第 N 站，共 M 站」
// 導覽進行到哪裡存在 askState.tour（{ who, index, paused }），關掉面板再打開、換頁都還在
// 帶路的水豚（AskWalker）看 askState.tour.index 自己走過去；這個元件只管文字、按鈕與換頁
//
// 不會把人拉回去：只有按這裡的按鈕才換頁；訪客自己點到別頁、按瀏覽器的上一頁，導覽都停在原本那一站
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import CopyButton from '../CopyButton.vue'
import MapButton from '../MapButton.vue'
import { TOUR_WHO } from '../../../shared/askTours.js'
import { goToStop, siteTourStops, startTour } from '../../utils/askTours.js'
import { askState } from '../../utils/askState.js'
import { getSetting } from '../../utils/content.js'

const props = defineProps({
  collapsed: { type: Boolean, default: false },   // 720px 以下換站時縮成一小條（由 AskPanel 決定）
})
// start：開始導覽；moved：換到另一站；expand：按了縮起來的那一條；cancel：選身分時按「取消」
const emit = defineEmits(['start', 'moved', 'expand', 'cancel'])
const { t, locale } = useI18n()
const router = useRouter()

const tour = computed(() => askState.tour)
const stops = computed(() => (tour.value ? siteTourStops(tour.value.who) : []))
const stop = computed(() => stops.value[tour.value?.index] ?? null)
const isLast = computed(() => tour.value && tour.value.index === stops.value.length - 1)

const email = computed(() => getSetting('email', locale.value))
const address = computed(() => getSetting('address', locale.value))
const mapUrl = computed(() => getSetting('map_url', locale.value))

// 換站後焦點移到這一站的說明，螢幕閱讀器會念出來；縮成一小條時移到那一條
const heading = ref(null)
const strip = ref(null)
function focusStop() {
  nextTick(() => (props.collapsed ? strip.value : heading.value)?.focus())
}

function goTo(index) {
  askState.tour.index = index
  askState.tour.paused = false
  goToStop(router, stops.value[index])
  emit('moved')
  focusStop()
}

function start(who) {
  startTour(router, who)
  emit('start')
  emit('moved')
  focusStop()
}

// 結束或最後一站的「完成」：清掉導覽，水豚會自己走回圓圈後面（AskWalker 看到 index 變成 -1）
function finish() {
  askState.tour = null
}

function next() {
  if (isLast.value) finish()
  else goTo(tour.value.index + 1)
}

function expand() {
  emit('expand')
  nextTick(() => heading.value?.focus())
}
</script>

<template>
  <!-- 選身分 -->
  <div v-if="!tour" class="ask-tour">
    <p class="ask-tour-lead">{{ t('ask.tour.who') }}</p>
    <ul class="ask-tour-who">
      <li v-for="who in TOUR_WHO" :key="who">
        <button type="button" class="ask-tour-button" @click="start(who)">{{ t(`ask.tour.whoOptions.${who}`) }}</button>
      </li>
    </ul>
    <button type="button" class="ask-tour-cancel" @click="emit('cancel')">{{ t('ask.tour.cancel') }}</button>
  </div>

  <!-- 720px 以下換站時：縮成一小條（第幾站＋這一站的名稱），點了展開 -->
  <button v-else-if="collapsed && stop" ref="strip" type="button" class="ask-tour-strip" :aria-expanded="false" @click="expand">
    <span class="ask-tour-count">{{ t('ask.tour.count', { n: tour.index + 1, total: stops.length }) }}</span>
    <span class="ask-tour-strip-title">{{ t(`${stop.textKey}.title`) }}</span>
    <span class="ask-tour-strip-hint">{{ t('ask.tour.expand') }}</span>
  </button>

  <!-- 這一站的說明與按鈕 -->
  <div v-else-if="stop" class="ask-tour">
    <p class="ask-tour-count">{{ t('ask.tour.count', { n: tour.index + 1, total: stops.length }) }}</p>
    <!-- tabindex="-1"：換站後程式把焦點移到這裡，但按 Tab 不會停在這裡 -->
    <h2 ref="heading" class="ask-tour-title" tabindex="-1">{{ t(`${stop.textKey}.title`) }}</h2>
    <p class="ask-tour-text">{{ t(`${stop.textKey}.text`) }}</p>
    <!-- 聯絡方式這一站不換頁，在這裡顯示 Email 與地址 -->
    <template v-if="stop.id === 'contact'">
      <p v-if="email" class="ask-tour-contact">
        <span class="ask-tour-selectable">{{ email }}</span>
        <CopyButton :text="email" />
      </p>
      <p v-if="address" class="ask-tour-contact">
        <span>{{ address }}</span>
        <MapButton v-if="mapUrl" :href="mapUrl" />
      </p>
    </template>
    <div class="ask-tour-nav">
      <button type="button" class="ask-tour-button" :disabled="tour.index === 0" @click="goTo(tour.index - 1)">{{ t('ask.tour.prev') }}</button>
      <button type="button" class="ask-tour-button" @click="finish">{{ t('ask.tour.stop') }}</button>
      <button type="button" class="ask-tour-button ask-tour-next" @click="next">{{ isLast ? t('ask.tour.done') : t('ask.tour.next') }}</button>
    </div>
  </div>
</template>

<style scoped>
.ask-tour p { margin: 0; }
.ask-tour .ask-tour-lead { margin-bottom: 8px; color: var(--color-navy); }
.ask-tour-who { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }

/* 按鈕：同面板的問題按鈕（細框、小圓角），文字放不下時換行 */
.ask-tour-button {
  width: 100%;
  padding: 8px 12px;
  font: inherit;
  font-size: 0.92rem;
  line-height: 1.5;
  text-align: left;
  color: var(--color-navy);
  background: var(--color-bg);
  border: 1px solid var(--color-rule);
  border-radius: 4px;
  cursor: pointer;
}
.ask-tour-button:hover:not(:disabled) { background: var(--color-blue-soft); }
.ask-tour-button:disabled { opacity: 0.4; cursor: default; }
.ask-tour-cancel {
  margin-top: 8px;
  padding: 0;
  font: inherit;
  font-size: 0.85rem;
  color: var(--color-text-muted);
  text-decoration: underline;
  text-underline-offset: 3px;
  background: none;
  border: 0;
  cursor: pointer;
}

.ask-tour-count { font-size: 0.8rem; color: var(--color-text-muted); }
.ask-tour-title { margin: 2px 0 4px; font-family: var(--font-sans); font-size: 1rem; font-weight: 600; color: var(--color-navy); }
.ask-tour-title:focus { outline: none; }
.ask-tour-title:focus-visible { outline: 2px solid var(--color-blue); outline-offset: 2px; }
/* 說明最少留兩行高：換站時說明長短不同，按鈕才不會上下跳 */
.ask-tour-text { min-height: 3.4em; line-height: 1.7; }
.ask-tour .ask-tour-contact { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 4px; margin-top: 4px; color: var(--color-navy); }
.ask-tour-selectable { user-select: all; overflow-wrap: anywhere; }

/* 上一站｜結束｜下一站：兩邊等寬，中間依文字 */
.ask-tour-nav { display: grid; grid-template-columns: 1fr auto 1fr; gap: 8px; margin-top: 12px; }
.ask-tour-nav .ask-tour-button { text-align: center; }
.ask-tour-nav .ask-tour-next { color: var(--color-on-navy); background: var(--color-navy); border-color: var(--color-navy); }
.ask-tour-nav .ask-tour-next:hover:not(:disabled) { background: var(--color-blue); }

/* 縮起來的那一條 */
.ask-tour-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
  width: 100%;
  padding: 8px 12px;
  font: inherit;
  text-align: left;
  color: var(--color-navy);
  background: var(--color-bg-soft);
  border: 1px solid var(--color-rule);
  border-radius: 4px;
  cursor: pointer;
}
.ask-tour-strip-title { font-weight: 600; }
.ask-tour-strip-hint { margin-left: auto; font-size: 0.8rem; color: var(--color-blue); }
</style>
