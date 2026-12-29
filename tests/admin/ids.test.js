// 新增時產生 id：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeId } from '../../admin/src/lib/ids.js'
import { validate } from '../../shared/validate.js'

const now = new Date(2026, 11, 29, 14, 5)

test('消息：n-日期-流水號', () => {
  assert.equal(makeId('news', { date: '2026-12-24' }, ['n-20261224-1'], now), 'n-20261224-2')
})
test('計畫：p-開始年月-流水號（舊的英文縮寫不算流水號）', () => {
  assert.equal(makeId('projects', { start: '2026-08' }, ['p-202608-pt'], now), 'p-202608-1')
})
test('成員：英文姓名的姓放前面，其餘去掉連字號', () => {
  const values = { entry_year: 2026, name_en: 'Yi-Pei Lu', degree: 'ms' }
  assert.equal(makeId('members', values, [], now), 'm-2026-lu-yipei-ms')
  assert.equal(makeId('members', values, ['m-2026-lu-yipei-ms'], now), 'm-2026-lu-yipei-2-ms')
  assert.equal(makeId('members', { entry_year: 2024, name_en: 'Orianna', degree: 'ms' }, [], now), 'm-2024-orianna-ms')
})
test('成員：沒有英文姓名時用流水號', () => {
  assert.equal(makeId('members', { entry_year: 2026, name_en: '', degree: 'ms' }, ['m-2026-1-ms'], now), 'm-2026-2-ms')
})
test('著作：pub-新增日期-時間-流水號', () => {
  assert.equal(makeId('publications', {}, [], now), 'pub-20261229-1405-1')
})
test('跨領域合作：英文名稱轉小寫加 -；保留字或空白用 field-流水號', () => {
  assert.equal(makeId('collab_fields', { name_en: 'Public Health' }, [], now), 'public-health')
  assert.equal(makeId('collab_fields', { name_en: 'Other' }, [], now), 'field-1')
  assert.equal(makeId('collab_fields', { name_en: '' }, [], now), 'field-1')
})
test('產生的成員 id 都通過同步的檢查', () => {
  const ids = [
    makeId('members', { entry_year: 2026, name_en: 'Yi-Pei Lu', degree: 'phd' }, ['m-2026-lu-yipei-phd'], now),
    makeId('members', { entry_year: 2026, name_en: "Zoë O'Neil", degree: 'exchange' }, [], now),
    makeId('members', { entry_year: 2026, name_en: '', degree: 'undergrad' }, [], now),
  ]
  const professor = ['name', 'title', 'photo'].map((key) => ({ section: '基本資料', key }))
  const empty = { settings: [], professor, research: [], projects: [], news: [], undergrad_projects: [], publications: [], columns: [], collab_fields: [] }
  const members = ids.map((id) => ({ id, name_zh: '甲', degree: id.split('-').at(-1), status: 'current', entry_year: 2026, show: true, thesis_url: '' }))
  assert.deepEqual(validate({ ...empty, members }).errors, [])
  for (const id of ids) assert.match(id, /^m-\d{4}(-[a-z0-9]+)+$/)
})
