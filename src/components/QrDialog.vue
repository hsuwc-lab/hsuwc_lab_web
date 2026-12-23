<script setup>
// QR code 對話框：分享列（ShareBar.vue）與研究成果頁標題帶的「QR code」按鈕共用，不要各寫一份
// 用法：<QrDialog ref="qr" :url="…" />，按鈕的 @click 呼叫 qr.value.open($event.currentTarget)
// 傳入按鈕元素，關閉後焦點回到那個按鈕（鍵盤使用者不會迷路）
import { nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps({
  url: { type: String, required: true },   // QR code 的內容（完整網址）
})

const { t } = useI18n()

const dialog = ref(null)
const qrSvg = ref('')
const qrFailed = ref(false)
let returnFocus = null   // 開啟對話框的按鈕

// QR code：套件只有按下按鈕才下載（動態 import），沒用到的訪客不用多載一份程式
async function open(trigger) {
  returnFocus = trigger ?? null
  qrSvg.value = ''
  qrFailed.value = false
  dialog.value.showModal()
  try {
    const { default: qrcode } = await import('qrcode-generator')
    // 0 代表依內容自動選擇大小；M 為中等容錯，印出來有一點髒污也掃得到
    const qr = qrcode(0, 'M')
    // 套件預設只取每個字的低 8 位元（中文會壞掉），改用瀏覽器內建的 UTF-8 轉換
    qrcode.stringToBytes = (text) => Array.from(new TextEncoder().encode(text))
    qr.addData(props.url)
    qr.make()
    // margin 是四周留白（4 格），掃描器要靠留白找到 QR code；scalable 讓 SVG 依 CSS 寬度縮放
    qrSvg.value = qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true })
  } catch {
    // 套件下載失敗（例如網路斷線）：仍顯示網址，並說明無法產生 QR code
    qrFailed.value = true
  }
}
function close() {
  dialog.value.close()
}
// 不論是按「關閉」或 Esc，關閉後焦點都回到開啟它的按鈕
function onClose() {
  nextTick(() => returnFocus?.focus())
}

defineExpose({ open })
</script>

<template>
  <!-- 原生 <dialog>：showModal() 會把焦點留在對話框內，Esc 由瀏覽器處理 -->
  <dialog ref="dialog" class="qr-dialog" :aria-label="t('share.qrTitle')" @close="onClose">
    <h2 class="qr-title">{{ t('share.qrTitle') }}</h2>
    <!-- QR code 不論深淺色模式都是白底黑碼，掃描器才讀得到 -->
    <div v-if="qrSvg" class="qr-code" role="img" :aria-label="t('share.qrAlt', { url })" v-html="qrSvg"></div>
    <p v-else-if="qrFailed" class="qr-error">{{ t('share.qrError') }}</p>
    <p class="qr-url">{{ url }}</p>
    <button type="button" class="btn btn-ghost qr-close" @click="close">{{ t('share.close') }}</button>
  </dialog>
</template>

<style scoped>
.qr-dialog {
  width: min(360px, calc(100vw - 32px));
  padding: 24px;
  color: var(--color-text);
  background: var(--color-bg);
  border: 1px solid var(--color-rule);
  border-radius: var(--radius);
}
.qr-dialog::backdrop { background: var(--color-backdrop); }
.qr-title { margin-bottom: 16px; font-size: 1.2rem; }
.qr-code { padding: 8px; background: var(--color-qr-bg); border-radius: var(--radius); }
.qr-code :deep(svg) { display: block; width: 100%; height: auto; }
.qr-error { padding: 16px; font-size: 0.9rem; color: var(--tag-award-text); background: var(--tag-award-bg); border-radius: var(--radius); }
.qr-url { margin-top: 12px; font-size: 0.85rem; color: var(--color-text-muted); overflow-wrap: anywhere; user-select: all; }
.qr-close { margin-top: 16px; }
</style>
