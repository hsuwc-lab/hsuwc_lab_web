// 清單表單（教授的一個區塊、研究領域）：整份比對、整份寫入：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TABS } from '../../shared/schema.js'
import { toRecords } from '../../shared/convert.js'
import { listItems, sameList, planList, applyPlan, planRequests, newAreaId, usedBy, rebase } from '../../admin/src/lib/list.js'

const H = ['section', 'key', 'order', 'period', 'text_zh', 'text_en']
const exp = (order, zh) => ['經歷', '', order, '', zh, '']
const rows = [H, ['學歷', '', 1, '', '博士', ''], exp(1, 'A'), exp(1, 'B'), exp(1, 'C'), ['', '', '', '', '', '']]
const at = { tab: 'professor', section: '經歷' }
const open = () => listItems(toRecords(rows, TABS.professor.fields), at)

test('order 重複時照列的先後', () => {
  assert.deepEqual(open().map((i) => i.values.text_zh), ['A', 'B', 'C'])
})
test('調換順序、刪除、新增合成一份計畫，order 重新編號', () => {
  const [a, b, c] = open()
  const added = { origin: null, values: { period: '', text_zh: 'D', text_en: '' } }
  const plan = planList({ rows, ...at, opened: open(), items: [c, a, added] })
  assert.equal(plan.status, 'write')
  assert.deepEqual(plan.deletes, [3])
  const after = applyPlan(rows, plan)
  assert.deepEqual(listItems(toRecords(after, TABS.professor.fields), at).map((i) => i.values.text_zh), ['C', 'A', 'D'])
  assert.deepEqual(toRecords(after, TABS.professor.fields).filter((r) => r.section === '經歷').map((r) => r.order).sort(), [1, 2, 3])
  assert.equal(toRecords(after, TABS.professor.fields).filter((r) => r.section === '學歷').length, 1)
})
test('別人改過這一區是衝突；已經是我要存的內容就不再寫', () => {
  const theirs = rows.map((r) => (r[4] === 'B' ? exp(1, 'B2') : r))
  const mine = [...open(), { origin: null, values: { period: '', text_zh: 'D', text_en: '' } }]
  assert.equal(planList({ rows: theirs, ...at, opened: open(), items: mine }).status, 'conflict')
  const saved = applyPlan(rows, planList({ rows, ...at, opened: open(), items: mine }))
  assert.equal(planList({ rows: saved, ...at, opened: open(), items: mine }).status, 'same')
})
test('請求先改格子、再補列、最後由下往上刪', () => {
  const [a] = open()
  const plan = planList({ rows, ...at, opened: open(), items: [a] })
  const requests = planRequests({ sheetId: 7, rowCount: 6, headers: H, plan, fields: TABS.professor.fields })
  const deletes = requests.filter((r) => r.deleteDimension).map((r) => r.deleteDimension.range.startIndex)
  assert.deepEqual(deletes, [4, 3])
  assert.ok(requests.slice(-2).every((r) => r.deleteDimension))
})
test('新的研究領域 id 由英文名稱產生，避開重複與保留字', () => {
  assert.equal(newAreaId('Digital Health', ['hci']), 'digital-health')
  assert.equal(newAreaId('HCI', ['hci']), 'hci-2')
  assert.equal(newAreaId('Other', []), 'area-1')
  assert.equal(newAreaId('', ['area-1']), 'area-2')
})

