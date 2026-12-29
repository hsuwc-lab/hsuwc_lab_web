<script setup>
// 勾選（放到首頁、顯示在網站上…）：值是 true／false
defineProps({
  field: { type: Object, required: true },
  column: { type: String, required: true },
  value: { type: Boolean, default: false },
  error: { type: String, default: '' },
  note: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['input'])
</script>

<template>
  <div class="field" :class="{ 'has-error': error }" :data-field="`${field.target}.${column}`">
    <label class="check">
      <input type="checkbox" :checked="value" :disabled="disabled" @change="emit('input', $event.target.checked)" />
      <span>{{ field.label }}</span>
    </label>
    <p v-if="error" class="field-err">{{ error }}</p>
    <p v-if="field.hint" class="hint">{{ field.hint }}</p>
    <p v-if="note" class="hint">{{ note }}</p>
  </div>
</template>

<style scoped>
.check { display: flex; align-items: center; gap: 10px; min-height: 44px; font-weight: 600; }
.check input { width: 20px; height: 20px; }
</style>
