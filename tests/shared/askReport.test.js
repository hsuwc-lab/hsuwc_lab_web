// 「把這個問題告訴我們」的表單連結：npm test
// settings ask_report_url 填 Google 表單的預填連結，問題那一格的預填值寫 QUESTION，小幫手把它換成訪客的問題
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { linkCodes, reportUrl } from '../../shared/askLinks.js'

const FORM = 'https://docs.google.com/forms/d/e/abc123/viewform?usp=pp_url&entry.111=QUESTION'

test('把 QUESTION 換成編碼過的問題', () => {
  assert.equal(reportUrl(FORM, '碩士班幾月招生'), `https://docs.google.com/forms/d/e/abc123/viewform?usp=pp_url&entry.111=${encodeURIComponent('碩士班幾月招生')}`)
})

test('問題裡的 &、#、換行、表情符號都編碼，不會弄壞網址', () => {
  const question = 'A&B #2\n第二行 🐹 =?'
  const url = reportUrl(FORM, question)
  // 用網址本身解析回來，要拿到一模一樣的問題
  assert.equal(new URL(url).searchParams.get('entry.111'), question)
  assert.equal(new URL(url).hash, '')
})

test('不是 Google 表單的網址：回傳空字串（不顯示連結）', () => {
  for (const template of [
    'http://docs.google.com/forms/d/e/abc/viewform?entry.1=QUESTION',   // 不是 https
    'https://evil.tw/forms/?q=QUESTION',
    'https://docs.google.com.evil.tw/forms/?q=QUESTION',
    'javascript:alert("QUESTION")',
  ]) assert.equal(reportUrl(template, '問題'), '')
})

test('沒有 QUESTION、空白或沒填：回傳空字串', () => {
  assert.equal(reportUrl('https://docs.google.com/forms/d/e/abc/viewform', '問題'), '')
  assert.equal(reportUrl('', '問題'), '')
  assert.equal(reportUrl(undefined, '問題'), '')
})

test('前後的空白不影響', () => {
  assert.equal(reportUrl(`  ${FORM}  `, 'x'), FORM.replace('QUESTION', 'x'))
})

test('連結代碼：不認得的略過，前後空白不影響', () => {
  assert.deepEqual(linkCodes('people-join, email,unknown,,map'), ['people-join', 'email', 'map'])
  assert.deepEqual(linkCodes(undefined), [])
})
