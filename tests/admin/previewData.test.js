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

test('沒勾 publish 的專欄（草稿）也在預覽資料裡、標成公開才看得到，並列在 offTargets（階段 8）', () => {
  const { data, offTargets } = toPreviewData({ records, baseline, edits: {}, placeholders })
  assert.deepEqual(data.columns.map((c) => [c.id, c.publish]), [['c-1', true], ['c-2', true], ['c-3', true]])
  assert.ok(offTargets.includes('columns:c-2'))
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
  assert.equal(data.columns.find((c) => c.id === 'c-3').content_zh, '<p>內文更新後才會出現在這裡</p>')   // 還沒同步過內文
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

test('清單還沒存的內容取代整個區塊，order 照清單的順序；新的研究領域用暫時的 id', () => {
  const records = {
    settings: [],
    professor: [
      { section: '經歷', key: '', order: 1, period: '', text_zh: 'A', text_en: '' },
      { section: '學歷', key: '', order: 1, period: '', text_zh: '博士', text_en: '' },
    ],
    research: [{ id: 'hci', order: 1, title_zh: '人機互動', title_en: '', desc_zh: '', desc_en: '', icon: 'users' }],
  }
  const lists = [
    { tab: 'professor', section: '經歷', items: [{ key: 'k1', values: { period: '', text_zh: 'B', text_en: '' } }, { key: 'k2', values: { period: '', text_zh: 'A', text_en: '' } }] },
    { tab: 'research', items: [{ key: 'k3', values: { id: '', title_zh: '新', title_en: '', desc_zh: '', desc_en: '', icon: 'book' } }, { key: 'k4', values: records.research[0] }] },
  ]
  const { data } = toPreviewData({ records, baseline: {}, edits: {}, placeholders: {}, lists })
  assert.deepEqual(data.professor.filter((r) => r.section === '經歷').map((r) => [r.text_zh, r.order]), [['B', 1], ['A', 2]])
  assert.equal(data.professor.filter((r) => r.section === '學歷').length, 1)
  assert.deepEqual(data.research.map((r) => [r.id, r.order]), [['new-k3', 1], ['hci', 2]])
})

test('空的清單在中間畫面放一項提示', () => {
  const records = { settings: [], professor: [], research: [] }
  const { data, emptyTargets } = toPreviewData({
    records, baseline: {}, edits: {}, placeholders: {},
    listPlaceholders: { 'professor:學歷': '＋ 新增學歷', research: '＋ 新增研究領域' },
  })
  assert.deepEqual(emptyTargets, ['professor:學歷', 'research'])
  assert.equal(data.professor[0].section, '學歷')
  assert.equal(data.professor[0].text_zh, '＋ 新增學歷')
  assert.equal(data.research[0].title_zh, '＋ 新增研究領域')
})

test('還沒上傳的新照片（blob: 網址）直接放進教授照片；沒有時用上次同步的照片', () => {
  const records = { settings: [], professor: [{ section: '基本資料', key: 'photo', order: null, period: '', text_zh: 'professor-20261225-220509.jpg', text_en: '' }] }
  const baseline = { professor: [{ section: '基本資料', key: 'photo', text_zh: 'old.jpg', text_en: '' }] }
  const photoOf = (photo) => toPreviewData({ records, baseline, edits: {}, placeholders: {}, photo }).data.professor[0].text_zh
  assert.equal(photoOf(undefined), 'old.jpg')
  assert.equal(photoOf('blob:http://localhost/abc'), 'blob:http://localhost/abc')
})

test('還沒存的一筆（drafts）：修改的換掉那一筆，新增的放進清單', () => {
  const news = [{ id: 'n-1', title_zh: '舊', category: 'News', date: '2026-12-01' }]
  const drafts = [
    { tab: 'news', id: 'n-1', values: { title_zh: '新' } },
    { tab: 'news', id: 'new', values: { title_zh: '剛新增', category: 'Award', date: '2026-12-29' }, isNew: true },
  ]
  const { data } = toPreviewData({ records: { ...records, news }, baseline, edits: {}, placeholders: {}, drafts })
  assert.deepEqual(data.news.map((n) => [n.id, n.title_zh]), [['n-1', '新'], ['new', '剛新增']])
})

test('沒公開的成員在中間畫面照樣出現，列在 offTargets；選好的新照片（blob:）直接顯示', () => {
  const drafts = [{ tab: 'members', id: 'm-2025-a-ms', values: { photo: 'blob:http://x/1' } }]
  const { data, offTargets } = toPreviewData({ records, baseline, edits: {}, placeholders: {}, drafts })
  assert.deepEqual(data.members.map((m) => m.id), ['m-2025-a-ms', 'm-2025-b-ms', 'm-2026-c-ms'])
  assert.ok(data.members.every((m) => m.show))
  assert.deepEqual(offTargets, ['members:m-2025-b-ms', 'columns:c-2'])
  assert.equal(data.members[0].photo, 'blob:http://x/1')
})

test('專題：沒公開的也出現並列在 offTargets；專題與計畫裡未公開的成員從該筆拿掉（姓名不會顯示），表單的值不受影響', () => {
  const more = {
    ...records,
    undergrad_projects: [
      { id: 'u-2025-1', year: 2025, title_zh: '公開', members: '甲、m-2025-b-ms,m-2025-a-ms', show: true },
      { id: 'u-2025-2', year: 2025, title_zh: '沒公開', members: '', show: false },
    ],
    projects: [{ id: 'p-1', title_zh: '計畫', member_ids: 'm-2025-a-ms,m-2025-b-ms' }],
  }
  const draftValues = { members: 'm-2025-b-ms,乙', show: true }
  const drafts = [{ tab: 'undergrad_projects', id: 'new', values: draftValues, isNew: true }]
  const { data, offTargets } = toPreviewData({ records: more, baseline, edits: {}, placeholders: {}, drafts })
  assert.deepEqual(data.undergrad_projects.map((p) => [p.id, p.members, p.show]), [
    ['u-2025-1', '甲,m-2025-a-ms', true], ['u-2025-2', '', true], ['new', '乙', true],
  ])
  assert.deepEqual(offTargets, ['members:m-2025-b-ms', 'undergrad_projects:u-2025-2', 'columns:c-2'])
  assert.equal(data.projects[0].member_ids, 'm-2025-a-ms')
  assert.ok(data.members.some((m) => m.id === 'm-2025-b-ms'))   // 研究團隊頁照舊顯示（變淡）
  assert.equal(draftValues.members, 'm-2025-b-ms,乙')
})

test('專欄：草稿也出現並列在 offTargets；作者全是未公開的成員時，和正式網站一樣認不出作者（不能變成教授）；還沒同步過的內文顯示提示', () => {
  const more = {
    ...records,
    columns: [
      { id: 'c-1', title_zh: '上架', author_ids: 'm-2025-b-ms', publish: true, doc_zh: 'https://docs.google.com/document/d/x/edit' },
      { id: 'c-9', title_zh: '草稿', author_ids: '', publish: false },
    ],
  }
  const { data, offTargets } = toPreviewData({ records: more, baseline, edits: {}, placeholders: {} })
  assert.deepEqual(data.columns.map((c) => [c.id, c.publish]), [['c-1', true], ['c-9', true]])
  assert.ok(offTargets.includes('columns:c-9'))
  assert.ok(!offTargets.includes('columns:c-1'))
  const author = data.columns[0].author_ids
  assert.notEqual(author, '')                                       // 空白會變成教授
  assert.ok(!author.split(',').includes('m-2025-b-ms'))             // 也不能對到未公開的成員
  assert.equal(data.columns[0].content_zh, '<p>內文</p>')           // 有同步過的內文照用
  assert.equal(data.columns[1].content_zh, '<p>內文更新後才會出現在這裡</p>')
  assert.equal('doc_zh' in data.columns[0], false)
})
