<script setup>
// 新增多筆的一張卡片：欄位由 records.js 產生、沿用單筆表單的輸入元件；中文與英文並排（不用切換分頁）
// 長欄位（摘要、詳細介紹、研究成果、照片、跨領域合作、參與成員、論文得獎）收在「更多欄位」，有內容或有錯誤時自動展開
// 複製來還沒改的格子：灰字、虛線框；由 DOI 帶入的格子：鎖住並標「DOI 帶入」（同單筆）
// 每張卡片可以收合，收起後只剩「第 N 筆、收合鍵、標題（消息、計畫、著作）或成員的中文姓名」
import { computed, ref } from 'vue'
import { RECORDS, fieldsOf } from '../records.js'
import { store } from '../store.js'
import { duplicateOf } from '../lib/doi.js'
import { blankValue as blank } from '../lib/batch.js'
import TextField from './fields/TextField.vue'
import ChoiceField from './fields/ChoiceField.vue'
import SelectField from './fields/SelectField.vue'
import DateField from './fields/DateField.vue'
import CheckField from './fields/CheckField.vue'
import MonthField from './fields/MonthField.vue'
import PillsField from './fields/PillsField.vue'
import PeopleField from './fields/PeopleField.vue'
import CollabField from './fields/CollabField.vue'
import UrlsField from './fields/UrlsField.vue'
import AwardsField from './fields/AwardsField.vue'
import NamesField from './fields/NamesField.vue'
import PhotoField from './fields/PhotoField.vue'
import DoiField from './fields/DoiField.vue'

const props = defineProps({
  tab: { type: String, required: true },
  entry: { type: Object, required: true },
  number: { type: Number, required: true },     // 第幾筆（從 1 起算）
  errors: { type: Object, default: () => ({}) }, // { 格子: 訊息 }
  failed: { type: Boolean, default: false },     // 會讓同步失敗的那一筆
  copied: { type: Array, default: () => [] },    // 複製來還沒改的格子 [{ key, label }]
  warnings: { type: Array, default: () => [] },  // 同一批裡同名、相同 DOI 的提醒
  only: { type: Boolean, default: false },       // 只剩這一張時不顯示「移除」
  own: { type: Array, default: () => [] },       // 這張卡片自己送出過的著作 id（不算重複）
  full: { type: Boolean, default: false },       // 到了上限，不能再複製
})
const emit = defineEmits(['input', 'copy', 'remove', 'confirm', 'photo', 'import', 'unlock', 'open'])

const COMPONENTS = {
  choice: ChoiceField, select: SelectField, date: DateField, check: CheckField, month: MonthField,
  pills: PillsField, people: PeopleField, collab: CollabField, urls: UrlsField, awards: AwardsField, names: NamesField,
}
const MORE = ['long', 'photo', 'collab', 'people', 'names', 'awards']
const WIDE = ['title', 'title_zh', 'title_en', 'authors', 'venue', 'name_zh', 'name_en', 'thesis_title_zh', 'thesis_title_en']
const record = computed(() => RECORDS[props.tab])
const values = computed(() => props.entry.values)

// 每一格：雙語的拆成中文、English 兩格並排
const cells = computed(() => fieldsOf(props.tab)
  // 專題的獲獎消息要先存好專題才能新增，新增多筆不顯示
  .filter((field) => (!field.showIf || field.showIf(values.value)) && field.input !== 'projectAwards')
  .flatMap((field) => {
    const columns = field.languages === 2 ? [`${field.key}_zh`, `${field.key}_en`] : [field.key]
    return columns.map((column) => ({
      ...field,
      column,
      target: `b${props.entry.key}`,
      label: field.languages === 2 ? `${field.label}（${column.endsWith('_en') ? 'English' : '中文'}）` : field.label,
      required: (typeof field.required === 'function' ? field.required(values.value) : field.required) && !column.endsWith('_en'),
      hint: typeof field.hint === 'function' ? field.hint(values.value, store.records) : field.hint,
      options: field.options?.(store.records, values.value),
      suggestions: field.suggest?.(store.records, column),
      memberId: null,
      inBatch: true,   // 新增多筆：專題成員欄不提供「＋ 新增成員」（會離開這一頁），改成提示
      more: MORE.includes(field.input),
    }))
  }))
