<script setup>
// 一格文字：一行（text、url、email）或多行（long、lines）。rich 另外用 RichTextField.vue
// 表單元件（EditPanel）決定這一格現在顯示哪個語言的欄位（column），這裡只負責畫面
import { computed } from 'vue'
import { hintInside } from '../../lib/hint.js'

const props = defineProps({
  field: { type: Object, required: true },     // forms.js 的一格
  column: { type: String, required: true },    // 這一格寫試算表的哪一欄（value_zh、text_en…）
  value: { type: String, default: '' },
  error: { type: String, default: '' },        // 儲存前檢查的錯誤
  note: { type: String, default: '' },         // 依內容變化的提示（英文版會顯示中文…）
  disabled: { type: Boolean, default: false }, // 試算表少了這一列
  example: { type: String, default: '' },      // 灰字範例：格子空白時顯示，按 Tab 才帶入（不算自動填好）
})
const emit = defineEmits(['input'])

// 輸入框的 id：表單打開時把游標放進被點到的那一格（EditPanel 依 data-field 找）
const id = computed(() => `f-${props.field.target}-${props.column}`.replace(/[^\w-]/g, '_'))
const isEn = computed(() => props.column.endsWith('_en'))
const multiline = computed(() => ['long', 'lines'].includes(props.field.input))
const type = computed(() => ({ url: 'url', email: 'email' })[props.field.input] ?? 'text')
const required = computed(() => props.field.required && !isEn.value)
const hintId = computed(() => `${id.value}-hint`)
// 說明放進格子裡當灰字（放得下的才放）；有「按 Tab 帶入」的範例時框裡放範例，說明留在下方
const inside = computed(() => (props.example ? '' : hintInside(props.field.hint, multiline.value)))
// 格子空白又有範例時，Tab 先把範例帶進去（游標留在這一格讓使用者改），再按一次 Tab 才離開
const offerExample = computed(() => Boolean(props.example) && !String(props.value ?? '').trim())
function onTab(event) {
  if (!offerExample.value || event.shiftKey || event.isComposing) return
  event.preventDefault()
  emit('input', props.example)
}
</script>

<template>
  <div class="field" :class="{ 'has-error': error }" :data-field="`${field.target}.${column}`">
    <label class="field-label" :for="id">
      {{ field.label }}
      <span v-if="required" class="req">必填</span>
    </label>
    <textarea
      v-if="multiline"
      :id="id"
      :rows="field.input === 'lines' ? 3 : 4"
      :placeholder="example || inside || undefined"
      @keydown.tab="onTab"
      :value="value"
      :lang="isEn ? 'en' : 'zh-Hant'"
      :disabled="disabled"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="hintId"
      @input="emit('input', $event.target.value)"
    ></textarea>
    <input
      v-else
      :id="id"
      :type="type"
      :value="value"
      :lang="isEn ? 'en' : 'zh-Hant'"
      :disabled="disabled"
      :inputmode="{ url: 'url', year: 'numeric' }[field.input]"
      :placeholder="example || inside || (field.input === 'url' ? 'https://' : undefined)"
      @keydown.tab="onTab"
      :list="field.suggestions?.length ? `${id}-list` : undefined"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="hintId"
      @input="emit('input', $event.target.value)"
    />
    <!-- 用過的值（例如補助單位）：可以從清單選，也可以直接打新的 -->
    <datalist v-if="field.suggestions?.length" :id="`${id}-list`">
      <option v-for="item in field.suggestions" :key="item" :value="item"></option>
    </datalist>
    <div :id="hintId">
      <p v-if="error" class="field-err">{{ error }}</p>
      <p v-if="offerExample" class="hint tab-hint">按 Tab 帶入灰字範例，請再自行修改至完整內容。</p>
      <p v-if="field.hint" class="hint" :class="{ 'sr-only': inside }">{{ field.hint }}</p>
      <p v-if="note" class="hint">{{ note }}</p>
    </div>
  </div>
</template>

<style scoped>
.tab-hint { color: var(--blue); }
</style>
