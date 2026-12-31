<script setup>
// 右側表單：一筆消息、成員、研究計畫或研究著作（欄位在 records.js，流程在 useRecordForm.js）
// 這個元件只負責畫面；隱藏、預設值、提示都照 records.js 算
import { computed, nextTick, ref, watch } from 'vue'
import { RECORDS, fieldsOf } from '../records.js'
import { store } from '../store.js'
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
import ProjectAwardsField from './fields/ProjectAwardsField.vue'
import DocField from './fields/DocField.vue'
import SeriesField from './fields/SeriesField.vue'
import TagsField from './fields/TagsField.vue'
import AuthorsField from './fields/AuthorsField.vue'
import LangJump from './LangJump.vue'
import PhotoField from './fields/PhotoField.vue'
import DoiField from './fields/DoiField.vue'
import ConflictDialog from './ConflictDialog.vue'
import ConfirmDialog from './ConfirmDialog.vue'
import HonorDialog from './HonorDialog.vue'
import CascadeDialog from './CascadeDialog.vue'
import { columnDocErrors } from '../columnDocErrors.js'
import { docErrorNote, unsavedDocNotes } from '../lib/doc.js'
import { useFocusBack } from './useFocusBack.js'

const props = defineProps({
  form: { type: Object, required: true },   // useRecordForm 的回傳值
  lang: { type: String, required: true },
  focus: { type: Object, default: null },   // { at: 'rec.欄位', n }
})
const emit = defineEmits(['lang', 'close', 'open', 'path', 'add-award', 'add-member'])

const state = computed(() => props.form.state)
const record = computed(() => RECORDS[state.value.tab])
const COMPONENTS = {
  choice: ChoiceField, select: SelectField, date: DateField, check: CheckField,
  month: MonthField, pills: PillsField, people: PeopleField, collab: CollabField, urls: UrlsField, awards: AwardsField, names: NamesField, projectAwards: ProjectAwardsField, doc: DocField, series: SeriesField, tags: TagsField, authors: AuthorsField,
}
const blank = (value) => !String(value ?? '').trim()

// 這一次要顯示的格子：showIf 為假的不顯示；提示、選項、必填依目前的內容算好
const fields = computed(() => fieldsOf(state.value.tab)
  .filter((field) => (!field.showIf || field.showIf(state.value.values)) && !(field.zhOnly && props.lang === 'en'))
  .map((field) => ({
    ...field,
    target: 'rec',
    required: typeof field.required === 'function' ? field.required(state.value.values) : field.required,
    hint: typeof field.hint === 'function' ? field.hint(state.value.values, store.records) : field.hint,
    options: field.options?.(store.records, state.value.values),
    suggestions: field.suggest?.(store.records, columnOf(field)),
    memberId: state.value.id,
  })))
// 已存檔的成員不能改身分（id 含身分）；由 DOI 帶入的欄位在按「資料有錯，我要修改」之前不能改
const locked = (field) => (field.lockedWhenSaved && !props.form.isNew.value) || state.value.locked.includes(field.key)
// 新增著作時，貼上 DOI 就自動查；編輯已存檔的只在按「帶入」時查
const onDoiPasted = () => { if (props.form.isNew.value) props.form.importDoi() }
// 儲存中（含上傳照片）或刪除中：整個表單鎖住（useRecordForm 也會略過途中的修改）
const busy = computed(() => state.value.saving || store.saving)
const saveBtn = ref(null)
const closeBtn = ref(null)
useFocusBack(busy, () => (saveBtn.value?.disabled ? closeBtn.value : saveBtn.value))
// 照片：目前試算表有填照片、而且這次沒選新的，才能「移除照片」
const hasPhoto = computed(() => Boolean(state.value.values.photo) && !state.value.photo)
const bilingual = computed(() => fields.value.some((field) => field.languages === 2))
const columnOf = (field) => (field.languages === 2 ? `${field.key}_${props.lang}` : field.key)
function noteOf(field) {
  const values = state.value.values
  // 專欄的文件：上次更新時讀不到（meta.json 的 column_doc_errors），或已經換了連結
  if (field.input === 'doc') {
    const lang = columnOf(field).slice(-2)
    return docErrorNote(columnDocErrors, state.value.id, lang, values[columnOf(field)], state.value.opened)
  }
  const warning = state.value.notes?.[field.key] || field.warn?.(values, store.records, state.value.id)
  if (warning) return warning
  if (field.languages !== 2 || props.lang !== 'en') return ''
  return blank(values[`${field.key}_en`]) && !blank(values[`${field.key}_zh`]) ? '英文版會顯示中文' : ''
}

