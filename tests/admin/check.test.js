// 儲存前的檢查：必填、網址、Email：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkFields, checkList } from '../../admin/src/lib/check.js'

const name = { target: 'professor:基本資料|name', label: '姓名', input: 'text', languages: 2, required: true }
const orcid = { target: 'professor:基本資料|orcid_url', label: 'ORCID', input: 'url', languages: 1 }
const cv = { target: 'professor:基本資料|cv_url', label: 'CV', input: 'url', languages: 2 }
const email = { target: 'settings:email', label: 'Email', input: 'email', languages: 1 }
const fields = [name, orcid, cv, email]

const values = (over = {}) => ({
  'professor:基本資料|name': { text_zh: '許文錦', text_en: '' },
  'professor:基本資料|orcid_url': { text_zh: '' },
  'professor:基本資料|cv_url': { text_zh: '', text_en: '' },
  'settings:email': { value_zh: '' },
  ...over,
})

test('都填對、選填空白：沒有錯誤', () => {
  assert.deepEqual(checkFields(fields, values()), {})
})

test('必填的中文空白（只有空白字元也算）', () => {
  assert.deepEqual(checkFields(fields, values({ 'professor:基本資料|name': { text_zh: '  ', text_en: 'Hsu' } })), {
    'professor:基本資料|name.text_zh': '必填',
  })
})

test('網址不是 http:// 或 https:// 開頭', () => {
  const result = checkFields(fields, values({
    'professor:基本資料|orcid_url': { text_zh: 'orcid.org/0000' },
    'professor:基本資料|cv_url': { text_zh: 'https://a.tw/cv.pdf', text_en: 'www.b.tw' },
  }))
  assert.deepEqual(result, {
    'professor:基本資料|orcid_url.text_zh': '請貼上完整網址，開頭是 https://',
    'professor:基本資料|cv_url.text_en': '請貼上完整網址，開頭是 https://',
  })
  assert.deepEqual(checkFields(fields, values({ 'professor:基本資料|orcid_url': { text_zh: 'HTTP://x.org' } })), {})
})

test('Email 沒有 @', () => {
  assert.deepEqual(checkFields(fields, values({ 'settings:email': { value_zh: 'lab.ncu.edu.tw' } })), {
    'settings:email.value_zh': 'Email 格式不對',
  })
})

test('清單：每一項的必填、沒選圖示', () => {
  const fields = [
    { key: 'title', label: '名稱', input: 'text', languages: 2, required: true },
    { key: 'icon', label: '圖示', input: 'icon', languages: 1, required: true },
  ]
  const items = [
    { key: 'a', values: { title_zh: '人機互動', title_en: '', icon: 'users' } },
    { key: 'b', values: { title_zh: '', title_en: 'New', icon: '' } },
  ]
  assert.deepEqual(checkList(fields, items), { 'b.title_zh': '必填', 'b.icon': '請選一個圖示' })
})
