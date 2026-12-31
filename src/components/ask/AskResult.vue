<script setup>
// 小幫手的一則回答：依比對結果（shared/ask.js 的 ask）顯示
//   answer：「你想問的是：〈問題〉」＋答案＋網站資料（AskData）＋連結；下方「不是這個？」，點了改列其他可能
//   choose：「你想問的是哪一個？」＋最多 3 題＋「都不是」；另有相關資料時接著列出
//   found：「網站上找到 N 筆相關內容」，依種類分組
//   none：只打了「論文」「最新消息」這種詞時，給那一頁的連結；
//         否則「我找不到這個問題的答案」＋換個說法、訪客導覽的三個頁面、Email、回報表單
//   answer 另有相關資料時加一行「另外找到 N 筆相關內容」，點了才展開
// 前台的面板與後台的「試問看看」都用這個元件，所以只顯示、不改對話：
// 訪客選了某一題或按「都不是」，用 emit 通知外層，由外層決定接下來放什麼
//
// 問答內容一律以純文字顯示（{{ }} 會把 < > 當成文字），不用 v-html
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import CopyButton from '../CopyButton.vue'
import MapButton from '../MapButton.vue'
import { askReportLink, faqAnswer, faqDataOf, faqQuestion, getFaq } from '../../utils/ask.js'
import { getSetting } from '../../utils/content.js'
import { ASK_LINKS, linkCodes } from '../../../shared/askLinks.js'
import { kindPages } from '../../../shared/askDocs.js'
import AskDocList from './AskDocList.vue'
import AskData from './AskData.vue'
import { VISITOR_GUIDE } from '../../utils/visitorGuide.js'
import { chooseLeadKey } from '../../utils/askUi.js'

const props = defineProps({
  result: { type: Object, required: true },   // ask() 的結果
  question: { type: String, default: '' },    // 訪客原本打的字（帶進回報表單）
})
const emit = defineEmits(['pick', 'none'])
const { t, locale } = useI18n()

// 比對結果裡只有 id；要顯示的文字從問答資料拿（依目前語言，沒填時用另一語言）
const rowsOf = (faqs) => (faqs ?? []).map((faq) => getFaq(faq.id)).filter(Boolean)
const answer = computed(() => (props.result.type === 'answer' ? getFaq(props.result.faq.id) : null))

const hasData = computed(() => Boolean(answer.value && faqDataOf(answer.value, locale.value)))

// 「不是這個？」：按了才列出其他可能；沒有其他可能就直接當成找不到
const showOthers = ref(false)
function notThis() {
  if (rowsOf(props.result.others).length) showOthers.value = true
  else emit('none')
}

// 要讓訪客選的題目：choose 的選項，或按了「不是這個？」之後的其他可能
const choices = computed(() => {
  if (props.result.type === 'choose') return rowsOf(props.result.faqs)
  if (answer.value && showOthers.value) return rowsOf(props.result.others)
  return []
})

// 搜尋到的網站資料（第一段的回答、選了某一題、「都不是」都沒有這一項）
const docs = computed(() => props.result.docs ?? [])
// 直接回答時，相關資料先收起來，按了「另外找到 N 筆相關內容」才展開：答案才是重點
const showDocs = ref(false)

// 只打了種類詞（論文、最新消息、老師）、沒有別的線索：不說「找不到」，給那一頁的連結
const pages = computed(() => (props.result.type === 'none' ? kindPages(props.result.kinds) : []))

const isFound = computed(() => props.result.type === 'found' && docs.value.length > 0)
const isNone = computed(() => !answer.value && !choices.value.length && !isFound.value && !pages.value.length)

// 答案下方的連結：頁面用 RouterLink；email、map 直接顯示 Email 與地址（沒填就不顯示）
const email = computed(() => getSetting('email', locale.value))
const address = computed(() => getSetting('address', locale.value))
const mapUrl = computed(() => getSetting('map_url', locale.value))
const pageLinks = computed(() => linkCodes(answer.value?.links)
  .filter((code) => typeof ASK_LINKS[code] === 'object')
  .map((code) => ({ code, to: ASK_LINKS[code] })))
const showEmail = computed(() => linkCodes(answer.value?.links).includes('email') && email.value)
const showMap = computed(() => linkCodes(answer.value?.links).includes('map') && address.value)

const reportLink = computed(() => askReportLink(props.question, locale.value))
</script>

