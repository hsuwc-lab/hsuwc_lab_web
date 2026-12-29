// 一筆資料（消息、成員、研究計畫、研究著作）的表單流程：打開、草稿、存檔、刪除
// 畫面在 components/RecordPanel.vue；App.vue 只負責接線（離開前詢問、中間畫面）
// 草稿的 key 是「分頁:id」，新增的是「分頁:new」，連同第一次存檔時產生的 id 一起存：斷線後再存一次用同一個 id
// 斷線時可能其實已經寫進去了，所以草稿也記著「每一次送出的內容」（sent）：再存時試算表那一列和其中任何一次相同，
// 就當成是自己存的、改成修改；這張表單用過的舊 id 如果是自己的列，就在同一次寫入刪掉
import { computed, reactive } from 'vue'
import { RECORDS, fieldsOf, columnsOf, recordKey } from './records.js'
import { recordToForm, formToRecord, changedFields, checkRecord, clearHidden, awardNews } from './lib/convert.js'
import { makeId, idBasis, idMustChange } from './lib/ids.js'
import { resolveCollab, sameField } from './lib/collab.js'
import { saveOps, findSent, loadAll, store } from './store.js'
import { TABS } from '../../shared/schema.js'
import { uploadPhoto } from './google/drive.js'
import { foldersFor } from './config.js'
import { photoName } from './lib/photo.js'
import { GoogleError } from './lib/errors.js'
import { lookupDoi } from './crossref.js'
import { parseDois, mergeImported } from './lib/doi.js'

const SAVED = '已存進試算表，明天凌晨 3 點更新後會出現在網站上'

// 衝突時說明是哪一格：「標題（English）」
function columnLabel(tab, column) {
  const field = fieldsOf(tab).find((f) => columnsOf(f).includes(column))
  if (!field) return column
  return field.languages === 2 ? `${field.label}（${column.endsWith('_en') ? 'English' : '中文'}）` : field.label
}
const shown = (value) => (value === true ? '是' : value === false ? '否' : String(value ?? ''))
const pick = (record, columns) => Object.fromEntries(columns.map((column) => [column, record[column]]))

// ===== 每一次送出的內容：[{ tab, id, values }] =====
// 舊草稿的 sent 是單一物件 { main, news, collab }，讀到時換成清單
function sentList(sent, tab) {
  if (!sent) return []
  if (Array.isArray(sent)) return sent
  return [
    ...(sent.main ? [{ tab, id: sent.main.id, values: sent.main.values }] : []),
    ...(sent.news ?? []).map((values) => ({ tab: 'news', id: values.id, values })),
    ...(sent.collab ?? []).map((values) => ({ tab: 'collab_fields', id: values.id, values })),
  ]
}
// 加進清單；完全相同的內容不重複記
function addSent(list, entries) {
  const seen = new Set(list.map((entry) => JSON.stringify(entry)))
  return [...list, ...entries.filter((entry) => !seen.has(JSON.stringify(entry)) && seen.add(JSON.stringify(entry)))]
}
const sentFor = (list, tab, id) => list.filter((entry) => entry.tab === tab && entry.id === id).map((entry) => entry.values)