// ===== 以下是計畫之外補的情況 =====
test('沒動過就不算有變更（order 1、1、1 也一樣）', () => {
  assert.ok(sameList(open(), open()))
  assert.equal(planList({ rows, ...at, opened: open(), items: open() }).status, 'same')
})
test('新增的列寫在第一個空白列；空白列不夠時先加列', () => {
  const added = (zh) => ({ origin: null, values: { period: '', text_zh: zh, text_en: '' } })
  const plan = planList({ rows, ...at, opened: open(), items: [...open(), added('D'), added('E')] })
  assert.deepEqual(plan.appends.map((a) => a.rowIndex), [5, 6])
  assert.equal(plan.appends[0].values.section, '經歷')
  assert.equal(plan.appends[1].values.order, 5)
  const requests = planRequests({ sheetId: 7, rowCount: 6, headers: H, plan, fields: TABS.professor.fields })
  assert.deepEqual(requests[0], { appendDimension: { sheetId: 7, dimension: 'ROWS', length: 1 } })
  const none = planRequests({ sheetId: 7, rowCount: 20, headers: H, plan, fields: TABS.professor.fields })
  assert.ok(!none.some((r) => r.appendDimension))
})
test('只寫改過的格子；有任何變更時整個區塊的 order 重新編成 1、2、3', () => {
  const [a, b, c] = open()
  const plan = planList({ rows, ...at, opened: open(), items: [a, { ...b, values: { ...b.values, text_en: 'B en' } }, c] })
  assert.deepEqual(plan.updates, [{ rowIndex: 3, values: { text_en: 'B en', order: 2 } }, { rowIndex: 4, values: { order: 3 } }])
})

const RH = ['id', 'order', 'title_zh', 'title_en', 'desc_zh', 'desc_en', 'icon']
const rrows = [RH, ['hci', 2, '人機互動', 'HCI', '', '', 'users'], ['health', 1, '醫療', 'Health', '', '', 'heart']]
test('研究領域依 order 排序', () => {
  const items = listItems(toRecords(rrows, TABS.research.fields), { tab: 'research' })
  assert.deepEqual(items.map((i) => i.values.id), ['health', 'hci'])
})
test('「用我的」：以對方的清單為基準；研究領域依 id 對回原本的列，教授區塊依位置', () => {
  const theirs = listItems(toRecords(rrows, TABS.research.fields), { tab: 'research' })
  const mine = [{ origin: 1, values: { ...theirs[1].values, title_zh: '人機' } }, { origin: null, values: { id: 'new-x', title_zh: '新', title_en: '', desc_zh: '', desc_en: '', icon: 'book' } }]
  assert.deepEqual(rebase(mine, theirs, 'research').map((i) => i.origin), [1, null])
  const prof = [{ origin: 2, values: { text_zh: 'X' } }, { origin: null, values: { text_zh: 'Y' } }]
  assert.deepEqual(rebase(prof, [{}, {}, {}], 'professor').map((i) => i.origin), [0, 1])
})
test('研究領域被計畫或著作使用', () => {
  const records = {
    projects: [{ id: 'p1', area: 'hci,health', title_zh: '計畫一' }, { id: 'p2', area: 'health', title_zh: '計畫二' }],
    publications: [{ id: 'pub1', area: 'hci', title: 'Paper' }],
  }
  assert.deepEqual(usedBy('hci', records), [{ tab: 'projects', id: 'p1', title: '計畫一' }, { tab: 'publications', id: 'pub1', title: 'Paper' }])
  assert.deepEqual(usedBy('nothing', records), [])
})
test('origin 重複或超出範圍時，後面那一項當成新增，不覆蓋別的列', () => {
  // 刪掉 B 並儲存（試算表剩 A、C）後又按復原：B 帶著舊的 origin 1，和 C 指到同一列
  const saved = rows.filter((r) => r[4] !== 'B')
  const opened = listItems(toRecords(saved, TABS.professor.fields), at)
  const [a, c] = opened
  const b = { origin: 1, values: { period: '', text_zh: 'B', text_en: '' } }
  const after = toRecords(applyPlan(saved, planList({ rows: saved, ...at, opened, items: [a, b, c] })), TABS.professor.fields)
  assert.deepEqual(listItems(after, at).map((i) => i.values.text_zh), ['A', 'B', 'C'])
  assert.deepEqual(after.filter((r) => r.section === '學歷').map((r) => r.text_zh), ['博士'])
  const d = { origin: 9, values: { period: '', text_zh: 'D', text_en: '' } }
  const far = applyPlan(rows, planList({ rows, ...at, opened: open(), items: [...open(), d] }))
  assert.deepEqual(listItems(toRecords(far, TABS.professor.fields), at).map((i) => i.values.text_zh), ['A', 'B', 'C', 'D'])
})
