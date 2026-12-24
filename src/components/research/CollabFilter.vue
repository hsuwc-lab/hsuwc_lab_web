<script setup>
// 研究成果頁左欄：「本室研究領域」（research 分頁）與「跨領域合作」（collab_fields 分頁）兩組核取方塊
// 電腦版固定顯示在清單左邊；860px 以下收成清單上方的按鈕，按下才展開
// 勾選狀態寫在網址上（?area=、?fields=），由 ResearchView 管理，這裡只負責顯示與通知
// 選項太多的組（有 limit 的，目前是「跨領域合作」）只列前 limit 個，其餘從「依學群查看全部」的浮動框勾選，
// 勾好的接在清單最後（已勾選的一律顯示，從分享連結進來的人才看得到自己勾了什麼）
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { groupCollabOptions } from '../../utils/content.js'

const props = defineProps({
  // [{ key: 'own' | 'cross', options: [{ id, label, count }], selected: [id…], limit? }]，沒有選項的組不要傳
  // limit：清單只列前幾個（options 已經依重要性排好），其餘放進依學群分欄的浮動框；目前只有 cross 有
  groups: { type: Array, required: true },
  none: { type: Boolean, default: false },        // 是否選了「我的領域不在這裡」
  showNotListed: { type: Boolean, default: false }, // settings collab_open_text 有內容時才顯示「我的領域不在這裡」
})
// toggle(組別 key, 選項 id)
const emit = defineEmits(['toggle', 'toggle-none', 'clear'])

const { t } = useI18n()

const selectedCount = computed(() => props.groups.reduce((sum, group) => sum + group.selected.length, 0) + (props.none ? 1 : 0))

// 清單上要列哪些：沒有 limit 就全部；有 limit 就是前 limit 個＋排在後面但已勾選的（extra，接在最後）
function visibleOptions(group) {
  if (!hasMore(group)) return group.options.map((option) => ({ ...option, extra: false }))
  const top = group.options.slice(0, group.limit).map((option) => ({ ...option, extra: false }))
  const extra = group.options.slice(group.limit).filter((option) => group.selected.includes(option.id)).map((option) => ({ ...option, extra: true }))
  return [...top, ...extra]
}
function hasMore(group) {
  return Boolean(group.limit) && group.options.length > group.limit
}

// ===== 依學群查看全部：浮動白框 =====
// 不是 modal：開著時左欄與清單仍看得到，勾選後清單馬上更新；Esc、點框外面、按「完成」或「×」關閉
const popGroup = ref('')        // 目前打開的是哪一組的浮動框（'' 是沒打開）
let popEl = null                // 浮動框的元素（在 v-for 裡，用函式 ref 接住）
const moreButtons = {}          // 每一組的「依學群查看全部」按鈕，關閉時把焦點還回去
const popClusters = computed(() => {
  const group = props.groups.find((item) => item.key === popGroup.value)
  return group ? groupCollabOptions(group.options) : []
})

function openPop(key) {
  popGroup.value = key
  nextTick(() => popEl?.focus())   // 焦點移進框裡，鍵盤使用者可以直接 Tab 到選項
}
function closePop({ restoreFocus = true } = {}) {
  const key = popGroup.value
  if (!key) return
  popGroup.value = ''
  if (restoreFocus) moreButtons[key]?.focus()
}
function onKeydown(event) {
  if (event.key === 'Escape') closePop()
}
// 點框外面就關；點「依學群查看全部」本身交給按鈕自己的 click 處理（否則會關了又馬上打開）
function onPointerDown(event) {
  if (popEl?.contains(event.target)) return
  if (Object.values(moreButtons).some((button) => button?.contains(event.target))) return
  closePop({ restoreFocus: false })
}
// 只在框打開時監聽，關掉就移除
watch(popGroup, (key) => {
  if (key) {
    document.addEventListener('keydown', onKeydown)
    document.addEventListener('pointerdown', onPointerDown)
  } else {
    document.removeEventListener('keydown', onKeydown)
    document.removeEventListener('pointerdown', onPointerDown)
  }
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown)
  document.removeEventListener('pointerdown', onPointerDown)
})

// 860px 以下的展開／收起；電腦版的 CSS 不看這個值，左欄一律顯示
const open = ref(false)
const toggleButton = ref(null)
// 「完成」：收起面板，焦點回到展開按鈕（面板收起後裡面的元素消失，焦點不能留在那裡）
function done() {
  open.value = false
  toggleButton.value?.focus()
}
</script>

