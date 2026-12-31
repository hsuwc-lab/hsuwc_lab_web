// 一筆資料（消息、成員、研究計畫、研究著作）的表單流程：打開、草稿、存檔、刪除
// 畫面在 components/RecordPanel.vue；App.vue 只負責接線（離開前詢問、中間畫面）
// 草稿的 key 是「分頁:id」，新增的是「分頁:new」，連同第一次存檔時產生的 id 一起存：斷線後再存一次用同一個 id
// 斷線時可能其實已經寫進去了，所以草稿也記著「每一次送出的內容」（sent）：再存時試算表那一列和其中任何一次相同，
// 就當成是自己存的、改成修改；這張表單用過的舊 id 如果是自己的列，就在同一次寫入刪掉
import { computed, reactive } from 'vue'
import { RECORDS, fieldsOf, columnsOf, recordKey } from './records.js'
import { recordToForm, formToRecord, changedFields, checkRecord, clearHidden, upgradeValues } from './lib/convert.js'
import { saveOps, findSent, loadAll, store } from './store.js'
import { saveNew, sentList, reportUnsure } from './saveNew.js'
import { uploadPhoto, createDoc as driveCreateDoc } from './google/drive.js'
import { foldersFor } from './config.js'
import { docName } from './lib/doc.js'
import { lookupDoi } from './crossref.js'
import { missingEnglish, recordCells } from './lib/english.js'
import { leftoverSamples, sampleCells } from './lib/samples.js'
import { overLimit } from './lib/honors.js'
import { linkNames } from './lib/names.js'
import { parseDois, applyDoi, duplicateOf, ownPublications, DOI_MESSAGES } from './lib/doi.js'

const SAVED = '已存進試算表，明天凌晨 3 點更新後會出現在網站上'

// 衝突時說明是哪一格：「標題（English）」
function columnLabel(tab, column) {
  const field = fieldsOf(tab).find((f) => columnsOf(f).includes(column))
  if (!field) return column
  return field.languages === 2 ? `${field.label}（${column.endsWith('_en') ? 'English' : '中文'}）` : field.label
}
const shown = (value) => (value === true ? '是' : value === false ? '否' : String(value ?? ''))
const pick = (record, columns) => Object.fromEntries(columns.map((column) => [column, record[column]]))


