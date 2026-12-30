<script setup>
// 專欄的系列：下拉選單由現有文章整理（lib/series.js，含草稿），選了就同時填好中英文；
// 「不屬於任何系列」清空；「＋ 新增系列」打中文（必填）與英文（選填）。打開舊文章時不改寫它原本的英文名稱
import { computed, ref } from 'vue'
import { store } from '../../store.js'
import { seriesOptions } from '../../lib/series.js'

const props = defineProps({
  field: { type: Object, required: true },
  column: { type: String, required: true },
  values: { type: Object, required: true },   // 表單的全部值（要同時讀寫 series_zh、series_en）
  error: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['set'])

const NEW = '__new'
const options = computed(() => seriesOptions(store.records.columns ?? []))
const zh = computed(() => String(props.values.series_zh ?? ''))
const adding = ref(false)
const selected = computed(() => (adding.value || (zh.value && !options.value.some((o) => o.zh === zh.value)) ? NEW : zh.value))
const id = computed(() => `f-${props.field.target}-series`)

function choose(value) {
  if (value === NEW) {
    adding.value = true
    emit('set', { series_zh: '', series_en: '' })
    return
  }
  adding.value = false
  const option = options.value.find((o) => o.zh === value)
  emit('set', { series_zh: option?.zh ?? '', series_en: option?.en ?? '' })
}
</script>

<template>
  <div class="field" :class="{ 'has-error': error }" :data-field="`${field.target}.${column}`">
    <label class="field-label" :for="id">{{ field.label }}</label>
    <select :id="id" :value="selected" :disabled="disabled" @change="choose($event.target.value)">
      <option value="">不屬於任何系列</option>
      <option v-for="o in options" :key="o.zh" :value="o.zh">{{ o.zh }}{{ o.en ? `／${o.en}` : '' }}</option>
      <option :value="NEW">＋ 新增系列</option>
    </select>
    <div v-if="selected === NEW" class="series-new">
      <label :for="`${id}-zh`" class="field-label">系列名稱（中文） <span class="req">必填</span></label>
      <input :id="`${id}-zh`" type="text" :value="values.series_zh" :disabled="disabled" @input="emit('set', { series_zh: $event.target.value, series_en: values.series_en ?? '' })" />
      <label :for="`${id}-en`" class="field-label">系列名稱（English）</label>
      <input :id="`${id}-en`" type="text" lang="en" placeholder="選填" :value="values.series_en" :disabled="disabled" @input="emit('set', { series_zh: values.series_zh ?? '', series_en: $event.target.value })" />
    </div>
    <p v-if="error" class="field-err">{{ error }}</p>
  </div>
</template>

<style scoped>
select { width: 100%; min-height: 44px; }
.series-new { margin-top: 10px; display: grid; gap: 4px; }
.series-new input + .field-label { margin-top: 8px; }
</style>
