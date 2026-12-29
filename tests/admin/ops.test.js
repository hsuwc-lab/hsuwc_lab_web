// 一組操作（新增、修改、刪除）→ 要寫的內容與 batchUpdate 請求：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TABS } from '../../shared/schema.js'
import { toRecords } from '../../shared/convert.js'
import { planOps, applyOps, opRequests, matchesSent } from '../../admin/src/lib/ops.js'

const NH = ['id', 'date', 'category', 'title_zh', 'title_en', 'summary_zh', 'summary_en', 'link', 'award_to', 'honor', 'related_id', '備註']
const news = (id, title, honor = false) => [id, 46380, 'News', title, '', '', '', '', '', honor, '', '']
const MH = ['id', 'name_zh', 'name_en', 'status', 'degree', 'entry_year', 'class_of', 'photo', 'thesis_title_zh', 'thesis_title_en', 'thesis_url', 'show']
const rowsByTab = {
  news: [NH, news('n-1', '甲'), ['', '', '', '', '', '', '', '', '', false, '', ''], news('n-2', '乙'), news('n-3', '丙')],
  members: [MH, ['m-2024-wang-phd', '王', '', 'current', 'phd', 2024, '', '', '', '', '', true]],
}
const recordOf = (tab, id) => toRecords(rowsByTab[tab], TABS[tab].fields).find((r) => r.id === id)
const newNews = (id, title) => ({ type: 'insert', tab: 'news', id, values: { id, date: '2026-12-29', category: 'News', title_zh: title, title_en: '', honor: false } })

test('新增寫在第一個空白列（只有未勾的核取方塊也算）；兩筆用不同列，不夠時接在最後', () => {
  const plan = planOps({ rowsByTab, ops: [newNews('n-4', '丁'), newNews('n-5', '戊')] })
  assert.equal(plan.status, 'write')
  assert.deepEqual(plan.writes.map((w) => w.rowIndex), [2, 5])
})
test('新增的 id 已存在：內容相同不再寫，不同是衝突並標明 idTaken', () => {
  const op = { type: 'insert', tab: 'news', id: 'n-1', values: { id: 'n-1', date: '2026-12-24', category: 'News', title_zh: '甲', honor: false } }
  assert.equal(planOps({ rowsByTab, ops: [op] }).status, 'same')
  const taken = planOps({ rowsByTab, ops: [{ ...op, values: { ...op.values, title_zh: '別的' } }] })
  assert.equal(taken.status, 'conflict')
  assert.equal(taken.idTaken, true)
})
test('修改只寫自己改的格子；同一格被別人改過才是衝突', () => {
  const opened = { ...recordOf('news', 'n-2') }
  const plan = planOps({ rowsByTab, ops: [{ type: 'update', tab: 'news', id: 'n-2', opened, values: { title_zh: '乙改' } }] })
  assert.deepEqual(plan.writes, [{ type: 'update', tab: 'news', id: 'n-2', rowIndex: 3, values: { title_zh: '乙改' } }])
  const conflict = planOps({ rowsByTab, ops: [{ type: 'update', tab: 'news', id: 'n-2', opened: { ...opened, title_zh: '舊' }, values: { title_zh: '乙改' } }] })
  assert.equal(conflict.status, 'conflict')
  assert.equal(conflict.conflicts[0].field, 'title_zh')
  const forced = planOps({ rowsByTab, ops: [{ type: 'update', tab: 'news', id: 'n-2', opened: { ...opened, title_zh: '舊' }, values: { title_zh: '乙改' } }], force: true })
  assert.equal(forced.status, 'write')
  assert.equal(planOps({ rowsByTab, ops: [{ type: 'update', tab: 'news', id: 'n-9', opened, values: { title_zh: 'x' } }] }).status, 'missing')
})
test('刪除：打開後被別人改過是衝突；已經不在了視為已刪除', () => {
  const opened = recordOf('news', 'n-3')
  assert.equal(planOps({ rowsByTab, ops: [{ type: 'delete', tab: 'news', id: 'n-3', opened: { ...opened, title_zh: '舊' } }] }).status, 'conflict')
  assert.equal(planOps({ rowsByTab, ops: [{ type: 'delete', tab: 'news', id: 'n-9', opened }] }).status, 'same')
})
test('新增成員、新增消息、刪除另一則：改格子與新增在前，刪除在後由下往上；其他列不變', () => {
  const member = { type: 'insert', tab: 'members', id: 'm-2026-lu-yipei-ms', values: { id: 'm-2026-lu-yipei-ms', name_zh: '呂', degree: 'ms', status: 'current', entry_year: 2026, show: true } }
  const ops = [member, newNews('n-4', '丁'), { type: 'delete', tab: 'news', id: 'n-1', opened: recordOf('news', 'n-1') }, { type: 'delete', tab: 'news', id: 'n-3', opened: recordOf('news', 'n-3') }]
  const plan = planOps({ rowsByTab, ops })
  const info = { news: { sheetId: 1, rowCount: 5 }, members: { sheetId: 2, rowCount: 2 } }
  const requests = opRequests({ info, rowsByTab, writes: plan.writes })
  const firstDelete = requests.findIndex((r) => r.deleteDimension)
  assert.ok(requests.slice(firstDelete).every((r) => r.deleteDimension))
  assert.deepEqual(requests.slice(firstDelete).map((r) => r.deleteDimension.range.startIndex), [4, 1])
  // 新增成員接在最後，要先加列；空白格不寫，布林一律寫
  assert.ok(requests.some((r) => r.appendDimension?.sheetId === 2))
  const memberCells = requests.filter((r) => r.updateCells?.start.sheetId === 2).map((r) => MH[r.updateCells.start.columnIndex])
  assert.deepEqual(memberCells.sort(), ['degree', 'entry_year', 'id', 'name_zh', 'show', 'status'])
  const newsCells = requests.filter((r) => r.updateCells?.start.sheetId === 1).map((r) => NH[r.updateCells.start.columnIndex])
  assert.ok(!newsCells.includes('title_en') && newsCells.includes('honor'))

  const after = applyOps(rowsByTab, plan.writes)
  assert.deepEqual(toRecords(after.news, TABS.news.fields).map((r) => r.id), ['n-4', 'n-2'])
  assert.deepEqual(toRecords(after.members, TABS.members.fields).map((r) => r.id), ['m-2024-wang-phd', 'm-2026-lu-yipei-ms'])
  assert.equal(after.news[2][11], '')   // 不認得的欄不動
})

