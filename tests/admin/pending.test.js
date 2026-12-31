// 等待上線：試算表現在的內容和上次同步的 JSON 比對：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pendingChanges, listLines, displayValue, fieldLabel, restoreOrder } from '../../admin/src/lib/pending.js'
import { references } from '../../admin/src/lib/refs.js'

const news = (id, title, extra = {}) => ({ id, date: '2026-12-24', category: 'News', title_zh: title, title_en: '', summary_zh: '', summary_en: '', link: '', award_to: '', honor: false, related_id: '', ...extra })

test('新增、修改、刪除各一筆', () => {
  const baseline = { news: [news('n-1', '舊標題'), news('n-2', '要刪的')] }
  const records = { news: [news('n-1', '新標題'), news('n-3', '新的')] }
  const changes = pendingChanges(records, baseline)
  assert.deepEqual(changes.map((c) => [c.tab, c.key, c.kind]), [['news', 'n-1', 'changed'], ['news', 'n-3', 'added'], ['news', 'n-2', 'removed']])
  assert.deepEqual(changes[0].fields, [{ field: 'title_zh', before: '舊標題', after: '新標題' }])
  assert.equal(changes[1].title, '新的')
})

test('完全相同時是空陣列；只有順序不同也不算修改', () => {
  const baseline = { news: [news('n-1', 'A'), news('n-2', 'B')] }
  assert.deepEqual(pendingChanges({ news: [news('n-1', 'A'), news('n-2', 'B')] }, baseline), [])
  assert.deepEqual(pendingChanges({ news: [news('n-2', 'B'), news('n-1', 'A')] }, baseline), [])
})

const member = (id, show, extra = {}) => ({ id, name_zh: '甲', name_en: '', status: 'current', degree: 'ms', entry_year: 2025, class_of: null, photo: '', thesis_title_zh: '', thesis_title_en: '', thesis_url: '', show, ...extra })

test('未公開的新成員不列出；把已上線的成員改成未公開是刪除', () => {
  const baseline = { members: [member('m-2025-a-ms', true)] }
  const records = { members: [member('m-2025-a-ms', false), member('m-2026-b-ms', false)] }
  assert.deepEqual(pendingChanges(records, baseline).map((c) => [c.key, c.kind]), [['m-2025-a-ms', 'removed']])
})

test('照片只比主檔名；上次同步找不到照片（空字串）時不算修改', () => {
  const baseline = { members: [member('m-2025-a-ms', true, { photo: 'a.jpg' }), member('m-2025-b-ms', true, { photo: '' })] }
  const records = { members: [member('m-2025-a-ms', true, { photo: 'a.png' }), member('m-2025-b-ms', true, { photo: 'b.png' })] }
  assert.deepEqual(pendingChanges(records, baseline), [])
  const changed = pendingChanges({ members: [member('m-2025-a-ms', true, { photo: 'a2.png' })] }, { members: [member('m-2025-a-ms', true, { photo: 'a.jpg' })] })
  assert.deepEqual(changed[0].fields, [{ field: 'photo', before: 'a.jpg', after: 'a2.png' }])
})

const prof = (section, order, text, extra = {}) => ({ section, key: '', order, period: '', text_zh: text, text_en: '', ...extra })

test('教授的區塊整個合成一筆，before、after 是整份清單', () => {
  const baseline = { professor: [prof('學歷', 1, '甲'), prof('學歷', 1, '乙'), prof('經歷', 1, 'A')] }
  assert.deepEqual(pendingChanges({ professor: [prof('學歷', 1, '甲'), prof('學歷', 1, '乙'), prof('經歷', 1, 'A')] }, baseline), [])
  const changes = pendingChanges({ professor: [prof('學歷', 1, '甲'), prof('學歷', 1, '丙'), prof('經歷', 1, 'A')] }, baseline)
  assert.deepEqual(changes.map((c) => [c.tab, c.key, c.target, c.kind, c.title]), [['professor', '學歷', 'professor:學歷', 'changed', '學歷']])
  assert.deepEqual(changes[0].list.before.map((v) => v.text_zh), ['甲', '乙'])
  assert.deepEqual(changes[0].list.after.map((v) => v.text_zh), ['甲', '丙'])
})

test('order 從 1、1、1 變成 1、2、3，內容順序相同時不算修改；順序真的換了才算', () => {
  const baseline = { professor: [prof('經歷', 1, 'A'), prof('經歷', 1, 'B'), prof('經歷', 1, 'C')] }
  assert.deepEqual(pendingChanges({ professor: [prof('經歷', 1, 'A'), prof('經歷', 2, 'B'), prof('經歷', 3, 'C')] }, baseline), [])
  const changes = pendingChanges({ professor: [prof('經歷', 2, 'A'), prof('經歷', 1, 'B'), prof('經歷', 3, 'C')] }, baseline)
  assert.equal(changes.length, 1)
})

