<script setup>
// 按鈕複選（本室研究領域、收錄等級）：值是陣列，存成半形逗號分隔
// 試算表裡有、但不在選項裡的（例如已刪除的研究領域）照樣保留，不會因為打開表單而消失
const props = defineProps({
  field: { type: Object, required: true },     // options 已經算好
  column: { type: String, required: true },
  value: { type: Array, default: () => [] },
  error: { type: String, default: '' },
  note: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['input'])

function toggle(id) {
  emit('input', props.value.includes(id) ? props.value.filter((v) => v !== id) : [...props.value, id])
}
</script>

<template>
  <div class="field" :class="{ 'has-error': error }" :data-field="`${field.target}.${column}`">
    <p :id="`l-${field.target}-${column}`" class="field-label">{{ field.label }}<span v-if="field.required" class="req">必填</span></p>
    <div class="pills" role="group" :aria-labelledby="`l-${field.target}-${column}`">
      <button
        v-for="option in field.options"
        :key="option.value"
        type="button"
        class="btn small"
        :class="{ on: value.includes(option.value) }"
        :aria-pressed="value.includes(option.value)"
        :disabled="disabled"
        @click="toggle(option.value)"
      >{{ option.label }}</button>
    </div>
    <p v-if="error" class="field-err">{{ error }}</p>
    <p v-if="field.hint" class="hint">{{ field.hint }}</p>
    <p v-if="note" class="hint">{{ note }}</p>
  </div>
</template>

<style scoped>
.pills { display: flex; flex-wrap: wrap; gap: 8px; }
.pills .on { background: var(--navy); border-color: var(--navy); color: var(--on); }
</style>
