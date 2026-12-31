<script setup>
// 專欄作者：預設是教授，可以增加或刪除；直接打姓名按 Enter 加入，不必是研究室成員（不受成員名單影響）
// 值是 { list: ['professor' | 成員 id | 姓名], pending }；只有教授時試算表存空白（lib/convert.js）
import { computed, nextTick, ref } from 'vue'
import { store } from '../../store.js'
import { authorNames } from '../../../../shared/related.js'
import { splitNames } from '../../../../shared/related.js'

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
const professor = computed(() => store.records.professor?.find((row) => row.section === '基本資料' && row.key === 'name'))
// 每一位顯示的名字：教授「許文錦（教授）」、成員 id 換成姓名（舊資料）、直接打的照原樣
const nameOf = (token) => (token === 'professor'
  ? `${professor.value?.text_zh || '教授'}（教授）`
  : authorNames(token, { members: store.records.members ?? [] })[0] ?? '找不到的成員')

function add() {
  const names = splitNames(props.value.pending).filter((name) => !props.value.list.includes(name))
  emit('input', { list: [...props.value.list, ...names], pending: '' })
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
        :id="id" ref="input" type="text" autocomplete="off" :value="value.pending" placeholder="打姓名按 Enter 加入，不必是研究室成員" :disabled="disabled"
        @input="emit('input', { ...value, pending: $event.target.value })" @keydown.enter="onEnter"
      />
      <button type="button" class="btn small" :disabled="disabled || !value.pending.trim()" @click="add">加入</button>
    </div>
    <button v-if="!value.list.includes('professor')" type="button" class="link" :disabled="disabled" @click="emit('input', { ...value, list: ['professor', ...value.list] })">＋ 加回{{ professor?.text_zh || '' }}教授</button>
    <p v-if="error" class="field-err">{{ error }}</p>
  </div>
</template>

<style scoped>
.people { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 8px; }
.people li { display: flex; align-items: center; gap: 2px; padding: 2px 4px 2px 10px; border: 1px solid var(--rule); border-radius: 4px; font-size: 14px; }
.x { min-width: 32px; min-height: 32px; border: 0; background: none; color: var(--mute); }
.row { display: flex; gap: 8px; }
.row input { flex: 1; }
.row .btn { flex: none; min-height: 44px; }
.link { padding: 8px 0; }
</style>
