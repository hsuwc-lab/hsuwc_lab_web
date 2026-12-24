// 獲獎關聯、專題成員、多個網址的共用規則：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { splitUrls, isHttpUrl, isYoutubeUrl, splitNames, isMemberId } from '../../shared/related.js'

test('論文網址用換行分隔，去掉空白行與前後空白', () => {
  assert.deepEqual(splitUrls(' https://a.tw/1 \n\nhttps://b.tw/2'), ['https://a.tw/1', 'https://b.tw/2'])
  assert.deepEqual(splitUrls(undefined), [])
})

test('完整網址要是 http:// 或 https:// 開頭', () => {
  assert.equal(isHttpUrl('https://a.tw/1'), true)
  assert.equal(isHttpUrl('http://a.tw'), true)
  for (const url of ['abc', 'a.tw/1', 'ftp://a.tw', 'https://', ''])
    assert.equal(isHttpUrl(url), false)
})

test('只接受 YouTube 網址', () => {
  for (const url of ['https://youtu.be/abc', 'https://www.youtube.com/watch?v=abc', 'https://m.youtube.com/watch?v=abc'])
    assert.equal(isYoutubeUrl(url), true)
  for (const url of ['http://youtu.be/abc', 'https://youtube.com.evil.tw/x', 'abc', ''])
    assert.equal(isYoutubeUrl(url), false)
})

test('成員可以用半形逗號、全形逗號、頓號分隔', () => {
  assert.deepEqual(splitNames('m-2025-chen-pohan-ms、王小明，李小華, 林采穎'), ['m-2025-chen-pohan-ms', '王小明', '李小華', '林采穎'])
})

test('分得出成員 id 和姓名', () => {
  assert.equal(isMemberId('m-2025-chen-pohan-ms'), true)
  assert.equal(isMemberId('m-2026-1-ms'), true)
  assert.equal(isMemberId('王小明'), false)
})
