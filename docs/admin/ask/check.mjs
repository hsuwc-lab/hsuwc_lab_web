// 用 questions.json 的題目檢查比對規則有沒有答錯
//   node docs/admin/ask/check.mjs                 檢查參考版 match.js
//   node docs/admin/ask/check.mjs shared/ask.js   檢查自己寫的（要 export buildIndex 與 ask）
//
// 預期結果的寫法：
//   faq-x      要直接回答這一題
//   ~faq-x     直接回答這一題，或出現在選項裡
//   !          不能直接回答任何一題
//   !faq-x     不能直接回答這一題
//   docs       不直接回答，要找到資料；docs:projects 代表只能找到這一種
//   none       找不到
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const read = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'))
const file = process.argv[2] ? pathToFileURL(resolve(process.argv[2])) : new URL('./match.js', import.meta.url)
const { buildIndex, ask } = await import(file)

const lines = (text) => String(text ?? '').split('\n').filter(Boolean)
// 沒公開的題目也一起測，所以不看 show；閒聊（type 為 chat）不進問答的索引，不算
const faqs = read('faq-draft.json').filter((f) => f.type !== 'chat').map((f) => ({
  id: f.id, phrases: [f.question_zh, ...lines(f.phrases_zh), f.question_en, ...lines(f.phrases_en)],
}))
const index = buildIndex({ faqs, docs: read('docs.json') })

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

const questions = read('questions.json')
const failed = questions.map(([text, want]) => ({ text, want, result: ask(text, index) })).filter(({ want, result }) => !passed(want, result))
for (const { text, want, result } of failed) {
  const got = result.type === 'answer' ? `直接回答 ${result.faq.id}`
    : result.type === 'choose' ? `列出選項 ${result.faqs.map((f) => f.id).join('、')}`
      : result.type === 'found' ? `找到 ${result.docs.length} 筆資料` : '找不到'
  console.log(`✗ ${text}\n    預期 ${want}，結果是${got}`)
}
console.log(`\n${questions.length} 題，通過 ${questions.length - failed.length}，沒過 ${failed.length}`)
process.exitCode = failed.length ? 1 : 0
