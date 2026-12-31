// 等待上線：試算表「現在」的公開內容和上次同步的 JSON（外層的 siteData）比對，列出還沒上網站的新增、修改、刪除
// 用試算表的內容比，所以換一台電腦看也一樣，直接在試算表改的也會列出來；同步成功後自然清空
// 純函式（tests/admin/pending.test.js）
import { TABS } from '../../../shared/schema.js'
import { rowKey } from './rows.js'
import { listItems, sameList } from './list.js'
import { RECORDS, fieldsOf, columnsOf } from '../records.js'
import { describeNames } from './names.js'
import { splitNames, authorNames } from '../../../shared/related.js'

// JSON 裡沒有、不能比的欄位：專欄的 Google 文件連結（JSON 放的是轉出來的內文）
const SKIP = { columns: ['doc_zh', 'doc_en'] }

// 空白一律相同：上次同步的 JSON 少了新欄位（undefined）、試算表空白（''）、數字空白（null）、沒勾（false）
const blank = (value) => value == null || value === '' || value === false
const same = (a, b) => (blank(a) && blank(b)) || String(a ?? '').trim() === String(b ?? '').trim()

// 照片：試算表填的是雲端的原始檔名，同步後轉成 .jpg，只比主檔名；
// 上次同步找不到檔案時 JSON 是空字串，這不是使用者改的，不算修改
const stem = (name) => String(name ?? '').replace(/\.[^.]+$/, '')
function samePhoto(before, after) {
  if (blank(before)) return true
  return stem(before) === stem(after)
}
const isPhoto = (tab, record, field) =>
  (tab === 'members' && field === 'photo') ||
  (tab === 'professor' && record.section === '基本資料' && record.key === 'photo' && field.startsWith('text_'))

// 畫面上的名稱：有標題用標題、有姓名用姓名，其他用 key；教授簡介這種長文字只取前 40 字
const short = (text) => (text.length > 40 ? `${text.slice(0, 40)}…` : text)
function titleOf(tab, record) {
  if (tab === 'settings') return record.key
  if (tab === 'professor') return `${record.section}｜${record.key}`
  return short(String(record.title_zh || record.title || record.name_zh || record.title_en || record.name_en || record.id))
}

// 依 key 分組（保留順序）：professor 的區塊可能有兩列 order 相同，同一個 key 底下依出現順序一一配對，不能互相蓋掉
function groupByKey(tab, list) {
  const groups = new Map()
  for (const record of list) {
    const key = rowKey(tab, record)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(record)
  }
  return groups
}

function diffFields(tab, before, after) {
  const skip = SKIP[tab] ?? []
  return Object.keys(TABS[tab].fields)
    .filter((field) => !skip.includes(field))
    .filter((field) => (isPhoto(tab, after, field) ? !samePhoto(before[field], after[field]) : !same(before[field], after[field])))
    .map((field) => ({ field, before: before[field] ?? '', after: after[field] ?? '' }))
}

// 清單（教授完整介紹的一個區塊、研究領域）：整份當成一筆，和後台的清單表單一致
// 教授的區塊每一列 order 常常都是 1，沒辦法逐列配對；只看內容與順序（listItems 的排序和前台相同），
// 所以 order 從 1、1、1 改成 1、2、3 而順序沒變時不算修改；研究領域只調換順序也算（前台的順序變了）
const isList = (tab, record) => tab === 'research' || (tab === 'professor' && record.section !== '基本資料')

function listChanges(tab, current, baseline) {
  // 教授：每個區塊一筆（先照試算表的順序，再列只在上次同步有、已經整個刪掉的區塊）；研究領域：整份一筆
  const sections = tab === 'research' ? [undefined] : [...new Set([...current, ...baseline].map((record) => record.section))]
  const result = []
  for (const section of sections) {
    const before = listItems(baseline, { tab, section })
    const after = listItems(current, { tab, section })
    if (sameList(before, after)) continue
    result.push({
      tab,
      key: section ?? '',
      target: section === undefined ? tab : `${tab}:${section}`,
      kind: !before.length ? 'added' : !after.length ? 'removed' : 'changed',
      title: section ?? '研究領域',
      fields: [],
      list: { before: before.map((item) => item.values), after: after.map((item) => item.values) },
    })
  }
  return result
}

