<script setup>
// 日期：瀏覽器的日期選擇，值是 2026-12-24（和試算表、同步的格式相同）
defineProps({
  field: { type: Object, required: true },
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
    <label class="field-label" :for="`f-${field.target}-${column}`">{{ field.label }}<span v-if="field.required" class="req">必填</span></label>
    <input :id="`f-${field.target}-${column}`" type="date" :value="value" :disabled="disabled" :aria-invalid="error ? 'true' : undefined" @input="emit('input', $event.target.value)" />
    <p v-if="error" class="field-err">{{ error }}</p>
    <p v-if="field.hint" class="hint">{{ field.hint }}</p>
    <p v-if="note" class="hint">{{ note }}</p>
  </div>
</template>
