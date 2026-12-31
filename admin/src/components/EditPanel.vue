<script setup>
// 右側表單：一個表單可以有好幾格（forms.js），中文／English 分頁切換雙語的格子
// 內容由 App.vue 管：打字時立刻更新中間畫面並存草稿；這個元件只負責畫面
import { computed, nextTick, ref, watch } from 'vue'
import { useFocusBack } from './useFocusBack.js'
import LangJump from './LangJump.vue'
import { fieldColumns } from '../forms.js'
import TextField from './fields/TextField.vue'
import RichTextField from './fields/RichTextField.vue'
import ListField from './fields/ListField.vue'
import StatsField from './fields/StatsField.vue'
import PhotoField from './fields/PhotoField.vue'

const props = defineProps({
  form: { type: Object, required: true },        // forms.js 的一個表單
  lang: { type: String, required: true },        // 目前編輯的語言，和上方列連動
  values: { type: [Object, Array], required: true },   // 欄位表單：{ target: { 欄位: 值 } }；清單：[{ key, origin, values }]
  dirty: { type: Boolean, default: false },      // 和打開時不同 = 有還沒儲存的變更
  restored: { type: Boolean, default: false },   // 這次打開時找回了草稿
  saving: { type: Boolean, default: false },
  errors: { type: Array, default: () => [] },    // 存檔被同步的規則擋下的原因（invalid）
  message: { type: String, default: '' },        // 存檔失敗的說明（failed）
  fieldErrors: { type: Object, default: () => ({}) },   // 儲存前檢查：{ 'target.欄位': 訊息 }
  missing: { type: Object, default: () => ({}) },       // 試算表少了的列：{ target: 說明 }
  focus: { type: Object, default: null },        // { at: 'target.欄位', n } 要把游標放進哪一格（n 變了就再放一次）
  locked: { type: Object, default: () => ({}) },  // 清單裡不能刪的項目：{ 項目的 key: 原因 }
  waiting: { type: Boolean, default: false },     // 照片：試算表已經是新照片、網站還沒更新
})
const emit = defineEmits(['input', 'update-list', 'focus-item', 'photo', 'lang', 'discard', 'drop-draft', 'save', 'close'])

const bilingual = computed(() => (props.form.fields ?? []).some((field) => field.languages === 2))
const blank = (value) => !String(value ?? '').trim()

// 這一格現在顯示哪一欄：雙語的跟著分頁，只有一種語言的固定是中文那一欄
function columnOf(field) {
  const columns = fieldColumns(field)
  return columns.length === 2 && props.lang === 'en' ? columns[1] : columns[0]
}

// 依內容變化的提示：前台空白時用另一語言、中英文都空白時整段不顯示
function noteOf(field) {
  if (field.languages !== 2 || field.required) return ''
  const [zhColumn, enColumn] = fieldColumns(field)
  const value = props.values[field.target] ?? {}
  if (blank(value[zhColumn]) && blank(value[enColumn])) return field.placeholder ? '中英文都空白時網站不顯示這一段' : ''
  if (props.lang === 'en' && blank(value[enColumn])) return '英文版會顯示中文'
  return ''
}

// 打開時、被點到某一格時，把游標放進那一格（有問題的格子也用這個捲過去）
watch(() => props.focus, async (focus) => {
  await nextTick()
  const at = focus?.at
  const box = at ? document.querySelector(`.panel [data-field="${CSS.escape(at)}"]`) : null
  const input = (box ?? document.querySelector('.panel .field'))?.querySelector('input, textarea')
  input?.focus()
  box?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}, { immediate: true })

// 儲存結束後焦點回到「儲存」（存好後沒有變更、按鈕停用時回到「關閉」）
const saveBtn = ref(null)
const closeBtn = ref(null)
useFocusBack(() => props.saving, () => (saveBtn.value?.disabled ? closeBtn.value : saveBtn.value))

// 中英文欄位的切換捷徑（LangJump）：切分頁，等畫面換好再把游標放進同一格的另一個語言
const otherFilled = (field) => Boolean(String(props.values[field.target]?.[fieldColumns(field)[props.lang === 'zh' ? 1 : 0]] ?? '').trim())
async function jumpLang(field) {
  const to = props.lang === 'zh' ? 'en' : 'zh'
  emit('lang', to)
  await nextTick()
  const box = document.querySelector(`.panel [data-field="${CSS.escape(`${field.target}.${fieldColumns(field)[to === 'zh' ? 0 : 1]}`)}"]`)
  box?.querySelector('input, textarea, button')?.focus()
  box?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}
</script>

