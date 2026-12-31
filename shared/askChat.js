// 小幫手的打招呼、閒聊與可以直接做的事（切換語言、深淺色…）：在比對問答之前先判斷
// 認得的說法在 askVocabulary.js 的 CHAT、COMMANDS；回答的文字在 src/locales 的 ask.chat
// 純函式，前台與後台「試問看看」共用
import { CHAT, COMMANDS } from './askVocabulary.js'

// 句尾常見的語氣詞：「你好呀」「謝謝啦」「晚安喔」都當成同一句
const TRAILING = /[呀啊喔哦啦耶唷嘛囉]+$/u

// 整句比對用的樣子：全形轉半形、小寫，去掉所有標點、符號與空白（「嗨～」「嗨!!」「 嗨 」都是「嗨」），再去掉句尾的語氣詞
function squash(text) {
  return String(text ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .replace(TRAILING, '')
}

// 所有說法先整理好放進一張表：整理後的句子 → { type, id }
function buildTable() {
  const table = new Map()
  for (const [type, groups] of [['chat', CHAT], ['command', COMMANDS]]) {
    for (const [id, phrases] of Object.entries(groups)) {
      for (const phrase of phrases) table.set(squash(phrase), { type, id })
    }
  }
  return table
}
const TABLE = buildTable()

// 一句話是不是閒聊或指令：整句（整理後）和某個說法完全相同才算，回傳 { type: 'chat' | 'command', id }；不是就回傳 null
// 只認整句，是為了不搶走真正的問題：「嗨，請問有收博士生嗎」「有沒有天氣相關的研究」都要照一般問題回答
export function chatIntent(text) {
  const key = squash(text)
  if (!key) return null
  const intent = TABLE.get(key)
  return intent ? { ...intent } : null
}
