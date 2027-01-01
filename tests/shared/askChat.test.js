// 小幫手的閒聊（問答資料裡 type 為 chat 的列）與切換語言、深淺色：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chatIntent, splitFaqRows, withoutGreeting } from '../../shared/askChat.js'
import { ask, buildIndex } from '../../shared/ask.js'
import { COMMANDS } from '../../shared/askVocabulary.js'

const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'))
const rows = read('faq-draft.json')
const lines = (text) => String(text ?? '').split('\n').filter(Boolean)
const chatRows = rows.filter((row) => row.type === 'chat')
const chatId = (text, data = rows) => chatIntent(text, data)?.row?.id ?? null

// 問答索引的建法和前台一樣：只用問題（type 不是 chat）
const { questions } = splitFaqRows(rows)
const index = buildIndex({
  faqs: questions.map((f) => ({ id: f.id, phrases: [f.question_zh, ...lines(f.phrases_zh), f.question_en, ...lines(f.phrases_en)] })),
  docs: read('docs.json'),
})

test('faq-draft.json 每一種閒聊的每個說法，都找得到那一列', () => {
  assert.equal(chatRows.length, 20)
  for (const row of chatRows) {
    for (const saying of [row.question_zh, row.question_en, ...lines(row.phrases_zh), ...lines(row.phrases_en)]) {
      assert.equal(chatId(saying), row.id, `「${saying}」`)
    }
  }
})

test('標點、空白、大小寫、「～」「!!」、句尾的語氣詞都不影響', () => {
  for (const text of ['嗨～', '嗨!!', '  嗨  ', 'HI', 'Hi!!!', '你好呀', '謝謝啦', '謝謝！！', '晚安喔', 'thank   you']) {
    assert.ok(chatId(text), text)
  }
  assert.equal(chatId("What's   the weather?"), 'chat-weather')
})

test('沒勾 show 的閒聊不算', () => {
  const hidden = rows.map((row) => (row.id === 'chat-joke' ? { ...row, show: false } : row))
  assert.equal(chatId('說個笑話', hidden), null)
})

test('兩列有相同說法時，用 order 在前的那一列', () => {
  const copy = { ...rows.find((r) => r.id === 'chat-cute'), id: 'chat-cute-2', order: 999, answer_zh: '第二份' }
  assert.equal(chatId('你好可愛', [copy, ...rows]), 'chat-cute')
})

test('後面接了別的內容就不算閒聊', () => {
  for (const text of ['嗨，請問有收博士生嗎', '有沒有天氣相關的研究', '謝謝老師的指導', '可愛的水豚論文', '深色模式的論文', '英文論文', '導覽頁在哪裡']) {
    assert.equal(chatIntent(text, rows), null, text)
  }
})

test('空白、只有標點：不是閒聊', () => {
  for (const text of ['', '   ', '!!', '～', undefined]) assert.equal(chatIntent(text, rows), null)
})

test('questions.json 裡只有「你是誰」「今天天氣如何」「what is the weather」會被當成閒聊', () => {
  const caught = read('questions.json').map(([text]) => text).filter((text) => chatIntent(text, rows))
  assert.deepEqual(caught.sort(), ['what is the weather', '你是誰', '今天天氣如何'].sort())
})

test('閒聊不在問答索引裡，也不會出現在選項裡', () => {
  assert.ok(index.faqs.every((f) => !f.id.startsWith('chat-')))
  for (const [text] of read('questions.json')) {
    const result = ask(text, index)
    const listed = [result.faq, ...(result.faqs ?? []), ...(result.others ?? [])].filter(Boolean)
    assert.ok(listed.every((f) => !f.id.startsWith('chat-')), text)
  }
})

test('沒有 type 欄的舊資料：全部當成問題', () => {
  const old = rows.filter((row) => row.type !== 'chat').map(({ type, ...row }) => row)
  assert.equal(splitFaqRows(old).questions.length, old.length)
  assert.equal(splitFaqRows(old).chats.length, 0)
  assert.equal(chatIntent('你是 AI 嗎', old), null)
})

test('開頭是招呼、後面還有問題：去掉招呼再比對，直接回答 faq-phd', () => {
  for (const text of ['嗨，請問有收博士生嗎', 'Hi, are you accepting Ph.D. students?', '你好 有收博士生嗎']) {
    const result = ask(withoutGreeting(text, rows), index)
    assert.equal(result.type, 'answer', text)
    assert.equal(result.faq.id, 'faq-phd', text)
  }
  // 招呼後面沒有接標點或空白：不去掉（「早期的研究」的「早」不是早安）
  assert.equal(withoutGreeting('早期的研究', rows), '早期的研究')
  // 只有招呼：原樣回傳（交給閒聊處理）
  assert.equal(withoutGreeting('嗨！', rows), '嗨！')
})

test('打「帶我逛網站」「導覽」「show me around」：閒聊 chat-tour，附上選身分的按鈕（data: tour）', () => {
  for (const text of ['帶我逛網站', '導覽', 'show me around']) {
    const intent = chatIntent(text, rows)
    assert.equal(intent.row.id, 'chat-tour', text)
    assert.equal(intent.row.data, 'tour')
  }
})

test('切換語言與深淺色仍寫在程式裡，先於閒聊判斷', () => {
  assert.deepEqual(Object.keys(COMMANDS).sort(), ['chinese', 'dark', 'english', 'light'])
  assert.deepEqual(chatIntent('切換英文', rows), { type: 'command', id: 'english' })
  assert.deepEqual(chatIntent('Dark mode', rows), { type: 'command', id: 'dark' })
  assert.deepEqual(chatIntent('淺色模式!', []), { type: 'command', id: 'light' })
})
