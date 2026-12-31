<script setup>
// 整理名稱的清單（整理跨領域合作、整理專欄的系列與標籤共用）：搜尋、篇數、點篇數展開、原地編輯名稱、勾選合併
// 這裡只管畫面；名稱是否重複、影響幾篇、存檔都由頁面傳進來的函式決定（CollabTidyView.vue、ColumnTidyView.vue）
// section：{ id, title, what（「領域」「系列」「標籤」）, empty, items, mergeError?(keys)（不能合併的原因）, grouped, groups（分組的順序）, groupOptions（編輯時可選的學群，沒有就不能改）, editNote(item, values), nameError(item, values), save(item, values), remove?(item) }
// section.removeRow?(item, row)：展開的文章旁邊放「移除」（把那一篇從這個系列或標籤拿掉）
// item：{ key, zh, en, group（分在哪一組）, editGroup（編輯時的學群）, total, count（篇數，例如「3 篇」）, detail（游標停在篇數上才顯示的細項）, rows: [{ target, title, extra }], variants, deletable }
import { computed, nextTick, ref, watch } from 'vue'
import { nameEdited } from '../lib/tidyEdit.js'

const props = defineProps({
  section: { type: Object, required: true },
  busy: { type: Boolean, default: false },
})
const emit = defineEmits(['open', 'merge', 'dirty'])

const query = ref('')
const norm = (text) => String(text ?? '').trim().toLowerCase()
const shown = computed(() => props.section.items.filter((item) => !norm(query.value) || [item.zh, item.en].some((name) => norm(name).includes(norm(query.value)))))
// 依學群分組（跨領域合作）；不分組的整份是一組
const groups = computed(() => {
  if (!props.section.grouped) return [{ name: '', items: shown.value }]
  const names = [...new Set([...(props.section.groups ?? []), ...shown.value.map((item) => item.group)])]
  return names.map((name) => ({ name, items: shown.value.filter((item) => item.group === name) })).filter((g) => g.items.length)
})

// 展開「是哪幾篇」
const expanded = ref(new Set())
const toggle = (key) => { const next = new Set(expanded.value); next.has(key) ? next.delete(key) : next.add(key); expanded.value = next }

// 勾選要合併的；清單換了（存好、合併好）時拿掉已經不在的
const checked = ref([])
watch(() => props.section.items, (items) => { checked.value = checked.value.filter((key) => items.some((item) => item.key === key)) })

// 原地編輯：一次只編一個
const editing = ref(null)   // { key, values: { zh, en, group } }
const editingItem = computed(() => props.section.items.find((item) => item.key === editing.value?.key))
const startOf = (item) => ({ zh: item.zh ?? '', en: item.en ?? '', group: item.editGroup ?? '' })
const dirty = computed(() => Boolean(editing.value && editingItem.value && nameEdited(startOf(editingItem.value), editing.value.values)))
watch(dirty, (now) => emit('dirty', now), { immediate: true })
// 名稱沒改也可以存：用來統一不同的英文名稱
const canSave = computed(() => dirty.value || editingItem.value?.variants?.length > 1)
const error = ref('')
async function startEdit(item) {
  editing.value = { key: item.key, values: startOf(item) }
  error.value = ''
  await nextTick()
  document.getElementById(`tidy-zh-${props.section.id}`)?.focus()
}
function cancelEdit() {
  const key = editing.value?.key
  editing.value = null
  error.value = ''
  nextTick(() => document.querySelector(`[data-tidy-edit="${CSS.escape(`${props.section.id}:${key}`)}"]`)?.focus())
}
const nameError = computed(() => (editing.value && editingItem.value ? props.section.nameError(editingItem.value, editing.value.values) : null))
const note = computed(() => (canSave.value ? props.section.editNote(editingItem.value, editing.value.values) : ''))
// 回傳是否存好（離開前詢問的「儲存」存好才離開）；沒有在編輯、或沒有要存的，算存好
async function save() {
  if (!editing.value || !canSave.value) return true
  if (nameError.value?.message) return false
  const result = await props.section.save(editingItem.value, { ...editing.value.values })
  if (result === true) editing.value = null
  else if (typeof result === 'string') error.value = result
  return result === true
}
// 改成和另一個同名：直接打開合併，兩個都勾好
function mergeWith(other) {
  const key = editing.value.key
  editing.value = null
  emit('merge', [key, other.key])
}
const mergeError = computed(() => props.section.mergeError?.(checked.value) ?? '')
defineExpose({ cancelEdit, save, dirty })
</script>

