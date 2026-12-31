<script setup>
// 中英文欄位的切換捷徑：中文分頁顯示「英文 ›」，按了切到 English 分頁、游標停在同一格的英文；
// 英文分頁顯示「‹ 中文」，按了回到中文分頁、停在原本那一格。另一邊已經有填時加一個 ✓
// 切換分頁與放游標由表單面板做（RecordPanel、EditPanel 的 jumpLang）
defineProps({
  lang: { type: String, required: true },     // 目前的分頁
  label: { type: String, required: true },    // 欄位名稱（螢幕閱讀器用）
  filled: { type: Boolean, default: false },  // 另一個語言已經有填
})
const emit = defineEmits(['jump'])
</script>

<template>
  <button
    type="button" class="lang-jump"
    :aria-label="lang === 'zh' ? `跳到英文：${label}${filled ? '（已填）' : ''}` : `回到中文：${label}`"
    @click="emit('jump')"
  >
    <template v-if="lang === 'zh'">英文<span v-if="filled" class="ok" aria-hidden="true">✓</span> ›</template>
    <template v-else>‹ 中文</template>
  </button>
</template>

<style scoped>
/* 疊在欄位右上角（和欄位名稱同一行），小字、輔助藍，不搶欄位本身 */
.lang-jump {
  position: absolute; top: -6px; right: 0; min-height: 32px; padding: 4px 8px;
  border: 1px solid var(--rule); border-radius: 4px; background: var(--bg);
  font-size: 13px; color: var(--blue); cursor: pointer;
}
.lang-jump:hover, .lang-jump:focus-visible { background: var(--bsoft); }
.ok { margin-left: 3px; color: var(--blue); font-weight: 700; }
</style>
