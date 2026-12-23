<script setup>
// 分享列：複製連結、LINE、Facebook、QR code
// 專欄文章（variant="pill"，分享文章網址）與研究成果頁（variant="outline"，分享 /collaborate 短網址）共用
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import QrDialog from './QrDialog.vue'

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

// QR code 對話框是共用元件（QrDialog.vue），研究成果頁標題帶的「QR code」按鈕也用它
const qrDialog = ref(null)
</script>

<template>
  <div class="share" :class="`share-${variant}`">
    <h2 v-if="heading" class="share-heading">{{ heading }}</h2>
    <span v-else class="share-label">{{ t('share.label') }}</span>

    <div class="share-buttons">
      <button type="button" class="share-btn" @click="copyLink">{{ copied ? t('share.copied') : t('share.copyLink') }}</button>
      <a :href="lineUrl" target="_blank" rel="noopener" class="share-btn">LINE</a>
      <a :href="facebookUrl" target="_blank" rel="noopener" class="share-btn">Facebook</a>
      <button type="button" class="share-btn" aria-haspopup="dialog" @click="qrDialog.open($event.currentTarget)">{{ t('share.qr') }}</button>
    </div>

    <QrDialog ref="qrDialog" :url="url" />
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

</style>
