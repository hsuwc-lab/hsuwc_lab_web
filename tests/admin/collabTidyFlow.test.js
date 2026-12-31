// 整理跨領域合作的存檔流程（useCollabTidy.js）：改名稱、合併的寫入順序、斷線再按一次、合併途中別人加了舊領域：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fakeSheet } from './helpers/fakeSheet.js'
import { useCollabTidy } from '../../admin/src/useCollabTidy.js'

function setup(seed = {}) {
  const sheet = fakeSheet()
  sheet.seed('collab_fields', seed.fields ?? [
    { id: 'health', name_zh: '健康', name_en: 'Health', group: '醫藥衛生' },
    { id: 'medical', name_zh: '醫療照護', name_en: 'Medical Care', group: '醫藥衛生' },
  ])
  sheet.seed('projects', seed.projects ?? [
    { id: 'p-1', status: 'ongoing', title_zh: '計畫一', start: '2025-01', collab_fields: 'health', summary_zh: '摘要不能動' },
  ])
  sheet.seed('publications', seed.publications ?? [
    { id: 'pub-1', year: 2025, type: 'journal', title: '著作一', authors: 'A', venue: 'V', collab_fields: 'health,medical' },
  ])
  const calls = []
  let before = () => {}
  const saveOps = async ({ ops }) => { calls.push(ops.map((op) => `${op.type}:${op.tab}:${op.id}`)); await before(calls.length); return sheet.saveOps({ ops }) }
  const toasts = []
  const tidy = useCollabTidy({ notify: { toast: (t) => toasts.push(t.text) }, deps: { store: sheet.store, saveOps, reload: async () => sheet.refresh() } })
  return { sheet, tidy, calls, toasts, setBefore: (fn) => { before = fn } }
}

test('改名稱：只寫 collab_fields 那一列改過的格子', async () => {
  const { sheet, tidy, calls } = setup()
  const opened = sheet.records('collab_fields').find((f) => f.id === 'health')
  assert.equal((await tidy.rename({ opened, values: { ...opened, name_zh: '健康促進' } })).status, 'saved')
  assert.deepEqual(calls, [['update:collab_fields:health']])
  const after = sheet.records('collab_fields').find((f) => f.id === 'health')
  assert.deepEqual([after.name_zh, after.name_en, after.group], ['健康促進', 'Health', '醫藥衛生'])
})

test('改名稱：別人同時改過同一格就回報衝突，顯示兩邊的內容', async () => {
  const { sheet, tidy } = setup()
  const opened = sheet.records('collab_fields').find((f) => f.id === 'health')
  await tidy.rename({ opened, values: { ...opened, name_zh: '別人改的' } })
  const result = await tidy.rename({ opened, values: { ...opened, name_zh: '我改的' } })
  assert.equal(result.status, 'conflict')
  assert.equal(tidy.state.conflict.conflicts[0].theirs, '別人改的')
})

test('合併：先改著作、再把計畫與刪除舊領域合成一次寫入；只改 collab_fields 那一格', async () => {
  const { sheet, tidy, calls } = setup()
  assert.equal((await tidy.merge({ fromIds: ['health'], toId: 'medical', expected: 2 })).status, 'saved')
  assert.deepEqual(calls, [['update:publications:pub-1'], ['update:projects:p-1', 'delete:collab_fields:health']])
  assert.equal(sheet.records('projects')[0].collab_fields, 'medical')
  assert.equal(sheet.records('projects')[0].summary_zh, '摘要不能動')
  assert.equal(sheet.records('publications')[0].collab_fields, 'medical')
  assert.deepEqual(sheet.records('collab_fields').map((f) => f.id), ['medical'])
})

test('合併：沒有著作要改時跳過第一步', async () => {
  const { tidy, calls } = setup({ publications: [] })
  assert.equal((await tidy.merge({ fromIds: ['health'], toId: 'medical', expected: 1 })).status, 'saved')
  assert.deepEqual(calls, [['update:projects:p-1', 'delete:collab_fields:health']])
})

test('合併：確認時的篇數和重新讀取後的不同：不寫入，回報新的篇數請再確認', async () => {
  const { tidy, calls } = setup()
  const result = await tidy.merge({ fromIds: ['health'], toId: 'medical', expected: 5 })
  assert.deepEqual([result.status, result.total], ['changed', 2])
  assert.deepEqual(calls, [])
})

test('合併：著作換好、計畫那一步失敗 → 說明再按一次；舊領域還在；再按一次全部完成', async () => {
  const { sheet, tidy } = setup()
  sheet.fail = ['', 'before']
  assert.equal((await tidy.merge({ fromIds: ['health'], toId: 'medical', expected: 2 })).status, 'failed')
  assert.equal(tidy.state.message, '著作已經換好，計畫還沒，請再按一次「合併」')
  assert.ok(sheet.records('collab_fields').some((f) => f.id === 'health'))
  assert.equal(sheet.records('publications')[0].collab_fields, 'medical')
  assert.equal((await tidy.merge({ fromIds: ['health'], toId: 'medical', expected: 2 })).status, 'saved')
  assert.equal(sheet.records('projects')[0].collab_fields, 'medical')
  assert.deepEqual(sheet.records('collab_fields').map((f) => f.id), ['medical'])
})

