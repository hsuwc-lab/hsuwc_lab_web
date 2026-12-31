// 整理專欄的系列與標籤（lib/columnTidy.js、useColumnTidy.js）：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { seriesUsage, tagUsage, renameSeriesOps, renameTagOps, tidyNameError } from '../../admin/src/lib/columnTidy.js'
import { fakeSheet, memoryStorage } from './helpers/fakeSheet.js'
import { createDrafts } from '../../admin/src/lib/drafts.js'
import { useColumnTidy } from '../../admin/src/useColumnTidy.js'

const columns = [
  { id: 'c-1', date: '2025-01-01', title_zh: '一', series_zh: '卡皮巴拉', series_en: 'Capybara', tags: 'AI, 健康,ai', tags_en: 'AI,Health,', publish: true, doc_zh: 'd1', edit_url: 'e1' },
  { id: 'c-2', date: '2025-03-01', title_zh: '二', series_zh: '卡皮巴拉', series_en: 'Capybaras', tags: 'AI 倫理,健康', tags_en: ',Wellness', publish: false },
  { id: 'c-3', date: '2025-02-01', title_zh: '三', series_zh: '水豚日記', series_en: '', tags: '', tags_en: '', publish: true },
]

test('seriesUsage：篇數含草稿並分開計數；英文用最新一篇有填的，不同的英文列在 enVariants', () => {
  const usage = seriesUsage(columns)
  assert.deepEqual(usage.map((s) => [s.key, s.zh, s.en, s.enVariants, s.rows.length, s.published, s.drafts]), [
    ['卡皮巴拉', '卡皮巴拉', 'Capybaras', ['Capybaras', 'Capybara'], 2, 1, 1],
    ['水豚日記', '水豚日記', '', [], 1, 1, 0],
  ])
})

test('tagUsage：用 tagPairs 讀中英文；只差大小寫的分開列；只比對整個標籤', () => {
  const usage = tagUsage(columns)
  assert.deepEqual(usage.map((t) => [t.zh, t.en, t.enVariants, t.rows.length]), [
    ['健康', 'Wellness', ['Wellness', 'Health'], 2],
    ['AI', 'AI', [], 1],
    ['AI 倫理', '', [], 1],
    ['ai', '', [], 1],
  ])
})

test('renameSeriesOps：用到的每一篇中英文一起換、統一英文；只寫有改變的格子', () => {
  const ops = renameSeriesOps(columns, ['卡皮巴拉'], { zh: '卡皮巴拉', en: 'Capybara' })
  assert.deepEqual(ops.map((op) => [op.type, op.tab, op.id, op.values]), [['update', 'columns', 'c-2', { series_en: 'Capybara' }]])
  const merged = renameSeriesOps(columns, ['卡皮巴拉', '水豚日記'], { zh: '水豚', en: 'Capybara' })
  assert.deepEqual(merged.map((op) => [op.id, op.values]), [
    ['c-1', { series_zh: '水豚' }], ['c-2', { series_zh: '水豚', series_en: 'Capybara' }], ['c-3', { series_zh: '水豚', series_en: 'Capybara' }],
  ])
})

test('renameTagOps：合併 AI 與 ai 成 AI，中英文依位置一起換、其他標籤的英文不錯位；不動到「AI 倫理」', () => {
  const ops = renameTagOps(columns, ['AI', 'ai'], { zh: 'AI', en: 'AI' })
  assert.deepEqual(ops.map((op) => [op.id, op.values]), [['c-1', { tags: 'AI,健康', tags_en: 'AI,Health' }]])
  // 統一英文：健康 → Health
  assert.deepEqual(renameTagOps(columns, ['健康'], { zh: '健康', en: 'Health' }).map((op) => [op.id, op.values]), [['c-2', { tags_en: ',Health' }]])
  // 全部沒有英文時 tags_en 是空白
  const plain = [{ id: 'c-9', date: '2025-01-01', tags: 'x,y', tags_en: '' }]
  assert.deepEqual(renameTagOps(plain, ['x'], { zh: 'z', en: '' }).map((op) => op.values), [{ tags: 'z,y' }])
  // 只改大小寫
  assert.deepEqual(renameTagOps(columns, ['ai'], { zh: 'Ai', en: '' }).map((op) => op.values), [{ tags: 'AI,健康,Ai' }])
})

