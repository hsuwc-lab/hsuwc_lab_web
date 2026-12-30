// 專題成員欄（lib/names.js）：清單每一項的狀態、一次加入好幾個名字：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { describeNames, addNames } from '../../admin/src/lib/names.js'

const members = [
  { id: 'm-2025-chen-pohan-ms', name_zh: '陳品豪', name_en: 'Po-Han Chen', degree: 'ms', entry_year: 2025, show: true },
  { id: 'm-2024-lin-yu-ms', name_zh: '林語', degree: 'ms', entry_year: 2024, show: false },
  { id: 'm-2020-wang-xm-ms', name_zh: '王小明', degree: 'ms', entry_year: 2020, show: true },
  { id: 'm-2023-wang-xm-phd', name_zh: '王小明', degree: 'phd', entry_year: 2023, show: true },
]

test('describeNames：公開的成員、未公開、找不到、純姓名；找不到的不顯示 id', () => {
  const rows = describeNames(['m-2025-chen-pohan-ms', 'm-2024-lin-yu-ms', 'm-2019-gone-ms', '伊東和毅'], members)
  assert.deepEqual(rows.map((r) => [r.state, r.name]), [
    ['member', '陳品豪'], ['hidden', '林語'], ['missing', '找不到的成員'], ['text', '伊東和毅'],
  ])
  assert.ok(rows.every((r) => !r.name.includes('m-')))
})

test('describeNames：同名的成員註明身分與入學年', () => {
  const [a, b] = describeNames(['m-2020-wang-xm-ms', 'm-2023-wang-xm-phd'], members)
  assert.equal(a.extra, '碩士生・2020 入學')
  assert.equal(b.extra, '博士生・2023 入學')
  assert.equal(describeNames(['m-2025-chen-pohan-ms'], members)[0].extra, '')
})

test('addNames：一次加入好幾個、去掉空白、已經有的不重複；像成員 id 的不加入、留在輸入框', () => {
  assert.deepEqual(addNames({ list: ['王小明'], pending: '' }, ' 王小明、李小華 ，陳大文'), { list: ['王小明', '李小華', '陳大文'], pending: '' })
  assert.deepEqual(addNames({ list: [], pending: '' }, '李小華、m-2025-chen-pohan-ms'), { list: ['李小華'], pending: 'm-2025-chen-pohan-ms' })
  assert.deepEqual(addNames({ list: [], pending: '' }, '   '), { list: [], pending: '' })
})

test('輸入框還沒加入的字：存進草稿、算有變更，重新打開還在', async () => {
  const { setup } = await import('./helpers/fakeSheet.js')
  const { sheet, drafts, form } = setup()
  sheet.seed('undergrad_projects', [{ id: 'u-2025-1', year: 2025, title_zh: '題目', members: '陳品豪', show: true }])
  form.open('undergrad_projects', 'u-2025-1')
  assert.equal(form.dirty.value, false)
  form.input('members', { list: ['陳品豪'], pending: '王小' })
  assert.equal(form.dirty.value, true)
  const again = setup({}, { sheet, drafts }).form
  again.open('undergrad_projects', 'u-2025-1')
  assert.equal(again.state.values.members.pending, '王小')
})