// 等待上線頁並排顯示清單時的每一行：{ text, mark: '' | 'added' | 'removed' | 'changed' }
// 研究領域用 id 配對（同一個 id 內容不同是修改）；教授的區塊沒有 id，內容完全相同才算同一項，改了字就是一刪一增
const lineText = (tab, values) =>
  tab === 'research'
    ? String(values.title_zh || values.title_en || values.id)
    : [values.period, values.text_zh || values.text_en].filter(Boolean).join('　')
const contentOf = (values) => JSON.stringify(Object.keys(values).sort().map((field) => String(values[field] ?? '').trim()))

export function listLines({ tab, list }) {
  if (tab === 'research') {
    const byId = (items) => new Map(items.map((values) => [values.id, contentOf(values)]))
    const before = byId(list.before)
    const after = byId(list.after)
    const mark = (values, other, missing) => (!other.has(values.id) ? missing : other.get(values.id) === contentOf(values) ? '' : 'changed')
    return {
      before: list.before.map((values) => ({ text: lineText(tab, values), mark: mark(values, after, 'removed') })),
      after: list.after.map((values) => ({ text: lineText(tab, values), mark: mark(values, before, 'added') })),
    }
  }
  // 一一配對相同內容（同樣的內容出現兩次時各配一次）
  const unmatched = (items, other) => {
    const pool = other.map(contentOf)
    return items.map((values) => {
      const index = pool.indexOf(contentOf(values))
      if (index === -1) return true
      pool.splice(index, 1)
      return false
    })
  }
  const removed = unmatched(list.before, list.after)
  const added = unmatched(list.after, list.before)
  return {
    before: list.before.map((values, i) => ({ text: lineText(tab, values), mark: removed[i] ? 'removed' : '' })),
    after: list.after.map((values, i) => ({ text: lineText(tab, values), mark: added[i] ? 'added' : '' })),
  }
}

// 回傳 [{ tab, key, target, kind: 'added' | 'changed' | 'removed', title, fields: [{ field, before, after }], list? }]
//   target：和表單、data-edit 相同的寫法（'news:n-1'、'professor:經歷'、'research'）
//   list：清單才有，{ before, after } 是整份清單（每一項的欄位）
// 順序：分頁依 TABS；同一分頁先列試算表裡有的（照試算表順序），再列被刪除的；教授的清單接在基本資料後面
export function pendingChanges(records, baseline) {
  const result = []
  for (const [tab, { keep }] of Object.entries(TABS)) {
    if (!records[tab]) continue
    const all = keep ? records[tab].filter(keep) : records[tab]
    const current = all.filter((record) => !isList(tab, record))
    const base = groupByKey(tab, (baseline[tab] ?? []).filter((record) => !isList(tab, record)))
    const seen = new Map()
    for (const record of current) {
      const key = rowKey(tab, record)
      const index = seen.get(key) ?? 0
      seen.set(key, index + 1)
      const before = base.get(key)?.[index]
      const target = `${tab}:${key}`
      if (!before) {
        result.push({ tab, key, target, kind: 'added', title: titleOf(tab, record), fields: [] })
        continue
      }
      const fields = diffFields(tab, before, record)
      if (fields.length) result.push({ tab, key, target, kind: 'changed', title: titleOf(tab, record), fields })
    }
    // hidden：列還在試算表，只是改成不公開（還原＝改回公開，不是重新新增）
    const rows = new Set(records[tab].map((record) => rowKey(tab, record)))
    for (const [key, list] of base) {
      list.slice(seen.get(key) ?? 0).forEach((record) => result.push({
        tab, key, target: `${tab}:${key}`, kind: 'removed', title: titleOf(tab, record), fields: [], ...(keep && rows.has(key) ? { hidden: true } : {}),
      }))
    }
    if (tab === 'research' || tab === 'professor') {
      result.push(...listChanges(tab, all.filter((record) => isList(tab, record)), (baseline[tab] ?? []).filter((record) => isList(tab, record))))
    }
  }
  return result
}