test('tidyNameError：中文必填、不能有逗號（標籤中文也不能有頓號）；和另一個完全同名（中文或英文）引導合併，只差大小寫不算、自己不算', () => {
  const tags = tagUsage(columns).map((t) => ({ key: t.zh, zh: t.zh, en: t.en }))
  assert.equal(tidyNameError('tag', { key: 'ai' }, { zh: '', en: '' }, tags).message, '請填中文名稱')
  assert.equal(tidyNameError('tag', { key: 'ai' }, { zh: 'a、b', en: 'x' }, tags).message, '標籤名稱不能有逗號')
  assert.equal(tidyNameError('tag', { key: 'ai' }, { zh: 'a', en: 'x,y' }, tags).message, '標籤名稱不能有逗號')
  assert.equal(tidyNameError('tag', { key: 'ai' }, { zh: 'AI', en: 'x' }, tags).mergeWith.key, 'AI')
  assert.equal(tidyNameError('tag', { key: 'ai' }, { zh: 'Ai', en: 'Ai' }, tags), null)   // 只改自己的大小寫
  const series = seriesUsage(columns).map((s) => ({ key: s.key, zh: s.zh, en: s.en }))
  assert.equal(tidyNameError('series', { key: '水豚日記' }, { zh: 'Capybaras', en: 'x' }, series).mergeWith.key, '卡皮巴拉')
  assert.equal(tidyNameError('series', { key: '水豚日記' }, { zh: '', en: 'x' }, series).message, '請填中文名稱')
})

function setup() {
  const sheet = fakeSheet()
  sheet.seed('columns', columns)
  const drafts = createDrafts(memoryStorage(), 'test')
  let before = () => {}
  const saveOps = async (args) => { await before(); return sheet.saveOps(args) }
  const tidy = useColumnTidy({ drafts, notify: {}, deps: { store: sheet.store, saveOps, reload: async () => sheet.refresh() } })
  return { sheet, tidy, drafts, setBefore: (fn) => { before = fn } }
}

test('存檔：寫入前重新讀，篇數和確認時不同就不寫；別人新增的同系列文章也改到；只改其他格子不算衝突', async () => {
  const { sheet, tidy } = setup()
  sheet.seed('columns', [{ id: 'c-4', date: '2025-04-01', title_zh: '別人剛新增', series_zh: '卡皮巴拉', publish: true }])
  const changed = await tidy.renameSeries({ fromKeys: ['卡皮巴拉'], to: { zh: '水豚', en: 'Capybara' }, expected: 2 })
  assert.deepEqual([changed.status, changed.total], ['changed', 3])
  assert.equal(sheet.records('columns').find((c) => c.id === 'c-1').series_zh, '卡皮巴拉')
  assert.equal((await tidy.renameSeries({ fromKeys: ['卡皮巴拉'], to: { zh: '水豚', en: 'Capybara' }, expected: 3 })).status, 'saved')
  assert.deepEqual(sheet.records('columns').filter((c) => c.series_zh === '水豚').map((c) => c.id), ['c-1', 'c-2', 'c-4'])
  assert.equal(sheet.records('columns').find((c) => c.id === 'c-1').title_zh, '一')
})

test('存檔：寫進去但回應遺失，再按一次認得出已經改好', async () => {
  const { sheet, tidy } = setup()
  sheet.fail = ['after']
  assert.equal((await tidy.renameTag({ fromTags: ['AI', 'ai'], to: { zh: 'AI', en: 'AI' }, expected: 1 })).status, 'failed')
  assert.equal((await tidy.renameTag({ fromTags: ['AI', 'ai'], to: { zh: 'AI', en: 'AI' }, expected: 1 })).status, 'saved')
  assert.equal(sheet.records('columns').find((c) => c.id === 'c-1').tags, 'AI,健康')
})

