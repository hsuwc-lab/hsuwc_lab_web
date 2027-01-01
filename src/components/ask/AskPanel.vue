<script setup>
// 小幫手的面板：水豚動畫＋招呼語、「帶我逛網站」、開頭的問題按鈕、對話、輸入框
// 由 AskButton 動態載入；面板用 v-if，關閉時整個移除，打開時重新建立（水豚動畫因此每次打開播一次）
// 對話內容不在這個元件裡，在 utils/askState.js，所以關掉再打開、換頁，對話都還在
//
// 不是 modal（對話框）：面板開著時頁面照常可以捲動與點選，焦點也不會被鎖在面板裡
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import AskChat from './AskChat.vue'
import AskPanelCapybara from './AskPanelCapybara.vue'
import AskResult from './AskResult.vue'
import AskTour from './AskTour.vue'
import AskWalker from './AskWalker.vue'
import { goToStop, siteTourStops, startTour } from '../../utils/askTours.js'
import { openFocusTarget } from '../../utils/askUi.js'
import { addMessage, askState } from '../../utils/askState.js'
import { askSite, faqQuestion, getFaq, getFeaturedFaqs, siteChatIntent } from '../../utils/ask.js'
import { theme, toggleTheme } from '../../utils/theme.js'

const emit = defineEmits(['close'])
const { t, locale } = useI18n()

const body = ref(null)    // 會捲動的那一塊
const log = ref(null)     // 對話清單
const input = ref(null)
const text = ref('')

// 新的回答出現時，捲到「那一則的開頭」，而不是捲到最底：
// 答案可能很長，捲到底會先看到結尾，還要往回找開頭
// 只捲面板裡面（改 scrollTop），不用 scrollIntoView，以免後面的頁面也跟著捲
function scrollToLatest() {
  nextTick(() => {
    const latest = log.value?.lastElementChild
    if (latest && body.value) body.value.scrollTop = latest.offsetTop - 8
  })
}

// 放上水豚的回答；question 是訪客原本問的字（找不到時帶進回報表單）
function reply(result, question) {
  addMessage({ from: 'faq', result, question })
  scrollToLatest()
}

// 某一題的答案（點了開頭的問題按鈕，或在選項裡選了它）：不經過比對規則，直接回答
// 先把問題當成訪客說的話放進對話，看起來像訪客問了這一句
function answerFaq(id) {
  const row = getFaq(id)
  if (!row) return
  const question = faqQuestion(row, locale.value)
  addMessage({ from: 'me', text: question })
  reply({ type: 'answer', faq: { id }, others: [], kinds: [] }, question)
}

// 送出打的字：空白不送；上限 100 字由輸入框的 maxlength 擋
// 導覽途中問問題：先把導覽的說明收起來、顯示對話，問完按「繼續導覽」回到原本那一站
// 正在選身分時問問題：離開選身分，回到對話（不然回答被選身分的畫面擋住，要按「取消」才看得到）
function send() {
  const question = text.value.trim()
  if (!question) return
  picking.value = false
  if (askState.tour) askState.tour.paused = true
  addMessage({ from: 'me', text: question })
  // 打招呼、閒聊與指令先判斷（整句都是那些話才算），其他照一般問題比對
  const intent = siteChatIntent(question)
  if (intent) replyChat(intent, question)
  else reply(askSite(question), question)
  text.value = ''
}

// ── 閒聊、切換語言與深淺色（判斷在 shared/askChat.js，回答的畫面在 AskChat.vue）──────
const route = useRoute()

function replyChat(intent, question) {
  if (intent.type === 'chat') {
    // 任何一種閒聊，右下角按鈕的水豚都兩耳一起抖一下
    askState.wiggle++
    reply({ type: 'chat', id: intent.row.id }, question)
  } else {
    runCommand(intent.id, question)
  }
}

