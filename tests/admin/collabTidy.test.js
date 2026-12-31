// 整理跨領域合作（lib/collabTidy.js）：使用篇數、換掉 id、合併的步驟、名稱是否重複：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collabUsage, replaceFields, mergeSteps, nameTaken } from '../../admin/src/lib/collabTidy.js'

const records = {
  collab_fields: [
    { id: 'health', name_zh: '健康', name_en: 'Health', group: '醫藥衛生' },
    { id: 'medical', name_zh: '醫療照護', name_en: 'Medical Care', group: '醫藥衛生' },
    { id: 'env', name_zh: '環境', name_en: '', group: '地球與環境' },
    { id: 'unused', name_zh: '沒人用', name_en: '', group: '' },
  ],
  projects: [
    { id: 'p-1', title_zh: '計畫一', collab_fields: 'health, env' },
    { id: 'p-2', title_zh: '計畫二', collab_fields: 'medical,health' },
  ],
  publications: [
    { id: 'pub-1', title: '著作一', collab_fields: 'health' },
    { id: 'pub-2', title: '著作二', collab_fields: 'env' },
    { id: 'pub-3', title: '著作三', collab_fields: 'healthy' },
  ],
}

test('collabUsage：計畫與著作分開計數，用得多的在前，同數依名稱；只比對整個 id', () => {
  const usage = collabUsage(records)
  assert.deepEqual(usage.map((u) => [u.field.id, u.projects.length, u.publications.length, u.total]), [
    ['health', 2, 1, 3], ['env', 1, 1, 2], ['medical', 1, 0, 1], ['unused', 0, 0, 0],
  ])
})

test('replaceFields：換成保留的 id，已經有的不重複，順序是第一次出現的位置；逗號後的空白也認得', () => {
  assert.equal(replaceFields('health,env,ai', ['health', 'ai'], 'medical'), 'medical,env')
  assert.equal(replaceFields('medical, health', ['health'], 'medical'), 'medical')
  assert.equal(replaceFields('env, health', ['health'], 'medical'), 'env,medical')
  assert.equal(replaceFields('healthy,env', ['health'], 'medical'), 'healthy,env')
  assert.equal(replaceFields('', ['health'], 'medical'), '')
})

test('mergeSteps：先改著作、再改計畫並刪除舊領域；同一篇有兩個要合併的領域只算一篇', () => {
  const steps = mergeSteps({ fromIds: ['health'], toId: 'medical', records })
  assert.deepEqual(steps.publications.map((op) => [op.type, op.tab, op.id, op.values]), [['update', 'publications', 'pub-1', { collab_fields: 'medical' }]])
  assert.deepEqual(steps.student.map((op) => [op.type, op.tab, op.id, op.values ?? null]), [
    ['update', 'projects', 'p-1', { collab_fields: 'medical,env' }],
    ['update', 'projects', 'p-2', { collab_fields: 'medical' }],
    ['delete', 'collab_fields', 'health', null],
  ])
  assert.equal(steps.total, 3)   // p-1、p-2（原本兩個都有，只算一篇）、pub-1
  assert.deepEqual([steps.projects, steps.publicationsCount], [2, 1])
})

test('mergeSteps：不能合併到自己；保留的或要合併的領域已經不存在時說是哪一個', () => {
  assert.equal(mergeSteps({ fromIds: ['health', 'medical'], toId: 'medical', records }).error, '不能把領域合併到自己')
  assert.equal(mergeSteps({ fromIds: ['health'], toId: 'gone', records }).error, '要保留的領域已經不在了，請重新整理')
  assert.equal(mergeSteps({ fromIds: ['gone'], toId: 'medical', records }).error, '「gone」已經不在了，請重新整理')
})

test('nameTaken：中英文名稱都比、不分大小寫與前後空白；自己不算', () => {
  assert.equal(nameTaken(' 醫療照護 ', 'health', records)?.id, 'medical')
  assert.equal(nameTaken('medical care', 'health', records)?.id, 'medical')
  assert.equal(nameTaken('醫療照護', 'medical', records), undefined)
  assert.equal(nameTaken('', 'health', records), undefined)
})

