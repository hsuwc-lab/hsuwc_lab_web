<script setup>
// DOI＋「帶入」按鈕（著作）：貼上時由外層決定要不要自動查（新增才自動查，編輯已存檔的只在按「帶入」時查）
// 查詢中、查不到、連不上、已經有這篇著作的提示也在這裡；已經有這篇著作時不能帶入
defineProps({
  field: { type: Object, required: true },
  column: { type: String, required: true },
  value: { type: String, default: '' },
  error: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
  status: { type: Object, default: () => ({ loading: false, message: '' }) },   // useRecordForm 的 state.doi
  duplicate: { type: Object, default: null },   // 和現有著作相同：{ id, title }
})
const emit = defineEmits(['input', 'import', 'pasted', 'open'])

// 貼上：先換成貼上的內容（不管游標在哪裡，整格換掉），再通知外層
function onPaste(event) {
  const text = event.clipboardData?.getData('text')
  if (!text) return
  event.preventDefault()
  emit('input', text)
  emit('pasted')
}
</script>

<template>
  <div class="field doi-field" :class="{ 'has-error': error }" :data-field="`${field.target}.${column}`">
    <label class="field-label" :for="`f-${field.target}-${column}`">{{ field.label }}<span class="doi-tag">可自動帶入</span></label>
    <div class="doi-row">
      <input
        :id="`f-${field.target}-${column}`"
        type="text"
        inputmode="url"
        lang="en"
        placeholder="帶入搜尋，例如 10.4018/JGIM.318661"
        :value="value"
        :disabled="disabled"
        :aria-describedby="`f-${field.target}-${column}-hint`"
        @input="emit('input', $event.target.value)"
        @paste="onPaste"
      />
      <button type="button" class="btn small" :disabled="disabled || status.loading || !value.trim() || Boolean(duplicate)" @click="emit('import')">
        {{ status.loading ? '查詢中…' : '帶入' }}
      </button>
    </div>
    <div :id="`f-${field.target}-${column}-hint`">
      <p v-if="status.message" class="doi-msg" role="status">{{ status.message }}</p>
      <p v-if="duplicate" class="doi-msg dup" role="status">
        已經有這篇著作：「{{ duplicate.title }}」
        <button type="button" class="link" @click="emit('open', `publications:${duplicate.id}`)">打開</button>
      </p>
      <p v-if="error" class="field-err">{{ error }}</p>
      <p v-if="field.hint" class="hint">{{ field.hint }}</p>
    </div>
  </div>
</template>

<style scoped>
/* DOI 放在表單最上面、填了能帶入其他欄位：淺藍底＋左側藍色粗線標出來（和「DOI 帶入」的提示同一組顏色） */
.doi-field { padding: 12px 14px 14px; border-left: 3px solid var(--blue); border-radius: 0 4px 4px 0; background: var(--bsoft); }
.doi-field .field-label { color: var(--navy); }
.doi-tag { margin-left: 8px; padding: 1px 6px; border-radius: 4px; font-size: 12px; font-weight: 600; background: var(--blue); color: var(--on); vertical-align: 1px; }
.doi-row { display: flex; gap: 8px; }
.doi-row input { flex: 1; }
.doi-row .btn { flex: none; min-height: 44px; }
.doi-msg { margin-top: 6px; padding: 6px 10px; border-radius: 4px; background: var(--bg); font-size: 14px; }
.doi-msg.dup { background: var(--warn); color: var(--warnt); }
.doi-msg .link { padding: 0 0 0 6px; }
</style>
