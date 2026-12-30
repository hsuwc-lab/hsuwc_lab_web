<script setup>
// 下拉選單（得獎的專題、得獎的學位論文…）：選項多時用；第一項「不選」存成空白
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
    <label class="field-label" :for="`f-${field.target}-${column}`">{{ field.label }}<span v-if="field.required" class="req">必填</span></label>
    <select :id="`f-${field.target}-${column}`" :value="value" :disabled="disabled" :aria-invalid="error ? 'true' : undefined" @change="emit('input', $event.target.value)">
      <option value="">不選</option>
      <option v-for="option in field.options" :key="option.value" :value="option.value">{{ option.label }}</option>
      <!-- 試算表裡填的對象不在選項裡（例如已刪除）：照樣顯示，打開表單不會默默把它清掉 -->
      <option v-if="value && !field.options.some((o) => o.value === value)" :value="value">（找不到：{{ value }}）</option>
    </select>
    <p v-if="error" class="field-err">{{ error }}</p>
    <p v-if="field.hint" class="hint">{{ field.hint }}</p>
    <p v-if="note" class="hint">{{ note }}</p>
  </div>
</template>

<style scoped>
select { width: 100%; min-height: 44px; padding: 0 10px; border: 1px solid light-dark(#a9b6c4, #4a5b6e); border-radius: 4px; background: var(--bg); color: var(--ink); font: inherit; }
.has-error select { border-color: var(--bad); box-shadow: 0 0 0 1px var(--bad); }
</style>
