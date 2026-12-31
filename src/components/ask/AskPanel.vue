<script setup>
// 小幫手的面板：水豚動畫＋招呼語、開頭的問題按鈕、對話、輸入框
// 由 AskButton 動態載入；面板用 v-if，關閉時整個移除，打開時重新建立（水豚動畫因此每次打開播一次）
// 對話內容不在這個元件裡，在 utils/askState.js，所以關掉再打開、換頁，對話都還在
//
// 不是 modal（對話框）：面板開著時頁面照常可以捲動與點選，焦點也不會被鎖在面板裡
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AskPanelCapybara from './AskPanelCapybara.vue'
import { addMessage, askState } from '../../utils/askState.js'
import { faqAnswer, faqQuestion, getFaq, getFeaturedFaqs } from '../../utils/ask.js'

const emit = defineEmits(['close'])
const { t, locale } = useI18n()

const input = ref(null)
const text = ref('')

// 點開頭的問題按鈕：先把問題當成訪客說的話放進對話，再放上這一題的答案
// 不經過比對規則，按鈕本來就是那一題，直接回答
function pickFeatured(row) {
  addMessage({ from: 'me', text: faqQuestion(row, locale.value) })
  addMessage({ from: 'faq', result: { type: 'answer', faq: { id: row.id }, kinds: [] } })
}

// Esc 關閉；用注音、拼音選字時按的 Esc 是取消選字，不關面板
function onKeydown(event) {
  if (event.key === 'Escape' && !event.isComposing) emit('close')
}

// 手機打開鍵盤時，鍵盤會蓋住畫面下方；面板貼在畫面底部，輸入框就被蓋住了
// visualViewport 是「扣掉鍵盤後真正看得到的範圍」，用它算出鍵盤多高，把面板往上推這麼多（CSS 的 --ask-keyboard）
const keyboard = ref(0)
function measureKeyboard() {
  const view = window.visualViewport
  keyboard.value = Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop))
}

// 打開時焦點移到輸入框，可以直接打字
onMounted(() => {
  nextTick(() => input.value?.focus())
  window.visualViewport?.addEventListener('resize', measureKeyboard)
  window.visualViewport?.addEventListener('scroll', measureKeyboard)
})
onBeforeUnmount(() => {
  window.visualViewport?.removeEventListener('resize', measureKeyboard)
  window.visualViewport?.removeEventListener('scroll', measureKeyboard)
})
</script>

<template>
  <section
    class="ask-panel"
    role="region"
    :aria-label="t('ask.title')"
    :style="{ '--ask-keyboard': `${keyboard}px` }"
    @keydown="onKeydown"
  >
    <button type="button" class="ask-close" :aria-label="t('ask.close')" @click="emit('close')">×</button>

    <div class="ask-body">
      <div class="ask-hello">
        <AskPanelCapybara />
        <p>{{ t('ask.greeting') }}</p>
      </div>

      <ul v-if="getFeaturedFaqs().length" class="ask-chips">
        <li v-for="row in getFeaturedFaqs()" :key="row.id">
          <button type="button" class="ask-chip" @click="pickFeatured(row)">{{ faqQuestion(row, locale) }}</button>
        </li>
      </ul>

      <!-- aria-live：新的回答出現時，螢幕閱讀器會念出來（polite：等它念完手上的東西再念） -->
      <ol class="ask-log" aria-live="polite">
        <li v-for="message in askState.messages" :key="message.id" :class="`ask-from-${message.from}`">
          <p v-if="message.from === 'me'" class="ask-me">{{ message.text }}</p>
          <div v-else-if="getFaq(message.result.faq.id)" class="ask-answer">
            <p class="ask-lead">{{ t('ask.youAsked') }}{{ faqQuestion(getFaq(message.result.faq.id), locale) }}</p>
            <p class="ask-text">{{ faqAnswer(getFaq(message.result.faq.id), locale) }}</p>
          </div>
        </li>
      </ol>
    </div>

    <form class="ask-form" @submit.prevent>
      <label class="visually-hidden" for="ask-input">{{ t('ask.inputLabel') }}</label>
      <input
        id="ask-input"
        ref="input"
        v-model="text"
        type="text"
        maxlength="100"
        autocomplete="off"
        :placeholder="t('ask.placeholder')"
      >
      <button type="submit" class="ask-send">{{ t('ask.send') }}</button>
    </form>
  </section>
</template>