test('合併：寫進去但回應遺失，再按一次：結果正確、不報錯、不重複', async () => {
  const { sheet, tidy } = setup()
  sheet.fail = ['', 'after']
  assert.equal((await tidy.merge({ fromIds: ['health'], toId: 'medical', expected: 2 })).status, 'failed')
  assert.equal((await tidy.merge({ fromIds: ['health'], toId: 'medical', expected: 2 })).status, 'saved')
  assert.deepEqual(sheet.records('collab_fields').map((f) => f.id), ['medical'])
  assert.equal(sheet.records('projects')[0].collab_fields, 'medical')
})

test('合併：第二步之前別人把舊領域加到另一篇計畫或著作：重新讀取後一起換掉、舊領域刪得掉', async () => {
  const { sheet, tidy, setBefore } = setup()
  setBefore(async (n) => {
    if (n === 2) {
      sheet.seed('projects', [{ id: 'p-9', status: 'ongoing', title_zh: '別人新加的計畫', start: '2025-02', collab_fields: 'health' }])
      sheet.seed('publications', [{ id: 'pub-9', year: 2025, type: 'journal', title: '別人新加的著作', authors: 'B', venue: 'V', collab_fields: 'health' }])
    }
  })
  assert.equal((await tidy.merge({ fromIds: ['health'], toId: 'medical', expected: 2 })).status, 'saved')
  assert.deepEqual(sheet.records('projects').map((p) => p.collab_fields), ['medical', 'medical'])
  assert.deepEqual(sheet.records('publications').map((p) => p.collab_fields), ['medical', 'medical'])
  assert.deepEqual(sheet.records('collab_fields').map((f) => f.id), ['medical'])
})

test('刪除沒有人用的領域；還有人用時被擋下並列出是哪幾篇', async () => {
  const { sheet, tidy } = setup({ fields: [
    { id: 'health', name_zh: '健康', name_en: '', group: '' },
    { id: 'unused', name_zh: '沒人用', name_en: '', group: '' },
  ] })
  assert.equal((await tidy.remove('unused')).status, 'saved')
  assert.deepEqual(sheet.records('collab_fields').map((f) => f.id), ['health'])
  const blocked = await tidy.remove('health')
  assert.equal(blocked.status, 'failed')
  assert.match(tidy.state.message, /計畫「計畫一」/)
})

test('新增領域：中文必填；id 由英文名稱產生；和已有的同名擋下；回應遺失再按一次不會變成兩筆', async () => {
  const { sheet, tidy, calls } = setup()
  assert.equal((await tidy.add({ name_zh: '', name_en: 'X', group: '' })).status, 'failed')
  assert.equal(tidy.state.message, '請填中文名稱')
  const taken = await tidy.add({ name_zh: '醫療照護', name_en: 'Care', group: '' })
  assert.deepEqual([taken.status, taken.field.id], ['taken', 'medical'])
  assert.deepEqual(calls, [])

  sheet.fail = ['after']
  assert.equal((await tidy.add({ name_zh: '公共衛生', name_en: 'Public Health', group: '醫藥衛生' })).status, 'failed')
  const again = await tidy.add({ name_zh: '公共衛生', name_en: 'Public Health', group: '醫藥衛生' })
  assert.equal(again.status, 'saved')
  const added = sheet.records('collab_fields').filter((f) => f.name_zh === '公共衛生')
  assert.deepEqual(added.map((f) => [f.id, f.name_en, f.group]), [['public-health', 'Public Health', '醫藥衛生']])
})

test('英文名稱必填：領域的新增與改名稱', async () => {
  const { sheet, tidy, calls } = setup()
  assert.equal((await tidy.add({ name_zh: '公共衛生', name_en: '', group: '' })).status, 'failed')
  assert.equal(tidy.state.message, '請填英文名稱')
  const opened = sheet.records('collab_fields').find((f) => f.id === 'health')
  assert.equal((await tidy.rename({ opened, values: { ...opened, name_en: '' } })).status, 'failed')
  assert.equal(tidy.state.message, '請填英文名稱')
  assert.deepEqual(calls, [])
})

test('改名稱：只改大小寫可以存（同名檢查排除自己）', async () => {
  const { sheet, tidy } = setup()
  const opened = sheet.records('collab_fields').find((f) => f.id === 'health')
  assert.equal((await tidy.rename({ opened, values: { ...opened, name_en: 'HEALTH' } })).status, 'saved')
  assert.equal(sheet.records('collab_fields').find((f) => f.id === 'health').name_en, 'HEALTH')
})
