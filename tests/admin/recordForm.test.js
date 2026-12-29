// 一筆資料的存檔流程（useRecordForm.js）：用記憶體裡的假試算表跑，模擬「寫進去了、但回應失敗」：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TABS } from '../../shared/schema.js'
import { toRecords } from '../../shared/convert.js'
import { planOps, applyOps, matchesSent } from '../../admin/src/lib/ops.js'
import { createDrafts } from '../../admin/src/lib/drafts.js'

globalThis.location = { hostname: 'localhost' }   // store.js 載入時要用（測試不會真的連 Google）
const { useRecordForm } = await import('../../admin/src/useRecordForm.js')

const header = (tab) => Object.keys(TABS[tab].fields)

// 假的試算表：saveOps 照 lib/ops.js 的規則寫入；fail 是接下來每一次存檔的結果：
// 'before'（沒寫就斷線）、'after'（寫進去了，但回應失敗）、''（成功）
function fakeSheet() {
  let rows = Object.fromEntries(['news', 'members', 'projects', 'collab_fields', 'research', 'professor', 'publications'].map((tab) => [tab, [header(tab)]]))
  const store = { records: {}, saving: false }
  const refresh = () => { store.records = Object.fromEntries(Object.entries(rows).map(([tab, r]) => [tab, toRecords(r, TABS[tab].fields)])) }
  refresh()
  const sheet = {
    store, fail: [], uploads: 0, readFails: false,
    records: (tab) => toRecords(rows[tab], TABS[tab].fields),
    async saveOps({ ops }) {
      const fail = sheet.fail.shift() ?? ''
      if (fail === 'before') return { status: 'failed', kind: 'network', message: '連不上' }
      const plan = planOps({ rowsByTab: rows, ops })
      if (plan.status === 'missing') return { status: 'failed', kind: 'missing', message: '少了' }
      if (plan.status === 'conflict') return { status: 'conflict', conflicts: plan.conflicts, idTaken: plan.idTaken, current: plan.current }
      rows = applyOps(rows, plan.writes)
      // 回應失敗時畫面上的資料沒有更新（真的 store.js 也是）
      if (fail === 'after') return { status: 'failed', kind: 'network', message: '連不上' }
      refresh()
      return { status: 'saved' }
    },
    async findSent(entries) {
      if (sheet.readFails) throw new Error('讀不到')
      return entries.filter(({ tab, id, values }) => matchesSent(rows, tab, id, values))
    },
    reloads: 0,
    async reload() { sheet.reloads++ },
    async uploadPhoto() { sheet.uploads++ },
  }
  return sheet
}
function memoryStorage() {
  const map = new Map()
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), key: (i) => [...map.keys()][i] ?? null, get length() { return map.size } }
}
function setup() {
  const sheet = fakeSheet()
  const drafts = createDrafts(memoryStorage(), 'test')
  let unsaved = []
  const toasts = []
  const notify = { toast: (t) => toasts.push(t.text), unsaved: () => { unsaved = drafts.keys() }, focus() {}, lang() {} }
  const form = useRecordForm({ drafts, notify, deps: { store: sheet.store, saveOps: sheet.saveOps, findSent: sheet.findSent, reload: sheet.reload, uploadPhoto: sheet.uploadPhoto } })
  return { sheet, drafts, form, toasts, unsaved: () => unsaved }
}

test('1. 新增消息：寫進去了但回應失敗，改標題再存 → 只有一筆，標題是改過的', async () => {
  const { sheet, form } = setup()
  form.open('news', null)
  form.input('title_zh', '第一次')
  sheet.fail = ['after']
  assert.equal(await form.save(), false)
  form.input('title_zh', '改過的')
  assert.equal(await form.save(), true)
  assert.deepEqual(sheet.records('news').map((n) => n.title_zh), ['改過的'])
})

test('1. 研究計畫＋新的跨領域合作：寫進去了但回應失敗，再存 → 計畫、領域都只有一筆', async () => {
  const { sheet, form } = setup()
  form.open('projects', null)
  form.input('title_zh', '計畫')
  form.input('start', '2026-08')
  form.input('collab_fields', [{ name_zh: '公共衛生', name_en: 'Public Health', group: '醫藥衛生' }])
  sheet.fail = ['after']
  assert.equal(await form.save(), false)
  form.input('summary_zh', '補上摘要')
  assert.equal(await form.save(), true)
  assert.equal(sheet.records('projects').length, 1)
  assert.deepEqual(sheet.records('collab_fields').map((f) => f.name_zh), ['公共衛生'])
  assert.equal(sheet.records('projects')[0].collab_fields, 'public-health')
})

