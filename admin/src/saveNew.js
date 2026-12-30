// 存一筆或多筆（消息、成員、研究計畫、研究著作）：單筆表單（useRecordForm.js）與新增多筆（useBatch.js）共用，
// 斷線、id 被占用、換身分、跨領域合作、論文得獎、照片上傳的處理只寫這一份
//
// entries：每一筆 { key, id?, opened?, values, newId, basis, sent, photo, uploaded, uploadedFor, removed? }
//   id＋opened：修改已存檔的那一筆；沒有 id 是新增
//   values：表單的值（lib/convert.js）；newId、basis：新增時產生的 id 與 id 用到的欄位（lib/ids.js 的 idBasis）
//   sent：存好之前每一次送出的內容 [{ tab, id, values }]（斷線時可能其實已經寫進去）
//   photo：選好的新照片 { blob, url }；uploaded：已上傳的檔名；uploadedFor：上傳的是哪一張（photo.url），換了照片才重傳
//   removed：多筆新增時被移除的卡片；只用它的送出紀錄，把已經寫進去的列在同一次寫入刪掉
// io：{ saveOps, findSent, store, uploadPhoto }（useRecordForm 的 io；測試時換成假的試算表）
// onProgress({ stage, entries, done?, total? })：產生 id、上傳照片之後與每次送出之前呼叫，呼叫端把 entries 存進草稿
//
// 回傳 { status, entries, savedIds?, failedKeys?, ...saveOps 的其他欄位（conflicts、current、idTaken、errors、refs、kind、message）}
//   entries 帶著更新後的 id、送出紀錄、已上傳檔名，以及換好 id 的論文得獎、跨領域合作（先存好的著作領域）
import { RECORDS, fieldsOf } from './records.js'
import { formToRecord, changedFields, awardNews } from './lib/convert.js'
import { makeId, idBasis, idMustChange } from './lib/ids.js'
import { resolveCollab, sameField } from './lib/collab.js'
import { foldersFor } from './config.js'
import { photoName } from './lib/photo.js'
import { GoogleError } from './lib/errors.js'
import { TABS } from '../../shared/schema.js'

// ===== 每一次送出的內容：[{ tab, id, values }] =====
// 舊草稿的 sent 是單一物件 { main, news, collab }，讀到時換成清單
export function sentList(sent, tab) {
  if (!sent) return []
  if (Array.isArray(sent)) return sent
  return [
    ...(sent.main ? [{ tab, id: sent.main.id, values: sent.main.values }] : []),
    ...(sent.news ?? []).map((values) => ({ tab: 'news', id: values.id, values })),
    ...(sent.collab ?? []).map((values) => ({ tab: 'collab_fields', id: values.id, values })),
  ]
}
// 加進清單；完全相同的內容不重複記
export function addSent(list, entries) {
  const seen = new Set(list.map((entry) => JSON.stringify(entry)))
  return [...list, ...entries.filter((entry) => !seen.has(JSON.stringify(entry)) && seen.add(JSON.stringify(entry)))]
}
export const sentFor = (list, tab, id) => list.filter((entry) => entry.tab === tab && entry.id === id).map((entry) => entry.values)

const pick = (record, columns) => Object.fromEntries(columns.map((column) => [column, record[column]]))
const fail = (error, fallback) => ({ status: 'failed', kind: error instanceof GoogleError ? error.kind : 'other', message: error instanceof GoogleError ? error.message : fallback })