<template>
  <div class="ask-result">
    <template v-if="answer">
      <p class="ask-lead">{{ t('ask.youAsked') }}{{ faqQuestion(answer, locale) }}</p>
      <p v-if="faqAnswer(answer, locale)" class="ask-text">{{ faqAnswer(answer, locale) }}</p>
      <!-- 答案下方附上的網站資料（問答的 data 欄）；沒有資料時不顯示，畫面上不會出現「共 0 項」 -->
      <AskData v-if="hasData" :row="answer" />
      <ul v-if="pageLinks.length" class="ask-links">
        <li v-for="link in pageLinks" :key="link.code">
          <RouterLink :to="link.to">{{ t(`ask.links.${link.code}`) }} →</RouterLink>
        </li>
      </ul>
      <p v-if="showEmail" class="ask-contact">
        <span class="ask-selectable">{{ email }}</span>
        <CopyButton :text="email" />
      </p>
      <p v-if="showMap" class="ask-contact">
        <span>{{ address }}</span>
        <MapButton v-if="mapUrl" :href="mapUrl" />
      </p>
      <button v-if="!showOthers" type="button" class="ask-text-button" @click="notThis">{{ t('ask.notThis') }}</button>
      <template v-if="docs.length">
        <button type="button" class="ask-text-button ask-docs-toggle" :aria-expanded="showDocs" @click="showDocs = !showDocs">
          {{ t('ask.alsoFound', docs.length) }}
        </button>
        <AskDocList v-if="showDocs" :docs="docs" />
      </template>
    </template>

    <template v-if="choices.length">
      <p class="ask-lead">{{ answer ? t('ask.otherChoices') : t(chooseLeadKey(choices.length)) }}</p>
      <ul class="ask-choices">
        <li v-for="row in choices" :key="row.id">
          <button type="button" class="ask-choice" @click="emit('pick', row.id)">{{ faqQuestion(row, locale) }}</button>
        </li>
        <li>
          <button type="button" class="ask-choice ask-choice-none" @click="emit('none')">{{ t('ask.noneOfThese') }}</button>
        </li>
      </ul>
      <template v-if="!answer && docs.length">
        <p class="ask-lead ask-docs-lead">{{ t('ask.relatedFound', docs.length) }}</p>
        <AskDocList :docs="docs" />
      </template>
    </template>

    <template v-if="isFound">
      <p class="ask-text">{{ t('ask.found', docs.length) }}</p>
      <AskDocList :docs="docs" />
    </template>

    <template v-if="pages.length">
      <p class="ask-text">{{ t('ask.kindPage') }}</p>
      <ul class="ask-links">
        <li v-for="code in pages" :key="code">
          <RouterLink :to="ASK_LINKS[code]">{{ t(`ask.links.${code}`) }} →</RouterLink>
        </li>
      </ul>
    </template>

    <!-- 找不到 -->
    <template v-if="isNone">
      <p class="ask-text">{{ t('ask.notFound') }}</p>
      <ol class="ask-steps">
        <li>{{ t('ask.tryAgain') }}</li>
        <li>
          {{ t('ask.seePages') }}
          <ul class="ask-links">
            <li v-for="item in VISITOR_GUIDE" :key="item.label">
              <!-- 「學術合作：研究成果 →」：先說是給誰的，再說會去哪一頁（同首頁訪客導覽的標題與小字連結） -->
              <RouterLink :to="item.to">{{ t(item.label) }}{{ t('ask.guideSeparator') }}{{ t(item.more) }} →</RouterLink>
            </li>
          </ul>
        </li>
        <li v-if="email">
          {{ t('ask.emailUs') }}
          <span class="ask-contact">
            <span class="ask-selectable">{{ email }}</span>
            <CopyButton :text="email" />
          </span>
        </li>
        <li v-if="reportLink">
          <a :href="reportLink" target="_blank" rel="noopener">{{ t('ask.report') }}</a>
        </li>
      </ol>
    </template>
  </div>
</template>

<style scoped>
.ask-result p { margin: 0; }
.ask-lead { font-size: 0.85rem; color: var(--color-text-muted); }
/* 答案保留試算表裡的換行 */
.ask-result .ask-text { margin-top: 4px; line-height: 1.75; white-space: pre-line; overflow-wrap: anywhere; }

.ask-links { display: flex; flex-wrap: wrap; gap: 4px 16px; margin: 8px 0 0; padding: 0; list-style: none; font-size: 0.92rem; }
.ask-links a { color: var(--color-blue); }

.ask-result .ask-contact { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 4px; margin-top: 6px; color: var(--color-navy); }
/* Email 點一下就全選，方便自己複製 */
.ask-selectable { user-select: all; overflow-wrap: anywhere; }

/* 「不是這個？」：文字連結的樣子 */
.ask-text-button {
  margin-top: 8px;
  padding: 0;
  font: inherit;
  font-size: 0.85rem;
  color: var(--color-text-muted);
  text-decoration: underline;
  text-underline-offset: 3px;
  background: none;
  border: 0;
  cursor: pointer;
}
.ask-text-button:hover { color: var(--color-blue); }
/* 「不是這個？」與「另外找到 N 筆相關內容」並排時隔開一點 */
.ask-docs-toggle { margin-left: 14px; }
.ask-result .ask-docs-lead { margin-top: 12px; }

/* 選項：和面板開頭的問題按鈕同樣子；文字放不下時換行 */
.ask-choices { display: grid; gap: 6px; margin: 8px 0 0; padding: 0; list-style: none; }
.ask-choice {
  width: 100%;
  padding: 7px 12px;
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
.ask-choice:hover { background: var(--color-blue-soft); }
.ask-choice-none { color: var(--color-text-muted); }

/* 找不到時的四個建議：編號清單 */
.ask-steps { margin: 8px 0 0; padding-left: 1.4em; font-size: 0.92rem; line-height: 1.7; }
.ask-steps > li + li { margin-top: 6px; }
/* 「學術合作：研究成果 →」比較長，一行一個 */
.ask-steps .ask-links { flex-direction: column; margin-top: 2px; }
.ask-steps .ask-contact { display: inline-flex; margin-top: 0; }
.ask-steps a { color: var(--color-blue); }
</style>