// 中英文欄位的切換捷徑（LangJump）：切分頁，等畫面換好再把游標放進同一格的另一個語言
const jumpable = (field) => field.languages === 2 && field.input !== 'series'
const otherFilled = (field) => Boolean(String(state.value.values[`${field.key}_${props.lang === 'zh' ? 'en' : 'zh'}`] ?? '').trim())
async function jumpLang(field) {
  const to = props.lang === 'zh' ? 'en' : 'zh'
  emit('lang', to)
  await nextTick()
  const box = document.querySelector(`.panel [data-field="${CSS.escape(`rec.${field.key}_${to}`)}"]`)
  box?.querySelector('input, textarea, button')?.focus()
  box?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

// 專欄的欄位要多傳的東西：Google 文件（建立中、說明、標題有沒有填、建立的動作）、系列（全部的值，中英文一起改）
function extrasOf(field) {
  if (field.input === 'doc') {
    const lang = columnOf(field).slice(-2)
    return {
      busy: Boolean(state.value.docBusy[lang]), message: state.value.docMessage[lang] ?? '',
      titled: Boolean(String(state.value.values.title_zh || state.value.values.title_en || '').trim()),
      create: () => props.form.createDoc(lang),
      replace: () => props.form.replaceDoc(lang),
      unsaved: unsavedDocNotes(state.value.values, state.value.opened, lang),
    }
  }
  if (field.input === 'series') return { values: state.value.values }
  return {}
}

// 灰字範例（按 Tab 帶入）：從專題帶來的（state.examples）優先，其次 records.js 的 example；只傳給有範例的格子
function exampleOf(field) {
  const column = columnOf(field)
  const text = state.value.examples?.[column] || field.example?.(state.value.values, column) || ''
  return text ? { example: text } : {}
}

const confirming = ref(false)
// 刪除失敗時原因顯示在表單裡（被引用、被別人改過），確認視窗一律關掉
async function remove() {
  await props.form.remove()
  confirming.value = false
}
const TAB_NAMES = { projects: '計畫', undergrad_projects: '專題', columns: '專欄', news: '消息' }

watch(() => props.focus, async (focus) => {
  await nextTick()
  const box = focus?.at ? document.querySelector(`.panel [data-field="${CSS.escape(focus.at)}"]`) : null
  const input = (box ?? document.querySelector('.panel .field'))?.querySelector('input, textarea, select, button')
  input?.focus()
  box?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}, { immediate: true })
</script>

<template>
  <aside class="panel" aria-label="編輯" :aria-busy="busy" @keydown.esc="emit('close')">
    <fieldset class="lock" :disabled="busy">
    <div class="panel-head">
      <h2>{{ form.isNew.value ? `新增${record.label}` : `編輯${record.label}` }}</h2>
      <button ref="closeBtn" type="button" class="x" aria-label="關閉" @click="emit('close')">✕</button>
    </div>

    <div class="panel-body">
      <p v-if="state.restored" class="restored">
        已找回上次沒存的內容
        <button type="button" class="link" @click="form.dropDraft">不要，改回原本的</button>
      </p>

      <div v-if="bilingual" class="tabs" role="tablist" aria-label="語言">
        <button type="button" role="tab" :aria-selected="lang === 'zh'" :class="{ on: lang === 'zh' }" @click="emit('lang', 'zh')">中文</button>
        <button type="button" role="tab" :aria-selected="lang === 'en'" :class="{ on: lang === 'en' }" @click="emit('lang', 'en')">English</button>
      </div>

      <!-- DOI 帶入後：提示鎖住了哪些欄位（標籤後面有「DOI 帶入」），按鈕整批解鎖 -->
      <div v-if="state.locked.length" class="import-note" role="note">
        <p class="import-title">標有「DOI 帶入」的欄位已由 Crossref 填好並鎖住</p>
        <p class="import-sub">內容和期刊網站不一致時，可以解鎖自己改</p>
        <button type="button" class="btn small" @click="form.unlock">資料有錯，我要修改</button>
      </div>

      <template v-for="field in fields" :key="field.key">
        <DoiField
          v-if="field.input === 'doi'"
          :field="field"
          :column="field.key"
          :value="state.values.doi ?? ''"
          :error="state.fieldErrors.doi ?? ''"
          :status="state.doi"
          :duplicate="form.doiDuplicate.value"
          @input="form.input('doi', $event)"
          @pasted="onDoiPasted"
          @import="form.importDoi"
          @open="emit('open', $event)"
        />
        <div v-else-if="field.input === 'photo'" class="field" :data-field="`rec.${field.key}`">
          <p class="field-label">{{ field.label }}</p>
          <PhotoField :form="field" :chosen="Boolean(state.photo)" @photo="form.setPhoto" />
          <button v-if="hasPhoto" type="button" class="link" @click="form.input('photo', '')">移除照片</button>
        </div>
        <div v-else class="bi-field">
        <LangJump v-if="jumpable(field)" :lang="lang" :label="field.label" :filled="otherFilled(field)" @jump="jumpLang(field)" />
        <component
          :is="COMPONENTS[field.input] ?? TextField"
          :field="field"
          :column="columnOf(field)"
          :value="state.values[columnOf(field)]"
          :error="state.fieldErrors[columnOf(field)] ?? ''"
          :note="noteOf(field)"
          :disabled="locked(field)"
          :class="{ 'is-imported': state.locked.includes(field.key) }"
          v-bind="{ ...exampleOf(field), ...extrasOf(field) }"
          @set="(pairs) => Object.entries(pairs).forEach(([at, value]) => form.input(at, value))"
          @input="form.input(columnOf(field), $event)"
          @open="emit('open', $event)"
          @add-award="emit('add-award')"
          @add-member="emit('add-member', $event)"
        />
        </div>
        <!-- 詳細介紹、研究成果只出現在詳情頁：中間畫面開到這一筆的詳情頁 -->
        <button v-if="field.detail" type="button" class="link detail" @click="emit('path', record.detailPath(state.id))">{{ record.detailLabel ?? '看詳情頁' }}</button>
      </template>

      <div v-if="state.errors.length" class="err" role="alert">
        <p>這次不能存，原因：</p>
        <ul><li v-for="error in state.errors" :key="error">{{ error }}</li></ul>
        <ul v-if="state.refs.length" class="refs">
          <li v-for="item in state.refs" :key="`${item.tab}:${item.id}`">
            <button v-if="RECORDS[item.tab]" type="button" class="link" @click="emit('open', `${item.tab}:${item.id}`)">打開{{ TAB_NAMES[item.tab] }}「{{ item.title }}」</button>
            <span v-else>{{ TAB_NAMES[item.tab] }}「{{ item.title }}」（請在試算表修改）</span>
          </li>
        </ul>
      </div>
      <p v-if="state.message" class="err" role="alert">{{ state.message }}</p>
    </div>

    <div class="panel-foot">
      <button v-if="!form.isNew.value" type="button" class="btn danger" :disabled="busy" @click="confirming = true">刪除</button>
      <span class="status">{{ form.dirty.value ? '有還沒儲存的變更' : '沒有變更' }}</span>
      <button type="button" class="btn" :disabled="!form.dirty.value || busy" @click="form.discard">放棄</button>
      <button ref="saveBtn" type="button" class="btn main" :disabled="(!form.dirty.value && !form.isNew.value) || busy || Object.values(state.docBusy).some(Boolean)" @click="form.save">{{ state.saving ? '儲存中…' : '儲存' }}</button>
    </div>
    </fieldset>

    <ConfirmDialog
      v-if="confirming"
      :title="`刪除「${record.titleOf(state.opened)}」？`"
:text="state.tab === 'columns' ? '明天凌晨 3 點更新後會從網站消失。Google 文件不會一起刪除，刪除後會列出是哪幾份，讓你前往刪除' : '明天凌晨 3 點更新後會從網站消失'"
      confirm="刪除"
      :busy="store.saving"
      @confirm="remove"
      @cancel="confirming = false"
    />
    <CascadeDialog v-if="state.cascade" :items="state.cascade" :busy="store.saving" @confirm="form.removeWith" @cancel="form.cancelCascade" />
    <HonorDialog v-if="state.honorAsk" :current="{ id: state.id, ...state.values }" :busy="store.saving" @done="form.answerHonors" />
    <ConflictDialog v-if="state.conflict" :conflicts="state.conflict.conflicts" multi @mine="form.useMine" @theirs="form.useTheirs" />
  </aside>
</template>

<style scoped>
/* 儲存中整個表單鎖住：<fieldset disabled> 讓裡面的輸入框與按鈕一起停用；display: contents 不影響原本的版面 */
.lock { display: contents; }
.bi-field { position: relative; }
.panel { flex: 0 0 420px; display: flex; flex-direction: column; border-left: 1px solid var(--rule); background: var(--bg); min-height: 0; }
.panel-head { display: flex; align-items: center; gap: 8px; padding: 12px 20px; border-bottom: 1px solid var(--rule); }
.panel-head h2 { flex: 1; font: 21px var(--disp); }
.x { background: none; border: 0; width: 44px; height: 44px; font-size: 20px; color: var(--ink); }
.panel-body { flex: 1; overflow-y: auto; padding: 16px 20px 24px; }
.restored { margin-bottom: 16px; padding: 8px 12px; border-radius: 4px; background: var(--bsoft); font-size: 14px; }
.restored .link { margin-left: 8px; padding: 0; }
/* DOI 帶入：提示區與被鎖住的欄位用同一組顏色（淺藍底＋左側藍色粗線），一眼看得出是同一件事 */
.import-note { margin-bottom: 20px; padding: 12px 14px; border-left: 3px solid var(--blue); border-radius: 0 4px 4px 0; background: var(--bsoft); }
.import-title { font-weight: 600; color: var(--navy); }
.import-sub { margin: 2px 0 10px; font-size: 14px; color: var(--mute); }
.import-note .btn { background: var(--bg); }
/* 被鎖住的欄位：灰底淡字（看得出不能改）＋左側藍色粗線，標籤後面加「DOI 帶入」 */
.is-imported :deep(.field-label)::after {
  content: 'DOI 帶入'; margin-left: 8px; padding: 1px 6px; border-radius: 4px;
  font-size: 12px; font-weight: 600; background: var(--blue); color: var(--on); vertical-align: 1px;
}
.is-imported :deep(input[disabled]), .is-imported :deep(textarea[disabled]) {
  background: var(--soft); color: var(--mute); border-left: 3px solid var(--blue); cursor: not-allowed;
}
.is-imported :deep(.btn[disabled]) { opacity: 0.55; }
.is-imported :deep(.btn.on[disabled]) { opacity: 1; }
.tabs { display: flex; gap: 24px; margin-bottom: 16px; border-bottom: 1px solid var(--rule); }
.tabs button { background: none; border: 0; border-bottom: 2px solid transparent; min-height: 44px; padding: 0; color: var(--mute); }
.tabs .on { color: var(--navy); border-color: var(--navy); font-weight: 600; }
.err { margin: 0 0 16px; color: var(--bad); font-size: 14px; }
.err ul { padding-left: 1.2em; list-style: disc; }
.refs .link { padding: 4px 0; }
.detail { margin: -14px 0 18px; padding: 4px 0; font-size: 14px; }
.panel-foot { display: flex; align-items: center; gap: 10px; padding: 12px 20px; border-top: 1px solid var(--rule); }
.status { flex: 1; font-size: 14px; color: var(--mute); }
.danger { border-color: var(--bad); color: var(--bad); }

@media (max-width: 1100px) {
  .panel { position: fixed; inset: 0; z-index: 20; border-left: 0; }
}
</style>