// ===== 一筆一筆的資料（消息、成員、計畫、著作）：等待上線頁怎麼顯示 =====
const splitList = (text) => String(text ?? '').split(',').map((part) => part.trim()).filter(Boolean)
const fieldOf = (tab, column) => (RECORDS[tab] ? fieldsOf(tab).filter((field) => columnsOf(field).includes(column)) : [])

// 欄位的中文名稱（和表單相同）；雙語的加上「中文」「English」
export function fieldLabel(tab, column) {
  const fields = fieldOf(tab, column)
  if (fields.length > 1) return RECORDS[tab].columnLabels?.[column] ?? fields[0].label
  const [field] = fields
  if (!field) return column
  return field.languages === 2 ? `${field.label}（${column.endsWith('_en') ? 'English' : '中文'}）` : field.label
}

// 一格的值寫成畫面上的樣子：代碼換中文、入學年換民國、id 換姓名或名稱、勾選換是／否；認不得的 id 照原樣
export function displayValue(tab, column, value, records) {
  if (value === true) return '是'
  if (value === false) return '否'
  if (value == null || String(value).trim() === '') return '（空白）'
  const [field] = fieldOf(tab, column)
  const nameOf = (list, id, ...keys) => {
    const row = (records[list] ?? []).find((r) => r.id === id)
    return row ? keys.map((k) => row[k]).find(Boolean) ?? id : id
  }
  const names = (list, ...keys) => splitList(value).map((id) => nameOf(list, id, ...keys)).join('、')
  if (column === 'related_id') {
    return (records.members ?? []).some((m) => m.id === value) ? nameOf('members', value, 'name_zh', 'name_en') : nameOf('undergrad_projects', value, 'title_zh', 'title_en')
  }
  if (!field) return String(value)
  if (field.input === 'choice') return field.options().find((option) => option.value === value)?.label ?? String(value)
  if (field.offset) return String(Number(value) - field.offset)
  if (field.input === 'people') return names('members', 'name_zh', 'name_en')
  if (field.input === 'authors') return authorNames(value, { members: records.members, professor: records.professor?.find((row) => row.section === '基本資料' && row.key === 'name') }).join('、')
  if (field.input === 'names') return describeNames(splitNames(value), records.members).map((row) => row.name).join('、')
  if (field.input === 'collab') return names('collab_fields', 'name_zh', 'name_en')
  if (column === 'area') return names('research', 'title_zh', 'title_en')
  return String(value)
}

// 多筆一起還原時的順序，才不會因為順序被擋下：
//   1. 新增，被引用的先加（跨領域合作→成員→專題→計畫、著作→消息）
//   2. 修改（例如計畫拿掉某位成員，之後才刪得掉那位成員）
//   3. 刪除，引用別人的先刪（消息→計畫、著作→專題→成員→跨領域合作）
// 「復原」照反過來的順序做，同樣不會被擋下
const RANK = { collab_fields: 0, members: 1, undergrad_projects: 2, projects: 3, publications: 3, news: 4 }
export function restoreOrder(steps) {
  const rank = (step) => RANK[step.tab] ?? 5
  const of = (type) => steps.filter((s) => s.type === type)
  const up = (a, b) => rank(a) - rank(b)
  return [...of('insert').sort(up), ...of('update').sort(up), ...of('delete').sort((a, b) => up(b, a))]
}