// drafts：lib/drafts.js；notify：{ toast(訊息), unsaved()（左邊選單重新數「未儲存」）, focus(格子), lang(語言) }
// deps：測試時換成假的試算表（tests/admin/recordForm.test.js）；平常不用傳
export function useRecordForm({ drafts, notify, deps = {} }) {
  const io = { saveOps, findSent, store, uploadPhoto, lookupDoi, reload: () => loadAll({ quiet: true }), ...deps }
  const state = reactive({
    tab: '', id: null,
    opened: null,    // 打開時試算表的那一列（存檔時比對別人有沒有改過）；新增是 null
    initial: null,   // 新增時的預設內容（試算表的格式），有沒有改過拿它比
    values: {}, newId: '', restored: false,
    errors: [], refs: [], message: '', fieldErrors: {},
    conflict: null,  // { conflicts, current }
    // 照片：photo 是選好、裁好的新照片 { blob, url }（values.photo 先放它的 blob: 網址，中間畫面才看得到）；
    // uploaded 是已經上傳、還沒寫進試算表的檔名（再存一次只補寫試算表，不重複上傳）。照片不存草稿
    photo: null, uploaded: '', uploading: false,
    // sent：存好之前每一次送出的內容 [{ tab, id, values }]（這一筆、論文得獎的消息、新的跨領域合作）；存好、放棄時清掉
    // basis：產生 newId 時 id 會用到的欄位（lib/ids.js 的 idBasis）；這些欄位改了，newId 要重新產生
    sent: null, basis: '',
    // DOI 帶入（著作）：locked 是帶入後鎖定、不能改的欄位（存進草稿）；doi 是查詢中與查詢結果的提示
    locked: [], doi: { loading: false, message: '' },
  })
  let query = null   // 進行中的 DOI 查詢 { controller }：改了 DOI、換了表單就取消，晚到的結果不填
  const isNew = computed(() => Boolean(state.tab) && !state.id)
  const key = computed(() => (state.tab ? recordKey(state.tab, state.id) : ''))
  const dirty = computed(() => Boolean(state.tab) && changedFields(state.tab, state.values, state.opened ?? state.initial).length > 0)

  function clearMessages() {
    state.errors = []
    state.refs = []
    state.message = ''
    state.fieldErrors = {}
  }
  const current = (tab, id) => io.store.records[tab]?.find((row) => row.id === id) ?? null

  // 打開一筆（id 是 null 代表新增）；找不到（別人剛刪掉）回傳 false
  function open(tab, id) {
    const record = id ? current(tab, id) : null
    if (id && !record) return false
    const draft = drafts.get(recordKey(tab, id))
    state.tab = tab
    state.id = id
    state.initial = id ? null : formToRecord(tab, { ...recordToForm(tab, {}), ...RECORDS[tab].defaults(io.store.records, new Date()) })
    state.opened = draft?.opened ?? (record && { ...record })
    state.values = draft?.values ?? recordToForm(tab, record ?? state.initial)
    // 草稿裡的 blob: 網址在重新整理後就失效了（照片不存草稿），換回原本的照片
    if (String(state.values.photo ?? '').startsWith('blob:')) state.values = { ...state.values, photo: record?.photo ?? '' }
    state.photo = null
    state.uploaded = ''
    state.newId = draft?.id ?? ''
    state.sent = sentList(draft?.sent, tab)
    state.basis = draft?.basis ?? ''
    state.locked = draft?.locked ?? []
    stopQuery()
    state.restored = Boolean(draft)
    state.conflict = null
    clearMessages()
    return true
  }
  function close() {
    stopQuery()
    state.tab = ''
    state.id = null
  }

  function remember() {
    if (dirty.value || state.newId || state.sent?.length) drafts.set(key.value, { opened: state.opened, values: state.values, id: state.newId, sent: state.sent, basis: state.basis, locked: state.locked })
    else drafts.remove(key.value)
    notify.unsaved()
  }

  // 打字：隱藏的格子立刻清空（例如分類改掉「獲獎」）；紅框只重新檢查原本有問題的格子
  function input(at, value) {
    if (at === 'doi') stopQuery()
    const tidy = fieldsOf(state.tab).find((field) => field.key === at)?.tidy
    state.values = clearHidden(state.tab, { ...state.values, [at]: tidy ? tidy(value) : value })
    state.errors = []
    state.message = ''
    if (Object.keys(state.fieldErrors).length) {
      const now = checkRecord(state.tab, state.values, { records: io.store.records, id: state.id })
      state.fieldErrors = Object.fromEntries(Object.keys(state.fieldErrors).filter((k) => now[k]).map((k) => [k, now[k]]))
    }
    remember()
  }

  // ===== DOI 帶入（著作）=====
  function stopQuery() {
    query?.controller.abort()
    query = null
    state.doi = { loading: false, message: '' }
  }
  const NOT_FOUND = { notFound: '這個 DOI 查不到，請直接填寫', network: '連不上 Crossref，可以稍後再按「帶入」，或直接填寫' }
  // 查 Crossref，把結果帶進表單並鎖定：
  //   新增：空白的、之前帶入的、預設值（類型、年份）換成帶入的；使用者自己打的保留並提示
  //   編輯已存檔的著作：帶入的資料覆蓋原本的內容（使用者決定，2026-12-29），提示取代了哪些；不要的話按「放棄」
  async function importDoi() {
    const doi = parseDois(state.values.doi)[0]
    stopQuery()
    if (!doi) {
      state.doi = { loading: false, message: '請先貼上 DOI，例如 10.4018/JGIM.318661' }
      return
    }
    // 已經有這篇著作：不查、不帶入（DoiField 會顯示「已經有這篇著作」與「打開」）
    if (doiDuplicate.value) return
    const controller = new AbortController()
    query = { controller }
    state.doi = { loading: true, message: '' }
    const result = await io.lookupDoi(doi, controller.signal)
    if (query?.controller !== controller) return   // 查詢途中改了 DOI、換了表單或又按了一次：這個結果不用
    query = null
    if (result.status !== 'found') {
      state.doi = { loading: false, message: NOT_FOUND[result.status] }
      return
    }
    const keys = Object.keys(result.values)
    const defaults = state.id ? {} : recordToForm(state.tab, state.initial)
    const replaceable = state.id ? keys : [...state.locked, ...keys.filter((k) => state.values[k] === defaults[k])]
    const before = pick(state.values, keys)
    const merged = mergeImported({ values: before, imported: result.values, replaceable })
    state.values = { ...state.values, ...merged.values }
    state.locked = merged.locked
    const labelsOf = (list) => list.map((k) => fieldsOf(state.tab).find((f) => f.key === k)?.label ?? k).join('、')
    // 原本有內容、被換掉的（類型這種按鈕也算）
    const replaced = merged.locked.filter((k) => String(before[k] ?? '').trim() && String(before[k]).trim() !== String(merged.values[k]).trim())
    const message = state.id
      ? replaced.length ? `已用 DOI 的資料取代：${labelsOf(replaced)}；不要的話按「放棄」` : ''
      : merged.kept.length ? `已保留你填的：${labelsOf(merged.kept)}` : ''
    state.doi = { loading: false, message }
    remember()
  }
  // 「資料有錯，我要修改」：帶入的欄位整批解鎖
  function unlock() {
    state.locked = []
    remember()
  }
  // DOI 和現有的其他著作相同（不分大小寫）：{ id, title }
  const doiDuplicate = computed(() => {
    if (state.tab !== 'publications') return null
    const doi = String(state.values.doi ?? '').trim().toLowerCase()
    const same = doi && (io.store.records.publications ?? []).find((p) => p.id !== state.id && String(p.doi ?? '').trim().toLowerCase() === doi)
    return same ? { id: same.id, title: same.title } : null
  })

  // 選好新照片（或按「換一張」清掉）
  function setPhoto(photo) {
    state.photo = photo
    state.uploaded = ''
    input('photo', photo?.url ?? state.opened?.photo ?? '')
  }

  // 放棄：連同產生好的 id 與送出過的內容一起清掉，草稿才會刪掉（選單不再顯示「未儲存」）
  // 曾經送出、但沒收到結果的：重新讀試算表，其實已經存進去的要告訴使用者（不然以為放棄了，網站隔天卻出現）
  async function discard() {
    const unsure = state.sent ?? []
    clearMessages()
    state.photo = null
    state.uploaded = ''
    state.newId = ''
    state.sent = null
    state.basis = ''
    state.locked = []
    stopQuery()
    state.values = recordToForm(state.tab, state.opened ?? state.initial)
    state.restored = false
    remember()
    if (unsure.length) await checkUnsure(unsure)
  }
  async function checkUnsure(entries) {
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
  // 不要找回的草稿：改回試算表現在的內容
  function dropDraft() {
    clearMessages()
    if (state.id) state.opened = { ...current(state.tab, state.id) }
    return discard()
  }

  // 存好之後：表單換成試算表現在的內容（新增的變成修改這一筆）
  function afterSave(id) {
    if (!state.id) drafts.remove(recordKey(state.tab, null))
    state.id = id
    state.newId = ''
    state.sent = null
    state.basis = ''
    state.locked = []
    state.opened = { ...current(state.tab, id) }
    state.values = recordToForm(state.tab, state.opened)
    state.restored = false
    const photo = Boolean(state.uploaded)
    state.photo = null
    state.uploaded = ''
    remember()
    notify.toast({ text: photo ? '已存進試算表，新照片明天凌晨 3 點更新後才會出現在網站上' : SAVED })
  }

  // 回傳是否存好（離開前詢問的「儲存」存好才離開）
  async function save() {
    const { tab } = state
    clearMessages()
    const fieldErrors = checkRecord(tab, state.values, { records: io.store.records, id: state.id })
    if ((state.values.awards ?? []).some((award) => !String(award.title_zh ?? '').trim() || !award.date)) fieldErrors.awards = '每個得獎都要填獎項名稱與日期'
    const first = Object.keys(fieldErrors)[0]
    if (first) {
      state.fieldErrors = fieldErrors
      if (first.endsWith('_en') || first.endsWith('_zh')) notify.lang(first.endsWith('_en') ? 'en' : 'zh')
      notify.focus(`rec.${first}`)
      return false
    }
    // 跨領域合作新增的名稱：換成 id，新的領域一起寫進 collab_fields 分頁
    // 存好之前表單照舊留著新名稱（存失敗時再存一次才會再新增）
    let inserts = []
    let values = state.values
    if ('collab_fields' in values) {
      const chosen = values.collab_fields
      const resolved = resolveCollab({ chosen: chosen.filter((item) => typeof item === 'string'), added: chosen.filter((item) => typeof item !== 'string'), records: io.store.records.collab_fields })
      // 之前送出過的同名新領域：沿用那時的 id 與內容（可能其實已經寫進去；內容相同時不會再新增一列）
      const sentCollab = (state.sent ?? []).filter((entry) => entry.tab === 'collab_fields').map((entry) => entry.values)
      const reuse = new Map(resolved.inserts.map((row) => [row.id, sameField(row.name_zh, sentCollab)]).filter(([, sent]) => sent))
      inserts = resolved.inserts.map((row) => reuse.get(row.id) ?? row).map((row) => ({
        type: 'insert', tab: 'collab_fields', id: row.id, values: row, sent: sentFor(state.sent ?? [], 'collab_fields', row.id), label: row.name_zh,
      }))
      values = { ...values, collab_fields: resolved.ids.map((id) => reuse.get(id)?.id ?? id) }
    }
    // 送出前先記下這次送的內容（加進清單，不蓋掉之前的）：斷線但其實寫進去了，下次存檔才認得出來
    const rememberSent = (ops) => {
      state.sent = addSent(state.sent ?? [], ops.filter((op) => op.type === 'insert').map(({ tab: t, id, values: v }) => ({ tab: t, id, values: v })))
      remember()
    }
    // 著作在教授的試算表、領域在學生的試算表，不能一次寫：先寫領域，成功了表單就記住 id，再存一次只存著作
    if (inserts.length && TABS[tab].from !== TABS.collab_fields.from) {
      rememberSent(inserts)
      const step = await io.saveOps({ ops: inserts })
      if (step.status !== 'saved') return failedSave(step)
      state.values = values
      remember()
      inserts = []
    }
    // 新增：先產生 id（照片檔名、得獎消息都要用），記進草稿：斷線後其實已經存進去，再存一次才會認出是同一筆
    // id 會用到的欄位（成員的身分、入學年、英文姓名，消息的日期，計畫的開始年月）在那之後改了：
    //   上次沒寫進去 → 重新產生 id；上次其實寫進去了 → 照用原本的 id 修改那一列，
    //   但成員改了身分（id 結尾要跟著換）→ 同一次寫入刪掉舊的那一列、用新 id 新增，得獎消息的 related_id 跟著換
    if (!state.id) {
      const record = formToRecord(tab, values)
      const basis = idBasis(tab, record)
      if (state.newId && basis !== state.basis) {
        const mine = sentFor(state.sent ?? [], tab, state.newId).map((v) => ({ tab, id: state.newId, values: v }))
        let written = []
        try {
          if (mine.length) written = await io.findSent(mine)
        } catch (error) {
          state.message = error instanceof GoogleError ? error.message : '讀不到試算表，請再試一次'
          return false
        }
        // 寫進去了而且 id 不必換：照用原本的 id 修改那一列；其他情況換新 id（舊的列是自己的，下面會一起刪掉）
        if (written.length && !idMustChange(tab, written[0].values, record)) state.basis = basis
        else state.newId = ''
      }
      if (!state.newId) {
        state.newId = makeId(tab, record, (io.store.records[tab] ?? []).map((row) => row.id), new Date())
        state.basis = basis
        remember()
      }
    }
    // 論文得獎：每一則先給消息 id，同樣記進草稿，再存一次才不會變成兩則
    const giveIds = (taken = []) => {
      const awards = state.values.awards ?? []
      const used = [...(io.store.records.news ?? []).map((n) => n.id), ...taken, ...awards.map((a) => a.id).filter(Boolean)]
      const withIds = awards.map((award) => {
        if (award.id && !taken.includes(award.id)) return award
        const id = makeId('news', award, used)
        used.push(id)
        return { ...award, id }
      })
      state.values = { ...state.values, awards: withIds }
      values = { ...values, awards: withIds }
      remember()
    }
    if ((values.awards ?? []).some((award) => !award.id)) giveIds()

    // 照片：先上傳（新檔名，同步只下載新檔名），再和其他欄位一起寫進試算表
    if (state.photo && !state.uploaded) {
      const field = fieldsOf(tab).find((f) => f.input === 'photo')
      const name = photoName(state.id ?? state.newId, new Date())
      state.uploading = true
      try {
        await io.uploadPhoto({ blob: state.photo.blob, name, folderId: foldersFor(location.hostname)[field.folder] })
        state.uploaded = name
      } catch (error) {
        state.message = error instanceof GoogleError ? error.message : '上傳照片失敗，請再試一次'
        return false
      } finally {
        state.uploading = false
      }
    }
    if (state.uploaded) values = { ...values, photo: state.uploaded }

    // 這一筆＋新的跨領域合作＋論文得獎的消息，同一份試算表一次寫入
    const opsFor = (id) => {
      const record = formToRecord(tab, values)
      const label = RECORDS[tab].titleOf(record)
      const sent = state.sent ?? []
      const main = state.id
        ? { type: 'update', tab, id, opened: state.opened, values: pick(record, changedFields(tab, values, state.opened).filter((c) => c in record)), label }
        : { type: 'insert', tab, id, values: { ...record, id }, sent: sentFor(sent, tab, id), label }
      const news = (values.awards ?? []).map((award) => ({
        type: 'insert', tab: 'news', id: award.id, values: { ...awardNews({ ...record, id }, award), id: award.id },
        sent: sentFor(sent, 'news', award.id), label: award.title_zh,
      }))
      // 這張表單之前用過的其他 id（例如成員改了身分）：那一列是自己送出的才刪，不是自己的、或沒寫進去就跳過
      const oldIds = state.id ? [] : [...new Set(sent.filter((entry) => entry.tab === tab && entry.id !== id).map((entry) => entry.id))]
      const moves = oldIds.map((old) => ({ type: 'delete', tab, id: old, ifMine: sentFor(sent, tab, old), label }))
      return [...inserts, ...moves, main, ...news]
    }
    // id 被別人用掉（idTaken）：換掉被占用的那幾個 id 再存，最多三次
    let result
    const taken = []
    for (let tries = 0; tries < 3; tries++) {
      const ops = opsFor(state.id ?? state.newId)
      rememberSent(ops)
      result = await io.saveOps({ ops })
      if (result.status !== 'conflict' || !result.idTaken) break
      taken.push(...result.conflicts.filter((c) => c.field === null && c.mine).map((c) => c.id))
      if (!state.id && taken.includes(state.newId)) {
        state.newId = makeId(tab, formToRecord(tab, values), [...(io.store.records[tab] ?? []).map((row) => row.id), ...taken], new Date())
      }
      giveIds(taken)
    }
    if (result.status === 'saved') afterSave(state.id ?? state.newId)
    if (result.status === 'saved') return true
    return failedSave(result)
  }

  function failedSave(result) {
    const { tab } = state
    if (result.status === 'conflict' && result.idTaken) {
      state.message = '有人同時在新增資料，請稍後再按一次儲存'
    } else if (result.status === 'conflict') {
      state.conflict = {
        current: result.current[key.value],
        conflicts: result.conflicts.map((c) => ({ ...c, key: c.field, label: columnLabel(tab, c.field), field: '', mine: shown(c.mine), theirs: shown(c.theirs) })),
      }
    } else if (result.status === 'invalid') {
      state.errors = result.errors
    } else {
      state.message = result.kind === 'missing' ? '這一筆已經不在試算表裡（可能被別人刪除了），請關閉後重新打開' : result.message
    }
    return false
  }

  // 衝突：以對方現在的內容為新的基準。我改過的格子保留我的（useMine）或換成對方的（useTheirs），我沒動的格子一律用對方的
  function rebase(useMine) {
    const { current: theirs, conflicts } = state.conflict
    state.conflict = null
    const mine = changedFields(state.tab, state.values, state.opened)
    const keep = useMine ? mine : mine.filter((column) => !conflicts.some((c) => c.key === column))
    state.values = recordToForm(state.tab, { ...theirs, ...pick(formToRecord(state.tab, state.values), keep) })
    state.opened = { ...theirs }
    remember()
    if (useMine) save()
  }

  // 刪除（確認視窗在 RecordPanel）；被引用時擋下並列出是哪幾筆
  async function remove() {
    clearMessages()
    const label = RECORDS[state.tab].titleOf(state.opened)
    const result = await io.saveOps({ ops: [{ type: 'delete', tab: state.tab, id: state.id, opened: state.opened, label }] })
    if (result.status === 'saved') {
      drafts.remove(key.value)
      notify.unsaved()
      close()
      notify.toast({ text: '已刪除。明天凌晨 3 點更新後會從網站消失；刪錯了可以到「等待上線」還原' })
      return true
    }
    if (result.status === 'conflict') {
      // 打開之後被別人改過：換成最新的內容，讓使用者看過再決定
      state.opened = { ...result.current[key.value] }
      state.values = recordToForm(state.tab, state.opened)
      remember()
      state.message = '這一筆在你打開之後被別人改過，已換成最新的內容。確定要刪除，請再按一次「刪除」'
    } else if (result.status === 'invalid') {
      // 先放 refs 再放錯誤：畫面中間的提示看 refs 決定標題（「不能刪除」）
      state.refs = result.refs
      state.errors = result.errors
    } else {
      state.message = result.message
    }
    return false
  }

  // 中間畫面：新增的一打開就出現；修改的有變更才換
  const previewDrafts = computed(() => {
    if (!state.tab || (!isNew.value && !dirty.value)) return []
    return [{ tab: state.tab, id: state.id ?? 'new', values: formToRecord(state.tab, state.values), isNew: isNew.value }]
  })

  return { state, isNew, key, dirty, open, close, input, setPhoto, importDoi, unlock, doiDuplicate, discard, dropDraft, save, remove, useMine: () => rebase(true), useTheirs: () => rebase(false), previewDrafts }
}