// 只剩切換語言與深淺色寫在程式裡：它們是網站的功能，不是內容
function runCommand(id, question) {
  if (id === 'dark' || id === 'light') {
    const already = theme.value === id
    if (!already) toggleTheme()
    reply({ type: 'command', id, already }, question)
  } else if (id === 'english' || id === 'chinese') {
    const lang = id === 'english' ? 'en' : 'zh'
    if (locale.value === lang) {
      reply({ type: 'command', id, already: true }, question)
      return
    }
    // 停在同一頁，只換網址裡的語言（同導覽列的「中文｜EN」）；切換後對話會清空（AskButton 的 resetAsk），所以不另外回答
    router.push({ name: route.name, params: { ...route.params, lang }, query: route.query, hash: route.hash })
  }
}

// 按 Enter 送出。用注音、拼音打字時，Enter 是「選字」，這時不能送出打到一半的字：
// isComposing 為 true 代表還在選字；Safari 選完字的那一下 Enter，isComposing 已經是 false，但 keyCode 是 229，也要擋
// 一律 preventDefault：不讓瀏覽器自己用 Enter 送出表單（否則選字的 Enter 也會送出）
function onInputEnter(event) {
  event.preventDefault()
  if (event.isComposing || event.keyCode === 229) return
  send()
}

// 「都不是」或「不是這個？」（沒有其他可能時）：顯示找不到的說明
function noneOfThese(question) {
  reply({ type: 'none', kinds: [] }, question)
}

// ── 網站導覽 ──────────────────────────────────────────
// 面板的水豚演哪一段（AskPanelCapybara 的 scene）：
//   打開面板時 open（播 go）；導覽途中關掉再打開時 resting（直接停在只剩筆電與咖啡）
//   開始導覽 away（起身離開）；帶路的水豚走回圓圈後面之後 back（坐回來端起咖啡）
const router = useRouter()
const scene = ref(askState.tour ? 'resting' : 'open')
const picking = ref(false)      // 正在選身分
const returning = ref(false)    // 導覽結束、水豚正走回圓圈：這段時間不顯示招呼語（走完才顯示）
const collapsed = ref(false)    // 720px 以下換站時縮成一小條
const isNarrow = () => window.matchMedia('(max-width: 720px)').matches

// 帶路的水豚要知道總站數與第幾站；沒有在導覽時 index 是 -1（走回圓圈）
// 走回去的途中 askState.tour 已經是 null，站數沿用上一次的，路線位置才不會變
const lastCount = ref(0)
const walkerCount = computed(() => (askState.tour ? siteTourStops(askState.tour.who).length : lastCount.value))
const walkerIndex = computed(() => (askState.tour ? askState.tour.index : -1))
watch(walkerCount, (count) => { lastCount.value = count }, { immediate: true })

function onTourStart() {
  picking.value = false
  returning.value = false
  scene.value = 'away'
}

// 回答下方的身分按鈕（閒聊「帶我逛網站」附的 data: tour）：直接開始導覽
// 導覽途中按了就改走新的路線、從第一站開始；面板的水豚已經離開座位，不用再演一次起身
function beginTour(who) {
  const wasTouring = Boolean(askState.tour)
  startTour(router, who)
  if (!wasTouring) onTourStart()
  picking.value = false
  onTourMoved()
}

// 換站：720px 以下縮成一小條，讓出畫面看頁面
function onTourMoved() {
  collapsed.value = isNarrow()
}

// 導覽結束（按了結束、完成，或切換語言時 resetAsk 清掉）：水豚走回去，走完才顯示招呼語
watch(() => askState.tour, (tour, previous) => {
  if (!tour && previous) {
    returning.value = true
    collapsed.value = false
  }
})
function onWalkerHome() {
  returning.value = false
  scene.value = 'back'
}

// 問完問題後「繼續導覽」：回到原本那一站（再換一次頁，訪客可能已經點到別頁）
function resumeTour() {
  askState.tour.paused = false
  goToStop(router, siteTourStops(askState.tour.who)[askState.tour.index])
  onTourMoved()
}