// ===== 還原一筆資料（等待上線頁按「還原」，PendingView.vue）=====
// 新增的＝刪除（被引用時擋下並說明）、修改的＝寫回舊內容、刪除的＝用原本的 id 重新新增、改成未公開的＝改回公開
// undo 是「復原」要做的反向操作；note 是還原後要提醒使用者的話
// 公開與否看哪一欄：成員、專題是 show，專欄是 publish
const SHOWN_BY = { members: 'show', undergrad_projects: 'show', columns: 'publish' }
const pickFields = (record, fields) => Object.fromEntries(fields.map((field) => [field, record?.[field] ?? '']))
export function recordStep(change, records, baseline) {
  const { tab, key: id, title: label } = change
  const all = Object.keys(TABS[tab].fields)
  const now = records[tab]?.find((row) => row.id === id)
  const base = baseline[tab]?.find((row) => row.id === id)
  if (change.kind === 'added') {
    return { tab, type: 'delete', op: { type: 'delete', tab, id, opened: now, label }, undo: { type: 'insert', tab, id, values: pickFields(now, all), label } }
  }
  if (change.kind === 'changed') {
    const fields = change.fields.map((item) => item.field)
    const values = pickFields(base, fields)
    return { tab, type: 'update', op: { type: 'update', tab, id, opened: now, values, label }, undo: { type: 'update', tab, id, opened: { ...now, ...values }, values: pickFields(now, fields), label } }
  }
  if (change.hidden) {
    const flag = SHOWN_BY[tab] ?? 'show'
    return { tab, type: 'update', op: { type: 'update', tab, id, opened: now, values: { [flag]: true }, label }, undo: { type: 'update', tab, id, opened: { ...now, [flag]: true }, values: { [flag]: false }, label } }
  }
  const values = pickFields(base, all)
  // 專欄：上次同步的資料沒有文件連結（只有轉出來的內文），還原成公開會是一篇沒有內文的文章；先還原成草稿
  if (tab === 'columns') {
    values.publish = false
    return { tab, type: 'insert', op: { type: 'insert', tab, id, values, label }, undo: { type: 'delete', tab, id, opened: values, label }, note: `「${label}」還原成草稿：文件連結要重新貼上，再勾「公開這篇文章」` }
  }
  // 跨領域合作：只還原這個領域，合併或刪除時從計畫與著作拿掉的不會自動加回
  const note = tab === 'collab_fields' ? `「${label}」還原後不會自動加回原本的計畫與著作；要加回請也還原那幾篇，或打開計畫、著作重新選` : undefined
  return { tab, type: 'insert', op: { type: 'insert', tab, id, values, label }, undo: { type: 'delete', tab, id, opened: values, label }, ...(note && { note }) }
}

// 合併的跨領域合作寫成看得懂的一行：「健康、醫療 → 醫療照護」
// 試算表沒有記錄合併，從每一篇計畫與著作前後的差別推：被刪掉的領域 X，原本用到它的每一篇
//   - 「原本沒有、現在多出來」的還在的領域：有多出來的那幾篇，共同多出來的要剛好一個 T（某一篇另外多加了別的不影響）
//   - 原本就有 T 的那幾篇（沒有多出來的）：現在也要有 T
//   - 每一篇現在都不能再有 X
// 判斷不出來（只是拿掉再刪除、多出來好幾個、各篇不一樣、所有篇原本就都有）就不寫，不要猜
export function mergeNotes(changes, records, baseline) {
  const nameOf = (list, id) => { const f = list?.find((row) => row.id === id); return f ? f.name_zh || f.name_en || id : id }
  const alive = new Set((records.collab_fields ?? []).map((f) => f.id))
  const targets = new Map()   // 保留的 id → [舊名稱]
  for (const change of changes.filter((c) => c.tab === 'collab_fields' && c.kind === 'removed')) {
    const pairs = ['projects', 'publications'].flatMap((tab) => (baseline[tab] ?? [])
      .filter((row) => splitList(row.collab_fields).includes(change.key))
      .map((row) => ({ before: splitList(row.collab_fields), now: records[tab]?.find((r) => r.id === row.id) }))
      .filter((pair) => pair.now)   // 整篇被刪掉的不算
      .map(({ before, now }) => ({ before, now: splitList(now.collab_fields) })))
    if (!pairs.length || pairs.some(({ now }) => now.includes(change.key))) continue
    const added = pairs.map(({ before, now }) => now.filter((id) => alive.has(id) && !before.includes(id))).filter((list) => list.length)
    const common = added.reduce((acc, list) => acc.filter((id) => list.includes(id)), added[0] ?? [])
    if (common.length !== 1) continue
    const [to] = common
    if (!pairs.every(({ now }) => now.includes(to))) continue
    targets.set(to, [...(targets.get(to) ?? []), nameOf(baseline.collab_fields, change.key)])
  }
  return [...targets].map(([to, from]) => `${from.join('、')} → ${nameOf(records.collab_fields, to)}`)
}
