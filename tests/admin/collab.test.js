// 跨領域合作：依學群整理、新增的領域名稱：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collabGroups, resolveCollab, similarFields, sameField } from '../../admin/src/lib/collab.js'

const records = [
  { id: 'health', name_zh: '醫療照護', name_en: 'Healthcare', group: '醫藥衛生' },
  { id: 'env', name_zh: '環境', name_en: '', group: '' },
]

test('依學群整理；沒填學群的歸到「其他」', () => {
  const groups = collabGroups(records)
  assert.equal(groups.length, 19)
  assert.deepEqual(groups.find((g) => g.group === '醫藥衛生').fields, [{ id: 'health', name: '醫療照護' }])
  assert.deepEqual(groups.at(-1), { group: '其他', fields: [{ id: 'env', name: '環境' }] })
})
test('新名稱和現有的相同（不分大小寫與前後空白）就用現有的', () => {
  const result = resolveCollab({ chosen: ['env'], added: [{ name_zh: ' 醫療照護 ', name_en: '', group: '醫藥衛生' }], records })
  assert.deepEqual(result, { ids: ['env', 'health'], inserts: [] })
})
test('新增的領域產生 id；同一次新增兩個同名只算一個', () => {
  const added = [{ name_zh: '公共衛生', name_en: 'Public Health', group: '醫藥衛生' }, { name_zh: '公共衛生', name_en: '', group: '醫藥衛生' }]
  const result = resolveCollab({ chosen: [], added, records })
  assert.deepEqual(result.ids, ['public-health'])
  assert.deepEqual(result.inserts, [{ id: 'public-health', name_zh: '公共衛生', name_en: 'Public Health', group: '醫藥衛生' }])
})

test('新增名稱時列出相近的既有領域：互相包含或有連續兩個字相同；完全相同的排最前面', () => {
  const list = [
    { id: 'health', name_zh: '醫療照護', name_en: 'Healthcare', group: '醫藥衛生' },
    { id: 'ph', name_zh: '公共衛生', name_en: 'Public Health', group: '醫藥衛生' },
    { id: 'law', name_zh: '法律', name_en: 'Law', group: '法政' },
  ]
  assert.deepEqual(similarFields('醫療', list).map((f) => f.id), ['health'])
  assert.deepEqual(similarFields('環境衛生', list).map((f) => f.id), ['ph'])
  assert.deepEqual(similarFields(' healthcare ', list).map((f) => f.id), ['health', 'ph'])
  assert.deepEqual(similarFields('法', list), [])
  assert.deepEqual(similarFields('', list), [])
  assert.equal(sameField('  HEALTHCARE', list)?.id, 'health')
  assert.equal(sameField('公共衛生', list)?.id, 'ph')
  assert.equal(sameField('衛生', list), undefined)
})
