<script setup>
// 年月：年、月兩個下拉選單，值是 2026-08。不用瀏覽器的月份元件（Safari 不支援 type="month"）
import { computed } from 'vue'

const props = defineProps({
  field: { type: Object, required: true },
  column: { type: String, required: true },
  value: { type: String, default: '' },
  error: { type: String, default: '' },
  note: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['input'])

const year = computed(() => props.value.slice(0, 4))
const month = computed(() => props.value.slice(5, 7))
// 1990 年到明年後五年；試算表裡更早的年份也列出來，打開表單不會把它弄丟
const years = computed(() => {
  const last = new Date().getFullYear() + 5
  const list = Array.from({ length: last - 1989 }, (_, i) => String(last - i))
  return year.value && !list.includes(year.value) ? [...list, year.value] : list
})
const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'))
// 只選了年或月時先補上另一半（1 月、今年），不留半個值
function set(y, m) {
  emit('input', y || m ? `${y || new Date().getFullYear()}-${m || '01'}` : '')
}
</script>

<template>
  <div class="field" :class="{ 'has-error': error }" :data-field="`${field.target}.${column}`">
    <p :id="`l-${field.target}-${column}`" class="field-label">{{ field.label }}<span v-if="field.required" class="req">必填</span></p>
    <div class="month" role="group" :aria-labelledby="`l-${field.target}-${column}`">
      <select :value="year" :disabled="disabled" aria-label="年" @change="set($event.target.value, month)">
        <option value="" disabled>年</option>
        <option v-for="y in years" :key="y" :value="y">{{ y }} 年</option>
      </select>
      <select :value="month" :disabled="disabled" aria-label="月" @change="set(year, $event.target.value)">
        <option value="" disabled>月</option>
        <option v-for="m in months" :key="m" :value="m">{{ Number(m) }} 月</option>
      </select>
      <button v-if="!field.required && value" type="button" class="link" :disabled="disabled" @click="emit('input', '')">清空</button>
    </div>
    <p v-if="error" class="field-err">{{ error }}</p>
    <p v-if="field.hint" class="hint">{{ field.hint }}</p>
    <p v-if="note" class="hint">{{ note }}</p>
  </div>
</template>

<style scoped>
.month { display: flex; align-items: center; gap: 8px; }
select { min-height: 44px; padding: 0 10px; border: 1px solid light-dark(#a9b6c4, #4a5b6e); border-radius: 4px; background: var(--bg); color: var(--ink); font: inherit; }
.has-error select { border-color: var(--bad); box-shadow: 0 0 0 1px var(--bad); }
</style>