test('新增、刪除整個區塊', () => {
  const changes = pendingChanges({ professor: [prof('學術服務', 1, '審查委員')] }, { professor: [prof('開設課程', 1, '資料庫')] })
  assert.deepEqual(changes.map((c) => [c.key, c.kind]), [['學術服務', 'added'], ['開設課程', 'removed']])
})

test('教授基本資料仍是一列一筆', () => {
  const basic = (key, text) => ({ section: '基本資料', key, order: null, period: '', text_zh: text, text_en: '' })
  const changes = pendingChanges({ professor: [basic('name', '許文錦'), basic('title', '副教授')] }, { professor: [basic('name', '許文錦'), basic('title', '教授')] })
  assert.deepEqual(changes.map((c) => [c.key, c.target, c.kind]), [['基本資料|title', 'professor:基本資料|title', 'changed']])
})

const area = (id, order, title, extra = {}) => ({ id, order, title_zh: title, title_en: '', desc_zh: '', desc_en: '', icon: 'users', ...extra })

test('研究領域合成一筆；只調換順序也算修改', () => {
  const baseline = { research: [area('hci', 1, '人機互動'), area('health', 2, '醫療')] }
  assert.deepEqual(pendingChanges({ research: [area('hci', 1, '人機互動'), area('health', 2, '醫療')] }, baseline), [])
  const changes = pendingChanges({ research: [area('hci', 2, '人機互動'), area('health', 1, '醫療')] }, baseline)
  assert.deepEqual(changes.map((c) => [c.tab, c.target, c.kind, c.title]), [['research', 'research', 'changed', '研究領域']])
  assert.deepEqual(changes[0].list.after.map((v) => v.id), ['health', 'hci'])
})

test('清單的每一行：標出新增、刪除、修改', () => {
  const professor = listLines({ tab: 'professor', list: { before: [prof('經歷', 1, 'A', { period: '2020' }), prof('經歷', 1, 'B')], after: [prof('經歷', 1, 'B'), prof('經歷', 1, 'C')] } })
  assert.deepEqual(professor.before, [{ text: '2020　A', mark: 'removed' }, { text: 'B', mark: '' }])
  assert.deepEqual(professor.after, [{ text: 'B', mark: '' }, { text: 'C', mark: 'added' }])
  const research = listLines({ tab: 'research', list: { before: [area('hci', 1, '人機互動'), area('old', 2, '舊的')], after: [area('hci', 1, '人機互動', { desc_zh: '新介紹' }), area('new', 2, '新的')] } })
  assert.deepEqual(research.before.map((l) => l.mark), ['changed', 'removed'])
  assert.deepEqual(research.after.map((l) => [l.text, l.mark]), [['人機互動', 'changed'], ['新的', 'added']])
})

test('教授照片也只比主檔名', () => {
  const photo = (name) => ({ section: '基本資料', key: 'photo', order: null, period: '', text_zh: name, text_en: '' })
  assert.deepEqual(pendingChanges({ professor: [photo('hsu.png')] }, { professor: [photo('hsu.jpg')] }), [])
})

test('專欄的 Google 文件連結不比對（JSON 沒有這兩欄）', () => {
  const column = { id: 'c-1', date: '2026-12-24', title_zh: 'A', publish: true }
  const changes = pendingChanges({ columns: [{ ...column, doc_zh: 'https://docs.google.com/a', doc_en: '' }] }, { columns: [{ ...column, content_zh: '<p>x</p>' }] })
  assert.deepEqual(changes, [])
})

test('上次同步的 JSON 少了新欄位，和試算表的空白視為相同', () => {
  const old = news('n-1', 'A')
  delete old.related_id
  delete old.honor
  assert.deepEqual(pendingChanges({ news: [news('n-1', 'A')] }, { news: [old] }), [])
})

test('名稱太長時截短', () => {
  const [change] = pendingChanges({ news: [news('n-1', '長'.repeat(100))] }, { news: [news('n-1', '短')] })
  assert.equal(change.title, '長'.repeat(40) + '…')
})

