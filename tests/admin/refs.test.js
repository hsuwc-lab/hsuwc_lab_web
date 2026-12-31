// 誰引用了誰（刪除前檢查）：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { references } from '../../admin/src/lib/refs.js'

const id = 'm-2025-chen-ms'
const records = {
  projects: [{ id: 'p-1', title_zh: '計畫甲', member_ids: `m-2024-wang-phd,${id}` }, { id: 'p-2', title_zh: '計畫乙', member_ids: `${id}-2` }],
  undergrad_projects: [{ id: 'u-2025-1', title_zh: '專題甲', members: `王小明、${id}` }],
  columns: [{ id: 'c-1', title_zh: '專欄甲', author_ids: id }],
  news: [{ id: 'n-1', title_zh: '獲獎', related_id: id }, { id: 'n-2', title_zh: '別人', related_id: `${id}-2` }],
}

test('成員被計畫、專題、專欄、獲獎消息引用都找得到', () => {
  assert.deepEqual(references('members', id, records), [
    { tab: 'projects', id: 'p-1', title: '計畫甲' },
    { tab: 'undergrad_projects', id: 'u-2025-1', title: '專題甲' },
    { tab: 'columns', id: 'c-1', title: '專欄甲' },
    { tab: 'news', id: 'n-1', title: '獲獎' },
  ])
})
test('只有開頭相同的 id 不算', () => {
  assert.deepEqual(references('members', 'm-2025-chen', records), [])
})
test('沒有人引用是空陣列；專題被獲獎消息引用', () => {
  assert.deepEqual(references('news', 'n-1', records), [])
  assert.deepEqual(references('undergrad_projects', 'u-2025-1', { news: [{ id: 'n-3', title_zh: '專題獎', related_id: 'u-2025-1' }] }), [
    { tab: 'news', id: 'n-3', title: '專題獎' },
  ])
})

test('跨領域合作：被計畫或著作用到就不能刪，列出是哪幾篇（只比對整個 id）', async () => {
  const { references } = await import('../../admin/src/lib/refs.js')
  const records = {
    projects: [{ id: 'p-1', title_zh: '計畫一', collab_fields: 'health, env' }],
    publications: [{ id: 'pub-1', title: '著作一', collab_fields: 'healthy,health' }, { id: 'pub-2', title: '著作二', collab_fields: 'healthy' }],
  }
  assert.deepEqual(references('collab_fields', 'health', records).map((r) => [r.tab, r.id]), [['projects', 'p-1'], ['publications', 'pub-1']])
  assert.deepEqual(references('collab_fields', 'unused', records), [])
})
