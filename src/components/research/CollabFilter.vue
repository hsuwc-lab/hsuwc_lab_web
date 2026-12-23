<script setup>
// 研究成果頁左欄：依合作主題篩選
// 電腦版固定顯示在清單左邊；860px 以下收成清單上方的按鈕，按下才展開
// 勾選狀態寫在網址上，由 ResearchView 管理，這裡只負責顯示與通知
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { pick } from '../../utils/content.js'

const props = defineProps({
  groups: { type: Array, required: true },        // [{ key: 'same' | 'cross', options: [{ field, count }] }]，沒有選項的組不要傳
  selected: { type: Array, required: true },      // 勾選的主題 id
  none: { type: Boolean, default: false },        // 是否選了「我的領域不在這裡」
  showNotListed: { type: Boolean, default: false }, // settings collab_open_text 有內容時才顯示「我的領域不在這裡」
})
const emit = defineEmits(['toggle', 'toggle-none', 'clear'])

const { t, locale } = useI18n()

const selectedCount = computed(() => props.selected.length + (props.none ? 1 : 0))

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
        <legend class="collab-legend">
          <!-- 圖例方塊：和清單裡的標籤同色（CollabTags.vue） -->
          <span class="swatch" :class="`swatch-${group.key}`" aria-hidden="true"></span>
          {{ t(`collab.${group.key}`) }}
        </legend>
        <ul class="collab-options">
          <li v-for="option in group.options" :key="option.field.id">
            <label class="collab-option">
              <input type="checkbox" :checked="selected.includes(option.field.id)" @change="emit('toggle', option.field.id)" />
              <span class="option-name">{{ pick(option.field, 'name', locale) }}</span>
              <span class="option-count">{{ option.count }}</span>
            </label>
          </li>
        </ul>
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

.collab-group { margin: 0 0 24px; padding: 0; border: 0; min-width: 0; }
.collab-legend {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  padding: 0;
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--color-text-muted);
}
.swatch { width: 12px; height: 12px; border: 1px solid transparent; border-radius: 2px; }
.swatch-same { background: var(--color-blue-soft); border-color: var(--color-blue); }
.swatch-cross { background: transparent; border-color: var(--color-rule); }

.collab-options { margin: 0; padding: 0; list-style: none; border-top: 1px solid var(--color-rule); }
.collab-options li { border-bottom: 1px solid var(--color-rule); }
.collab-option { display: flex; align-items: flex-start; gap: 8px; padding: 7px 0; cursor: pointer; }
.collab-option input { flex: none; margin: 0.3em 0 0; accent-color: var(--color-navy); }
.option-name { flex: 1; min-width: 0; overflow-wrap: anywhere; }   /* 名稱過長時換行，不截斷 */
.option-count { flex: none; color: var(--color-text-muted); font-variant-numeric: tabular-nums; }
.collab-option:hover .option-name { color: var(--color-navy); text-decoration: underline; }

.not-listed { margin-top: -8px; color: var(--color-text-muted); }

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
  .collab-filter { position: sticky; top: calc(var(--nav-height) + 24px); }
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
}
</style>