test('草稿：這台電腦的專欄草稿用到舊名稱的，存好後一起換，其他內容不動', async () => {
  const { tidy, drafts } = setup()
  drafts.set('columns:c-1', { opened: { ...columns[0] }, values: { title_zh: '一（改）', series_zh: '卡皮巴拉', series_en: 'Capybara', tags: { list: [{ zh: 'ai', en: '' }, { zh: '健康', en: 'Health' }], pending: '' } } })
  assert.deepEqual(tidy.draftsUsing('tag', ['ai']), ['專欄「一（改）」'])
  await tidy.renameTag({ fromTags: ['AI', 'ai'], to: { zh: 'AI', en: 'AI' }, expected: 1 })
  await tidy.renameSeries({ fromKeys: ['卡皮巴拉'], to: { zh: '水豚', en: 'Capybara' }, expected: 2 })
  const draft = drafts.get('columns:c-1')
  assert.deepEqual(draft.values.tags.list, [{ zh: 'AI', en: 'AI' }, { zh: '健康', en: 'Health' }])
  assert.deepEqual([draft.values.series_zh, draft.values.series_en, draft.values.title_zh], ['水豚', 'Capybara', '一（改）'])
  assert.deepEqual([draft.opened.series_zh, draft.opened.tags], ['水豚', 'AI,健康'])
})

test('新增系列：勾到的文章換成新系列（只寫有改變的格子），列出原本有別的系列的；新增標籤：加在原本標籤的後面、英文依位置配對', async () => {
  const { addSeriesOps, addTagOps, replacedSeries } = await import('../../admin/src/lib/columnTidy.js')
  assert.deepEqual(addSeriesOps(columns, ['c-1', 'c-3'], { zh: '新系列', en: 'New' }).map((op) => [op.id, op.values]), [
    ['c-1', { series_zh: '新系列', series_en: 'New' }], ['c-3', { series_zh: '新系列', series_en: 'New' }],
  ])
  assert.deepEqual(replacedSeries(columns, ['c-1', 'c-3']), [{ id: 'c-1', title: '一', series: '卡皮巴拉' }, { id: 'c-3', title: '三', series: '水豚日記' }])
  assert.deepEqual(addTagOps(columns, ['c-1', 'c-3'], { zh: '永續', en: 'Sustainability' }).map((op) => [op.id, op.values]), [
    ['c-1', { tags: 'AI,健康,ai,永續', tags_en: 'AI,Health,,Sustainability' }],
    ['c-3', { tags: '永續', tags_en: 'Sustainability' }],
  ])
  // 已經有這個標籤的文章不重複加
  assert.deepEqual(addTagOps(columns, ['c-2'], { zh: '健康', en: '' }), [])
})

test('新增系列、標籤的存檔：至少勾一篇；名稱和已有的相同時擋下；寫進去但回應遺失，再按一次不重複加', async () => {
  const { sheet, tidy } = setup()
  assert.equal((await tidy.addTag({ ids: [], to: { zh: '永續', en: 'Sustainability' } })).status, 'failed')
  assert.equal(tidy.state.message, '請至少勾一篇文章')
  const taken = await tidy.addSeries({ ids: ['c-3'], to: { zh: '卡皮巴拉', en: 'x' } })
  assert.equal(taken.status, 'taken')
  sheet.fail = ['after']
  assert.equal((await tidy.addTag({ ids: ['c-3'], to: { zh: '永續', en: 'Sustainability' } })).status, 'failed')
  assert.equal((await tidy.addTag({ ids: ['c-3'], to: { zh: '永續', en: 'Sustainability' } })).status, 'saved')
  assert.equal(sheet.records('columns').find((c) => c.id === 'c-3').tags, '永續')
})

test('刪除系列、標籤：從用到的每一篇拿掉；指定文章時只拿掉那幾篇；標籤的英文依位置一起拿掉', async () => {
  const { removeSeriesOps, removeTagOps } = await import('../../admin/src/lib/columnTidy.js')
  assert.deepEqual(removeSeriesOps(columns, ['卡皮巴拉']).map((op) => [op.id, op.values]), [
    ['c-1', { series_zh: '', series_en: '' }], ['c-2', { series_zh: '', series_en: '' }],
  ])
  assert.deepEqual(removeSeriesOps(columns, ['卡皮巴拉'], ['c-2']).map((op) => op.id), ['c-2'])
  assert.deepEqual(removeTagOps(columns, ['健康']).map((op) => [op.id, op.values]), [
    ['c-1', { tags: 'AI,ai', tags_en: 'AI,' }], ['c-2', { tags: 'AI 倫理', tags_en: '' }],
  ])
  assert.deepEqual(removeTagOps(columns, ['健康'], ['c-1']).map((op) => op.id), ['c-1'])
  assert.deepEqual(removeTagOps(columns, ['AI']).map((op) => op.values), [{ tags: '健康,ai', tags_en: 'Health,' }])   // 不動到「AI 倫理」
})