// ===== 階段 5：四種資料 =====
test('把已上線的成員改成未公開：標明 hidden，還原時改回公開而不是重新新增', () => {
  const baseline = { members: [member('m-2025-a-ms', true), member('m-2025-c-ms', true)] }
  const records = { members: [member('m-2025-a-ms', false)] }
  assert.deepEqual(pendingChanges(records, baseline).map((c) => [c.key, c.kind, Boolean(c.hidden)]), [['m-2025-a-ms', 'removed', true], ['m-2025-c-ms', 'removed', false]])
})
test('displayValue：代碼換中文、入學年換民國、id 換姓名或名稱、勾選換是／否', () => {
  const records = {
    members: [{ id: 'm-2025-a-ms', name_zh: '甲' }, { id: 'm-2024-b-phd', name_zh: '乙' }],
    undergrad_projects: [{ id: 'u-2025-1', title_zh: '專題甲' }],
    research: [{ id: 'hci', title_zh: '人機互動' }],
    collab_fields: [{ id: 'health', name_zh: '醫療照護' }],
  }
  assert.equal(displayValue('members', 'degree', 'ms', records), '碩士生')
  assert.equal(displayValue('members', 'status', 'alumni', records), '已畢業')
  assert.equal(displayValue('news', 'category', 'Award', records), '獲獎')
  assert.equal(displayValue('publications', 'author_role', 'first_corresponding', records), '第一暨通訊作者')
  assert.equal(displayValue('members', 'entry_year', 2025, records), '114')
  assert.equal(displayValue('projects', 'member_ids', 'm-2025-a-ms,m-2024-b-phd', records), '甲、乙')
  assert.equal(displayValue('news', 'related_id', 'u-2025-1', records), '專題甲')
  assert.equal(displayValue('news', 'related_id', 'm-2024-b-phd', records), '乙')
  assert.equal(displayValue('projects', 'area', 'hci, gone', records), '人機互動、gone')
  assert.equal(displayValue('projects', 'collab_fields', 'health', records), '醫療照護')
  assert.equal(displayValue('news', 'honor', true, records), '是')
  assert.equal(displayValue('news', 'honor', false, records), '否')
  assert.equal(displayValue('news', 'link', '', records), '（空白）')
})
test('欄位名稱用 records.js 的中文', () => {
  assert.equal(fieldLabel('news', 'title_en'), '標題（English）')
  assert.equal(fieldLabel('members', 'entry_year'), '入學年')
  assert.equal(fieldLabel('news', 'related_id'), '得獎對象')
})
test('多筆還原的順序：先新增（被引用的先加）→ 再修改 → 最後刪除（引用別人的先刪）', () => {
  const steps = [
    { tab: 'members', type: 'delete' }, { tab: 'news', type: 'delete' },
    { tab: 'news', type: 'insert' }, { tab: 'members', type: 'insert' }, { tab: 'collab_fields', type: 'insert' }, { tab: 'projects', type: 'update' },
  ]
  assert.deepEqual(restoreOrder(steps).map((s) => `${s.type}:${s.tab}`), [
    'insert:collab_fields', 'insert:members', 'insert:news', 'update:projects', 'delete:news', 'delete:members',
  ])
})

// 情境：新增成員 M、把他加進既有計畫 P、有一則連到他的得獎消息 N；三筆一起還原要一次成功，接著復原也要全部成功
// 每一步照 store.js 的規則：刪除時還有人引用就失敗（lib/refs.js）
test('成員＋計畫＋得獎消息一起還原、再復原，每一步都不會被引用擋下', () => {
  const M = { id: 'm-2026-a-ms', name_zh: '甲' }
  const P = { id: 'p-1', title_zh: '計畫', member_ids: 'm-2024-b-phd,m-2026-a-ms' }
  const N = { id: 'n-1', title_zh: '甲獲獎', related_id: 'm-2026-a-ms' }
  let records = { members: [{ id: 'm-2024-b-phd' }, M], projects: [P], news: [N], undergrad_projects: [], columns: [] }
  const steps = [
    { tab: 'members', type: 'delete', op: { type: 'delete', tab: 'members', id: M.id }, undo: { type: 'insert', tab: 'members', id: M.id, values: M } },
    { tab: 'projects', type: 'update', op: { type: 'update', tab: 'projects', id: 'p-1', values: { member_ids: 'm-2024-b-phd' } }, undo: { type: 'update', tab: 'projects', id: 'p-1', values: { member_ids: P.member_ids } } },
    { tab: 'news', type: 'delete', op: { type: 'delete', tab: 'news', id: N.id }, undo: { type: 'insert', tab: 'news', id: N.id, values: N } },
  ]
  const run = (op) => {
    if (op.type === 'delete') {
      const refs = references(op.tab, op.id, { ...records, [op.tab]: records[op.tab].filter((r) => r.id !== op.id) })
      if (refs.length) return false
      records = { ...records, [op.tab]: records[op.tab].filter((r) => r.id !== op.id) }
    } else if (op.type === 'insert') records = { ...records, [op.tab]: [...records[op.tab], op.values] }
    else records = { ...records, [op.tab]: records[op.tab].map((r) => (r.id === op.id ? { ...r, ...op.values } : r)) }
    return true
  }
  const ordered = restoreOrder(steps)
  assert.ok(ordered.every((step) => run(step.op)), '還原有一步被擋下')
  assert.deepEqual(records.members.map((m) => m.id), ['m-2024-b-phd'])
  // 復原：反過來的順序
  assert.ok([...ordered].reverse().every((step) => run(step.undo)), '復原有一步被擋下')
  assert.equal(records.projects[0].member_ids, P.member_ids)
  assert.deepEqual(records.news.map((n) => n.related_id), [M.id])
})