<template>
  <aside class="collab-filter" :aria-label="t('collab.label')">
    <button
      ref="toggleButton"
      type="button"
      class="collab-toggle"
      aria-controls="collab-panel"
      :aria-expanded="open ? 'true' : 'false'"
      @click="open = !open"
    >
      {{ t('collab.toggle', { n: selectedCount }) }}
      <span class="toggle-mark" aria-hidden="true">{{ open ? '−' : '+' }}</span>
    </button>

    <div id="collab-panel" class="collab-panel" :class="{ 'is-open': open }">
      <fieldset v-for="group in groups" :key="group.key" class="collab-group">
        <!-- 「跨領域合作」的小標題和清單裡的合作主題標籤同樣式（CollabTags.vue），一看就知道對應哪一種標籤 -->
        <legend class="collab-legend" :class="`collab-legend-${group.key}`">{{ t(`collab.${group.key}`) }}</legend>
        <ul class="collab-options">
          <li v-for="option in visibleOptions(group)" :key="option.id">
            <!-- extra：排在前 limit 個以外、從浮動框勾的，左邊一條淡色線提示 -->
            <label class="collab-option" :class="{ 'is-extra': option.extra }">
              <input type="checkbox" :checked="group.selected.includes(option.id)" @change="emit('toggle', group.key, option.id)" />
              <span class="option-name">{{ option.label }}</span>
              <span class="option-count">{{ option.count }}</span>
            </label>
          </li>
        </ul>

        <template v-if="hasMore(group)">
          <button
            :ref="(el) => { moreButtons[group.key] = el }"
            type="button"
            class="collab-more"
            aria-haspopup="dialog"
            :aria-expanded="popGroup === group.key ? 'true' : 'false'"
            :aria-controls="`collab-pop-${group.key}`"
            @click="popGroup === group.key ? closePop() : openPop(group.key)"
          >
            {{ t('collab.more', { n: group.options.length }) }} <span aria-hidden="true">▸</span>
          </button>

          <!-- 浮動白框：學群一欄一欄排（依組內標記數，「其他」最後），直接勾選 -->
          <div
            v-if="popGroup === group.key"
            :id="`collab-pop-${group.key}`"
            :ref="(el) => { popEl = el }"
            class="collab-pop"
            role="dialog"
            :aria-labelledby="`collab-pop-title-${group.key}`"
            tabindex="-1"
          >
            <div class="pop-head">
              <h3 :id="`collab-pop-title-${group.key}`" class="pop-title">{{ t('collab.popTitle') }}</h3>
              <p class="pop-hint">{{ t('collab.popHint') }}</p>
              <button type="button" class="pop-close" :aria-label="t('share.close')" @click="closePop()">×</button>
            </div>
            <div class="pop-cols">
              <div v-for="cluster in popClusters" :key="cluster.cluster" class="pop-col">
                <p class="pop-col-name">{{ t(`collab.clusters.${cluster.cluster}`) }}</p>
                <ul class="pop-options">
                  <li v-for="option in cluster.options" :key="option.id">
                    <label class="collab-option">
                      <input type="checkbox" :checked="group.selected.includes(option.id)" @change="emit('toggle', group.key, option.id)" />
                      <span class="option-name">{{ option.label }}</span>
                      <span class="option-count">{{ option.count }}</span>
                    </label>
                  </li>
                </ul>
              </div>
            </div>
            <div class="pop-foot">
              <button v-if="selectedCount" type="button" class="collab-clear" @click="emit('clear')">{{ t('collab.clear') }}</button>
              <button type="button" class="btn btn-primary" @click="closePop()">{{ t('collab.done') }}</button>
            </div>
          </div>
        </template>
      </fieldset>

      <label v-if="showNotListed" class="collab-option not-listed">
        <input type="checkbox" :checked="none" @change="emit('toggle-none')" />
        <span class="option-name">{{ t('collab.notListed') }}</span>
      </label>

      <div class="collab-actions">
        <button v-if="selectedCount" type="button" class="collab-clear" @click="emit('clear')">{{ t('collab.clear') }}</button>
        <button type="button" class="btn btn-primary collab-done" @click="done">{{ t('collab.done') }}</button>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.collab-filter { font-size: 0.9rem; }

.collab-group { position: relative; margin: 0 0 24px; padding: 0; border: 0; min-width: 0; }   /* relative：浮動框以這一組定位 */
.collab-legend {
  margin-bottom: 10px;
  padding: 1px 10px;
  font-size: 0.78rem;
  font-weight: 600;
  border: 1px solid transparent;
  border-radius: 3px;
}
/* 本室研究領域：淺藍底（和領域介紹橫幅同色系）；跨領域合作：細框，和 CollabTags.vue 的 .collab-tag 一致，改一邊要一起改 */
.collab-legend-own { color: var(--color-blue); background: var(--color-blue-soft); }
.collab-legend-cross { color: var(--color-navy); background: transparent; border-color: var(--color-rule); }

.collab-options { margin: 0; padding: 0; list-style: none; border-top: 1px solid var(--color-rule); }
.collab-options li { border-bottom: 1px solid var(--color-rule); }
.collab-option { display: flex; align-items: flex-start; gap: 8px; padding: 7px 0; cursor: pointer; }
.collab-option input { flex: none; margin: 0.3em 0 0; accent-color: var(--color-navy); }
.option-name { flex: 1; min-width: 0; overflow-wrap: anywhere; }   /* 名稱過長時換行，不截斷 */
.option-count { flex: none; color: var(--color-text-muted); font-variant-numeric: tabular-nums; }
.collab-option:hover .option-name { color: var(--color-navy); text-decoration: underline; }