test('草稿：列出這台電腦用到要合併領域的計畫、著作草稿（單筆與新增多筆），合併後換成保留的、打開時的內容也一起換', async () => {
  const { createDrafts } = await import('../../admin/src/lib/drafts.js')
  const { memoryStorage } = await import('./helpers/fakeSheet.js')
  const { draftsUsing, replaceInDrafts } = await import('../../admin/src/lib/collabTidy.js')
  const drafts = createDrafts(memoryStorage(), 'test')
  drafts.set('projects:p-1', { opened: { id: 'p-1', title_zh: '計畫一', collab_fields: 'health,env' }, values: { title_zh: '計畫一（改）', collab_fields: ['health', 'env', { name_zh: '新的', name_en: '', group: '' }] } })
  drafts.set('publications:', { opened: {}, values: { title: '新著作', collab_fields: ['env'] } })
  drafts.set('batch:publications', { opened: null, values: { entries: [{ key: 'a', values: { title: '卡片', collab_fields: ['health'] } }], removed: [] } })
  drafts.set('news:n-1', { opened: {}, values: { title_zh: '消息' } })
  assert.deepEqual(draftsUsing(drafts, ['health']), ['研究計畫「計畫一（改）」', '新增多筆研究著作'])
  replaceInDrafts(drafts, ['health'], 'medical')
  const p = drafts.get('projects:p-1')
  assert.deepEqual(p.values.collab_fields, ['medical', 'env', { name_zh: '新的', name_en: '', group: '' }])
  assert.equal(p.opened.collab_fields, 'medical,env')
  assert.equal(p.values.title_zh, '計畫一（改）')
  assert.deepEqual(drafts.get('batch:publications').values.entries[0].values.collab_fields, ['medical'])
  assert.deepEqual(drafts.get('publications:').values.collab_fields, ['env'])
})

test('存檔前：選的跨領域合作已經被合併或刪除就擋下；還沒存的新名稱不算', async () => {
  const { checkRecord } = await import('../../admin/src/lib/convert.js')
  const records = { collab_fields: [{ id: 'medical', name_zh: '醫療照護' }], publications: [] }
  const base = { status: 'ongoing', title_zh: '計畫', start: '2025-01' }
  assert.equal(checkRecord('projects', { ...base, collab_fields: ['health'] }, { records }).collab_fields, '有一個跨領域合作已經被合併或刪除，請重新選')
  assert.equal(checkRecord('projects', { ...base, collab_fields: ['medical', { name_zh: '新的', name_en: '', group: '' }] }, { records }).collab_fields, undefined)
  assert.equal(checkRecord('publications', { year: 2025, type: 'journal', title: 'T', collab_fields: ['health'] }, { records }).collab_fields, '有一個跨領域合作已經被合併或刪除，請重新選')
})

test('不同學群的領域不能合併（學群空白或不認得的算「其他」）', async () => {
  const { mergeBlock } = await import('../../admin/src/lib/collabTidy.js')
  assert.equal(mergeSteps({ fromIds: ['env'], toId: 'medical', records }).error, '不同學群的領域不能合併，要合併請先把學群改成一樣')
  assert.equal(mergeSteps({ fromIds: ['unused'], toId: 'medical', records }).error, '不同學群的領域不能合併，要合併請先把學群改成一樣')
  assert.equal(mergeBlock(['health', 'medical'], records), '')
  assert.equal(mergeBlock(['health', 'env'], records), '不同學群的領域不能合併，要合併請先把學群改成一樣')
  const other = { collab_fields: [{ id: 'a', name_zh: 'A', group: '' }, { id: 'b', name_zh: 'B', group: '不是學群' }] }
  assert.equal(mergeBlock(['a', 'b'], other), '')
})

test('合併：保留的領域沒有英文名稱就擋下', () => {
  const noEn = { ...records, collab_fields: records.collab_fields.map((f) => (f.id === 'medical' ? { ...f, name_en: '' } : f)) }
  assert.equal(mergeSteps({ fromIds: ['unused'], toId: 'medical', records: { ...noEn, collab_fields: noEn.collab_fields.map((f) => (f.id === 'unused' ? { ...f, group: '醫藥衛生' } : f)) } }).error, '保留的「醫療照護」還沒有英文名稱，請先按「編輯」補上英文再合併')
})

test('草稿：新增的那一筆（key 是「分頁:new」）寫成「新增研究計畫」', async () => {
  const { createDrafts } = await import('../../admin/src/lib/drafts.js')
  const { memoryStorage } = await import('./helpers/fakeSheet.js')
  const { draftsUsing } = await import('../../admin/src/lib/collabTidy.js')
  const drafts = createDrafts(memoryStorage(), 'test')
  drafts.set('projects:new', { opened: {}, values: { title_zh: '還沒存的計畫', collab_fields: ['health'] } })
  assert.deepEqual(draftsUsing(drafts, ['health']), ['新增研究計畫'])
})

test('合併：保留的沒有英文、被合併的有英文時，擋下的訊息寫出可以用的英文', () => {
  const noEn = { ...records, collab_fields: records.collab_fields.map((f) => (f.id === 'medical' ? { ...f, name_en: '' } : f)) }
  assert.equal(mergeSteps({ fromIds: ['health'], toId: 'medical', records: noEn }).error,
    '保留的「醫療照護」還沒有英文名稱，請先按「編輯」補上英文再合併（被合併的「健康」有英文「Health」，可以沿用）')
})
