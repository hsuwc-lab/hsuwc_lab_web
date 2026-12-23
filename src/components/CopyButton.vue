<script setup>
// 複製圖示按鈕：按下把 text 複製到剪貼簿，圖示換成打勾 2 秒後還原
// 全站顯示 Email 的地方都用它（研究團隊頁「想加入實驗室？」、研究成果頁、專題研究頁、首頁完整介紹、Footer）
// 顏色用 --icon-btn-color、--icon-btn-hover 調整（深藍底的 Footer 要用淺色）；外觀和 MapButton.vue 一致
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps({
  text: { type: String, required: true },   // 要複製的文字
})

const { t } = useI18n()

const copied = ref(false)
async function copy() {
  try {
    await navigator.clipboard.writeText(props.text)
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  } catch {
    // 瀏覽器不允許複製（例如不是 https）時就不動作，使用者仍可自行反白複製
  }
}
</script>

<template>
  <button
    type="button"
    class="copy-btn"
    :aria-label="copied ? t('share.copied') : t('share.copyEmail')"
    :title="copied ? t('share.copied') : t('share.copyEmail')"
    @click="copy"
  >
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path v-if="copied" d="M5 12.5l4.5 4.5L19 7.5" />
      <template v-else>
        <rect x="9" y="9" width="11" height="11" rx="1.5" />
        <path d="M5 15V5.5A1.5 1.5 0 0 1 6.5 4H15" />
      </template>
    </svg>
    <!-- 螢幕閱讀器會念出「已複製」（畫面上只有圖示變化） -->
    <span class="copy-status" aria-live="polite">{{ copied ? t('share.copied') : '' }}</span>
  </button>
</template>

<style scoped>
.copy-btn {
  position: relative;
  display: inline-flex;
  flex: none;
  padding: 6px;
  color: var(--icon-btn-color, var(--color-blue));
  vertical-align: middle;
  background: transparent;
  border: 0;
  border-radius: var(--radius);
  cursor: pointer;
}
.copy-btn:hover { background: var(--icon-btn-hover, var(--color-blue-soft)); }
.copy-btn:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
.copy-btn svg { width: 18px; height: 18px; }
/* 只給螢幕閱讀器，畫面上不顯示 */
.copy-status {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