// drafts：lib/drafts.js；notify：{ toast(訊息), unsaved()（左邊選單重新數「未儲存」）, focus(格子), lang(語言),
//   askBeforeSave({ english, samples }) → Promise<是否繼續>（只填中文、內容還是範例時問一次；沒給就不問）,
//   addAward(專題 id)（新增專題時勾了「有獲獎」，存好後接著新增獲獎消息） }
// deps：測試時換成假的試算表（tests/admin/recordForm.test.js）；平常不用傳
export function useRecordForm({ drafts, notify, deps = {} }) {
  const io = { saveOps, findSent, store, uploadPhoto, lookupDoi, createDoc: driveCreateDoc, reload: () => loadAll({ quiet: true }), ...deps }
  const state = reactive({
    tab: '', id: null,
    opened: null,    // 打開時試算表的那一列（存檔時比對別人有沒有改過）；新增是 null
    initial: null,   // 新增時的預設內容（試算表的格式），有沒有改過拿它比
    values: {}, newId: '', restored: false,
    errors: [], refs: [], message: '', fieldErrors: {},
    conflict: null,  // { conflicts, current }
    // 照片：photo 是選好、裁好的新照片 { blob, url }（values.photo 先放它的 blob: 網址，中間畫面才看得到）；
    // uploaded 是已經上傳、還沒寫進試算表的檔名（再存一次只補寫試算表，不重複上傳）。照片不存草稿
    photo: null, uploaded: '', uploadedFor: '', uploading: false,
    // sent：存好之前每一次送出的內容 [{ tab, id, values }]（這一筆、論文得獎的消息、新的跨領域合作）；存好、放棄時清掉
    // basis：產生 newId 時 id 會用到的欄位（lib/ids.js 的 idBasis）；這些欄位改了，newId 要重新產生
    sent: null, basis: '',
    // DOI 帶入（著作）：locked 是帶入後鎖定、不能改的欄位（存進草稿）；doi 是查詢中與查詢結果的提示
    locked: [], doi: { loading: false, message: '' },
    // 儲存中（含上傳照片）：整個表單鎖住。存好時表單會換成試算表的內容，途中改的會默默不見，所以會改內容的函式一律略過
    saving: false,
    // 獲獎消息勾「放到首頁」時別則已經勾滿 5 則：彈出清單（HonorDialog.vue）讓使用者原地取消別則
    honorAsk: false,
    // 刪除專題被獲獎消息擋下時，那幾則消息 [{ tab, id, title }]：彈出清單讓使用者勾要不要一併刪除（CascadeDialog.vue）
    cascade: null,
    // 灰字範例 { 格子: 文字 }：從專題新增獲獎消息時的標題、摘要；按 Tab 才帶入（TextField），不是表單的值
    examples: {},
    // 欄位下方的說明 { 欄位: 文字 }（例如舊專題的成員已換成名單上的成員）
    notes: {},
    // 專欄的 Google 文件：docKeys 是建立時寫進文件的 key（存進草稿，中英文各一個：建好但回應遺失時再按不會多一份）；
    // docBusy 建立中（鎖住這個按鈕與儲存）；docMessage 建立失敗、標題空白的說明
    // createdDocs：這張表單建立過的每一份文件 [{ lang, url }]（換一份之前的也算，存進草稿）；
    // 放棄、或存好時沒用到的，提醒去刪（貼上的舊文件不算）
    docKeys: {}, docBusy: {}, docMessage: {}, createdDocs: [],
  })
  const docJobs = {}   // 建立中的文件（Promise），連按兩次拿到同一個結果
  let opening = 0      // 每次打開表單加一：建立途中換了表單，晚到的結果不填進別篇
  let saving = null  // 進行中的存檔（Promise）：重複按「儲存」拿到同一個結果，只寫一次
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
  // preset：新增時先填好的值（例如從專題新增獲獎消息），算進預設內容、不算使用者改過；有草稿時用草稿、不蓋掉
  function open(tab, id, presetWithExamples = null) {
    const { examples = {}, ...preset } = presetWithExamples ?? {}
    if (state.saving) return false
    const record = id ? current(tab, id) : null
    if (id && !record) return false
    const draft = drafts.get(recordKey(tab, id))
    state.tab = tab
    state.id = id
    state.initial = id ? null : formToRecord(tab, { ...recordToForm(tab, {}), ...RECORDS[tab].defaults(io.store.records, new Date()), ...(draft ? {} : preset) })
    state.opened = draft?.opened ?? (record && { ...record })
    state.values = draft?.values ? upgradeValues(tab, draft.values) : recordToForm(tab, record ?? state.initial)
    // 草稿裡的 blob: 網址在重新整理後就失效了（照片不存草稿），換回原本的照片
    if (String(state.values.photo ?? '').startsWith('blob:')) state.values = { ...state.values, photo: record?.photo ?? '' }
    state.photo = null
    state.uploaded = ''
    state.uploadedFor = ''
    state.newId = draft?.id ?? ''
    state.sent = sentList(draft?.sent, tab)
    state.basis = draft?.basis ?? ''
    state.locked = draft?.locked ?? []
    stopQuery()
    state.restored = Boolean(draft)
    state.conflict = null
    state.honorAsk = false
    state.cascade = null
    state.examples = draft ? (draft.examples ?? {}) : examples
    state.notes = {}
    opening++
    state.docKeys = draft?.docKeys ?? {}
    // 舊草稿的 createdDocs 是 { 語言: 網址 }
    const created = draft?.createdDocs ?? []
    state.createdDocs = Array.isArray(created) ? created : Object.entries(created).map(([lang, url]) => ({ lang, url }))
    state.docBusy = {}
    state.docMessage = {}
    // 專題成員只能從名單選：舊資料直接打的名字，名單上剛好一位同名就換成他（算有變更，存檔後生效）
    const names = fieldsOf(tab).find((field) => field.input === 'names')
    if (names && !draft) {
      const { list, linked } = linkNames(state.values[names.key].list, io.store.records.members)
      if (linked) {
        state.values = { ...state.values, [names.key]: { ...state.values[names.key], list } }
        state.notes = { [names.key]: `已把名單上找得到的 ${linked} 位換成成員，存檔後生效` }
      }
    }
    clearMessages()
    return true
  }
  function close() {
    if (state.saving) return
    stopQuery()
    state.tab = ''
    state.id = null
  }

  function remember() {
    if (dirty.value || state.newId || state.sent?.length) drafts.set(key.value, { opened: state.opened, values: state.values, id: state.newId, sent: state.sent, basis: state.basis, locked: state.locked, examples: state.examples, docKeys: state.docKeys, createdDocs: state.createdDocs })
    else drafts.remove(key.value)
    notify.unsaved()
  }

  // 打字：隱藏的格子立刻清空（例如分類改掉「獲獎」）；紅框只重新檢查原本有問題的格子
  function input(at, value) {
    if (state.saving) return
    if (at === 'doi') stopQuery()
    const tidy = fieldsOf(state.tab).find((field) => field.key === at)?.tidy
    state.values = clearHidden(state.tab, { ...state.values, [at]: tidy ? tidy(value) : value })
    if (state.tab === 'news' && at === 'honor' && value === true && overLimit(io.store.records.news ?? [], state.id)) state.honorAsk = true
    state.errors = []
    state.message = ''
    if (Object.keys(state.fieldErrors).length) {
      const now = checkRecord(state.tab, state.values, { records: io.store.records, own: own.value })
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
  // 查 Crossref，把結果帶進表單並鎖定：
  //   新增：空白的、之前帶入的、預設值（類型、年份）換成帶入的；使用者自己打的保留並提示
  //   編輯已存檔的著作：帶入的資料覆蓋原本的內容（使用者決定，2026-12-29），提示取代了哪些；不要的話按「放棄」
  async function importDoi() {
    if (state.saving) return
    const doi = parseDois(state.values.doi)[0]
    stopQuery()
    if (!doi) {
      state.doi = { loading: false, message: DOI_MESSAGES.empty }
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
      state.doi = { loading: false, message: DOI_MESSAGES[result.status] }
      return
    }
    const applied = applyDoi({
      values: state.values, locked: state.locked, imported: result.values, editing: Boolean(state.id),
      defaults: state.id ? {} : recordToForm(state.tab, state.initial),
      labelOf: (k) => fieldsOf(state.tab).find((f) => f.key === k)?.label ?? k,
    })
    state.values = applied.values
    state.locked = applied.locked
    state.doi = { loading: false, message: applied.message }
    remember()
  }
  // 「資料有錯，我要修改」：帶入的欄位整批解鎖
  function unlock() {
    if (state.saving) return
    state.locked = []
    remember()
  }
  // 自己的著作 id：這一篇＋送出過、可能其實已經寫進去的（不算重複）
  const own = computed(() => ownPublications(state.id, state.sent))
  // DOI 和現有的其他著作相同（不分大小寫）：{ id, title }
  const doiDuplicate = computed(() => (state.tab === 'publications' ? duplicateOf(state.values.doi, io.store.records.publications, own.value) : null))

  // 精選獎項清單按「完成」：unchecked 是取消勾選的別則（馬上寫進試算表，只改 honor，獲獎次數不變）；
  // mine 是這一則還要不要勾（只改表單，按「儲存」才寫）。寫入失敗時清單留著，讓使用者再按一次
  async function answerHonors({ unchecked, mine }) {
    if (state.saving) return false
    if (!mine) input('honor', false)
    if (unchecked.length) {
      const ops = unchecked.map((id) => {
        const row = current('news', id)
        return { type: 'update', tab: 'news', id, opened: { ...row }, values: { honor: false }, label: RECORDS.news.titleOf(row) }
      })
      const result = await io.saveOps({ ops })
      if (result.status !== 'saved') {
        state.message = result.status === 'conflict' ? '這幾則消息剛被別人改過，請重新打開清單再試' : result.message
        return false
      }
      notify.toast({ text: `已從首頁拿掉 ${unchecked.length} 則獲獎，明天凌晨 3 點更新後生效` })
    }
    state.honorAsk = false
    return true
  }

  // 選好新照片（或按「換一張」清掉）
  function setPhoto(photo) {
    if (state.saving) return
    state.photo = photo
    state.uploaded = ''
    state.uploadedFor = ''
    input('photo', photo?.url ?? state.opened?.photo ?? '')
  }

  // 放棄：連同產生好的 id 與送出過的內容一起清掉，草稿才會刪掉（選單不再顯示「未儲存」）
  // 曾經送出、但沒收到結果的：重新讀試算表，其實已經存進去的要告訴使用者（不然以為放棄了，網站隔天卻出現）
  async function discard() {
    if (state.saving) return
    const unsure = state.sent ?? []
    clearMessages()
    state.photo = null
    state.uploaded = ''
    state.uploadedFor = ''
    state.newId = ''
    state.sent = null
    state.basis = ''
    state.locked = []
    stopQuery()
    // 專欄：這張表單建立的 Google 文件不會跟著刪（後台不刪文件），列出來提醒使用者去刪；
    // 還在建立中的，建好時另外提醒（opening 加一，晚到的結果不填進表單）
    const left = docsLeftOf(state.createdDocs, state.values)
    state.createdDocs = []
    state.docKeys = {}
    state.docBusy = {}
    opening++
    state.values = recordToForm(state.tab, state.opened ?? state.initial)
    state.restored = false
    state.notes = {}
    remember()
    if (left.length) notify.docsLeft?.(left)
    if (unsure.length) await checkUnsure(unsure)
  }
  const checkUnsure = (entries) => reportUnsure({ entries, io, notify })

  // 不要找回的草稿：改回試算表現在的內容
  function dropDraft() {
    if (state.saving) return
    clearMessages()
    if (state.id) state.opened = { ...current(state.tab, state.id) }
    return discard()
  }

  // 存好之後：表單換成試算表現在的內容（新增的變成修改這一筆）
  function afterSave(id) {
    if (!state.id) drafts.remove(recordKey(state.tab, null))
    state.notes = {}
    // 這張表單建立、但存進去的不是它的文件（換過一份）：提醒去刪；之後再建立要用新的 key
    const unused = state.createdDocs.filter((doc) => doc.url !== state.values[`doc_${doc.lang}`])
    if (unused.length) notify.docsLeft?.(docsLeftOf(unused, state.values))
    state.createdDocs = []
    state.docKeys = {}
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
    state.uploadedFor = ''
    remember()
    notify.toast({ text: photo ? '已存進試算表，新照片明天凌晨 3 點更新後才會出現在網站上' : SAVED })
  }

  // 回傳是否存好（離開前詢問的「儲存」存好才離開）；儲存中再按一次拿到同一次的結果
  // leaving：存檔是為了離開（離開前詢問的「儲存」），存好後要去使用者選的地方，不另外打開別的表單
  function save({ leaving = false } = {}) {
    saving ??= run(leaving).finally(() => { saving = null })
    return saving
  }
  async function run(leaving) {
    const { tab } = state
    stopQuery()   // 查詢中的 DOI 先取消：晚到的結果不能填進正在存（或存好）的表單
    clearMessages()
    // 專欄的 Google 文件還在建立：等建好（連結填進表單）再存
    if (Object.values(state.docBusy).some(Boolean)) {
      state.message = 'Google 文件還在建立，建好後再按一次儲存'
      return false
    }
    const fieldErrors = checkRecord(tab, state.values, { records: io.store.records, own: own.value })
    if ((state.values.awards ?? []).some((award) => !String(award.title_zh ?? '').trim() || !award.date)) fieldErrors.awards = '每個得獎都要填獎項名稱與日期'
    const first = Object.keys(fieldErrors)[0]
    if (first) {
      state.fieldErrors = fieldErrors
      // 錯誤在另一個語言的格子時切過去；只在中文分頁顯示的格子（zhOnly：專欄的發布日期、作者…）一律切回中文
      const zhOnly = fieldsOf(tab).some((field) => field.zhOnly && columnsOf(field).concat(field.key).includes(first))
      if (zhOnly) notify.lang('zh')
      else if (first.endsWith('_en') || first.endsWith('_zh')) notify.lang(first.endsWith('_en') ? 'en' : 'zh')
      notify.focus(`rec.${first}`)
      return false
    }
    // 只填了中文、英文空白，或內容還是範例：合成一次詢問要不要繼續（不擋，選「回去修改」才不存）
    const english = missingEnglish(recordCells(tab, state.values, state.opened))
    const samples = leftoverSamples(sampleCells(tab, state.values, state.opened, state.examples))
    if ((english.length || samples.length) && notify.askBeforeSave && !(await notify.askBeforeSave({ english, samples }))) return false
    // 存檔流程（跨領域合作、產生 id、論文得獎、照片、斷線與 id 被占用）和新增多筆共用 saveNew.js
    // 每一步之後把進度（產生的 id、送出紀錄、已上傳的照片）記回表單與草稿
    const apply = (entry) => {
      state.newId = entry.newId ?? ''
      state.basis = entry.basis ?? ''
      state.sent = entry.sent
      state.uploaded = entry.uploaded ?? ''
      state.uploadedFor = entry.uploadedFor ?? ''
      state.values = entry.values
      remember()
    }
    const entry = {
      key: key.value, id: state.id, opened: state.opened, values: state.values, newId: state.newId, basis: state.basis,
      sent: state.sent, photo: state.photo, uploaded: state.uploaded, uploadedFor: state.uploadedFor,
    }
    state.saving = true
    let result
    try {
      result = await saveNew({
        tab, entries: [entry], io,
        onProgress: ({ stage, entries }) => {
          state.uploading = stage === 'photo'
          apply(entries[0])
        },
      })
    } catch {
      // 不該發生（saveNew 會把 Google 的錯誤換成 failed）；發生了也要解除鎖定，內容留著讓使用者再存一次
      state.message = '儲存時發生錯誤，請再試一次'
      return false
    } finally {
      state.saving = false
      state.uploading = false
    }
    apply(result.entries[0])
    if (result.status === 'saved') {
      // 新增專題時勾了「有獲獎」：存好才有 id，接著打開這個專題的獲獎消息（勾選本身不寫進試算表）
      const award = !entry.id && state.values.award_news === true
      afterSave(result.savedIds[0])
      // 存檔是為了離開時照使用者要去的地方走，只提醒（先打開獲獎消息會被接著的換頁蓋掉）
      if (award && leaving) notify.toast({ text: '專題已存好，記得回到這個專題新增獲獎消息' })
      else if (award) notify.addAward?.(result.savedIds[0])
      return true
    }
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
    if (state.saving) return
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
  // extra：同一次寫入要一起做的操作（一併刪除或解除連結的獲獎消息，見 removeWith）
  async function remove(extra = []) {
    if (state.saving) return false
    clearMessages()
    const label = RECORDS[state.tab].titleOf(state.opened)
    const result = await io.saveOps({ ops: [...extra, { type: 'delete', tab: state.tab, id: state.id, opened: state.opened, label }] })
    const asked = state.cascade
    state.cascade = null
    // 一併刪除的消息剛被別人改過（專題本身沒被改）：清單換成最新內容、說明是哪幾則，讓使用者看過再確認一次
    const changed = result.status === 'conflict' && !result.conflicts.some((c) => c.tab === state.tab && c.id === state.id)
      ? result.conflicts.filter((c) => c.tab === 'news') : []
    if (asked && changed.length) {
      state.cascade = asked.map((ref) => {
        const row = result.current[`news:${ref.id}`]
        return row ? { ...ref, title: RECORDS.news.titleOf(row), row } : ref
      })
      const titles = [...new Set(changed.map((c) => state.cascade.find((ref) => ref.id === c.id)?.title ?? c.id))]
      state.message = `消息「${titles.join('」「')}」在你打開之後被別人改過，已換成最新的內容。請看過清單再確認一次`
      return false
    }
    if (result.status === 'saved') {
      // 專欄：這篇的 Google 文件不會跟著刪（後台不刪文件），列出來提醒使用者去刪
      const left = state.tab === 'columns' ? docsLeftOf([{ lang: 'zh', url: state.opened?.doc_zh }, { lang: 'en', url: state.opened?.doc_en }], state.opened ?? {}) : []
      if (left.length) notify.docsLeft?.(left)
      // 一併刪除的消息，草稿也一起清掉
      for (const op of extra.filter((o) => o.type === 'delete')) drafts.remove(recordKey(op.tab, op.id))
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
    } else if (result.status === 'invalid' && state.tab === 'undergrad_projects' && result.refs?.length && result.refs.every((ref) => ref.tab === 'news')) {
      // 專題只會被獲獎消息擋下：不顯示錯誤，改彈出清單讓使用者勾要不要一併刪除
      state.cascade = result.refs
    } else if (result.status === 'invalid') {
      // 先放 refs 再放錯誤：畫面中間的提示看 refs 決定標題（「不能刪除」）
      state.refs = result.refs
      state.errors = result.errors
    } else {
      state.message = result.message
    }
    return false
  }

  // 刪除專題時一併刪除連著的獲獎消息（ids 是勾選的）：全部勾了才刪（維護者決定，沒勾完就不能刪專題），
  // 和專題的刪除在同一次寫入，要嘛全部做、要嘛都不做
  async function removeWith(ids) {
    const refs = state.cascade ?? []
    if (!refs.length || refs.some((ref) => !ids.includes(ref.id))) return false
    // opened：別人改過時用剛拿到的最新內容（ref.row），否則用讀到的那一列
    return remove(refs.map((ref) => ({ type: 'delete', tab: 'news', id: ref.id, opened: { ...(ref.row ?? current('news', ref.id)) }, label: ref.title })))
  }

  // 中間畫面：新增的一打開就出現；修改的有變更才換
  const previewDrafts = computed(() => {
    if (!state.tab || (!isNew.value && !dirty.value)) return []
    return [{ tab: state.tab, id: state.id ?? 'new', values: formToRecord(state.tab, state.values), isNew: isNew.value }]
  })

  // 專欄：在「專欄」資料夾建立 Google 文件，連結填進 doc_zh／doc_en 並存進草稿
  // 回傳 { id, url }；標題空白、失敗、途中換了表單時回傳 null（說明放在 state.docMessage）
  function createDoc(lang) {
    if (docJobs[lang]) return docJobs[lang]
    if (state.saving) return Promise.resolve(null)
    const title = String(state.values.title_zh || state.values.title_en || '').trim()
    if (!title) {
      state.docMessage = { ...state.docMessage, [lang]: '先填標題' }
      return Promise.resolve(null)
    }
    if (!state.docKeys[lang]) {
      state.docKeys = { ...state.docKeys, [lang]: globalThis.crypto.randomUUID() }
      remember()
    }
    const mine = opening
    state.docBusy = { ...state.docBusy, [lang]: true }
    state.docMessage = { ...state.docMessage, [lang]: '' }
    docJobs[lang] = (async () => {
      try {
        const doc = await io.createDoc({ name: docName({ title, lang }), folderId: foldersFor(location.hostname).columnDocs, key: state.docKeys[lang] })
        // 建立途中放棄或換到別篇：文件照樣建好了，不填進表單，提醒它還留在雲端（不默默留下）
        if (mine !== opening) {
          notify.docsLeft?.(docsLeftOf([{ lang, url: doc.url }], { title_zh: title }))
          return null
        }
        state.docBusy = { ...state.docBusy, [lang]: false }
        state.createdDocs = [...state.createdDocs, { lang, url: doc.url }]
        input(`doc_${lang}`, doc.url)
        notify.toast({ text: '文件建好了，寫完回來按儲存' })
        return doc
      } catch (error) {
        if (mine === opening) state.docMessage = { ...state.docMessage, [lang]: error.message ?? '建立文件失敗，請再試一次' }
        return null
      } finally {
        if (mine === opening) state.docBusy = { ...state.docBusy, [lang]: false }
        delete docJobs[lang]
      }
    })()
    return docJobs[lang]
  }

  // 要提醒去刪的 Google 文件：docs 是 [{ lang, url }] → [{ label: '中文文件：標題', url }]
  function docsLeftOf(docs, values) {
    const title = values.title_zh || values.title_en || '（沒有標題）'
    return docs.filter((doc) => String(doc.url ?? '').trim()).map((doc) => ({ label: `${doc.lang === 'zh' ? '中文' : '英文'}文件：${title}`, url: doc.url }))
  }

  // 「換一份」：清掉這個語言的文件連結，下次建立用新的 key（不然會找回原本那一份）
  function replaceDoc(lang) {
    if (state.saving || state.docBusy[lang]) return
    const { [lang]: _, ...rest } = state.docKeys
    state.docKeys = rest
    input(`doc_${lang}`, '')
  }

  // 捨棄一份草稿（那一筆已經不在試算表時，由使用者選擇捨棄，不默默刪掉打的字）
  function discardDraft(draftKey) {
    drafts.remove(draftKey)
    notify.unsaved()
  }

  return { state, isNew, key, dirty, open, close, input, discardDraft, createDoc, replaceDoc, setPhoto, importDoi, answerHonors, unlock, doiDuplicate, discard, dropDraft, save, remove, removeWith, cancelCascade: () => { state.cascade = null }, useMine: () => rebase(true), useTheirs: () => rebase(false), previewDrafts }
}