const mainCells = computed(() => cells.value.filter((cell) => !cell.more && cell.input !== 'doi'))
const moreCells = computed(() => cells.value.filter((cell) => cell.more))
const doiCell = computed(() => cells.value.find((cell) => cell.input === 'doi'))
// 「更多欄位」：有內容或有錯誤時展開
const moreOpen = computed(() => moreCells.value.some((cell) => !blank(values.value[cell.column]) || props.errors[cell.column]) || Boolean(props.entry.photo))

const title = computed(() => {
  const name = record.value.titleOf(Object.fromEntries(Object.entries(values.value).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])))
  return name.startsWith('（') ? '' : name
})
// 收合：只是畫面上的狀態（不存草稿）。有紅框或會讓同步失敗時一律展開，錯誤才看得到、捲得過去
const folded = ref(false)
const open = computed(() => !folded.value || Object.keys(props.errors).length > 0 || props.failed)
const bodyId = computed(() => `card-body-${props.entry.key}`)
const isCopied = (cell) => props.copied.some((c) => c.key === cell.column)
const isLocked = (cell) => props.entry.locked.includes(cell.key)
const duplicate = computed(() => (props.tab === 'publications' ? duplicateOf(values.value.doi, store.records.publications, props.own) : null))
</script>

<template>
  <section class="card" :class="{ 'has-error': Object.keys(errors).length || failed, 'is-folded': !open }" :data-card="entry.key" :aria-label="`第 ${number} 筆`">
    <div class="card-head">
      <h2>
        <span class="no">第 {{ number }} 筆</span>
        <button
          type="button" class="fold" :aria-expanded="open" :aria-controls="bodyId"
          :aria-label="open ? `收合第 ${number} 筆` : `展開第 ${number} 筆`" @click="folded = open"
        ><span class="chevron" aria-hidden="true"></span></button>
        <span v-if="title" class="name">{{ title }}</span>
        <span v-else-if="!open" class="name empty">尚未填寫</span>
      </h2>
      <template v-if="open">
        <button type="button" class="link" :disabled="full" @click="emit('copy')">複製這筆</button>
        <button v-if="!only" type="button" class="link" @click="emit('remove')">移除</button>
      </template>
    </div>

    <div v-show="open" :id="bodyId">

    <p v-if="failed" class="err">這一筆會讓網站更新失敗，請看上方的原因</p>
    <p v-if="entry.hadPhoto && !entry.photo && !values.photo" class="warn">照片要重新選（照片不會存在草稿裡）</p>

    <DoiField
      v-if="doiCell"
      :field="doiCell"
      :column="doiCell.column"
      :value="values.doi ?? ''"
      :error="errors.doi ?? ''"
      :status="entry.doi"
      :duplicate="duplicate"
      class="doi"
      @input="emit('input', 'doi', $event)"
      @pasted="emit('import')"
      @import="emit('import')"
      @open="emit('open', $event)"
    />
    <div v-if="entry.locked.length" class="import-note" role="note">
      <p class="import-title">標有「DOI 帶入」的欄位已由 Crossref 填好並鎖住</p>
      <button type="button" class="btn small" @click="emit('unlock')">資料有錯，我要修改</button>
    </div>

    <div class="cells">
      <component
        :is="COMPONENTS[cell.input] ?? TextField"
        v-for="cell in mainCells"
        :key="cell.column"
        :field="cell"
        :column="cell.column"
        :value="values[cell.column]"
        :error="errors[cell.column] ?? ''"
        :disabled="isLocked(cell)"
        :class="{ wide: WIDE.includes(cell.column), 'is-copied': isCopied(cell), 'is-imported': isLocked(cell) }"
        @input="emit('input', cell.column, $event)"
      />
    </div>

    <details v-if="moreCells.length" class="more" :open="moreOpen">
      <summary>更多欄位</summary>
      <div class="cells">
        <template v-for="cell in moreCells" :key="cell.column">
          <div v-if="cell.input === 'photo'" class="field wide">
            <p class="field-label">{{ cell.label }}</p>
            <PhotoField :form="cell" :chosen="Boolean(entry.photo)" @photo="emit('photo', $event)" />
          </div>
          <component
            :is="COMPONENTS[cell.input] ?? TextField"
            v-else
            :field="cell"
            :column="cell.column"
            :value="values[cell.column]"
            :error="errors[cell.column] ?? ''"
            :class="{ wide: true, 'is-copied': isCopied(cell) }"
            @input="emit('input', cell.column, $event)"
            @open="emit('open', $event)"
          />
        </template>
      </div>
    </details>

    <div v-if="copied.length" class="copied">
      和上一筆相同，還沒改：
      <span v-for="item in copied" :key="item.key" class="copied-item">
        {{ item.label }}<button type="button" class="link" :aria-label="`${item.label}確認相同`" @click="emit('confirm', item.key)">確認相同</button>
      </span>
      <button type="button" class="btn small" @click="emit('confirm')">整張確認相同</button>
    </div>
    <p v-for="warning in warnings" :key="warning" class="warn">{{ warning }}</p>
    </div>
  </section>