<template>
  <section class="tidy-section" :aria-labelledby="`tidy-${section.id}`">
    <h2 :id="`tidy-${section.id}`">{{ section.title }}</h2>
    <!-- 標題下方：頁面自己的內容（例如「＋ 新增系列」與表單） -->
    <slot name="top" />
    <p v-if="!section.items.length" class="empty">{{ section.empty }}</p>
    <template v-else>
      <input v-model="query" type="search" class="search" :placeholder="`搜尋${section.title}名稱`" :aria-label="`搜尋${section.title}名稱`" />
      <p v-if="!shown.length" class="empty">沒有符合的名稱</p>
      <div v-for="group in groups" :key="group.name" class="group">
        <h3 v-if="section.grouped">{{ group.name }}</h3>
        <ul>
          <li v-for="item in group.items" :key="item.key" class="row" :class="{ editing: editing?.key === item.key }">
            <div class="row-head">
              <input v-model="checked" type="checkbox" :value="item.key" :aria-label="`勾選 ${item.zh || item.en}`" :disabled="busy" />
              <span class="name"><span>{{ item.zh || item.en }}</span><span v-if="item.en && item.zh" class="en" lang="en">{{ item.en }}</span></span>
              <!-- 每一個都顯示篇數（0 篇也是）；細項（例如「計畫 1、著作 2」）游標停在上面或鍵盤移到上面才顯示 -->
              <span class="count-wrap">
                <button v-if="item.total" type="button" class="link count" :aria-expanded="expanded.has(item.key)" :aria-describedby="item.detail ? `tip-${section.id}-${item.key}` : undefined" @click="toggle(item.key)">{{ item.count }}</button>
                <span v-else class="count none" :tabindex="item.detail ? 0 : undefined" :aria-describedby="item.detail ? `tip-${section.id}-${item.key}` : undefined">{{ item.count }}</span>
                <span v-if="item.detail" :id="`tip-${section.id}-${item.key}`" class="tip" role="tooltip">{{ item.detail }}</span>
              </span>
              <button type="button" class="link" :data-tidy-edit="`${section.id}:${item.key}`" :disabled="busy" @click="startEdit(item)">編輯</button>
              <button v-if="item.deletable && section.remove" type="button" class="link bad" :disabled="busy" @click="section.remove(item)">刪除</button>
            </div>
            <p v-if="item.variants?.length > 1" class="variants">這個{{ section.what }}目前有 {{ item.variants.length }} 種英文名稱：{{ item.variants.join('、') }}，存檔後會統一</p>
            <ul v-if="expanded.has(item.key)" class="uses">
              <li v-for="row in item.rows" :key="row.target">
                <button type="button" class="link" @click="emit('open', row.target)">{{ row.title }}</button>
                <span v-if="row.extra" class="extra">{{ row.extra }}</span>
                <button v-if="section.removeRow" type="button" class="link bad remove-row" :disabled="busy" :aria-label="`把「${row.title}」從「${item.zh || item.en}」移除`" @click="section.removeRow(item, row)">移除</button>
              </li>
            </ul>
            <!-- 原地編輯 -->
            <form v-if="editing?.key === item.key" class="edit" @submit.prevent="save" @keydown.esc.stop="cancelEdit">
              <div class="edit-fields">
                <label><span>中文名稱 <span class="req">必填</span></span><input :id="`tidy-zh-${section.id}`" v-model="editing.values.zh" type="text" autocomplete="off" /></label>
                <label><span>英文名稱 <span class="req">必填</span></span><input v-model="editing.values.en" type="text" lang="en" autocomplete="off" /></label>
                <label v-if="section.groupOptions">學群
                  <select v-model="editing.values.group">
                    <option value="">（不屬於任何學群）</option>
                    <option v-for="name in section.groupOptions" :key="name" :value="name">{{ name }}</option>
                  </select>
                </label>
              </div>
              <p v-if="nameError?.message" class="err" role="alert">
                {{ nameError.message }}
                <button v-if="nameError.mergeWith" type="button" class="link" @click="mergeWith(nameError.mergeWith)">合併</button>
              </p>
              <p v-else-if="note" class="note">{{ note }}</p>
              <p v-if="error" class="err" role="alert">{{ error }}</p>
              <div class="edit-actions">
                <button type="button" class="btn" :disabled="busy" @click="cancelEdit">取消</button>
                <button type="submit" class="btn main" :disabled="busy || !canSave || Boolean(nameError?.message)">{{ busy ? '儲存中…' : '儲存' }}</button>
              </div>
            </form>
          </li>
        </ul>
      </div>
      <div v-if="checked.length >= 2" class="merge-bar">
        <button type="button" class="btn main" :disabled="busy || Boolean(mergeError)" :aria-describedby="mergeError ? `merge-err-${section.id}` : undefined" @click="emit('merge', [...checked])">合併選取的 {{ checked.length }} 個</button>
        <button type="button" class="link" @click="checked = []">取消勾選</button>
        <p v-if="mergeError" :id="`merge-err-${section.id}`" class="err" role="alert">{{ mergeError }}</p>
      </div>
    </template>
  </section>
