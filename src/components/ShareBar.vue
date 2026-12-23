<script setup>
// 分享列：複製連結、LINE、Facebook、QR code
// 專欄文章（variant="pill"，分享文章網址）與研究成果頁（variant="outline"，分享 /collaborate 短網址）共用
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps({
  url: { type: String, required: true },         // 要分享的完整網址
  heading: { type: String, default: '' },        // 研究成果頁的「分享這一頁」；沒給時用行內的「分享」小字
  variant: { type: String, default: 'pill' },    // pill：圓角小按鈕（專欄）；outline：深藍外框按鈕（研究成果頁）
})

const { t } = useI18n()

const lineUrl = computed(() => `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(props.url)}`)
const facebookUrl = computed(() => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(props.url)}`)

const copied = ref(false)
async function copyLink() {
  try {
    await navigator.clipboard.writeText(props.url)
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  } catch {
    // 瀏覽器不允許複製（例如不是 https）時就不動作
  }
}

// QR code：套件只有按下按鈕才下載（動態 import），沒用到的訪客不用多載一份程式
const dialog = ref(null)
const qrButton = ref(null)
const qrSvg = ref('')
const qrFailed = ref(false)
async function openQr() {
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
function closeQr() {
  dialog.value.close()
}
// 不論是按「關閉」或 Esc，關閉後焦點都回到 QR code 按鈕，鍵盤使用者不會迷路
function onDialogClose() {
  nextTick(() => qrButton.value?.focus())
}
</script>

<template>
  <div class="share" :class="`share-${variant}`">
    <h2 v-if="heading" class="share-heading">{{ heading }}</h2>
    <span v-else class="share-label">{{ t('share.label') }}</span>

    <div class="share-buttons">
      <button type="button" class="share-btn" @click="copyLink">{{ copied ? t('share.copied') : t('share.copyLink') }}</button>
      <a :href="lineUrl" target="_blank" rel="noopener" class="share-btn">LINE</a>
      <a :href="facebookUrl" target="_blank" rel="noopener" class="share-btn">Facebook</a>
      <button ref="qrButton" type="button" class="share-btn" aria-haspopup="dialog" @click="openQr">{{ t('share.qr') }}</button>
    </div>

    <!-- 原生 <dialog>：showModal() 會把焦點留在對話框內，Esc 由瀏覽器處理 -->
    <dialog ref="dialog" class="qr-dialog" :aria-label="t('share.qrTitle')" @close="onDialogClose">
      <h2 class="qr-title">{{ t('share.qrTitle') }}</h2>
      <!-- QR code 不論深淺色模式都是白底黑碼，掃描器才讀得到 -->
      <div v-if="qrSvg" class="qr-code" role="img" :aria-label="t('share.qrAlt', { url })" v-html="qrSvg"></div>
      <p v-else-if="qrFailed" class="qr-error">{{ t('share.qrError') }}</p>
      <p class="qr-url">{{ url }}</p>
      <button type="button" class="btn btn-ghost qr-close" @click="closeQr">{{ t('share.close') }}</button>
    </dialog>
  </div>
</template>

<style scoped>
.share { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.share-buttons { display: flex; flex-wrap: wrap; gap: 8px; }
.share-label { font-size: 0.85rem; color: var(--color-text-muted); }
.share-btn {
  padding: 4px 12px;
  font: inherit;
  font-size: 0.85rem;
  color: var(--color-navy);
  text-decoration: none;
  background: none;
  border: 1px solid var(--color-rule);
  border-radius: 999px;
  cursor: pointer;
}
.share-btn:hover { color: var(--color-navy); background: var(--color-blue-soft); }

/* 研究成果頁：標題在上、深藍外框的方角按鈕（同次要按鈕） */
.share-outline { flex-direction: column; align-items: flex-start; gap: 12px; }
.share-heading { font-size: 1.3rem; font-weight: 400; }
.share-outline .share-btn { padding: 6px 16px; font-size: 0.9rem; border-color: var(--color-navy); border-radius: var(--radius); }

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
