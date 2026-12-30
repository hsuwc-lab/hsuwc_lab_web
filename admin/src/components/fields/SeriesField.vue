<script setup>
// 專欄的系列：一個可以打字的格子。打字就搜尋現有系列（lib/series.js，含草稿），點一下選用、同時填好中英文；
// 打的名稱不在清單上，就直接當新系列（下方可以補英文名稱，選填）；清空就是「不屬於任何系列」
// 打開舊文章時不改寫它原本的英文名稱：只有使用者打字或選了才改
import { computed, ref } from 'vue'
import { store } from '../../store.js'
import { seriesOptions, searchSeries } from '../../lib/series.js'

const props = defineProps({
  field: { type: Object, required: true },
  column: { type: String, required: true },
  values: { type: Object, required: true },   // 表單的全部值（要同時讀寫 series_zh、series_en）
  error: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
})
// input 也要宣告（雖然不用）：沒宣告時，RecordPanel 的 @input 會掛到最外層元素，
// 格子裡打字的原生事件冒上去，被當成值寫進表單（變成「[object InputEvent]」）
const emit = defineEmits(['set', 'input'])

const id = computed(() => `f-${props.field.target}-series`)
const open = ref(false)
const options = computed(() => seriesOptions(store.records.columns ?? []))
const zh = computed(() => String(props.values.series_zh ?? ''))
const found = computed(() => searchSeries(options.value, zh.value))
// 清單：打的字還沒完全對上某個系列時才列（已經選好的不再列一次）
const list = computed(() => (found.value.exact && found.value.exact.zh === zh.value.trim() ? [] : found.value.matches))
const isNew = computed(() => Boolean(zh.value.trim()) && !found.value.exact)

function type(text) {
  // 打成某個現有系列的名稱：英文跟著帶；打成新名稱：英文空著讓使用者補
  const exact = searchSeries(options.value, text).exact
  emit('set', { series_zh: text, series_en: exact ? exact.en : (found.value.exact ? '' : props.values.series_en ?? '') })
  open.value = true
}
function choose(option) {
  emit('set', { series_zh: option.zh, series_en: option.en })
  open.value = false
}
</script>

<template>
  <div class="field" :class="{ 'has-error': error }" :data-field="`${field.target}.${column}`">
    <label class="field-label" :for="id">{{ field.label }}</label>
    <input
      :id="id" type="text" :value="values.series_zh" placeholder="打字搜尋或新增系列；空白是不屬於任何系列" :disabled="disabled"
      autocomplete="off" :aria-expanded="open && list.length > 0" :aria-controls="`${id}-list`"
      @input="type($event.target.value)" @focus="open = true" @keydown.esc="open = false"
    />
    <ul v-if="open && list.length" :id="`${id}-list`" class="options">
      <li v-for="o in list" :key="o.zh">
        <button type="button" class="link" :disabled="disabled" @click="choose(o)">{{ o.zh }}{{ o.en ? `／${o.en}` : '' }}</button>
      </li>
    </ul>
    <p v-if="isNew" class="hint">「{{ zh.trim() }}」是新系列，存檔後就會出現在清單裡</p>
    <template v-if="isNew">
      <label :for="`${id}-en`" class="field-label sub">新系列的英文名稱</label>
      <input :id="`${id}-en`" type="text" lang="en" placeholder="選填" :value="values.series_en" :disabled="disabled" @input="emit('set', { series_zh: values.series_zh ?? '', series_en: $event.target.value })" />
    </template>
    <button v-if="zh.trim()" type="button" class="link" :disabled="disabled" @click="emit('set', { series_zh: '', series_en: '' })">改成不屬於任何系列</button>
    <p v-if="error" class="field-err">{{ error }}</p>
  </div>
</template>

<style scoped>
.options { margin-top: 4px; }
.options .link { padding: 6px 0; text-align: left; }
.sub { margin-top: 10px; font-size: 14px; }
</style>
