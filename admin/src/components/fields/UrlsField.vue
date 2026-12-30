<script setup>
// 多個網址（論文網址）：一格一個，可以加、可以移除；值是陣列，存成換行分隔
// 至少顯示一格空的，才有地方貼
import { hintInside } from '../../lib/hint.js'
import { computed } from 'vue'

const props = defineProps({
  field: { type: Object, required: true },
  column: { type: String, required: true },
  value: { type: Array, default: () => [] },
  error: { type: String, default: '' },
  note: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['input'])

const rows = computed(() => (props.value.length ? props.value : ['']))
const set = (index, url) => emit('input', rows.value.map((item, i) => (i === index ? url : item)))
const remove = (index) => emit('input', rows.value.filter((_, i) => i !== index))
// 說明放進格子裡當灰字（放得下的才放，lib/hint.js）；放不下的留在下方
const inside = computed(() => hintInside(props.field.hint, false))
</script>

<template>
  <div class="field" :class="{ 'has-error': error }" :data-field="`${field.target}.${column}`">
    <p :id="`l-${field.target}-${column}`" class="field-label">{{ field.label }}</p>
    <div v-for="(url, index) in rows" :key="index" class="url-row">
      <input
        type="url"
        inputmode="url"
        :placeholder="inside || 'https://'"
        :value="url"
        :disabled="disabled"
        :aria-labelledby="`l-${field.target}-${column}`"
        :aria-invalid="error ? 'true' : undefined"
        @input="set(index, $event.target.value)"
      />
      <button v-if="rows.length > 1" type="button" class="link" :disabled="disabled" @click="remove(index)">移除</button>
    </div>
    <button type="button" class="btn small" :disabled="disabled" @click="emit('input', [...rows, ''])">＋ 再加一個網址</button>
    <p v-if="error" class="field-err">{{ error }}</p>
    <p v-if="field.hint" class="hint" :class="{ 'sr-only': inside }">{{ field.hint }}</p>
    <p v-if="note" class="hint">{{ note }}</p>
  </div>
</template>

<style scoped>
.url-row { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.url-row input { flex: 1; }
</style>