test('1. 成員＋論文得獎：寫進去了但回應失敗，改獎項再存 → 成員、消息都只有一筆', async () => {
  const { sheet, form } = setup()
  form.open('members', null)
  for (const [k, v] of Object.entries({ name_zh: '呂', name_en: 'Yi-Pei Lu', degree: 'ms', status: 'alumni', entry_year: '114', class_of: '116' })) form.input(k, v)
  form.input('awards', [{ title_zh: '最佳論文獎', title_en: '', date: '2026-12-29', honor: false }])
  sheet.fail = ['after']
  assert.equal(await form.save(), false)
  form.input('awards', [{ ...form.state.values.awards[0], title_zh: '優秀論文獎' }])
  assert.equal(await form.save(), true)
  assert.equal(sheet.records('members').length, 1)
  assert.deepEqual(sheet.records('news').map((n) => n.title_zh), ['呂獲優秀論文獎'])
})

test('2. 新增成員沒存進去，把碩士生改成博士生再存 → 成功，id 結尾是 -phd，只有一筆', async () => {
  const { sheet, form } = setup()
  form.open('members', null)
  for (const [k, v] of Object.entries({ name_zh: '呂', name_en: 'Yi-Pei Lu', degree: 'ms', entry_year: '114' })) form.input(k, v)
  sheet.fail = ['before']
  assert.equal(await form.save(), false)
  form.input('degree', 'phd')
  assert.equal(await form.save(), true)
  assert.deepEqual(sheet.records('members').map((m) => m.id), ['m-2025-lu-yipei-phd'])
})

test('2. 新增成員其實已經寫進去，改成博士生再存 → 刪掉舊的、用新 id 新增，得獎消息跟著換，照片不重傳', async () => {
  const { sheet, form } = setup()
  form.open('members', null)
  for (const [k, v] of Object.entries({ name_zh: '呂', name_en: 'Yi-Pei Lu', degree: 'ms', status: 'alumni', entry_year: '114', class_of: '116' })) form.input(k, v)
  form.setPhoto({ blob: {}, url: 'blob:x' })
  form.input('awards', [{ title_zh: '最佳論文獎', title_en: '', date: '2026-12-29', honor: false }])
  sheet.fail = ['after']
  assert.equal(await form.save(), false)
  form.input('degree', 'phd')
  assert.equal(await form.save(), true)
  assert.deepEqual(sheet.records('members').map((m) => m.id), ['m-2025-lu-yipei-phd'])
  assert.deepEqual(sheet.records('news').map((n) => [n.related_id, n.award_to]), [['m-2025-lu-yipei-phd', 'phd']])
  assert.equal(sheet.uploads, 1)
  assert.match(sheet.records('members')[0].photo, /^m-2025-lu-yipei-ms-/)   // 已上傳的照片沿用，檔名不影響同步
})

test('2. 新增消息還沒寫進去時改了日期 → 換成新日期的 id', async () => {
  const { sheet, form } = setup()
  form.open('news', null)
  form.input('title_zh', '甲')
  form.input('date', '2026-12-24')
  sheet.fail = ['before']
  await form.save()
  form.input('date', '2026-12-25')
  assert.equal(await form.save(), true)
  assert.deepEqual(sheet.records('news').map((n) => n.id), ['n-20261225-1'])
})

test('3. 存檔失敗後按「放棄」：草稿、newId、上次送出的內容都清掉，選單不再顯示未儲存', async () => {
  const { sheet, form, drafts, unsaved } = setup()
  form.open('news', null)
  form.input('title_zh', '甲')
  sheet.fail = ['after']
  await form.save()
  assert.ok(drafts.keys().includes('news:new'))
  await form.discard()
  assert.equal(form.state.newId, '')
  assert.equal(form.state.sent, null)
  assert.deepEqual(drafts.keys(), [])
  assert.deepEqual(unsaved(), [])
})

test('3. 存檔失敗後按「不要，改回原本的」也一樣', async () => {
  const { sheet, form, drafts } = setup()
  form.open('news', null)
  form.input('title_zh', '甲')
  sheet.fail = ['before']
  await form.save()
  await form.dropDraft()
  assert.equal(form.state.newId, '')
  assert.deepEqual(drafts.keys(), [])
})

// ===== 漏洞 1：每一次送出的內容都要記，不能只記最後一次 =====
test('情境 A：寫進去但回應失敗 → 改標題 → 斷線時又存（沒寫進去）→ 恢復後再存 → 只有一筆，內容是最後改的', async () => {
  const { sheet, form } = setup()
  form.open('news', null)
  form.input('title_zh', '第一次')
  sheet.fail = ['after', 'before']
  assert.equal(await form.save(), false)
  form.input('title_zh', '第二次')
  assert.equal(await form.save(), false)
  form.input('title_zh', '第三次')
  assert.equal(await form.save(), true)
  assert.deepEqual(sheet.records('news').map((n) => n.title_zh), ['第三次'])
})