<template>
  <aside class="panel" aria-label="編輯" :aria-busy="saving" @keydown.esc="emit('close')">
    <fieldset class="lock" :disabled="saving">
    <div class="panel-head">
      <h2>{{ form.label }}</h2>
      <button ref="closeBtn" type="button" class="x" aria-label="關閉" @click="emit('close')">✕</button>
    </div>

    <div class="panel-body">
      <p v-if="restored" class="restored">
        已找回上次沒存的內容
        <button type="button" class="link" @click="emit('drop-draft')">不要，改回原本的</button>
      </p>
      <p v-for="(text, target) in missing" :key="target" class="err" role="alert">{{ text }}</p>
      <p v-if="form.note" class="form-note">{{ form.note }}</p>

      <div v-if="bilingual" class="tabs" role="tablist" aria-label="語言">
        <button type="button" role="tab" :aria-selected="lang === 'zh'" :class="{ on: lang === 'zh' }" @click="emit('lang', 'zh')">中文</button>
        <button type="button" role="tab" :aria-selected="lang === 'en'" :class="{ on: lang === 'en' }" @click="emit('lang', 'en')">English</button>
      </div>

      <PhotoField v-if="form.kind === 'photo'" :form="form" :waiting="waiting" :chosen="dirty" @photo="emit('photo', $event)" />
      <ListField
        v-else-if="form.kind === 'list'"
        :form="form"
        :lang="lang"
        :items="values"
        :errors="fieldErrors"
        :locked="locked"
        @update="emit('update-list', $event)"
        @focus-item="emit('focus-item', $event)"
      />
      <template v-for="field in form.kind === 'fields' ? form.fields : []" :key="field.target">
        <div class="bi-field">
        <LangJump v-if="field.languages === 2" :lang="lang" :label="field.label" :filled="otherFilled(field)" @jump="jumpLang(field)" />
        <component
          :is="{ rich: RichTextField, stats: StatsField }[field.input] ?? TextField"
          :field="field"
          :column="columnOf(field)"
          :value="values[field.target]?.[columnOf(field)] ?? ''"
          :error="fieldErrors[`${field.target}.${columnOf(field)}`] ?? ''"
          :note="noteOf(field)"
          :disabled="field.target in missing"
          @input="emit('input', field.target, columnOf(field), $event)"
        />
        </div>
      </template>

      <div v-if="errors.length" class="err" role="alert">
        <p>這次不能存，原因：</p>
        <ul><li v-for="error in errors" :key="error">{{ error }}</li></ul>
      </div>
      <p v-if="message" class="err" role="alert">{{ message }}</p>
    </div>

    <div class="panel-foot">
      <span class="status">{{ dirty ? '有還沒儲存的變更' : '沒有變更' }}</span>
      <button type="button" class="btn" :disabled="!dirty || saving" @click="emit('discard')">放棄</button>
      <button ref="saveBtn" type="button" class="btn main" :disabled="!dirty || saving" @click="emit('save')">{{ saving ? '儲存中…' : '儲存' }}</button>
    </div>
    </fieldset>
  </aside>
</template>

<style scoped>
.bi-field { position: relative; }
/* 儲存中整個表單鎖住：<fieldset disabled> 讓裡面的輸入框與按鈕一起停用；display: contents 不影響原本的版面 */
.lock { display: contents; }
.panel { flex: 0 0 420px; display: flex; flex-direction: column; border-left: 1px solid var(--rule); background: var(--bg); min-height: 0; }
.panel-head { display: flex; align-items: center; gap: 8px; padding: 12px 20px; border-bottom: 1px solid var(--rule); }
.panel-head h2 { flex: 1; font: 21px var(--disp); }
.x { background: none; border: 0; width: 44px; height: 44px; font-size: 20px; color: var(--ink); }
.panel-body { flex: 1; overflow-y: auto; padding: 16px 20px 24px; }
.restored { margin-bottom: 16px; padding: 8px 12px; border-radius: 4px; background: var(--bsoft); font-size: 14px; }
.restored .link { margin-left: 8px; padding: 0; }
.form-note { margin-bottom: 16px; font-size: 14px; color: var(--mute); }
.tabs { display: flex; gap: 24px; margin-bottom: 16px; border-bottom: 1px solid var(--rule); }
.tabs button { background: none; border: 0; border-bottom: 2px solid transparent; min-height: 44px; padding: 0; color: var(--mute); }
.tabs .on { color: var(--navy); border-color: var(--navy); font-weight: 600; }
.err { margin: 0 0 16px; color: var(--bad); font-size: 14px; }
.err ul { padding-left: 1.2em; list-style: disc; }
.panel-foot { display: flex; align-items: center; gap: 10px; padding: 12px 20px; border-top: 1px solid var(--rule); }
.status { flex: 1; font-size: 14px; color: var(--mute); }

/* 1100px 以下表單蓋住畫面 */
@media (max-width: 1100px) {
  .panel { position: fixed; inset: 0; z-index: 20; border-left: 0; }
}
</style>
