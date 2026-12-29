<script setup>
// 中間的前台畫面：同源的 iframe（admin/preview.html）跑真正的前台元件，資料由這裡用 postMessage 傳進去
// 用 iframe 是為了讓前台的樣式、斷點、固定導覽列都和正式網站一樣，也不會和後台的樣式互相影響
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { SOURCE, isOurMessage, toPlain } from '../lib/messages.js'
import { SHEET_IDS } from '../store.js'

const props = defineProps({
  data: { type: Object, required: true },          // toPreviewData 的結果 { data, emptyTargets, offTargets }
  path: { type: String, required: true },          // 前台網址（/zh/undergrad）
  focus: { type: Object, default: () => ({ targets: [] }) },   // 正在編輯的地方：{ targets, scrollTo, n }
  sheetErrors: { type: Array, default: () => [] },
})
const emit = defineEmits(['edit', 'moved', 'sheet'])

const src = `${import.meta.env.BASE_URL}admin/preview.html`
const sheetUrl = (id) => `https://docs.google.com/spreadsheets/d/${id}/edit`

const frame = ref(null)
const box = ref(null)
let ready = false
let lastPath = ''   // iframe 目前的網址：iframe 自己換頁時不再叫它換一次

function send(message) {
  if (ready) frame.value?.contentWindow?.postMessage({ source: SOURCE, ...message }, location.origin)
}
const sendData = () => send({ type: 'data', data: toPlain(props.data.data), emptyTargets: [...props.data.emptyTargets], offTargets: [...props.data.offTargets] })
const sendPath = () => {
  if (props.path === lastPath) return
  lastPath = props.path
  send({ type: 'go', path: props.path })
}

function onMessage(event) {
  if (!isOurMessage(event, location.origin) || event.source !== frame.value?.contentWindow) return
  const message = event.data
  if (message.type === 'ready') {
    ready = true
    lastPath = ''
    sendPath()   // 先告訴它要開哪一頁，再給資料（收到資料才掛載）
    sendData()
    sendFocus()
  } else if (message.type === 'edit') {
    emit('edit', message.target)
  } else if (message.type === 'sheet') {
    emit('sheet', message.tab)
  } else if (message.type === 'moved') {
    lastPath = message.path
    emit('moved', message.path)
  }
}

watch(() => props.data, sendData)
watch(() => props.path, sendPath)
const sendFocus = () => send({ type: 'focus', targets: [...props.focus.targets], scrollTo: props.focus.scrollTo ?? '' })
watch(() => props.focus, sendFocus)

// 中間寬度不到 1280px 時，iframe 用 1280px 寬再等比縮小，前台維持電腦版（前台導覽列 1259px 以下會收合成選單按鈕）；
// 視窗 720px 以下不縮小，直接顯示手機版
const FRAME_WIDTH = 1280
const scale = ref(1)
const frameStyle = ref({})
function fit() {
  const el = box.value
  if (!el) return
  const { width, height } = el.getBoundingClientRect()
  if (window.innerWidth <= 720 || width >= FRAME_WIDTH) {
    scale.value = 1
    frameStyle.value = { width: '100%', height: '100%' }
    return
  }
  scale.value = width / FRAME_WIDTH
  frameStyle.value = { width: `${FRAME_WIDTH}px`, height: `${height / scale.value}px`, transform: `scale(${scale.value})` }
}
let observer
onMounted(() => {
  window.addEventListener('message', onMessage)
  observer = new ResizeObserver(fit)
  observer.observe(box.value)
  fit()
})
onBeforeUnmount(() => {
  window.removeEventListener('message', onMessage)
  observer?.disconnect()
})
</script>

<template>
  <section class="preview">
    <div v-if="sheetErrors.length" class="preview-note is-warn" role="alert">
      <p>試算表有錯誤，今晚的更新會失敗</p>
      <ul><li v-for="error in sheetErrors" :key="error">{{ error }}</li></ul>
    </div>
    <p v-else class="preview-note">
      消息、成員、研究計畫、研究著作、歷屆專題、專欄請先在試算表修改：
      <a :href="sheetUrl(SHEET_IDS.student)" target="_blank" rel="noopener">學生維護</a>、<a :href="sheetUrl(SHEET_IDS.professor)" target="_blank" rel="noopener">教授維護</a>
    </p>
    <div ref="box" class="preview-box">
      <iframe ref="frame" :src="src" title="前台畫面" class="preview-frame" :style="frameStyle"></iframe>
    </div>
  </section>
</template>

<style scoped>
.preview { flex: 1; display: flex; flex-direction: column; min-height: 0; }
.preview-note { flex: none; padding: 8px 20px; font-size: 14px; color: var(--mute); border-bottom: 1px solid var(--rule); background: var(--bg); }
.preview-note a { color: var(--blue); }
.preview-note.is-warn { background: var(--warn); color: var(--warnt); }
.preview-note.is-warn ul { margin-top: 4px; padding-left: 1.2em; list-style: disc; }
.preview-box { flex: 1; position: relative; overflow: hidden; min-height: 0; }
.preview-frame { position: absolute; top: 0; left: 0; border: 0; transform-origin: 0 0; background: #fff; }
</style>