test('刪除的存檔：篇數和確認時不同就不寫；只移除一篇時不比篇數；回應遺失再按一次認得出已經刪好；草稿一起拿掉', async () => {
  const { sheet, tidy, drafts } = setup()
  drafts.set('columns:c-1', { opened: { ...columns[0] }, values: { title_zh: '一（改）', series_zh: '卡皮巴拉', series_en: 'Capybara', tags: { list: [{ zh: '健康', en: 'Health' }, { zh: 'ai', en: '' }], pending: '' } } })
  assert.deepEqual(tidy.draftsUsing('tag', ['健康']), ['專欄「一（改）」'])
  const changed = await tidy.removeTag({ tags: ['健康'], expected: 5 })
  assert.deepEqual([changed.status, changed.total], ['changed', 2])
  sheet.fail = ['after']
  assert.equal((await tidy.removeTag({ tags: ['健康'], expected: 2 })).status, 'failed')
  assert.equal((await tidy.removeTag({ tags: ['健康'], expected: 2 })).status, 'saved')
  assert.deepEqual(sheet.records('columns').map((c) => c.tags), ['AI,ai', 'AI 倫理', ''])
  assert.deepEqual(drafts.get('columns:c-1').values.tags.list, [{ zh: 'ai', en: '' }])
  assert.equal(drafts.get('columns:c-1').opened.tags, 'AI,ai')
  // 只把 c-2 從系列移除：c-1 的草稿不動
  assert.equal((await tidy.removeSeries({ keys: ['卡皮巴拉'], ids: ['c-2'] })).status, 'saved')
  assert.deepEqual(sheet.records('columns').map((c) => c.series_zh), ['卡皮巴拉', '', '水豚日記'])
  assert.equal(drafts.get('columns:c-1').values.series_zh, '卡皮巴拉')
})

test('英文名稱必填：系列、標籤的改名稱與新增', async () => {
  const series = seriesUsage(columns).map((s) => ({ key: s.key, zh: s.zh, en: s.en }))
  assert.equal(tidyNameError('series', { key: '水豚日記' }, { zh: '水豚日記', en: ' ' }, series).message, '請填英文名稱')
  assert.equal(tidyNameError('tag', { key: null }, { zh: '新', en: '' }, []).message, '請填英文名稱')
  const { tidy } = setup()
  assert.equal((await tidy.addTag({ ids: ['c-3'], to: { zh: '永續', en: '' } })).status, 'failed')
  assert.equal(tidy.state.message, '請填英文名稱')
})

test('合併系列、標籤：保留的沒有英文名稱就擋下', async () => {
  const { mergeKeepError } = await import('../../admin/src/lib/columnTidy.js')
  assert.equal(mergeKeepError({ zh: '水豚日記', en: '' }), '保留的「水豚日記」還沒有英文名稱，請先按「編輯」補上英文再合併')
  assert.equal(mergeKeepError({ zh: '卡皮巴拉', en: 'Capybaras' }), '')
})

test('改名稱：標籤只改大小寫可以存', async () => {
  const { sheet, tidy } = setup()
  assert.equal((await tidy.renameTag({ fromTags: ['ai'], to: { zh: 'Ai', en: 'Ai' }, expected: 1 })).status, 'saved')
  assert.equal(sheet.records('columns').find((c) => c.id === 'c-1').tags, 'AI,健康,Ai')
})

test('草稿：新增的那一篇（key 是「columns:new」）寫成「新增專欄」', async () => {
  const { tidy, drafts } = setup()
  drafts.set('columns:new', { opened: {}, values: { title_zh: '還沒存', series_zh: '', tags: { list: [{ zh: 'ai', en: '' }], pending: '' } } })
  assert.deepEqual(tidy.draftsUsing('tag', ['ai']), ['新增專欄'])
})

test('合併系列、標籤：保留的沒有英文、被合併的有英文時，訊息寫出可以用的英文', async () => {
  const { mergeKeepError } = await import('../../admin/src/lib/columnTidy.js')
  assert.equal(mergeKeepError({ zh: 'ai', en: '' }, [{ zh: 'AI', en: 'AI' }, { zh: 'AI 倫理', en: '' }]),
    '保留的「ai」還沒有英文名稱，請先按「編輯」補上英文再合併（被合併的「AI」有英文「AI」，可以沿用）')
})