.not-listed { margin-top: -8px; color: var(--color-text-muted); }

/* 從浮動框勾的（排在前 limit 個以外）：左邊一條淡色線 */
.collab-option.is-extra { padding-left: 6px; box-shadow: inset 2px 0 0 var(--color-blue-soft); }

/* 「依學群查看全部」 */
.collab-more {
  margin-top: 10px;
  padding: 0;
  font: inherit;
  font-size: 0.85rem;
  color: var(--color-blue);
  text-decoration: underline;
  text-underline-offset: 3px;
  background: none;
  border: 0;
  cursor: pointer;
}
.collab-more:hover { color: var(--color-navy); }

/* 浮動白框：電腦版浮在左欄右側、蓋在清單上，頂端對齊這一組的小標題
   寬度最多 760px，也不超出畫面（左欄寬 220px＋左右留白約 80px）；太高時框內捲動 */
.collab-pop {
  position: absolute;
  z-index: 20;
  top: 0;
  left: calc(100% + 24px);
  width: min(760px, calc(100vw - 300px));
  max-height: calc(100vh - var(--nav-height) - 48px);
  overflow-y: auto;
  padding: 20px 24px 16px;
  background: var(--color-bg);
  border: 1px solid var(--color-rule);
  border-top: 3px solid var(--color-navy);
  border-radius: var(--radius);
  box-shadow: 0 8px 24px rgb(30 53 80 / 0.12);   /* 只有一層淡陰影，讓框看起來浮在清單上 */
}
.collab-pop:focus { outline: none; }
.pop-head { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 12px; margin-bottom: 16px; }
.pop-title { font-family: var(--font-sans); font-size: 1rem; font-weight: 600; color: var(--color-navy); }
.pop-hint { flex: 1; min-width: 12em; font-size: 0.8rem; color: var(--color-text-muted); }
.pop-close {
  align-self: center;
  width: 28px;
  height: 28px;
  font-size: 1rem;
  line-height: 1;
  color: var(--color-navy);
  background: var(--color-bg);
  border: 1px solid var(--color-rule);
  border-radius: 50%;
  cursor: pointer;
}
.pop-close:hover { background: var(--color-blue-soft); }
/* 學群一欄一欄排，每欄約 150px，放不下就往下一列接；同一個學群不會被拆成兩半 */
.pop-cols { columns: 150px; column-gap: 28px; }
.pop-col { break-inside: avoid; margin-bottom: 18px; }
.pop-col-name { margin-bottom: 4px; padding-bottom: 4px; font-size: 0.8rem; font-weight: 600; letter-spacing: 0.04em; color: var(--color-blue); border-bottom: 2px solid var(--color-navy); }
.pop-options { margin: 0; padding: 0; list-style: none; }
.pop-options .collab-option { padding: 4px 0; font-size: 0.88rem; }
.pop-foot { display: flex; justify-content: flex-end; align-items: center; gap: 16px; padding-top: 12px; border-top: 1px solid var(--color-rule); }

.collab-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-top: 12px; }
.collab-clear {
  padding: 0;
  font: inherit;
  color: var(--color-blue);
  text-decoration: underline;
  background: none;
  border: 0;
  cursor: pointer;
}
.collab-clear:hover { color: var(--color-navy); }

/* 電腦版：不需要展開按鈕與「完成」，左欄跟著捲動停在導覽列下方 */
.collab-toggle, .collab-done { display: none; }
@media (min-width: 861px) {
  /* z-index：sticky 會自成一層，裡面浮動框的 z-index 只在左欄內有效；
     整個左欄要比清單高一層，浮動框才蓋得過清單裡有定位的元素（例如「符合任一／同時符合」切換）
     仍低於導覽列（NavBar 為 50） */
  .collab-filter { position: sticky; top: calc(var(--nav-height) + 24px); z-index: 10; }
}

/* 860px 以下：收成按鈕，預設收起；展開後每組排兩欄 */
@media (max-width: 860px) {
  .collab-toggle {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 10px 14px;
    font: inherit;
    color: var(--color-navy);
    text-align: left;
    background: var(--color-bg);
    border: 1px solid var(--color-navy);
    border-radius: var(--radius);
    cursor: pointer;
  }
  .toggle-mark { font-size: 1.1rem; line-height: 1; }
  .collab-panel { display: none; padding: 20px 0 4px; }
  .collab-panel.is-open { display: block; }
  .collab-options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 20px; }
  .collab-done { display: inline-flex; margin-left: auto; }
  /* 浮動框改成接在按鈕下方、佔滿篩選面板的寬度，學群排兩欄 */
  .collab-pop { position: static; width: auto; max-height: none; margin-top: 12px; padding: 16px; box-shadow: none; }
  .pop-cols { columns: 2; column-gap: 20px; }
}
</style>