<style scoped>
/* 電腦版：固定在右下角、按鈕的上方；外觀同全站（細框、小圓角、上緣深藍粗線，不用陰影與毛玻璃） */
.ask-panel {
  position: fixed;
  right: 20px;
  bottom: 96px;       /* 按鈕高約 62px＋距底 20px，再留一點空隙 */
  z-index: 45;
  display: flex;
  flex-direction: column;
  width: min(380px, calc(100vw - 40px));
  max-height: 70vh;
  color: var(--color-text);
  background: var(--color-bg);
  border: 1px solid var(--color-rule);
  border-top: 3px solid var(--color-navy);
  border-radius: 4px;
  --paper: var(--color-bg);   /* 水豚動畫的白色部分要和面板底色相同 */
}

.ask-close {
  position: absolute;
  top: 6px;
  right: 6px;
  z-index: 1;
  width: 32px;
  height: 32px;
  font-size: 1.3rem;
  line-height: 1;
  color: var(--color-text-muted);
  background: none;
  border: 0;
  border-radius: 4px;
  cursor: pointer;
}
.ask-close:hover { color: var(--color-navy); background: var(--color-blue-soft); }

/* 捲動的是這一塊（輸入框固定在最下面）
   overscroll-behavior: contain：捲到底再往下滾，不會帶著後面的頁面一起捲 */
.ask-body { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 16px; }

.ask-hello { display: flex; gap: 14px; align-items: center; margin-bottom: 14px; padding-right: 24px; color: var(--color-navy); }
.ask-hello p { margin: 0; line-height: 1.7; }

/* 問題按鈕：文字放不下時換行，不截斷 */
.ask-chips { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.ask-chip {
  width: 100%;
  padding: 8px 14px;
  font: inherit;
  font-size: 0.92rem;
  line-height: 1.5;
  text-align: left;
  color: var(--color-navy);
  background: var(--color-bg);
  border: 1px solid var(--color-rule);
  border-radius: 4px;
  cursor: pointer;
}
.ask-chip:hover { background: var(--color-blue-soft); }

.ask-log { margin: 0; padding: 0; list-style: none; }
.ask-log li { margin-top: 14px; }
/* 訪客說的話靠右、淺藍底；水豚的回答靠左、不加底色 */
.ask-from-me { display: flex; justify-content: flex-end; }
.ask-me { max-width: 85%; margin: 0; padding: 8px 12px; background: var(--color-blue-soft); border-radius: 4px; white-space: pre-line; overflow-wrap: anywhere; }
.ask-answer p { margin: 0; }
.ask-lead { font-size: 0.85rem; color: var(--color-text-muted); }
/* 答案保留試算表裡的換行 */
.ask-answer .ask-text { margin-top: 4px; line-height: 1.75; white-space: pre-line; }

/* 只給螢幕閱讀器念的文字（輸入框的名稱），畫面上看不到 */
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.ask-form { display: flex; gap: 8px; padding: 10px 12px; border-top: 1px solid var(--color-rule); }
.ask-form input {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  font: inherit;
  font-size: 1rem;    /* 16px 以上，iPhone 點進去才不會自動放大頁面 */
  color: var(--color-text);
  background: var(--color-bg);
  border: 1px solid var(--color-rule);
  border-radius: 4px;
}
.ask-form input:focus { outline: 2px solid var(--color-blue); outline-offset: -1px; }
.ask-send {
  padding: 8px 14px;
  font: inherit;
  font-size: 0.92rem;
  color: var(--color-on-navy);
  background: var(--color-navy);
  border: 0;
  border-radius: 4px;
  cursor: pointer;
}
.ask-send:hover { background: var(--color-blue); }

/* 720px 以下：從下方滑上來，佔滿寬度 */
@media (max-width: 720px) {
  .ask-panel {
    right: 0;
    bottom: var(--ask-keyboard, 0px);   /* 鍵盤打開時往上推，輸入框才看得到 */
    left: 0;
    width: auto;
    max-height: calc((100vh - var(--ask-keyboard, 0px)) * 0.85);
    border-right: 0;
    border-left: 0;
    border-radius: 4px 4px 0 0;
  }
}
@media (max-width: 720px) and (prefers-reduced-motion: no-preference) {
  .ask-panel { animation: ask-slide-up 0.25s ease-out; }
}
@keyframes ask-slide-up { from { transform: translateY(100%); } }
</style>