</template>

<style scoped>
.card { margin-bottom: 20px; padding: 16px 18px 6px; border: 1px solid var(--rule); border-top: 3px solid var(--navy); border-radius: 4px; background: var(--bg); scroll-margin: 16px; }
.card.has-error { border-color: var(--bad); }
.card-head { display: flex; align-items: center; gap: 14px; margin-bottom: 12px; }
.card-head h2 { flex: 1; min-width: 0; font: 19px var(--disp); display: flex; gap: 10px; align-items: center; }
.card-head .no { flex: none; }
.card-head .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 15px; color: var(--mute); font-family: inherit; }
.card-head .name.empty { font-style: italic; }
/* 收合鍵：44px 的點擊範圍，裡面一個細線箭頭（展開朝下、收起朝右） */
.fold { flex: none; display: grid; place-items: center; width: 44px; height: 44px; margin: -10px -6px; border: 0; background: none; color: var(--blue); }
.fold:hover { background: var(--bsoft); border-radius: 4px; }
.chevron { width: 9px; height: 9px; border-right: 2px solid currentColor; border-bottom: 2px solid currentColor; transform: translateY(-2px) rotate(45deg); transition: transform 0.15s ease; }
.is-folded .chevron { transform: rotate(-45deg); }
.card.is-folded { padding-bottom: 16px; }
.is-folded .card-head { margin-bottom: 0; }
@media (prefers-reduced-motion: reduce) { .chevron { transition: none; } }
.cells { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 0 16px; }
.cells > .wide { grid-column: span 2; }
.doi { max-width: 640px; }
.more { margin-bottom: 14px; }
.more summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; color: var(--blue); font-weight: 600; }
.copied { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; margin-bottom: 12px; padding: 8px 12px; border-radius: 4px; background: var(--soft); font-size: 14px; color: var(--mute); }
.copied-item { color: var(--ink); }
.copied-item .link { margin-left: 4px; padding: 0; font-size: 13px; }
.warn { margin-bottom: 12px; padding: 6px 10px; border-radius: 4px; background: var(--warn); color: var(--warnt); font-size: 14px; }
.err { margin-bottom: 12px; color: var(--bad); font-size: 14px; }

/* 複製來還沒改：灰字、虛線框；按鈕類欄位選中的那一顆也改成虛線 */
.is-copied :deep(input), .is-copied :deep(textarea), .is-copied :deep(select) { color: var(--mute); border-style: dashed; }
.is-copied :deep(.btn.on) { background: var(--bsoft); color: var(--mute); border: 1px dashed var(--mute); }

/* DOI 帶入（同 RecordPanel.vue） */
.import-note { margin-bottom: 16px; padding: 10px 14px; border-left: 3px solid var(--blue); border-radius: 0 4px 4px 0; background: var(--bsoft); }
.import-title { font-weight: 600; color: var(--navy); margin-bottom: 8px; }
.import-note .btn { background: var(--bg); }
.is-imported :deep(.field-label)::after {
  content: 'DOI 帶入'; margin-left: 8px; padding: 1px 6px; border-radius: 4px;
  font-size: 12px; font-weight: 600; background: var(--blue); color: var(--on); vertical-align: 1px;
}
.is-imported :deep(input[disabled]), .is-imported :deep(textarea[disabled]) {
  background: var(--soft); color: var(--mute); border-left: 3px solid var(--blue); cursor: not-allowed;
}
.is-imported :deep(.btn[disabled]) { opacity: 0.55; }
.is-imported :deep(.btn.on[disabled]) { opacity: 1; }

@media (max-width: 720px) {
  .cells { grid-template-columns: minmax(0, 1fr); }
  .cells > .wide { grid-column: auto; }
}
</style>