</template>

<style scoped>
.tidy-section { margin-bottom: 32px; }
h2 { font: 22px/1.3 var(--disp); margin-bottom: 10px; }
h3 { margin: 18px 0 6px; font-size: 13px; font-weight: 600; letter-spacing: .08em; color: var(--blue); }
.search { width: min(100%, 360px); min-height: 44px; padding: 8px 11px; border: 1px solid var(--rule); border-radius: 4px; background: var(--bg); color: var(--ink); }
.empty { color: var(--mute); }
.row { padding: 10px 0; border-bottom: 1px solid var(--rule); }
.row-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; }
.row-head input[type=checkbox] { width: 20px; height: 20px; }
.name { flex: 1 1 200px; display: flex; flex-wrap: wrap; gap: 0 10px; }
.en { color: var(--mute); }
.count { font-size: 14px; }
.count.none { color: var(--mute); }
.count-wrap { position: relative; }
.tip {
  position: absolute; right: 0; bottom: calc(100% + 6px);   /* 篇數在右邊：往左展開，才不會超出畫面 */ z-index: 3; padding: 4px 8px; border-radius: 4px;
  background: var(--navy); color: #fff; font-size: 13px; white-space: nowrap; pointer-events: none; visibility: hidden; opacity: 0;
}
.count-wrap:hover .tip, .count:focus-visible + .tip { visibility: visible; opacity: 1; }
.link.bad { color: var(--bad); }
.variants { margin: 6px 0 0 34px; font-size: 14px; color: var(--warnt); }
.uses { margin: 6px 0 0 34px; font-size: 14px; }
.uses li { padding: 2px 0; }
.uses .link { text-align: left; }
.extra { margin-left: 8px; color: var(--mute); }
.remove-row { margin-left: 12px; font-size: 13px; }
.edit { margin: 10px 0 4px 34px; padding: 14px 16px; border-left: 3px solid var(--blue); background: var(--bsoft); }
.edit-fields { display: flex; flex-wrap: wrap; gap: 10px 16px; }
.edit-fields label { flex: 1 1 180px; display: flex; flex-direction: column; gap: 4px; font-size: 14px; }
.edit-fields input, .edit-fields select { min-height: 44px; padding: 8px 11px; border: 1px solid var(--rule); border-radius: 4px; background: var(--bg); color: var(--ink); }
.req { color: var(--bad); font-size: 12px; }
.note { margin-top: 8px; font-size: 14px; color: var(--blue); }
.err { margin-top: 8px; font-size: 14px; color: var(--bad); }
.merge-bar .err { margin-top: 0; flex-basis: 100%; }
.edit-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 10px; }
.merge-bar { position: sticky; bottom: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; padding: 12px 0; background: var(--deep); }
@media (max-width: 720px) {
  .edit, .uses, .variants { margin-left: 0; }
}
</style>
