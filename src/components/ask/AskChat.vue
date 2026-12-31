<script setup>
// 小幫手對打招呼、閒聊與指令的回答（判斷在 shared/askChat.js，事情在 AskPanel 做完，這裡只負責顯示）
// 只顯示那一句，不出現「你想問的是…」「不是這個？」
//   chat：一句話；打招呼時下面接開頭的問題按鈕
//   command help：「我可以做三件事：」＋「帶我逛網站」＋開頭的問題按鈕
//   command random：隨機一筆（專欄、著作、專題），附「再換一個」
//   command dark／light：「換好了。」或「現在就是深色模式。」
//   command english／chinese：已經是那個語言時說一聲（切換成功時對話會清空，不會看到這一則）
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { docView } from '../../../shared/askDocs.js'
import { faqQuestion, getFeaturedFaqs, randomDoc, randomDocCount } from '../../utils/ask.js'
import { getSetting } from '../../utils/content.js'

const props = defineProps({
  result: { type: Object, required: true },   // { type: 'chat' | 'command', id, … }
})
// tour：按了「帶我逛網站」；pick：按了某一題
const emit = defineEmits(['tour', 'pick'])
const { t, locale } = useI18n()

const isChat = computed(() => props.result.type === 'chat')
const id = computed(() => props.result.id)

// 研究室的簡稱（天氣那一句要用）；沒填簡稱時用全名，不寫死
const lab = computed(() => getSetting('lab_short_name', locale.value) || getSetting('lab_name', locale.value))

// 打招呼與「你會做什麼」下面接開頭的問題按鈕
const showFeatured = computed(() => (isChat.value && id.value === 'hello') || (!isChat.value && id.value === 'help'))

// 隨機的那一筆：一開始用 AskPanel 挑好的（存在對話裡，畫面重新算時才不會一直換），按「再換一個」才重挑
const doc = ref(props.result.doc ?? null)
const view = computed(() => (doc.value ? docView(doc.value, locale.value) : null))
function another() {
  doc.value = randomDoc(`${doc.value.kind}:${doc.value.id}`) ?? doc.value
}
const canChange = computed(() => randomDocCount() > 1)
</script>

<template>
  <div class="ask-chat">
    <p v-if="isChat" class="ask-chat-text">{{ t(`ask.chat.${id}`, { lab }) }}</p>

    <template v-else-if="id === 'help'">
      <p class="ask-chat-text">{{ t('ask.chat.help.lead') }}</p>
      <ol class="ask-chat-list">
        <li>{{ t('ask.chat.help.answer') }}</li>
        <li>{{ t('ask.chat.help.find') }}</li>
        <li>{{ t('ask.chat.help.tour') }}</li>
      </ol>
    </template>

    <template v-else-if="id === 'random' && view">
      <p class="ask-chat-kind">{{ t(`ask.kinds.${doc.kind}`) }}</p>
      <p class="ask-chat-doc">
        <a v-if="view.href" :href="view.href" target="_blank" rel="noopener">{{ view.title }} ↗</a>
        <RouterLink v-else-if="view.to" :to="view.to">{{ view.title }}</RouterLink>
        <span v-if="view.meta" class="ask-chat-meta">{{ view.meta }}</span>
      </p>
      <button v-if="canChange" type="button" class="ask-chat-again" @click="another">{{ t('ask.chat.another') }}</button>
    </template>

    <p v-else-if="id === 'dark' || id === 'light'" class="ask-chat-text">
      {{ result.already ? t(`ask.chat.already.${id}`) : t('ask.chat.done') }}
    </p>

    <p v-else-if="id === 'english' || id === 'chinese'" class="ask-chat-text">{{ t(`ask.chat.already.${id}`) }}</p>

    <ul v-if="showFeatured" class="ask-chat-buttons">
      <li v-if="id === 'help'">
        <button type="button" class="ask-chat-button" @click="emit('tour')">{{ t('ask.tour.start') }}</button>
      </li>
      <li v-for="row in getFeaturedFaqs()" :key="row.id">
        <button type="button" class="ask-chat-button" @click="emit('pick', row.id)">{{ faqQuestion(row, locale) }}</button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.ask-chat p { margin: 0; }
.ask-chat-text { line-height: 1.75; }
.ask-chat-list { margin: 4px 0 0; padding-left: 1.4em; line-height: 1.75; }
.ask-chat-kind { font-size: 0.75rem; font-weight: 600; letter-spacing: 0.06em; color: var(--color-blue); }
.ask-chat .ask-chat-doc { margin-top: 2px; line-height: 1.5; overflow-wrap: anywhere; }
.ask-chat-doc a { color: var(--color-navy); }
.ask-chat-meta { display: block; font-size: 0.8rem; color: var(--color-text-muted); }
.ask-chat-again {
  margin-top: 6px;
  padding: 0;
  font: inherit;
  font-size: 0.85rem;
  color: var(--color-blue);
  text-decoration: underline;
  text-underline-offset: 3px;
  background: none;
  border: 0;
  cursor: pointer;
}
/* 按鈕：同面板開頭的問題按鈕 */
.ask-chat-buttons { display: grid; gap: 6px; margin: 8px 0 0; padding: 0; list-style: none; }
.ask-chat-button {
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
.ask-chat-button:hover { background: var(--color-blue-soft); }
</style>
