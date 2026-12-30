<script setup>
// 按鈕單選（分類、獲獎的人…）：選項少、一眼看得完時用；選項文字由 records.js 給（讀前台的 zh.json）
defineProps({
  field: { type: Object, required: true },     // records.js 的一格（options 已經算好，是陣列）
  column: { type: String, required: true },
  value: { type: String, default: '' },
  error: { type: String, default: '' },
  note: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['input'])
</script>

<template>
  <div class="field" :class="{ 'has-error': error }" :data-field="`${field.target}.${column}`">
    <p :id="`l-${field.target}-${column}`" class="field-label">{{ field.label }}<span v-if="field.required" class="req">必填</span></p>
    <div class="choices" role="group" :aria-labelledby="`l-${field.target}-${column}`">
      <button
        v-for="option in field.options"
        :key="option.value"
        type="button"
        class="btn small"
        :class="{ on: value === option.value }"
        :aria-pressed="value === option.value"
        :disabled="disabled"
        @click="emit('input', option.value)"
      >{{ option.label }}</button>
    </div>
    <p v-if="error" class="field-err">{{ error }}</p>
    <p v-if="field.hint" class="hint">{{ field.hint }}</p>
    <p v-if="note" class="hint">{{ note }}</p>
  </div>
</template>

<style scoped>
.choices { display: flex; flex-wrap: wrap; gap: 8px; }
.choices .on { background: var(--navy); border-color: var(--navy); color: var(--on); }
.has-error .choices .btn { border-color: var(--bad); }
</style>
