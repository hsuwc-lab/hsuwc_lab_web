// 小幫手的比對規則：npm test
// fixtures/ 是 docs/admin/ask/ 的三個檔案的複本：
//   questions.json  320 題，每題 [訪客打的字, 預期結果]
//   faq-draft.json  問答內容
//   docs.json       測試用的搜尋資料（論文、計畫、成員…）
// 調整詞表時，不可為了讓測試通過而改 questions.json 的預期結果
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { analyze, ask, buildIndex } from '../../shared/ask.js'
import { splitFaqRows } from '../../shared/askChat.js'

const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'))
const lines = (text) => String(text ?? '').split('\n').filter(Boolean)

// 和 check.mjs 一樣：每一題的所有問法（中英文的問題＋其他問法）；沒公開的題目也一起測
// 閒聊（type 為 chat）不進問答的索引（shared/askChat.js 的 splitFaqRows）
const faqs = splitFaqRows(read('faq-draft.json')).questions.map((f) => ({
  id: f.id,
  phrases: [f.question_zh, ...lines(f.phrases_zh), f.question_en, ...lines(f.phrases_en)],
}))
const index = buildIndex({ faqs, docs: read('docs.json') })
const questions = read('questions.json')

// 預期結果的寫法（同 docs/admin/ask/check.mjs 開頭的註解）：
//   faq-x      要直接回答這一題
//   ~faq-x     直接回答這一題，或出現在選項裡
//   !          不能直接回答任何一題
//   !faq-x     不能直接回答這一題
//   docs       不直接回答，要找到資料；docs:projects 代表只能找到這一種
//   none       找不到
function passed(want, result) {
  const answer = result.type === 'answer' ? result.faq.id : ''
  const choices = (result.faqs ?? []).map((f) => f.id)
  const kinds = (result.docs ?? []).map((d) => d.kind)
  if (want === 'none') return result.type === 'none'
  if (want === '!') return !answer
  if (want.startsWith('!')) return answer !== want.slice(1)
  if (want.startsWith('~')) return answer === want.slice(1) || choices.includes(want.slice(1))
  if (want.startsWith('docs')) {
    const only = want.split(':')[1]
    return !answer && kinds.length > 0 && (!only || kinds.every((kind) => kind === only))
  }
  return answer === want
}

// 沒過時印出實際結果，方便看是哪裡不對
function describe(result) {
  if (result.type === 'answer') return `直接回答 ${result.faq.id}`
  if (result.type === 'choose') return `列出選項 ${result.faqs.map((f) => f.id).join('、')}`
  if (result.type === 'found') return `找到 ${result.docs.length} 筆資料`
  return '找不到'
}

test(`questions.json 的 ${questions.length} 題都符合預期`, () => {
  const failed = questions
    .map(([text, want]) => ({ text, want, result: ask(text, index) }))
    .filter(({ want, result }) => !passed(want, result))
    .map(({ text, want, result }) => `「${text}」預期 ${want}，結果是${describe(result)}`)
  assert.deepEqual(failed, [])
})

test('四種結果都會出現，而且都有 kinds（陣列）', () => {
  const results = questions.map(([text]) => ask(text, index))
  for (const type of ['answer', 'choose', 'found', 'none']) {
    assert.ok(results.some((r) => r.type === type), `沒有任何一題的結果是 ${type}`)
  }
  for (const result of results) assert.ok(Array.isArray(result.kinds), `${result.type} 沒有 kinds`)
})

test('奇怪的輸入不會報錯；空白與只有標點時找不到', () => {
  const inputs = [
    '',
    '    ',
    '？！。，、…',
    '?!.,;:',
    '研究'.repeat(250),          // 500 字
    'a'.repeat(500),
    '<b>碩士</b><script>alert(1)</script>',
    '.*+?^${}()|[]\\',
    '(((碩士',
    undefined,
    null,
  ]
  for (const text of inputs) {
    const result = ask(text, index)
    assert.ok(['answer', 'choose', 'found', 'none'].includes(result.type))
    assert.ok(Array.isArray(result.kinds))
  }
  // 空白、只有標點：沒有任何意思，一定是找不到
  for (const text of ['', '    ', '？！。，、…', '?!.,;:', undefined]) assert.equal(ask(text, index).type, 'none')
})

test('HTML 標籤當成普通文字：<b>碩士</b> 和「b 碩士 b」看到的詞一樣', () => {
  assert.deepEqual(analyze('<b>碩士</b>'), analyze('b 碩士 b'))
})

test('沒有任何問答與資料時也不會報錯', () => {
  const empty = buildIndex({})
  assert.equal(ask('碩士班怎麼申請', empty).type, 'none')
})

test('直接回答時附上其他可能（others），不含回答的那一題，最多 3 個', () => {
  const answers = questions.map(([text]) => ask(text, index)).filter((r) => r.type === 'answer')
  for (const result of answers) {
    assert.ok(Array.isArray(result.others))
    assert.ok(result.others.length <= 3)
    assert.ok(!result.others.includes(result.faq))
  }
  // 至少有一題真的有其他可能，「不是這個？」才有東西可以列
  assert.ok(answers.some((r) => r.others.length > 0))
})

test('「得過」「看得到」剩下的「得」不會讓兩題對上：問老師得過什麼獎，不會列出論文全文那一題', () => {
  for (const text of ['老師得過什麼獎', '教授得過哪些獎項']) {
    const result = ask(text, index)
    const listed = [result.faq, ...(result.faqs ?? [])].filter(Boolean).map((f) => f.id)
    assert.ok(!listed.includes('faq-pdf'), `「${text}」列出了 ${listed.join('、')}`)
  }
})
