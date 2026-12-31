// 獲獎關聯、專題成員、多個網址的共用規則：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  splitUrls, isHttpUrl, isYoutubeUrl, splitNames, isMemberId, memberNames, isAwarded, thesisLinks, newsLinks, tagPairs,
} from '../../shared/related.js'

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

const members = [
  { id: 'm-2025-chen-pohan-ms', name_zh: '陳柏翰', name_en: 'Po-Han Chen' },
  { id: 'm-2026-1-ms', name_zh: '黃子軒', name_en: '' },
]

test('成員 id 依語言換成姓名，純姓名照原樣', () => {
  const text = 'm-2025-chen-pohan-ms、許家瑜、m-2026-1-ms'
  assert.deepEqual(memberNames(text, members, 'zh'), ['陳柏翰', '許家瑜', '黃子軒'])
  assert.deepEqual(memberNames(text, members, 'en'), ['Po-Han Chen', '許家瑜', '黃子軒'])
})

test('找不到的 id 略過，不顯示 id', () => {
  assert.deepEqual(memberNames('m-2099-none-ms、許家瑜', members, 'zh'), ['許家瑜'])
  assert.deepEqual(memberNames(undefined, members, 'zh'), [])
})

test('只有 Award 而且連到這個對象才算獲獎；舊資料沒有欄位也不報錯', () => {
  assert.equal(isAwarded('u-2026-1', [{ category: 'Award', related_id: 'u-2026-1' }]), true)
  assert.equal(isAwarded('u-2026-1', [{ category: 'News', related_id: 'u-2026-1' }]), false)
  assert.equal(isAwarded('u-2026-1', [{ category: 'Award' }]), false)
  assert.equal(isAwarded('', [{ category: 'Award', related_id: '' }]), false)
})

test('論文連結分出臺灣博碩士論文與其他網站，不完整的網址略過', () => {
  assert.deepEqual(thesisLinks('https://hdl.handle.net/11296/abc\nhttps://ir.lib.ncu.edu.tw/x\nabc'), [
    { url: 'https://hdl.handle.net/11296/abc', host: 'hdl.handle.net', isNdltd: true },
    { url: 'https://ir.lib.ncu.edu.tw/x', host: 'ir.lib.ncu.edu.tw', isNdltd: false },
  ])
  assert.deepEqual(thesisLinks('https://ndltd.ncl.edu.tw/cgi-bin/x'), [
    { url: 'https://ndltd.ncl.edu.tw/cgi-bin/x', host: 'ndltd.ncl.edu.tw', isNdltd: true },
  ])
  assert.equal(thesisLinks('https://hdl.handle.net/10000/x')[0].isNdltd, false)
  assert.deepEqual(thesisLinks(undefined), [])
})

test('newsLinks：一行一個，略過不完整的；YouTube 標成影片，其他顯示網域', () => {
  assert.deepEqual(newsLinks('https://news.ncu.edu.tw/a\nabc\nhttps://youtu.be/x'), [
    { url: 'https://news.ncu.edu.tw/a', host: 'news.ncu.edu.tw', isVideo: false },
    { url: 'https://youtu.be/x', host: 'youtu.be', isVideo: true },
  ])
  assert.deepEqual(newsLinks(''), [])
  assert.deepEqual(newsLinks(undefined), [])
})

test('tagPairs：中英文標籤依位置配對；英文缺的是空字串；舊資料沒有 tags_en', () => {
  assert.deepEqual(tagPairs('AI, 健康,教育', 'AI,,Education'), [{ zh: 'AI', en: 'AI' }, { zh: '健康', en: '' }, { zh: '教育', en: 'Education' }])
  assert.deepEqual(tagPairs('AI，健康', undefined), [{ zh: 'AI', en: '' }, { zh: '健康', en: '' }])
  assert.deepEqual(tagPairs('', 'x'), [])
})

test('columnNames：同一個標籤、系列用最新一篇有填英文的名稱（較舊的沒填英文也一樣）', async () => {
  const { columnNames } = await import('../../shared/related.js')
  const names = columnNames([
    { date: '2025-01-01', tags: '健康', tags_en: '', series_zh: '人機共生', series_en: '' },
    { date: '2025-06-01', tags: '健康,AI', tags_en: 'Health,', series_zh: '人機共生', series_en: 'Symbiosis' },
    { date: '2025-03-01', tags: '健康', tags_en: 'Wellness', series_zh: '其他', series_en: '' },
  ])
  assert.equal(names.tag('健康', 'en'), 'Health')
  assert.equal(names.tag('健康', 'zh'), '健康')
  assert.equal(names.tag('AI', 'en'), 'AI')
  assert.equal(names.series('人機共生', 'en'), 'Symbiosis')
  assert.equal(names.series('其他', 'en'), '其他')
})

test('authorNames：空白代表教授；professor、成員 id、直接打的姓名可以混用；找不到的成員 id 略過、不顯示 id', async () => {
  const { authorNames } = await import('../../shared/related.js')
  const professor = { text_zh: '許文錦', text_en: 'Wen-Chin Hsu' }
  const members = [{ id: 'm-2025-chen-pohan-ms', name_zh: '陳品豪', name_en: 'Po-Han Chen' }]
  assert.deepEqual(authorNames('', { members, professor }), ['許文錦 Wen-Chin Hsu'])
  assert.deepEqual(authorNames('professor,王小明、m-2025-chen-pohan-ms', { members, professor }), ['許文錦 Wen-Chin Hsu', '王小明', '陳品豪 Po-Han Chen'])
  assert.deepEqual(authorNames('王小明', { members, professor }), ['王小明'])
  assert.deepEqual(authorNames('m-2019-gone-ms', { members, professor }), [])
  assert.deepEqual(authorNames('~m-2025-chen-pohan-ms', { members, professor }), [])   // 中間畫面用來藏未公開成員
})

test('authorNames：直接輸入的作者可以帶英文名字（中文｜英文），顯示成「中文 英文」', async () => {
  const { authorNames } = await import('../../shared/related.js')
  assert.deepEqual(authorNames('professor,王小明｜Xiaoming Wang,李小華', { professor: { text_zh: '許文錦', text_en: 'Wen-Chin Hsu' } }), ['許文錦 Wen-Chin Hsu', '王小明 Xiaoming Wang', '李小華'])
  assert.deepEqual(authorNames('王小明|Xiaoming Wang'), ['王小明 Xiaoming Wang'])
})
