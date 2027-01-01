// 小幫手的閒聊與切換語言、深淺色：在比對問答之前先判斷
// 純函式，前台與後台「試問看看」共用
//
// 判斷順序：切換語言與深淺色（程式裡的 COMMANDS）→ 閒聊（問答資料裡 type 為 chat 的列）→ 問答比對
// 閒聊的說法與回答都是資料，可以在後台修改；只有切換語言與深淺色是網站的功能，說法留在 askVocabulary.js
import { COMMANDS } from './askVocabulary.js'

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

const lines = (text) => String(text ?? '').split('\n').map((line) => line.trim()).filter(Boolean)

// 一列閒聊的所有說法：中英文的「訪客說的話」與其他說法；兩種語言在任何一頁都認得
function sayingsOf(row) {
  return [row.question_zh, row.question_en, ...lines(row.phrases_zh), ...lines(row.phrases_en)].filter(Boolean)
}

// 算得上閒聊的列：type 是 chat，而且沒有被設成不公開（同步時已經只輸出公開的，這裡再擋一次）
const isChat = (row) => row.type === 'chat' && row.show !== false
const byOrder = (a, b) => (Number(a.order) || Infinity) - (Number(b.order) || Infinity)

// 問答資料 → { questions: 問題, chats: 閒聊 }
// type 空白（或沒有這一欄的舊資料）都當成問題；閒聊不可以進問答比對的索引，所以要先分開
export function splitFaqRows(rows = []) {
  return {
    questions: rows.filter((row) => row.type !== 'chat'),
    chats: rows.filter((row) => row.type === 'chat'),
  }
}

const COMMAND_TABLE = new Map(
  Object.entries(COMMANDS).flatMap(([id, phrases]) => phrases.map((phrase) => [squash(phrase), id])),
)

// 閒聊的說法 → 那一列。兩列有相同說法時用 order 在前的那一列（先放進表的不會被後面的蓋掉）
// 同一份資料不用每次重建：記在 WeakMap 裡（資料換掉時，舊的會自動被回收）
const chatTables = new WeakMap()
function chatTable(rows) {
  if (!chatTables.has(rows)) {
    const table = new Map()
    for (const row of rows.filter(isChat).sort(byOrder)) {
      for (const saying of sayingsOf(row)) {
        const key = squash(saying)
        if (key && !table.has(key)) table.set(key, row)
      }
    }
    chatTables.set(rows, table)
  }
  return chatTables.get(rows)
}

// 一句話是不是切換語言、深淺色或閒聊：整句（整理後）和某個說法完全相同才算
// 回傳 { type: 'command', id } 或 { type: 'chat', row }；都不是就回傳 null
// 只認整句，是為了不搶走真正的問題：「有沒有天氣相關的研究」要照一般問題回答
export function chatIntent(text, rows = []) {
  const key = squash(text)
  if (!key) return null
  if (COMMAND_TABLE.has(key)) return { type: 'command', id: COMMAND_TABLE.get(key) }
  const row = chatTable(rows).get(key)
  return row ? { type: 'chat', row } : null
}

// 招呼：開頭是這幾種閒聊的說法、後面還有問題時（「嗨，請問有收博士生嗎」），先去掉招呼再比對問答
const GREETINGS = ['chat-hello', 'chat-morning', 'chat-afternoon', 'chat-night']
// 招呼後面要接標點或空白才算：「嗨，請問…」要去掉，「早期的研究」的「早」不能去掉
const BREAK = /^[\s\p{P}\p{S}]/u

// 去掉開頭的招呼，回傳剩下要比對的問題；開頭不是招呼（或去掉後什麼都不剩）時原樣回傳
export function withoutGreeting(text, rows = []) {
  const original = String(text ?? '').trim()
  const raw = original.normalize('NFKC')   // 全形轉半形，「嗨，」的全形逗號才認得出是標點
  const lower = raw.toLowerCase()
  const greetings = rows
    .filter((row) => isChat(row) && GREETINGS.includes(row.id))
    .flatMap(sayingsOf)
    .map((saying) => saying.normalize('NFKC').toLowerCase())
    .sort((a, b) => b.length - a.length)   // 長的先比：「hello there」要先於「hello」
  for (const greeting of greetings) {
    if (!lower.startsWith(greeting)) continue
    const rest = raw.slice(greeting.length)
    if (!BREAK.test(rest)) continue
    const question = rest.replace(/^[\s\p{P}\p{S}]+/u, '')
    return question || original
  }
  return original
}