// ===== 修正：新增時斷線、其實已經寫進去 =====
test('新增帶著每一次送出的內容（sent）：試算表那一列和任何一次相同 → 是自己存的，改成修改，不算 id 被占用', () => {
  const sent = { id: 'n-1', date: '2026-12-24', category: 'News', title_zh: '甲', title_en: '', honor: false }
  const op = { type: 'insert', tab: 'news', id: 'n-1', values: { ...sent, title_zh: '甲改' }, sent: [{ title_zh: '更早送出、沒寫進去的' }, sent] }
  const plan = planOps({ rowsByTab, ops: [op] })
  assert.equal(plan.status, 'write')
  assert.equal(plan.idTaken, false)
  assert.deepEqual(plan.writes.map((w) => [w.type, w.rowIndex, w.values]), [['update', 1, { title_zh: '甲改' }]])
  // 上次送出有英文標題、這次清空：清空也要寫
  const rows2 = { news: [NH, ['n-9', 46380, 'News', '乙', 'B', '', '', '', '', false, '', '']] }
  const sent2 = { id: 'n-9', date: '2026-12-24', category: 'News', title_zh: '乙', title_en: 'B', honor: false }
  const plan2 = planOps({ rowsByTab: rows2, ops: [{ type: 'insert', tab: 'news', id: 'n-9', values: { ...sent2, title_en: '' }, sent: [sent2] }] })
  assert.deepEqual(plan2.writes.map((w) => w.values), [{ title_en: '' }])
})
test('新增帶著 sent，但試算表那一列和每一次都不同 → 才是 id 被別人用掉', () => {
  const sent = { id: 'n-1', date: '2026-12-24', category: 'News', title_zh: '別人的', honor: false }
  const plan = planOps({ rowsByTab, ops: [{ type: 'insert', tab: 'news', id: 'n-1', values: { ...sent, title_zh: '我的' }, sent: [sent] }] })
  assert.equal(plan.status, 'conflict')
  assert.equal(plan.idTaken, true)
})
test('matchesSent：用剛讀到的列判斷上次送出的有沒有寫進去', () => {
  assert.equal(matchesSent(rowsByTab, 'news', 'n-1', { id: 'n-1', date: '2026-12-24', category: 'News', title_zh: '甲', honor: false }), true)
  assert.equal(matchesSent(rowsByTab, 'news', 'n-1', { id: 'n-1', title_zh: '別的' }), false)
  assert.equal(matchesSent(rowsByTab, 'news', 'n-9', { id: 'n-9' }), false)
})

test('刪除帶著 ifMine：試算表那一列是自己送出的才刪；不是自己的、或不在了都跳過，不算衝突', () => {
  const mine = { id: 'n-2', date: '2026-12-24', category: 'News', title_zh: '乙', honor: false }
  const del = (ifMine, id = 'n-2') => planOps({ rowsByTab, ops: [{ type: 'delete', tab: 'news', id, ifMine }] })
  assert.deepEqual(del([{ title_zh: '別的' }, mine]).writes.map((w) => [w.type, w.rowIndex]), [['delete', 3]])
  assert.equal(del([{ ...mine, title_zh: '不是我的' }]).status, 'same')
  assert.equal(del([mine], 'n-9').status, 'same')
})