// Esc 關閉；用注音、拼音選字時按的 Esc 是取消選字，不關面板
// 所有按鍵都不再往外傳：首頁的捲動對齊（homeSnap.js）在 window 上聽方向鍵與空白鍵，不能被面板裡的按鍵觸發
function onKeydown(event) {
  event.stopPropagation()
  if (event.key === 'Escape' && !event.isComposing) emit('close')
}

// 在面板裡點了站內連結：720px 以下面板佔滿下方，會擋住要看的頁面，所以收起來；電腦版保持打開
// 站外連結（target="_blank"）開新分頁，面板不用動
function onLinkClick(event) {
  const link = event.target.closest('a')
  if (!link || link.target === '_blank') return
  if (window.matchMedia('(max-width: 720px)').matches) emit('close')
}

// 手機打開鍵盤時，鍵盤會蓋住畫面下方；面板貼在畫面底部，輸入框就被蓋住了
// visualViewport 是「扣掉鍵盤後真正看得到的範圍」，用它算出鍵盤多高，把面板往上推這麼多（CSS 的 --ask-keyboard）
const keyboard = ref(0)
function measureKeyboard() {
  const view = window.visualViewport
  keyboard.value = Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop))
}

// 打開時的焦點：電腦版放在輸入框，可以直接打字；720px 以下或觸控裝置放在面板本身，
// 以免手機一打開就跳出鍵盤、擋住內容（判斷寫在 utils/askUi.js）
const panel = ref(null)
function focusOnOpen() {
  const target = openFocusTarget({
    narrow: window.matchMedia('(max-width: 720px)').matches,
    touch: window.matchMedia('(pointer: coarse)').matches,
  })
  if (target === 'input') input.value?.focus()
  else panel.value?.focus()
}

onMounted(() => {
  nextTick(focusOnOpen)
  window.visualViewport?.addEventListener('resize', measureKeyboard)
  window.visualViewport?.addEventListener('scroll', measureKeyboard)
})
onBeforeUnmount(() => {
  window.visualViewport?.removeEventListener('resize', measureKeyboard)
  window.visualViewport?.removeEventListener('scroll', measureKeyboard)
})
</script>

