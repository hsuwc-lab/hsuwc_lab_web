<script setup>
// 區塊底部的「往下」提示：一個細線箭頭，點擊後捲到下一個區塊
// 用在首頁 ①～④ 的底部（⑤ 是最後一個區塊，不放）；只在「一區塊一頁」啟用時顯示（條件同 utils/homeCollapse.js 的 COLLAPSE_QUERY）
// 父層區塊需為定位元素（position: relative 或 sticky），箭頭放在區塊的下內距裡，不會蓋到內容
// 用 <a href> 而不是按鈕：沒有 JavaScript 時仍能跳到該區塊，鍵盤也能用 Tab 停下、Enter 觸發
import { useI18n } from 'vue-i18n'
import { scrollToSection } from '../../utils/homeSnap.js'

defineProps({
  to: { type: String, required: true },  // 下一個區塊的 id，例如 '#research'；'#profile' 代表收合完成的位置
})

const { t } = useI18n()
</script>

<template>
  <!-- 不改網址：交給 homeSnap 捲到和停靠點相同的位置（router 的 hash 捲動會多留一段空白） -->
  <a :href="to" class="scroll-hint" :aria-label="t('home.nextSection')" @click.prevent="scrollToSection(to)">
    <svg viewBox="0 0 24 12" width="24" height="12" aria-hidden="true">
      <path d="M2 2l10 8 10-8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  </a>
</template>

<style scoped>
.scroll-hint { display: none; }

@media (min-width: 961px) and (min-height: 640px) and (prefers-reduced-motion: no-preference) {
  .scroll-hint {
    position: absolute;
    bottom: 8px;
    left: 50%;
    display: grid;
    place-items: center;
    width: 44px;          /* 點擊範圍比箭頭大，比較好按 */
    height: 32px;
    margin-left: -22px;   /* 用 margin 置中，transform 留給下方的動畫 */
    color: var(--color-text-muted);
    opacity: 0.7;
  }
  .scroll-hint:hover,
  .scroll-hint:focus-visible { color: var(--color-navy); opacity: 1; }

  /* 進頁 1 秒後輕輕往下點三次就停，不一直跳動 */
  .scroll-hint svg { animation: hint-nudge 2.4s ease-in-out 1s 3; }
}
@keyframes hint-nudge {
  0%, 100% { transform: none; }
  50% { transform: translateY(4px); }
}
</style>