test('後台的成員狀態寫「在學」，不寫「現任」', () => {
  assert.equal(displayValue('members', 'status', 'current', {}), '在學')
})

test('displayValue：專題成員顯示姓名，不顯示 id；找不到的寫「找不到的成員」', () => {
  const records = { members: [{ id: 'm-2025-chen-pohan-ms', name_zh: '陳品豪' }] }
  assert.equal(displayValue('undergrad_projects', 'members', 'm-2025-chen-pohan-ms,伊東和毅、m-2019-gone-ms', records), '陳品豪、伊東和毅、找不到的成員')
})

test('專欄：草稿不列；只改了文件連結不列；從公開改成草稿的還原成公開；刪除的還原成草稿並提示重新貼上文件連結', async () => {
  const { recordStep } = await import('../../admin/src/lib/pending.js')
  const base = { id: 'c-1', date: '2025-01-01', title_zh: '文章', publish: true, content_zh: '<p>x</p>' }
  const baseline = { columns: [base] }
  const row = { ...base, doc_zh: 'https://docs.google.com/document/d/a/edit' }
  delete row.content_zh
  assert.deepEqual(pendingChanges({ columns: [row, { id: 'c-2', title_zh: '草稿', publish: false }] }, baseline), [])
  assert.deepEqual(pendingChanges({ columns: [{ ...row, doc_zh: 'https://docs.google.com/document/d/b/edit' }] }, baseline), [])

  const drafted = { columns: [{ ...row, publish: false }] }
  const [hidden] = pendingChanges(drafted, baseline)
  assert.deepEqual(recordStep(hidden, drafted, baseline).op.values, { publish: true })

  const [removed] = pendingChanges({ columns: [] }, baseline)
  const step = recordStep(removed, { columns: [] }, baseline)
  assert.equal(step.op.type, 'insert')
  assert.equal(step.op.values.publish, false)
  assert.equal(step.note, '「文章」還原成草稿：文件連結要重新貼上，再勾「公開這篇文章」')
})

test('讀不到文件的提醒：上次更新讀不到；已經換了連結就改說更新後才知道', async () => {
  const { docErrorNote } = await import('../../admin/src/lib/doc.js')
  const errors = [{ id: 'c-1', lang: 'zh' }]
  const opened = { doc_zh: 'https://docs.google.com/document/d/a/edit' }
  assert.equal(docErrorNote(errors, 'c-1', 'zh', opened.doc_zh, opened), '上次更新時讀不到這份文件。請確認文件在「專欄」資料夾裡')
  assert.equal(docErrorNote(errors, 'c-1', 'zh', 'https://docs.google.com/document/d/b/edit', opened), '已換成新的連結，更新後才知道讀不讀得到')
  assert.equal(docErrorNote(errors, 'c-1', 'en', '', opened), '')
  assert.equal(docErrorNote(undefined, 'c-1', 'zh', '', opened), '')
})

test('等待上線：合併的領域寫成「健康、醫療 → 醫療照護」，刪除的領域可以還原並說明不會自動加回', async () => {
  const { pendingChanges, mergeNotes } = await import('../../admin/src/lib/pending.js')
  const baseline = {
    collab_fields: [{ id: 'health', name_zh: '健康' }, { id: 'med', name_zh: '醫療' }, { id: 'care', name_zh: '醫療照護' }, { id: 'gone', name_zh: '單純刪掉' }],
    projects: [{ id: 'p-1', title_zh: '計畫一', collab_fields: 'health' }, { id: 'p-2', title_zh: '計畫二', collab_fields: 'med' }],
    publications: [{ id: 'pub-1', title: '著作一', collab_fields: 'med,care' }],
  }
  const records = {
    collab_fields: [{ id: 'care', name_zh: '醫療照護' }],
    projects: [{ id: 'p-1', title_zh: '計畫一', collab_fields: 'care' }, { id: 'p-2', title_zh: '計畫二', collab_fields: 'care' }],
    publications: [{ id: 'pub-1', title: '著作一', collab_fields: 'care' }],
  }
  const changes = pendingChanges(records, baseline)
  assert.deepEqual(mergeNotes(changes, records, baseline), ['健康、醫療 → 醫療照護'])
  const removed = changes.filter((c) => c.tab === 'collab_fields').map((c) => c.title)
  assert.deepEqual(removed.sort(), ['健康', '單純刪掉', '醫療'].sort())
  const { recordStep } = await import('../../admin/src/lib/pending.js')
  const step = recordStep(changes.find((c) => c.key === 'health'), records, baseline)
  assert.equal(step.type, 'insert')
  assert.match(step.note, /不會自動加回原本的計畫與著作/)
})