<template>
  <!-- tabindex="-1"：讓面板本身可以拿到焦點（手機打開時用），但按 Tab 不會停在這裡 -->
  <section
    ref="panel"
    class="ask-panel"
    :class="{ collapsed }"
    tabindex="-1"
    role="region"
    :aria-label="t('ask.title')"
    :style="{ '--ask-keyboard': `${keyboard}px` }"
    @keydown="onKeydown"
    @wheel.passive.stop
    @click="onLinkClick"
  >
    <!-- 標題列：「×」放在這裡，不會在捲動時蓋住對話 -->
    <header class="ask-header">
      <p class="ask-title">{{ t('ask.title') }}</p>
      <button type="button" class="ask-close" :aria-label="t('ask.close')" @click="emit('close')">×</button>
    </header>

    <div ref="body" class="ask-body">
      <!-- 舞台：面板的水豚、招呼語、帶路的水豚與站點路線（位置照 capybara-tour.html） -->
      <div class="ask-stage">
        <div class="ask-seat">
          <AskPanelCapybara :scene="scene" />
        </div>
        <p class="ask-hello" :class="{ hidden: askState.tour || returning }" :aria-hidden="Boolean(askState.tour || returning)">{{ t('ask.greeting') }}</p>
        <AskWalker :count="walkerCount" :index="walkerIndex" @home="onWalkerHome" />
      </div>

      <!-- 選身分、導覽中的說明與按鈕 -->
      <AskTour
        v-if="picking || (askState.tour && !askState.tour.paused)"
        :collapsed="collapsed"
        @start="onTourStart"
        @moved="onTourMoved"
        @expand="collapsed = false"
        @cancel="picking = false"
      />

      <template v-else>
        <ul v-if="!askState.tour" class="ask-chips">
          <li>
            <button type="button" class="ask-chip" @click="picking = true">{{ t('ask.tour.start') }}</button>
          </li>
          <li v-for="row in getFeaturedFaqs()" :key="row.id">
            <button type="button" class="ask-chip" @click="answerFaq(row.id)">{{ faqQuestion(row, locale) }}</button>
          </li>
        </ul>

        <!-- aria-live：新的回答出現時，螢幕閱讀器會念出來（polite：等它念完手上的東西再念） -->
        <ol ref="log" class="ask-log" aria-live="polite">
          <li v-for="message in askState.messages" :key="message.id" :class="`ask-from-${message.from}`">
            <p v-if="message.from === 'me'" class="ask-me">{{ message.text }}</p>
            <AskChat
              v-else-if="message.result.type === 'chat' || message.result.type === 'command'"
              :result="message.result"
              @tour="picking = true"
              @start-tour="beginTour"
              @pick="answerFaq"
            />
            <AskResult
              v-else
              :result="message.result"
              :question="message.question"
              @pick="answerFaq"
              @none="noneOfThese(message.question)"
              @tour="picking = true"
              @start-tour="beginTour"
            />
          </li>
        </ol>

        <button v-if="askState.tour" type="button" class="ask-resume" @click="resumeTour">{{ t('ask.tour.resume') }}</button>
      </template>
    </div>

    <!-- 縮成一小條時不顯示輸入框，讓出畫面 -->
    <form v-show="!collapsed" class="ask-form" @submit.prevent="send">
      <label class="visually-hidden" for="ask-input">{{ t('ask.inputLabel') }}</label>
      <input
        id="ask-input"
        ref="input"
        v-model="text"
        type="text"
        maxlength="100"
        autocomplete="off"
        :placeholder="t('ask.placeholder')"
        @keydown.enter="onInputEnter"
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

.ask-header { display: flex; align-items: center; justify-content: space-between; padding: 4px 6px 4px 16px; border-bottom: 1px solid var(--color-rule); }
.ask-title { margin: 0; font-size: 0.75rem; font-weight: 600; letter-spacing: 0.08em; color: var(--color-blue); }
.ask-panel:focus { outline: none; }
.ask-close {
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
   overscroll-behavior: contain：捲到底再往下滾，不會帶著後面的頁面一起捲
   position: relative：讓裡面每一則的 offsetTop 從這一塊的頂端算起（捲到新回答時要用） */
.ask-body { position: relative; flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 16px; }

/* 舞台：高 116px，面板的水豚（112px）在左下角、疊在帶路的水豚上面（走回去時消失在牠後面） */
.ask-stage { position: relative; height: 116px; margin-bottom: 12px; }
.ask-seat { position: absolute; left: 0; bottom: 0; z-index: 2; }
.ask-hello {
  position: absolute;
  left: 126px;
  right: 0;
  top: 50%;
  margin: 0;
  line-height: 1.7;
  color: var(--color-navy);
  transform: translateY(-50%);
  transition: opacity 0.25s;
}
.ask-hello.hidden { opacity: 0; }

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
/* 「繼續導覽」：同主要按鈕（深藍實心） */
.ask-resume {
  margin-top: 14px;
  padding: 8px 14px;
  font: inherit;
  font-size: 0.92rem;
  color: var(--color-on-navy);
  background: var(--color-navy);
  border: 0;
  border-radius: 4px;
  cursor: pointer;
}
.ask-resume:hover { background: var(--color-blue); }
.ask-log > li { margin-top: 14px; }
/* 訪客說的話靠右、淺藍底；水豚的回答靠左、不加底色 */
.ask-from-me { display: flex; justify-content: flex-end; }
.ask-me { max-width: 85%; margin: 0; padding: 8px 12px; background: var(--color-blue-soft); border-radius: 4px; white-space: pre-line; overflow-wrap: anywhere; }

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