test('情境 B：碩士生寫進去但回應失敗 → 改博士生 → 這次沒寫進去 → 再存 → 只有一筆 -phd，得獎消息連到新的 id', async () => {
  const { sheet, form } = setup()
  form.open('members', null)
  for (const [k, v] of Object.entries({ name_zh: '呂', name_en: 'Yi-Pei Lu', degree: 'ms', status: 'alumni', entry_year: '114', class_of: '116' })) form.input(k, v)
  form.input('awards', [{ title_zh: '最佳論文獎', title_en: '', date: '2026-12-29', honor: false }])
  sheet.fail = ['after', 'before']
  assert.equal(await form.save(), false)
  form.input('degree', 'phd')
  assert.equal(await form.save(), false)
  assert.equal(await form.save(), true)
  assert.deepEqual(sheet.records('members').map((m) => m.id), ['m-2025-lu-yipei-phd'])
  assert.deepEqual(sheet.records('news').map((n) => n.related_id), ['m-2025-lu-yipei-phd'])
})

test('連續三次：寫進去但回應失敗 → 改 → 又寫進去但回應失敗 → 改 → 存好 → 只有一筆', async () => {
  const { sheet, form } = setup()
  form.open('news', null)
  form.input('title_zh', '一')
  sheet.fail = ['after', 'after']
  assert.equal(await form.save(), false)
  form.input('title_zh', '二')
  assert.equal(await form.save(), false)
  form.input('title_zh', '三')
  assert.equal(await form.save(), true)
  assert.deepEqual(sheet.records('news').map((n) => n.title_zh), ['三'])
})

test('計畫＋新的跨領域合作走一次情境 A → 計畫和領域都只有一筆', async () => {
  const { sheet, form } = setup()
  form.open('projects', null)
  form.input('title_zh', '計畫')
  form.input('start', '2026-08')
  form.input('collab_fields', [{ name_zh: '公共衛生', name_en: 'Public Health', group: '醫藥衛生' }])
  sheet.fail = ['after', 'before']
  assert.equal(await form.save(), false)
  form.input('title_zh', '計畫改')
  assert.equal(await form.save(), false)
  form.input('summary_zh', '摘要')
  assert.equal(await form.save(), true)
  assert.deepEqual(sheet.records('projects').map((p) => p.title_zh), ['計畫改'])
  assert.deepEqual(sheet.records('collab_fields').map((f) => f.name_zh), ['公共衛生'])
})

test('舊草稿的 sent 是單一物件：讀到時照樣認得，不出錯', async () => {
  const { sheet, form, drafts } = setup()
  form.open('news', null)
  form.input('title_zh', '舊版')
  sheet.fail = ['after']
  await form.save()
  const draft = drafts.get('news:new')
  const [main] = draft.sent
  drafts.set('news:new', { ...draft, sent: { main: { id: main.id, values: main.values }, news: [], collab: [] } })
  form.open('news', null)
  form.input('title_zh', '舊版改')
  assert.equal(await form.save(), true)
  assert.deepEqual(sheet.records('news').map((n) => n.title_zh), ['舊版改'])
})

// ===== 漏洞 2：送出但沒收到結果，之後放棄 =====
test('寫進去但回應失敗 → 放棄 → 提示已經存進試算表，並更新等待上線', async () => {
  const { sheet, form, toasts } = setup()
  form.open('news', null)
  form.input('title_zh', '甲')
  sheet.fail = ['after']
  await form.save()
  await form.discard()
  assert.ok(toasts.some((t) => t.includes('這一筆其實已經存進試算表')), toasts.join('／'))
  assert.equal(sheet.reloads, 1)
})
test('沒寫進去 → 放棄 → 沒有提示', async () => {
  const { sheet, form, toasts } = setup()
  form.open('news', null)
  form.input('title_zh', '甲')
  sheet.fail = ['before']
  await form.save()
  await form.discard()
  assert.deepEqual(toasts, [])
})
test('送出但沒收到結果 → 「不要，改回原本的」時讀不到試算表 → 提示恢復連線後到等待上線確認', async () => {
  const { sheet, form, toasts } = setup()
  form.open('news', null)
  form.input('title_zh', '甲')
  sheet.fail = ['after']
  await form.save()
  sheet.readFails = true
  await form.dropDraft()
  assert.ok(toasts.some((t) => t.includes('上次可能已經存進去')), toasts.join('／'))
})
