// 小幫手的打招呼、閒聊與可以直接做的事：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chatIntent } from '../../shared/askChat.js'
import { CHAT, COMMANDS } from '../../shared/askVocabulary.js'

const id = (text) => chatIntent(text)?.id ?? null

test('每一種閒聊，中英文都認得', () => {
  const samples = {
    hello: ['哈囉', '嗨', '你好', 'hi', 'Hello'],
    morning: ['早安', 'good morning'],
    afternoon: ['午安', 'Good afternoon'],
    night: ['晚安', 'good night'],
    thanks: ['謝謝', '謝謝你', 'thanks', 'Thank you'],
    bye: ['掰掰', '再見', 'bye', 'goodbye'],
    who: ['你是誰', '你叫什麼名字', 'who are you', "What's your name?"],
    cute: ['你好可愛', 'you are cute'],
    drink: ['你在喝什麼', 'what are you drinking'],
    weather: ['今天天氣如何', '會下雨嗎', 'what is the weather', 'will it rain'],
    writing: ['你在寫什麼', '你在忙什麼', 'what are you writing'],
    pet: ['可以摸摸你嗎', 'can I pet you'],
    food: ['你喜歡吃什麼', 'what do you like to eat'],
    age: ['你幾歲', 'how old are you'],
    code: ['你會寫程式嗎', 'can you code'],
    joke: ['說個笑話', 'tell me a joke'],
    newyear: ['新年快樂', 'Happy New Year'],
  }
  assert.deepEqual(Object.keys(samples).sort(), Object.keys(CHAT).sort(), '每一種閒聊都要有測試')
  for (const [expected, texts] of Object.entries(samples)) {
    for (const text of texts) assert.deepEqual(chatIntent(text), { type: 'chat', id: expected }, text)
  }
})

test('可以直接做的事，中英文都認得', () => {
  const samples = {
    help: ['你會做什麼', '怎麼用', 'what can you do'],
    random: ['隨便給我看點什麼', 'surprise me'],
    english: ['切換英文', 'switch to English'],
    chinese: ['切換中文', 'switch to Chinese'],
    dark: ['深色模式', 'dark mode'],
    light: ['淺色模式', 'Light Mode'],
  }
  assert.deepEqual(Object.keys(samples).sort(), Object.keys(COMMANDS).sort(), '每一種指令都要有測試')
  for (const [expected, texts] of Object.entries(samples)) {
    for (const text of texts) assert.deepEqual(chatIntent(text), { type: 'command', id: expected }, text)
  }
})

test('標點、空白、大小寫、「～」「!!」、句尾的語氣詞都不影響', () => {
  for (const text of ['嗨～', '嗨!!', '  嗨  ', '嗨！', 'HI', 'Hi!!!', 'hi~', '你好呀', '你好啊～', '謝謝啦', '謝謝！！', '晚安喔', 'Thank you!', 'thank   you']) {
    assert.ok(chatIntent(text), text)
  }
  assert.equal(id('你好呀'), 'hello')
  assert.equal(id("what's   the weather?"), 'weather')
})

test('後面接了別的內容就不算閒聊（照一般問題回答）', () => {
  for (const text of ['嗨，請問有收博士生嗎', '你好，我想做專題', 'hi, are you accepting PhD students', '有沒有天氣相關的研究', '謝謝老師的指導', '可愛的水豚論文', '深色模式的論文', '英文論文', '天氣與心情的研究']) {
    assert.equal(chatIntent(text), null, text)
  }
})

test('空白、只有標點：不是閒聊', () => {
  for (const text of ['', '   ', '!!', '～', undefined, null]) assert.equal(chatIntent(text), null)
})

test('questions.json 裡除了「你是誰」「今天天氣如何」「what is the weather」，沒有任何一題被當成閒聊', () => {
  const questions = JSON.parse(readFileSync(new URL('./fixtures/questions.json', import.meta.url), 'utf8'))
  const allowed = ['你是誰', '今天天氣如何', 'what is the weather']
  const caught = questions.map(([text]) => text).filter((text) => chatIntent(text) && !allowed.includes(text))
  assert.deepEqual(caught, [])
})

test('同一句話只能在一組（否則不知道要怎麼回答）', () => {
  const seen = new Map()
  for (const [group, table] of [['chat', CHAT], ['command', COMMANDS]]) {
    for (const [key, phrases] of Object.entries(table)) {
      for (const phrase of phrases) {
        const intent = chatIntent(phrase)
        assert.deepEqual(intent, { type: group, id: key }, `「${phrase}」被當成 ${JSON.stringify(intent)}`)
        assert.ok(!seen.has(phrase), `「${phrase}」重複出現在 ${seen.get(phrase)} 與 ${key}`)
        seen.set(phrase, key)
      }
    }
  }
})