export async function saveNew({ tab, entries, io, onProgress = () => {} }) {
  const list = entries.map((entry) => ({ ...entry, values: { ...entry.values }, sent: sentList(entry.sent, tab) }))
  const live = list.filter((entry) => !entry.removed)
  const records = io.store.records
  const report = (stage, more = {}) => onProgress({ stage, entries: list, ...more })
  const allSent = () => list.flatMap((entry) => entry.sent)
  const result = (status, more = {}) => ({ status, entries: list, ...more })

  // ===== 1. 跨領域合作：新增的名稱換成 id；同一批裡同名的只新增一次，之前送出過的同名沿用那時的 id 與內容 =====
  // 存好之前，表單照舊留著新名稱（存失敗時再存一次才會再新增）；用來送出的 id 放在 collabIds
  const pool = []
  if (fieldsOf(tab).some((field) => field.input === 'collab')) {
    const sentCollab = allSent().filter((s) => s.tab === 'collab_fields').map((s) => s.values)
    for (const entry of live) {
      const chosen = entry.values.collab_fields ?? []
      const resolved = resolveCollab({
        chosen: chosen.filter((item) => typeof item === 'string'),
        added: chosen.filter((item) => typeof item !== 'string'),
        records: [...(records.collab_fields ?? []), ...pool],
      })
      entry.collabIds = resolved.ids.map((id) => {
        const row = resolved.inserts.find((r) => r.id === id)
        if (!row) return id
        const use = sameField(row.name_zh, sentCollab) ?? row
        if (!pool.some((p) => p.id === use.id)) pool.push(use)
        return use.id
      })
    }
  }
  const collabOps = () => pool.map((row) => ({
    type: 'insert', tab: 'collab_fields', id: row.id, values: row, sent: sentFor(allSent(), 'collab_fields', row.id), label: row.name_zh,
  }))
  const valuesOf = (entry) => (entry.collabIds ? { ...entry.values, collab_fields: entry.collabIds } : entry.values)

  // 送出前先記下這次送的內容（加進每一筆的清單）：斷線但其實寫進去了，下次存檔才認得出來
  // 跨領域合作記在用到它的每一筆
  const rememberSent = (ops) => {
    for (const entry of live) {
      const mine = ops.filter((op) => op.type === 'insert' && (
        op.entry === entry || (op.tab === 'collab_fields' && (entry.collabIds ?? []).includes(op.id))
      ))
      entry.sent = addSent(entry.sent, mine.map(({ tab: t, id, values }) => ({ tab: t, id, values })))
    }
    report('send')
  }

  // 著作在教授的試算表、領域在學生的試算表，不能一次寫：先寫領域，成功了表單就換成 id，再存一次只存著作
  const collabFirst = pool.length && TABS[tab].from !== TABS.collab_fields.from
  if (collabFirst) {
    const ops = collabOps()
    rememberSent(ops)
    const step = await io.saveOps({ ops })
    if (step.status !== 'saved') return result(step.status, step)
    for (const entry of live) if (entry.collabIds) entry.values = { ...entry.values, collab_fields: entry.collabIds }
    pool.length = 0
  }

  // ===== 2. 新增：先產生 id（照片檔名、得獎消息都要用）=====
  // id 會用到的欄位在那之後改了：上次沒寫進去 → 重新產生；上次其實寫進去了 → 照用原本的 id 修改那一列，
  //   但成員改了身分（id 結尾要跟著換）→ 換新 id，舊的列在同一次寫入刪掉（下面的 oldIds）
  // 同一批裡的 id 互相避開（同名成員、同一天的消息、同一分鐘的著作）
  const taken = []
  const usedIds = () => [...(records[tab] ?? []).map((row) => row.id), ...list.map((entry) => entry.newId).filter(Boolean), ...taken]
  for (const entry of live) {
    if (entry.id) continue
    const record = formToRecord(tab, valuesOf(entry))
    const basis = idBasis(tab, record)
    if (entry.newId && basis !== entry.basis) {
      const mine = sentFor(entry.sent, tab, entry.newId).map((values) => ({ tab, id: entry.newId, values }))
      let written = []
      try {
        if (mine.length) written = await io.findSent(mine)
      } catch (error) {
        return result('failed', fail(error, '讀不到試算表，請再試一次'))
      }
      if (written.length && !idMustChange(tab, written[0].values, record)) entry.basis = basis
      else entry.newId = ''
    }
    if (!entry.newId) {
      entry.newId = makeId(tab, record, usedIds(), new Date())
      entry.basis = basis
    }
  }

  // ===== 3. 論文得獎：每一則先給消息 id（同一批裡互相避開）=====
  const giveAwardIds = () => {
    const used = [...(records.news ?? []).map((n) => n.id), ...taken, ...live.flatMap((e) => (e.values.awards ?? []).map((a) => a.id)).filter(Boolean)]
    for (const entry of live) {
      if (!(entry.values.awards ?? []).some((a) => !a.id || taken.includes(a.id))) continue
      entry.values = {
        ...entry.values,
        awards: entry.values.awards.map((award) => {
          if (award.id && !taken.includes(award.id)) return award
          const id = makeId('news', award, used)
          used.push(id)
          return { ...award, id }
        }),
      }
    }
  }
  giveAwardIds()
  report('ids')

  // ===== 4. 照片：依序上傳（新檔名，同步只下載新檔名），每傳一張就記住；中途失敗，再存一次只傳剩下的 =====
  const needPhoto = live.filter((entry) => entry.photo && !(entry.uploaded && entry.uploadedFor === entry.photo.url))
  for (const [index, entry] of needPhoto.entries()) {
    report('photo', { done: index, total: needPhoto.length })
    const field = fieldsOf(tab).find((f) => f.input === 'photo')
    const name = photoName(entry.id ?? entry.newId, new Date())
    try {
      await io.uploadPhoto({ blob: entry.photo.blob, name, folderId: foldersFor(location.hostname)[field.folder] })
    } catch (error) {
      report('photo-failed')
      return result('failed', fail(error, '上傳照片失敗，請再試一次'))
    }
    entry.uploaded = name
    entry.uploadedFor = entry.photo.url
    report('photo', { done: index + 1, total: needPhoto.length })
  }

  // ===== 5. 這一批＋新的跨領域合作＋論文得獎的消息，同一份試算表一次寫入 =====
  const opsFor = () => {
    const ops = collabFirst ? [] : collabOps()
    for (const entry of list) {
      // 被移除的卡片：之前送出、其實寫進去的列（自己的才刪）一起刪掉
      if (entry.removed) {
        const mine = entry.sent.filter((s) => s.tab !== 'collab_fields')
        for (const id of new Set(mine.map((s) => `${s.tab}\n${s.id}`))) {
          const [t, i] = id.split('\n')
          ops.push({ type: 'delete', tab: t, id: i, ifMine: sentFor(entry.sent, t, i), label: i })
        }
        continue
      }
      const values = { ...valuesOf(entry), ...(entry.uploaded && entry.uploadedFor === entry.photo?.url ? { photo: entry.uploaded } : {}) }
      const id = entry.id ?? entry.newId
      const record = formToRecord(tab, values)
      const label = RECORDS[tab].titleOf(record)
      // 這張卡片之前用過的其他 id（例如成員改了身分）：那一列是自己送出的才刪
      const oldIds = entry.id ? [] : [...new Set(entry.sent.filter((s) => s.tab === tab && s.id !== id).map((s) => s.id))]
      ops.push(...oldIds.map((old) => ({ type: 'delete', tab, id: old, ifMine: sentFor(entry.sent, tab, old), label })))
      ops.push(entry.id
        ? { type: 'update', tab, id, opened: entry.opened, values: pick(record, changedFields(tab, values, entry.opened).filter((c) => c in record)), label, entry }
        : { type: 'insert', tab, id, values: { ...record, id }, sent: sentFor(entry.sent, tab, id), label, entry })
      for (const award of values.awards ?? []) {
        ops.push({
          type: 'insert', tab: 'news', id: award.id, values: { ...awardNews({ ...record, id }, award), id: award.id },
          sent: sentFor(entry.sent, 'news', award.id), label: award.title_zh, entry,
        })
      }
    }
    return ops
  }

  // id 被別人用掉（idTaken）：換掉被占用的那幾個 id 再存，最多三次
  let saved
  for (let tries = 0; tries < 3; tries++) {
    const ops = opsFor()
    rememberSent(ops)
    saved = await io.saveOps({ ops: ops.map(({ entry, ...op }) => op) })
    if (saved.status !== 'conflict' || !saved.idTaken) break
    taken.push(...saved.conflicts.filter((c) => c.field === null && c.mine).map((c) => c.id))
    for (const entry of live) {
      if (!entry.id && taken.includes(entry.newId)) entry.newId = makeId(tab, formToRecord(tab, valuesOf(entry)), usedIds().filter((id) => id !== entry.newId), new Date())
    }
    giveAwardIds()
  }
  if (saved.status === 'saved') return result('saved', { savedIds: live.map((entry) => entry.id ?? entry.newId) })
  // 會讓同步失敗的錯誤：指出是哪幾筆（錯誤訊息裡有那一筆的 id）
  const failedKeys = saved.status === 'invalid'
    ? live.filter((entry) => (saved.errors ?? []).some((error) => error.includes(entry.id ?? entry.newId))).map((entry) => entry.key)
    : []
  return result(saved.status, { ...saved, failedKeys })
}

// 曾經送出、但沒收到結果，之後按了「放棄」：重新讀試算表，其實已經存進去的要告訴使用者
// （不然以為放棄了，網站隔天卻出現）。entries 是送出紀錄 [{ tab, id, values }]
export async function reportUnsure({ entries, io, notify }) {
  if (!entries.length) return
  let found
  try {
    found = await io.findSent(entries)
  } catch {
    notify.toast({ text: '上次可能已經存進去，恢復連線後請到「等待上線」確認' })
    return
  }
  if (!found.length) return
  notify.toast({ text: '這一筆其實已經存進試算表。不要的話，請到「等待上線」還原' })
  await io.reload()   // 上方「等待上線」的筆數跟著更新
}
