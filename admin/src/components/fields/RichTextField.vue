<script setup>
// 多行說明（加入專題）：上面兩個按鈕替游標所在或選取的每一行加上小標題、列點，不用記符號
// 格式見 lib/richEdit.js；結果在中間的畫面上看
import { computed, nextTick, ref } from 'vue'
import { toggleLines } from '../../lib/richEdit.js'

const props = defineProps({
  field: { type: Object, required: true },
  column: { type: String, required: true },
  value: { type: String, default: '' },
  error: { type: String, default: '' },
  note: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['input'])

const id = computed(() => `f-${props.field.target}-${props.column}`.replace(/[^\w-]/g, '_'))
const isEn = computed(() => props.column.endsWith('_en'))
const hintId = computed(() => `${id.value}-hint`)
const box = ref(null)

async function apply(prefix) {
  const el = box.value
  const result = toggleLines(props.value, el.selectionStart, el.selectionEnd, prefix)
  emit('input', result.text)
  // 等畫面換成新文字後，把選取範圍放回剛才那幾行，可以接著按另一個按鈕
  await nextTick()
  el.focus()
  el.setSelectionRange(result.start, result.end)
}
</script>

<template>
  <div class="field" :class="{ 'has-error': error }" :data-field="`${field.target}.${column}`">
    <label class="field-label" :for="id">{{ field.label }}</label>
    <div class="rich-tools">
      <button type="button" class="btn small" :disabled="disabled" @click="apply('# ')">小標題</button>
      <button type="button" class="btn small" :disabled="disabled" @click="apply('- ')">列點</button>
    </div>
    <textarea
      :id="id"
      ref="box"
      rows="10"
      :value="value"
      :lang="isEn ? 'en' : 'zh-Hant'"
      :disabled="disabled"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="hintId"
      @input="emit('input', $event.target.value)"
    ></textarea>
    <div :id="hintId">
      <p v-if="error" class="field-err">{{ error }}</p>
      <p class="hint">選一行再按按鈕。結果看中間的畫面</p>
      <p v-if="field.hint" class="hint">{{ field.hint }}</p>
      <p v-if="note" class="hint">{{ note }}</p>
    </div>
  </div>
</template>
