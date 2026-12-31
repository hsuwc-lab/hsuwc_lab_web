<script setup>
// 右下角的 FAQ 按鈕：圓框裡的水豚頭像＋「FAQ」，按了打開小幫手的面板
// 放在 MainLayout，所以除了 Intro（不用 MainLayout）每一頁都有；換頁時這個元件不會重建
//
// 為什麼面板要動態載入（import()）：面板、對話與比對規則加起來不小，大部分訪客不會打開，
// 第一次載入網站時只帶這顆按鈕，按下去才下載面板
import { nextTick, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AskCapybara from './AskCapybara.vue'
import CopyButton from '../CopyButton.vue'
import { askState, closeAsk, openAsk, resetAsk } from '../../utils/askState.js'
import { getSetting } from '../../utils/content.js'

const { t, locale } = useI18n()

const button = ref(null)
const Panel = shallowRef(null)     // 下載好的面板元件；shallowRef：元件本身不需要被 Vue 深層追蹤
const loadFailed = ref(false)

async function loadPanel() {
  if (Panel.value) return
  loadFailed.value = false
  try {
    Panel.value = (await import('./AskPanel.vue')).default
  } catch {
    // 網路斷線、或網站剛更新而舊檔案已經不在：顯示說明與 Email；下次打開會再試一次
    loadFailed.value = true
  }
}

function toggle() {
  if (askState.open) {
    closeAsk()
  } else {
    openAsk()
    loadPanel()
  }
}

// 面板用 Esc 或「×」關閉後，焦點回到這顆按鈕，鍵盤使用者才不會迷路
function closeAndFocus() {
  closeAsk()
  nextTick(() => button.value?.focus())
}

// 切換語言：對話是舊語言的，清掉重新開始（面板開關不動）
watch(locale, () => resetAsk())

const email = () => getSetting('email', locale.value)
</script>

<template>
  <div class="ask">
    <component :is="Panel" v-if="askState.open && Panel" id="ask-panel" @close="closeAndFocus" />
    <div
      v-else-if="askState.open && loadFailed"
      id="ask-panel"
      class="ask-failed"
      role="region"
      :aria-label="t('ask.title')"
      @keydown.esc="closeAndFocus"
    >
      <p>{{ t('ask.loadFailed') }}</p>
      <p v-if="email()" class="ask-failed-email">
        {{ email() }}
        <CopyButton :text="email()" />
      </p>
      <button type="button" class="ask-failed-close" :aria-label="t('ask.close')" @click="closeAndFocus">×</button>
    </div>

    <button
      ref="button"
      type="button"
      class="ask-button"
      :aria-expanded="askState.open"
      aria-controls="ask-panel"
      @click="toggle"
    >
      <span class="ask-head">
        <AskCapybara :open="askState.open" :wiggle="askState.wiggle" />
      </span>
      FAQ
    </button>
  </div>
</template>

<style scoped>
/* 外觀照 docs/admin/ask/capybara-animation.html：白底、深藍細框、圓框頭像 48px */
.ask-button {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 45;        /* 在頁面內容上面，但在導覽列（50）下面，導覽列的下拉選單不會被蓋住 */
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px 6px 8px;
  font: inherit;
  font-weight: 700;
  color: var(--color-navy);
  background: var(--color-bg);
  border: 1px solid var(--color-navy);
  border-radius: 6px;
  cursor: pointer;
}
.ask-button:focus-visible { outline: 2px solid var(--color-blue); outline-offset: 2px; }
/* 圓框：底色 --color-blue-soft；眼睛（--eye）和底色相同，看起來是挖空的 */
.ask-head {
  width: 48px;
  height: 48px;
  overflow: hidden;
  border-radius: 50%;
  background: var(--color-blue-soft);
  box-shadow: inset 0 0 0 1.5px var(--color-navy);
  --eye: var(--color-blue-soft);
}

/* 720px 以下面板佔滿下方，按鈕會蓋住輸入框，所以面板開著時先藏起來（面板有「×」可以關） */
@media (max-width: 720px) {
  .ask-button[aria-expanded="true"] { display: none; }
}

/* 面板載入失敗時的小框，位置同面板 */
.ask-failed {
  position: fixed;
  right: 20px;
  bottom: 96px;
  z-index: 45;
  width: min(380px, calc(100vw - 40px));
  padding: 16px 40px 16px 16px;
  font-size: 0.92rem;
  color: var(--color-text);
  background: var(--color-bg);
  border: 1px solid var(--color-rule);
  border-top: 3px solid var(--color-navy);
  border-radius: 4px;
}
.ask-failed p { margin: 0; }
.ask-failed p + p { margin-top: 8px; }
.ask-failed-email { display: flex; align-items: center; gap: 4px; }
.ask-failed-close { position: absolute; top: 8px; right: 8px; padding: 4px 8px; font-size: 1.2rem; color: var(--color-text-muted); background: none; border: 0; cursor: pointer; }

/* 列印時不顯示 */
@media print {
  .ask { display: none; }
}
</style>
