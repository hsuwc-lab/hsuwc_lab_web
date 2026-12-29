// DOI 帶入：拆 DOI、Crossref 的資料轉成著作欄位、帶入時不蓋掉使用者填的：npm test
// Crossref 的回應存在 fixtures/crossref.json（只留必要欄位），測試不連網路
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseDois, fromCrossref, mergeImported } from '../../admin/src/lib/doi.js'
import { lookupDoi } from '../../admin/src/crossref.js'

const crossref = JSON.parse(readFileSync(new URL('./fixtures/crossref.json', import.meta.url)))

test('parseDois：去掉網址、保留原本大小寫', () => {
  assert.deepEqual(parseDois('https://doi.org/10.4018/JGIM.318661'), ['10.4018/JGIM.318661'])
  assert.deepEqual(parseDois('doi:10.4018/JGIM.318661'), ['10.4018/JGIM.318661'])
  assert.deepEqual(parseDois('http://dx.doi.org/10.1177/0165551518782824'), ['10.1177/0165551518782824'])
})
test('parseDois：換行、空格、半形與全形逗號、頓號、分號都能拆', () => {
  const text = '10.1234/a\n10.1234/b 10.1234/c,10.1234/d，10.1234/e、10.1234/f;10.1234/g；10.1234/h'
  assert.deepEqual(parseDois(text), ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((x) => `10.1234/${x}`))
})
test('parseDois：DOI 裡的括號完整保留；外圍的中文標點去掉', () => {
  assert.deepEqual(parseDois('10.6656/MR.202101_40(1).CNI021'), ['10.6656/MR.202101_40(1).CNI021'])
  assert.deepEqual(parseDois('（10.4018/JGIM.318661）。'), ['10.4018/JGIM.318661'])
  assert.deepEqual(parseDois('(10.4018/JGIM.318661).'), ['10.4018/JGIM.318661'])
  assert.deepEqual(parseDois('見 10.6656/MR.202101_40(1).CNI021。'), ['10.6656/MR.202101_40(1).CNI021'])
})
test('parseDois：重複的只留一個（不分大小寫）；沒有 DOI 是空陣列', () => {
  assert.deepEqual(parseDois('10.4018/JGIM.318661 10.4018/jgim.318661'), ['10.4018/JGIM.318661'])
  assert.deepEqual(parseDois('沒有 DOI'), [])
  assert.deepEqual(parseDois(''), [])
})

test('fromCrossref：JGIM 標題接副標題、卷期頁', () => {
  const values = fromCrossref(crossref['10.4018/JGIM.318661'])
  assert.equal(values.title, 'Semantic Technology and Anthropomorphism: Exploring the Impacts of Voice Assistant Personality on User Trust, Perceived Risk, and Attitude')
  assert.equal(values.details, 'Vol. 31, No. 1, pp. 1–21')
  assert.equal(values.type, 'journal')
  assert.equal(values.venue, 'Journal of Global Information Management')
  assert.equal(values.year, '2023')
})
test('fromCrossref：年份先用 published-print，沒有才用 issued', () => {
  assert.equal(fromCrossref(crossref['10.1177/0165551518782824']).year, '2019')
  const { ['published-print']: _, ...noPrint } = crossref['10.1177/0165551518782824']
  assert.equal(fromCrossref(noPrint).year, '2018')
})
test('fromCrossref：研討會的 details 是「地點, pp. 頁碼」', () => {
  const values = fromCrossref(crossref['10.1109/InCIT60207.2023.10413100'])
  assert.equal(values.type, 'conference')
  assert.equal(values.details, 'Chiang Rai, Thailand, pp. 86–91')
})
test('fromCrossref：只有文章編號不加 pp.；作者、HTML、缺欄位、不認得的類型', () => {
  const message = {
    type: 'posted-content', title: ['<i>Big</i> data &amp; health'], volume: '76', page: '103604',
    author: [{ given: 'Wen-Chin', family: 'Hsu' }, { name: 'HCI Consortium' }],
  }
  const values = fromCrossref(message)
  assert.equal(values.details, 'Vol. 76, 103604')
  assert.equal(values.authors, 'Wen-Chin Hsu, HCI Consortium')
  assert.equal(values.title, 'Big data & health')
  assert.equal(values.type, '')
  assert.equal(values.venue, '')
  assert.equal(values.year, '')
  assert.equal(fromCrossref({ 'article-number': 'e12' }).details, 'e12')
})

test('mergeImported：空白的、之前帶入的、複製來還沒改的換成新的並鎖定；使用者填的保留', () => {
  const values = { title: '我自己打的標題', authors: '', venue: '舊期刊', year: '2020', type: 'journal', details: '' }
  const imported = { title: 'Crossref 標題', authors: 'A, B', venue: '新期刊', year: '2023', type: 'conference', details: '' }
  const result = mergeImported({ values, imported, replaceable: ['venue', 'year'] })
  assert.equal(result.values.title, '我自己打的標題')
  assert.equal(result.values.authors, 'A, B')
  assert.equal(result.values.venue, '新期刊')
  assert.equal(result.values.year, '2023')
  assert.equal(result.values.type, 'journal')
  assert.deepEqual(result.locked.sort(), ['authors', 'venue', 'year'])
  assert.deepEqual(result.kept.sort(), ['title', 'type'])
})
test('mergeImported：帶入值是空白的欄位不鎖定；之前帶入、這次空白的清掉', () => {
  const result = mergeImported({ values: { details: 'Vol. 1', venue: '' }, imported: { details: '', venue: '' }, replaceable: ['details'] })
  assert.deepEqual(result.locked, [])
  assert.equal(result.values.details, '')
})

test('lookupDoi：200 是 found、404 是 notFound、其他錯誤是 network；不帶個人資料', async () => {
  const realFetch = globalThis.fetch
  const urls = []
  try {
    globalThis.fetch = async (url, options) => {
      urls.push({ url, headers: options?.headers })
      return { ok: true, status: 200, json: async () => ({ message: crossref['10.4018/JGIM.318661'] }) }
    }
    const found = await lookupDoi('10.6656/MR.202101_40(1).CNI021')
    assert.equal(found.status, 'found')
    assert.equal(found.values.details, 'Vol. 31, No. 1, pp. 1–21')
    assert.equal(urls[0].url, 'https://api.crossref.org/works/10.6656%2FMR.202101_40(1).CNI021')
    assert.equal(urls[0].headers, undefined)
    globalThis.fetch = async () => ({ ok: false, status: 404 })
    assert.deepEqual(await lookupDoi('10.1/x'), { status: 'notFound' })
    globalThis.fetch = async () => ({ ok: false, status: 503 })
    assert.deepEqual(await lookupDoi('10.1/x'), { status: 'network' })
    globalThis.fetch = async () => { throw new TypeError('Failed to fetch') }
    assert.deepEqual(await lookupDoi('10.1/x'), { status: 'network' })
  } finally {
    globalThis.fetch = realFetch
  }
})
