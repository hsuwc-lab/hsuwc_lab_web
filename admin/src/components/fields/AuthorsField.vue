<script setup>
// 專欄作者：預設是教授，可以增加或刪除；直接打姓名按 Enter 加入，不必是研究室成員（不受成員名單影響）
// 值是 { list: ['professor' | 成員 id | 姓名], pending }；只有教授時試算表存空白（lib/convert.js）
import { computed, nextTick, ref } from 'vue'
import { store } from '../../store.js'
import { authorNames } from '../../../../shared/related.js'
import { addAuthor, authorNameError } from '../../lib/names.js'

const props = defineProps({
  field: { type: Object, required: true },
  column: { type: String, required: true },
  value: { type: Object, default: () => ({ list: ['professor'], pending: '' }) },
  error: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['input'])

const id = computed(() => `f-${props.field.target}-${props.column}`)
const input = ref(null)
const en = ref('')   // 英文名字那一格（選填）
// 名字有逗號、頓號或「｜」時擋下並說明
const nameError = computed(() => authorNameError({ zh: props.value.pending, en: en.value }))
const professor = computed(() => store.records.professor?.find((row) => row.section === '基本資料' && row.key === 'name'))
// 每一位顯示的名字：教授顯示姓名（許文錦）、成員 id 換成姓名（舊資料）、直接打的照原樣
const nameOf = (token) => (token === 'professor'
  ? professor.value?.text_zh || '教授'
  : authorNames(token, { members: store.records.members ?? [] })[0] ?? '找不到的成員')

// 加入一位直接輸入的作者：中文必填、英文選填，存成「中文｜英文」（lib/names.js 的 addAuthor）
function add() {
  if (!props.value.pending.trim() || nameError.value) return
  emit('input', addAuthor(props.value, { zh: props.value.pending, en: en.value }))
  en.value = ''
  input.value?.focus()
}
function onEnter(event) {
  if (event.isComposing || event.keyCode === 229 || !props.value.pending.trim()) return
  event.preventDefault()
  add()
}
async function remove(index) {
  emit('input', { ...props.value, list: props.value.list.filter((_, i) => i !== index) })
  await nextTick()
  input.value?.focus()
}
</script>

<template>
  <div class="field" :class="{ 'has-error': error }" :data-field="`${field.target}.${column}`">
    <label class="field-label" :for="id">{{ field.label }}</label>
    <ul v-if="value.list.length" class="people">
      <li v-for="(token, index) in value.list" :key="token">
        {{ nameOf(token) }}<button type="button" class="x" :disabled="disabled" :aria-label="`移除作者 ${nameOf(token)}`" @click="remove(index)">×</button>
      </li>
    </ul>
    <div class="row">
      <input
        :id="id" ref="input" type="text" autocomplete="off" :value="value.pending" placeholder="輸入中文名字後點選加入，教授已自動帶入" :disabled="disabled"
        @input="emit('input', { ...value, pending: $event.target.value })" @keydown.enter="onEnter"
      />
      <input v-model="en" type="text" lang="en" autocomplete="off" placeholder="English name（選填）" aria-label="英文名字（選填）" :disabled="disabled" @keydown.enter="onEnter" />
      <button type="button" class="btn small" :disabled="disabled || !value.pending.trim() || Boolean(nameError)" @click="add">加入</button>
    </div>
    <p v-if="nameError" class="field-err" role="alert">{{ nameError }}</p>
    <button v-if="!value.list.includes('professor')" type="button" class="link" :disabled="disabled" @click="emit('input', { ...value, list: ['professor', ...value.list] })">＋ 加回{{ professor?.text_zh || '教授' }}</button>
    <p v-if="error" class="field-err">{{ error }}</p>
  </div>
</template>

<style scoped>
.people { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 8px; }
.people li { display: flex; align-items: center; gap: 2px; padding: 2px 4px 2px 10px; border: 1px solid var(--rule); border-radius: 4px; font-size: 14px; }
.x { min-width: 32px; min-height: 32px; border: 0; background: none; color: var(--mute); }
.row { display: flex; flex-wrap: wrap; gap: 8px; }
.row input { flex: 1 1 140px; }
.row .btn { flex: none; min-height: 44px; }
.link { padding: 8px 0; }
</style>
