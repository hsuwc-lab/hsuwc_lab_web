// 還沒存的內容（草稿）存在瀏覽器裡：關掉再打開能找回來：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createDrafts } from '../../admin/src/lib/drafts.js'

function memoryStorage() {
  const map = new Map()
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    key: (i) => [...map.keys()][i] ?? null,
    get length() { return map.size },
    map,
  }
}

const draft = { opened: { value_zh: '舊' }, values: { value_zh: '新' } }

test('存進去讀得回來，刪掉就沒了', () => {
  const drafts = createDrafts(memoryStorage(), 'test')
  drafts.set('settings:people_intro', draft)
  assert.deepEqual(drafts.get('settings:people_intro'), draft)
  drafts.remove('settings:people_intro')
  assert.equal(drafts.get('settings:people_intro'), null)
})

test('測試複本的草稿不會出現在正式網址', () => {
  const storage = memoryStorage()
  createDrafts(storage, 'test').set('settings:people_intro', draft)
  assert.equal(createDrafts(storage, 'live').get('settings:people_intro'), null)
  assert.ok(storage.map.has('hwc-admin:test:settings:people_intro'))
})

test('瀏覽器不讓存（無痕模式、空間滿了）時不丟錯', () => {
  const broken = { getItem() { throw new Error('x') }, setItem() { throw new Error('x') }, removeItem() { throw new Error('x') } }
  const drafts = createDrafts(broken, 'test')
  assert.equal(drafts.get('a'), null)
  assert.doesNotThrow(() => drafts.set('a', draft))
  assert.doesNotThrow(() => drafts.remove('a'))
  assert.equal(createDrafts(undefined, 'test').get('a'), null)
})

test('存到壞掉的內容時當成沒有草稿', () => {
  const storage = memoryStorage()
  storage.setItem('hwc-admin:test:a', '{壞掉')
  assert.equal(createDrafts(storage, 'test').get('a'), null)
})

test('列出有草稿的項目', () => {
  const storage = memoryStorage()
  storage.setItem('other', 'x')
  const drafts = createDrafts(storage, 'test')
  drafts.set('settings:a', draft)
  createDrafts(storage, 'live').set('settings:b', draft)
  assert.deepEqual(drafts.keys(), ['settings:a'])
})

test('新增的草稿連同產生的 id 一起存：斷線後再存一次用同一個 id', () => {
  const drafts = createDrafts(memoryStorage(), 'test')
  drafts.set('news:new', { opened: null, values: { title_zh: '甲' }, id: 'n-20261229-1' })
  assert.equal(drafts.get('news:new').id, 'n-20261229-1')
})
