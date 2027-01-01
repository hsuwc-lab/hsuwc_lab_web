<script setup>
// 小幫手對閒聊與指令的回答（判斷在 shared/askChat.js，事情在 AskPanel 做完，這裡只負責顯示）
// 只顯示那一句，不出現「你想問的是…」「不是這個？」
//   chat：問答資料裡 type 為 chat 的那一列：回答（依語言，沒填時用另一語言，保留換行）＋附上的網站資料＋連結
//         回答的文字都是資料（可以在後台修改），不寫在程式裡
//   command dark／light：「換好了。」或「現在就是深色模式。」
//   command english／chinese：已經是那個語言時說一聲（切換成功時對話會清空，不會看到這一則）
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import AskData from './AskData.vue'
import AskLinks from './AskLinks.vue'
import { faqAnswer, faqDataOf, getChatRow } from '../../utils/ask.js'

const props = defineProps({
  result: { type: Object, required: true },   // { type: 'chat', id } 或 { type: 'command', id, already }
})
// AskData 的按鈕往外傳：pick 開頭的某一題、tour 打開選身分、start-tour 選了身分
const emit = defineEmits(['pick', 'tour', 'start-tour'])
const { t, locale } = useI18n()

// 對話裡只存 id：切換語言時對話會清空，但後台換掉資料時，這樣顯示的才是最新的內容
const row = computed(() => (props.result.type === 'chat' ? getChatRow(props.result.id) : null))
const answer = computed(() => (row.value ? faqAnswer(row.value, locale.value) : ''))
const hasData = computed(() => Boolean(row.value && faqDataOf(row.value, locale.value)))
const id = computed(() => props.result.id)
</script>

<template>
  <div class="ask-chat">
    <template v-if="row">
      <p v-if="answer" class="ask-chat-text">{{ answer }}</p>
      <AskData v-if="hasData" :row="row" @pick="emit('pick', $event)" @tour="emit('tour')" @start-tour="emit('start-tour', $event)" />
      <AskLinks :row="row" />
    </template>

    <p v-else-if="id === 'dark' || id === 'light'" class="ask-chat-text">
      {{ result.already ? t(`ask.chat.already.${id}`) : t('ask.chat.done') }}
    </p>

    <p v-else-if="id === 'english' || id === 'chinese'" class="ask-chat-text">{{ t(`ask.chat.already.${id}`) }}</p>
  </div>
</template>

<style scoped>
.ask-chat p { margin: 0; }
/* 保留資料裡的換行（例如「我可以做三件事：」下面的 1. 2. 3.） */
.ask-chat-text { line-height: 1.75; white-space: pre-line; }
</style>
