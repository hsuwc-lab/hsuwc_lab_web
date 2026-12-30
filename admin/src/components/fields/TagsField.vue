<script setup>
// 專欄標籤：在格子裡打字就搜尋現有文章用過的標籤，點一下加入；清單上沒有的就「＋ 新增標籤」或按 Enter（lib/names.js 的 addTags）；
// 值是 { list, pending }，打了還沒加入就存檔時擋下（同專題成員）
import { computed, nextTick, ref } from 'vue'
import { store } from '../../store.js'
import { addTags } from '../../lib/names.js'

const props = defineProps({
  field: { type: Object, required: true },
  column: { type: String, required: true },
  value: { type: Object, default: () => ({ list: [], pending: '' }) },
  error: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['input'])

const id = computed(() => `f-${props.field.target}-${props.column}`)
const input = ref(null)
const existing = computed(() => [...new Set((store.records.columns ?? []).flatMap((c) => String(c.tags ?? '').split(/[,，]/).map((t) => t.trim()).filter(Boolean)))])
const text = computed(() => props.value.pending.trim())
// 打的字和現有標籤、已加入的都不同（不分大小寫）：可以新增
const isNew = computed(() => Boolean(text.value) && ![...existing.value, ...props.value.list].some((t) => t.toLowerCase() === text.value.toLowerCase()))
const suggestions = computed(() => existing.value.filter((t) => !props.value.list.some((x) => x.toLowerCase() === t.toLowerCase()) && (!text.value || t.toLowerCase().includes(text.value.toLowerCase()))))

const add = (tagText) => emit('input', addTags(props.value, tagText, existing.value))
function onEnter(event) {
  if (event.isComposing || event.keyCode === 229 || !text.value) return
  event.preventDefault()
  add(props.value.pending)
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
    <ul v-if="value.list.length" class="tags">
      <li v-for="(tag, index) in value.list" :key="tag">
        {{ tag }}<button type="button" class="x" :disabled="disabled" :aria-label="`移除標籤 ${tag}`" @click="remove(index)">×</button>
      </li>
    </ul>
    <input
      :id="id" ref="input" type="text" :value="value.pending" placeholder="打字搜尋或新增標籤，好幾個用逗號分開" :disabled="disabled"
      @input="emit('input', { ...value, pending: $event.target.value })" @keydown.enter="onEnter"
    />
    <p v-if="suggestions.length" class="suggest">
      <button v-for="tag in suggestions.slice(0, 12)" :key="tag" type="button" class="btn small" :disabled="disabled" @click="add(tag)">＋ {{ tag }}</button>
    </p>
    <p v-if="isNew" class="suggest">
      <button type="button" class="btn small main" :disabled="disabled" @click="add(value.pending)">＋ 新增標籤「{{ text }}」</button>
    </p>
    <p v-if="error" class="field-err">{{ error }}</p>
  </div>
</template>

<style scoped>
.tags { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 8px; }
.tags li { display: flex; align-items: center; gap: 2px; padding: 2px 4px 2px 10px; border: 1px solid var(--rule); border-radius: 4px; font-size: 14px; }
.x { min-width: 32px; min-height: 32px; border: 0; background: none; color: var(--mute); }
.suggest { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
</style>