test('mergeNotes：比對每一篇前後的差別，只認原本沒有、現在多出來、而且每一篇都相同的領域；判斷不出來就不寫', async () => {
  const { pendingChanges, mergeNotes } = await import('../../admin/src/lib/pending.js')
  const notes = (baseline, records) => mergeNotes(pendingChanges(records, baseline), records, baseline)
  const fields = [{ id: 'env', name_zh: '環境' }, { id: 'health', name_zh: '健康' }]
  // 上次同步是 env,care，現在是 env,health：care 合併到 health（不是「→ 環境」）
  assert.deepEqual(notes(
    { collab_fields: [...fields, { id: 'care', name_zh: '健康照護' }], projects: [{ id: 'p-1', collab_fields: 'env,care' }], publications: [] },
    { collab_fields: fields, projects: [{ id: 'p-1', collab_fields: 'env,health' }], publications: [] },
  ), ['健康照護 → 健康'])
  // 有一篇原本就有保留的領域：用另一篇多出來的判斷，並確認這一篇現在也有它
  assert.deepEqual(notes(
    { collab_fields: [...fields, { id: 'care', name_zh: '健康照護' }], projects: [{ id: 'p-1', collab_fields: 'care,health' }, { id: 'p-2', collab_fields: 'care' }], publications: [] },
    { collab_fields: fields, projects: [{ id: 'p-1', collab_fields: 'health' }, { id: 'p-2', collab_fields: 'health' }], publications: [] },
  ), ['健康照護 → 健康'])
  // 某一篇另外多加了別的領域：共同多出來的只有一個，照樣認得
  assert.deepEqual(notes(
    { collab_fields: [...fields, { id: 'care', name_zh: '健康照護' }], projects: [{ id: 'p-1', collab_fields: 'care' }, { id: 'p-2', collab_fields: 'care' }], publications: [] },
    { collab_fields: fields, projects: [{ id: 'p-1', collab_fields: 'health,env' }, { id: 'p-2', collab_fields: 'health' }], publications: [] },
  ), ['健康照護 → 健康'])
  // 只是拿掉再刪除：沒有多出來的領域 → 不寫
  assert.deepEqual(notes(
    { collab_fields: [...fields, { id: 'care', name_zh: '健康照護' }], projects: [{ id: 'p-1', collab_fields: 'env,care' }], publications: [] },
    { collab_fields: fields, projects: [{ id: 'p-1', collab_fields: 'env' }], publications: [] },
  ), [])
  // 多出來兩個，判斷不出是哪一個 → 不寫
  assert.deepEqual(notes(
    { collab_fields: [...fields, { id: 'care', name_zh: '健康照護' }], projects: [{ id: 'p-1', collab_fields: 'care' }], publications: [] },
    { collab_fields: fields, projects: [{ id: 'p-1', collab_fields: 'env,health' }], publications: [] },
  ), [])
  // 兩篇多出來的不一樣 → 不寫
  assert.deepEqual(notes(
    { collab_fields: [...fields, { id: 'care', name_zh: '健康照護' }], projects: [{ id: 'p-1', collab_fields: 'care' }, { id: 'p-2', collab_fields: 'care' }], publications: [] },
    { collab_fields: fields, projects: [{ id: 'p-1', collab_fields: 'health' }, { id: 'p-2', collab_fields: 'env' }], publications: [] },
  ), [])
  // 原本就有的那一篇現在沒有保留的領域 → 不寫
  assert.deepEqual(notes(
    { collab_fields: [...fields, { id: 'care', name_zh: '健康照護' }], projects: [{ id: 'p-1', collab_fields: 'care' }, { id: 'p-2', collab_fields: 'care,health' }], publications: [] },
    { collab_fields: fields, projects: [{ id: 'p-1', collab_fields: 'health' }, { id: 'p-2', collab_fields: 'env' }], publications: [] },
  ), [])
})
