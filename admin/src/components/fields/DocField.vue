<script setup>
// 專欄內文的 Google 文件（中文或英文一份）：還沒有文件時可以「建立 Google 文件」或貼上已經有的連結；
// 有文件時「打開文件」「換一份」。建立的流程在 useRecordForm 的 createDoc（RecordPanel 傳 create 進來）
import { computed, ref } from 'vue'

const props = defineProps({
  field: { type: Object, required: true },
  column: { type: String, required: true },   // doc_zh 或 doc_en
  value: { type: String, default: '' },
  error: { type: String, default: '' },
  note: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },     // 建立中
  message: { type: String, default: '' },     // 建立失敗、先填標題
  titled: { type: Boolean, default: false },   // 標題有填才能建立（檔名用標題）
  create: { type: Function, default: null },   // () => Promise<{ url } | null>
  replace: { type: Function, default: null },  // 「換一份」：清掉連結，下次建立用新的 key
  unsaved: { type: Array, default: () => [] }, // 連結還沒存的提醒（這一份、另一個語言的）
})
const emit = defineEmits(['input'])

const id = computed(() => `f-${props.field.target}-${props.column}`)
const isEn = computed(() => props.column.endsWith('_en'))
const pasting = ref(false)

// 按下時立刻開新分頁（等 Google 回應才開會被瀏覽器擋下），建好後換成文件網址；失敗時關掉空白分頁
// 新分頁不能反過來控制後台頁面：opener 清掉；被擋下時，畫面上仍有「打開文件」
async function onCreate() {
  const tab = window.open('', '_blank')
  if (tab) tab.opener = null
  const doc = await props.create?.()
  if (doc && tab) tab.location.href = doc.url
  else tab?.close()
}
</script>

<template>
  <div class="field doc-field" :class="{ 'has-error': error }" :data-field="`${field.target}.${column}`">
    <p :id="`${id}-label`" class="field-label">{{ field.label }}</p>
    <template v-if="value.trim()">
      <p class="doc-row">
        <a :href="value" target="_blank" rel="noopener noreferrer" class="btn small">打開文件 ↗</a>
        <button type="button" class="link" :disabled="disabled || busy" @click="replace ? replace() : emit('input', ''); pasting = false">換一份</button>
      </p>
    </template>
    <template v-else>
      <p class="doc-row">
        <button type="button" class="btn small main" :disabled="disabled || busy || !titled" @click="onCreate">{{ busy ? '建立中…' : '建立 Google 文件' }}</button>
        <button type="button" class="link" :disabled="disabled || busy" :aria-expanded="pasting" @click="pasting = !pasting">貼上已經有的連結</button>
      </p>
      <p v-if="!titled" class="hint">先填標題，文件會用標題當檔名</p>
      <template v-if="pasting">
        <input :id="id" type="url" inputmode="url" placeholder="https://docs.google.com/document/d/…" :aria-labelledby="`${id}-label`" :disabled="disabled" @input="emit('input', $event.target.value)" />
        <p class="hint">文件請放在研究室雲端的「專欄」資料夾，不然網站讀不到</p>
      </template>
    </template>
    <p v-for="text in unsaved" :key="text" class="unsaved" role="status">{{ text }}</p>
    <p v-if="message" class="field-err" role="alert">{{ message }}</p>
    <p v-if="error" class="field-err">{{ error }}</p>
    <p v-if="note" class="hint">{{ note }}</p>
    <p v-if="isEn" class="hint">選填，沒有英文文件時，英文頁會顯示中文版</p>
    <p class="hint">內文的修改明天凌晨 3 點更新後會出現在網站上。標題由網頁顯示，文件裡不用再輸入一次</p>
  </div>
</template>

<style scoped>
.doc-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
.doc-row .link { padding: 8px 0; }
.doc-field input { margin-top: 8px; }
/* 連結還沒存：和「未儲存」標籤同一組顏色，一直顯示到存好 */
.unsaved { margin-top: 8px; padding: 6px 10px; border-radius: 4px; background: var(--warn); color: var(--warnt); font-size: 14px; }
</style>
