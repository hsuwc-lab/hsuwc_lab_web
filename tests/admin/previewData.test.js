// 預覽畫面用的資料：試算表現在的內容＋還沒存的修改，整理成和同步後 JSON 一樣的樣子：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { toPreviewData } from '../../admin/src/lib/previewData.js'

const settings = [
  { key: 'people_intro', value_zh: '', value_en: '' },
  { key: 'column_intro', value_zh: '', value_en: 'English only' },
  { key: 'collab_intro', value_zh: '舊', value_en: 'old' },
]
const records = {
  settings,
  members: [
    { id: 'm-2025-a-ms', name_zh: '甲', photo: 'a.png', show: true },
    { id: 'm-2025-b-ms', name_zh: '乙', photo: 'b.png', show: false },
    { id: 'm-2026-c-ms', name_zh: '丙', photo: 'c.png', show: true },
  ],
  columns: [
    { id: 'c-1', title_zh: '上架', doc_zh: 'https://docs.google.com/x', publish: true },
    { id: 'c-2', title_zh: '草稿', publish: false },
    { id: 'c-3', title_zh: '新上架', publish: true },
  ],
  professor: [{ section: '基本資料', key: 'photo', order: null, text_zh: 'prof.png', text_en: '' }],
}
const baseline = {
  members: [{ id: 'm-2025-a-ms', photo: 'a.jpg' }],
  columns: [{ id: 'c-1', content_zh: '<p>內文</p>', content_en: '<p>Body</p>' }],
  professor: [{ section: '基本資料', key: 'photo', order: null, text_zh: 'prof.jpg', text_en: '' }],
}
const placeholders = { 'settings:people_intro': '＋ 填寫頁面說明', 'settings:column_intro': '＋ 填寫頁面說明' }

test('沒勾 show 的成員、沒勾 publish 的專欄不在預覽資料裡', () => {
  const { data } = toPreviewData({ records, baseline, edits: {}, placeholders })
  assert.deepEqual(data.members.map((m) => m.id), ['m-2025-a-ms', 'm-2026-c-ms'])
  assert.deepEqual(data.columns.map((c) => c.id), ['c-1', 'c-3'])
})

test('還沒存的內容蓋過試算表的內容', () => {
  const edits = { 'settings:collab_intro': { value_zh: '新的', value_en: 'old' } }
  const { data } = toPreviewData({ records, baseline, edits, placeholders })
  assert.equal(data.settings.find((s) => s.key === 'collab_intro').value_zh, '新的')
  assert.equal(records.settings[2].value_zh, '舊')   // 不改到傳進來的資料
})

test('專欄內文與照片檔名依 id 從上次同步的資料補上，沒有就是空字串', () => {
  const { data } = toPreviewData({ records, baseline, edits: {}, placeholders })
  assert.equal(data.columns[0].content_zh, '<p>內文</p>')
  assert.equal(data.columns[0].content_en, '<p>Body</p>')
  assert.equal(data.columns[1].content_zh, '')
  assert.equal('doc_zh' in data.columns[0], false)
  assert.equal(data.members[0].photo, 'a.jpg')
  assert.equal(data.members[1].photo, '')
  assert.equal(data.professor[0].text_zh, 'prof.jpg')
})

test('說明中英文都空白時填入提示文字，只空白一種語言時不補', () => {
  const { data, emptyTargets } = toPreviewData({ records, baseline, edits: {}, placeholders })
  assert.equal(data.settings.find((s) => s.key === 'people_intro').value_zh, '＋ 填寫頁面說明')
  assert.equal(data.settings.find((s) => s.key === 'column_intro').value_zh, '')
  assert.deepEqual(emptyTargets, ['settings:people_intro'])
})

test('打字清空後也會換成提示文字', () => {
  const edits = { 'settings:collab_intro': { value_zh: ' ', value_en: '' } }
  const { emptyTargets } = toPreviewData({ records, baseline, edits, placeholders: { 'settings:collab_intro': '＋' } })
  assert.deepEqual(emptyTargets, ['settings:collab_intro'])
})

test('教授基本資料空白時也填提示文字；少了那一列就補一列', () => {
  const records = {
    settings: [], professor: [{ section: '基本資料', key: 'tagline', order: null, period: '', text_zh: '', text_en: '' }],
  }
  const { data, emptyTargets } = toPreviewData({
    records, baseline: {}, edits: {},
    placeholders: { 'professor:基本資料|tagline': '＋ 填寫標語', 'professor:基本資料|roles': '＋ 填寫其他職稱' },
  })
  assert.deepEqual(emptyTargets, ['professor:基本資料|tagline', 'professor:基本資料|roles'])
  assert.equal(data.professor.find((r) => r.key === 'tagline').text_zh, '＋ 填寫標語')
  assert.deepEqual(data.professor.find((r) => r.key === 'roles'), { section: '基本資料', key: 'roles', order: null, period: '', text_zh: '＋ 填寫其他職稱', text_en: '' })
})
