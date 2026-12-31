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
