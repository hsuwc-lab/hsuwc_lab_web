// 新增多筆（消息、成員、研究計畫、研究著作）的流程：卡片、草稿、檢查、存檔、DOI 一次貼多個
// 畫面在 components/BatchView.vue、BatchCard.vue；存檔和單筆共用 saveNew.js；卡片的純函式在 lib/batch.js
// 草稿的 key 是「batch:分頁」，整批一起存（含送出紀錄）；照片不存，找回時提醒要重新選
import { computed, reactive } from 'vue'
import { RECORDS, fieldsOf } from './records.js'
import { clearHidden, checkRecord, upgradeValues } from './lib/convert.js'
import { blankEntry, copyEntry, touch, confirmSame, copiedFields, isEmptyEntry } from './lib/batch.js'
import { parseDois, applyDoi, duplicateOf, ownPublications, DOI_MESSAGES } from './lib/doi.js'
import { saveNew, reportUnsure } from './saveNew.js'
import { saveOps, findSent, loadAll, store } from './store.js'
import { uploadPhoto } from './google/drive.js'
import { lookupDoi } from './crossref.js'
import { missingEnglish, recordCells } from './lib/english.js'
import { leftoverSamples, sampleCells } from './lib/samples.js'

export const MAX_ENTRIES = 30
const draftKey = (tab) => `batch:${tab}`

// drafts：lib/drafts.js；notify：{ toast(訊息), unsaved(), askBeforeSave({ english, samples }) → Promise<是否繼續> }；deps：測試時換成假的試算表
export function useBatch({ drafts, notify, deps = {} }) {
  const io = { saveOps, findSent, store, uploadPhoto, lookupDoi, reload: () => loadAll({ quiet: true }), ...deps }
  const state = reactive({
    tab: '',
    entries: [],
    // 被移除、但曾經送出過的卡片：存檔時把已經寫進去的列一起刪掉（saveNew.js 的 removed）
    removed: [],
    undo: null,          // 剛移除的 { entry, index }：「復原」放回原本的位置
    errors: {},          // 存檔前檢查：{ 卡片 key: { 格子: 訊息 } }
    failedKeys: [],      // 會讓同步失敗的卡片
    message: '',         // 存檔失敗的說明
    syncErrors: [],      // 同步的規則擋下的原因
    // 儲存中（含上傳照片）：整頁鎖住。存好時卡片會清空，途中改的會默默不見，所以會改內容的函式一律略過
    saving: false,
    photoLost: false,    // 找回的草稿裡原本選了照片（照片不存草稿，要重新選）
    restored: false,
    // DOI 一次貼多個：依序查 { running, done, total, existing: [已經有的著作 { doi, id?, title, inBatch? }] }
    queue: { running: false, done: 0, total: 0, existing: [] },
  })
  const controllers = new Map()   // 每張卡片進行中的 DOI 查詢：改了 DOI、移除卡片就取消，晚到的結果不填
  let stopQueue = false
  let saving = null   // 進行中的存檔（Promise）：重複按「全部存進試算表」拿到同一個結果，只寫一次

  const records = () => io.store.records
  const isEmpty = (entry) => isEmptyEntry(state.tab, entry, records())
  const filled = computed(() => state.entries.filter((entry) => !isEmpty(entry)))
  const dirty = computed(() => Boolean(state.tab) && (filled.value.length > 0 || state.removed.length > 0))
  const indexOf = (key) => state.entries.findIndex((entry) => entry.key === key)
  // 這張卡片自己送出過的著作 id：斷線時可能其實已經寫進去，重新整理後不算重複（lib/doi.js 的 ownPublications）
  const ownOf = (entry) => ownPublications(null, entry.sent)

  // ===== 草稿 =====
  function remember() {
    if (!state.tab) return
    if (dirty.value || state.entries.some((entry) => entry.sent.length)) {
      // 照片檔案不存（放不進瀏覽器的儲存空間）；記住「選過照片」，找回時提醒；DOI 查詢的提示也不存
      const strip = ({ photo, doi, ...entry }) => ({ ...entry, hadPhoto: Boolean(photo) || entry.hadPhoto || false })
      drafts.set(draftKey(state.tab), { opened: null, values: { entries: state.entries.map(strip), removed: state.removed.map(strip) } })
    } else {
      drafts.remove(draftKey(state.tab))
    }
    notify.unsaved()
  }

  function open(tab) {
    if (state.tab === tab || state.saving) return
    stopAll()
    const draft = drafts.get(draftKey(tab))?.values
    // 草稿裡的 blob: 照片網址重新整理後就失效了：已經上傳的改用上傳的檔名，沒上傳的清掉並提醒重新選
    const restore = (entry) => {
      const blob = String(entry.values.photo ?? '').startsWith('blob:')
      const photo = blob ? entry.uploaded || '' : entry.values.photo
      return { ...entry, values: { ...upgradeValues(tab, entry.values), photo }, photo: null, uploadedFor: '', doi: { loading: false, message: '' } }
    }
    state.tab = tab
    state.entries = draft?.entries?.length ? draft.entries.map(restore) : [withDoi(blankEntry(tab, records()))]
    state.removed = (draft?.removed ?? []).map(restore)
    state.photoLost = state.entries.some((entry) => entry.hadPhoto && !entry.uploaded)
    state.restored = Boolean(draft)
    state.undo = null
    clearMessages()
  }
  function close() {
    if (state.saving) return
    stopAll()
    state.tab = ''
  }
  function clearMessages() {
    state.errors = {}
    state.failedKeys = []
    state.message = ''
    state.syncErrors = []
  }
  const withDoi = (entry) => ({ ...entry, doi: { loading: false, message: '' } })

  // ===== 卡片 =====
  const full = computed(() => state.entries.length >= MAX_ENTRIES)
  function add(entry) {
    if (full.value || state.saving) return null
    state.entries = [...state.entries, withDoi(entry)]
    state.undo = null
    remember()
    return entry.key
  }
  const addBlank = () => add(blankEntry(state.tab, records()))
  const copyLast = () => copyAt(state.entries.length - 1)
  function copyAt(index) {
    if (full.value || state.saving) return null
    const copy = withDoi(copyEntry(state.tab, state.entries[index], records()))
    state.entries = [...state.entries.slice(0, index + 1), copy, ...state.entries.slice(index + 1)]
    state.undo = null
    remember()
    return copy.key
  }
  function remove(index) {
    if (state.saving) return
    const entry = state.entries[index]
    controllers.get(entry.key)?.abort()
    state.entries = state.entries.filter((_, i) => i !== index)
    if (!state.entries.length) state.entries = [withDoi(blankEntry(state.tab, records()))]
    if (entry.sent.length) state.removed = [...state.removed, { ...entry, removed: true }]
    state.undo = { entry, index }
    delete state.errors[entry.key]
    remember()
  }
  // 復原：放回原本的位置（也從「要刪掉的」拿掉）
  function undoRemove() {
    const { entry, index } = state.undo ?? {}
    if (!entry || state.saving) return
    state.undo = null
    const rest = state.entries.length === 1 && isEmpty(state.entries[0]) ? [] : state.entries
    state.entries = [...rest.slice(0, index), withDoi(entry), ...rest.slice(index)]
    state.removed = state.removed.filter((r) => r.key !== entry.key)
    remember()
  }

  function update(index, change) {
    state.entries = state.entries.map((entry, i) => (i === index ? { ...entry, ...change } : entry))
  }
  // 打字：隱藏的格子立刻清空、改過就不再算複製來的；這張卡片有紅框時只重新檢查原本有問題的格子
  function input(index, at, value) {
    const entry = state.entries[index]
    if (state.saving || entry.locked.includes(at)) return
    if (at === 'doi') controllers.get(entry.key)?.abort()
    const tidy = fieldsOf(state.tab).find((field) => field.key === at)?.tidy
    const values = clearHidden(state.tab, { ...entry.values, [at]: tidy ? tidy(value) : value })
    update(index, { ...touch(entry, at), values, ...(at === 'doi' ? { doi: { loading: false, message: '' } } : {}) })
    const errors = state.errors[entry.key]
    if (errors) {
      const now = checkEntry(state.entries[index])
      state.errors = { ...state.errors, [entry.key]: Object.fromEntries(Object.keys(errors).filter((k) => now[k]).map((k) => [k, now[k]])) }
    }
    remember()
  }
  function confirm(index, key) {
    if (state.saving) return
    update(index, confirmSame(state.entries[index], key))
    remember()
  }
  function setPhoto(index, photo) {
    if (state.saving) return
    const entry = state.entries[index]
    update(index, { photo, hadPhoto: false, values: { ...entry.values, photo: photo?.url ?? '' } })
    remember()
  }
  function unlock(index) {
    if (state.saving) return
    update(index, { locked: [] })
    remember()
  }
  const copiedOf = (entry) => copiedFields(state.tab, entry)

  // ===== DOI（著作）=====
  // 一張卡片：規則同單筆新增（lib/doi.js 的 applyDoi）；複製來還沒改的格子也可以被換掉
  async function importDoi(key) {
    if (state.saving) return
    let index = indexOf(key)
    const entry = state.entries[index]
    const doi = parseDois(entry.values.doi)[0]
    controllers.get(key)?.abort()
    if (!doi) return update(index, { doi: { loading: false, message: DOI_MESSAGES.empty } })
    if (duplicateOf(doi, records().publications, ownOf(entry))) return
    const controller = new AbortController()
    controllers.set(key, controller)
    update(index, { doi: { loading: true, message: '' } })
    const result = await io.lookupDoi(doi, controller.signal)
    index = indexOf(key)
    // 查詢途中改了 DOI 或移除了這張卡片：這個結果不用
    if (controllers.get(key) !== controller || index === -1 || parseDois(state.entries[index].values.doi)[0] !== doi) return
    controllers.delete(key)
    const current = state.entries[index]
    if (result.status !== 'found') return update(index, { doi: { loading: false, message: DOI_MESSAGES[result.status] } })
    const applied = applyDoi({
      values: current.values, locked: current.locked, imported: result.values, extra: current.copied,
      defaults: blankEntry(state.tab, records()).values,
      labelOf: (k) => fieldsOf(state.tab).find((f) => f.key === k)?.label ?? k,
    })
    update(index, {
      values: applied.values, locked: applied.locked, doi: { loading: false, message: applied.message },
      copied: current.copied.filter((k) => !applied.locked.includes(k)),
    })
    remember()
  }

  // 一次貼多個 DOI：每個一張卡片，依序查。第一張卡片是空白的就先用掉；已經有的著作不加入，另外列出；
  // 查不到的照樣留一張只有 DOI 的卡片。可以「停止」
  async function pasteDois(text) {
    if (state.saving) return
    const dois = parseDois(text)
    const existing = []
    // 先比對這一批的卡片，再比對試算表（排除這一批送出過的）：自己寫進去的列在「這一批裡已經有」，不附「打開」
    const own = state.entries.flatMap(ownOf)
    const fresh = dois.filter((doi) => {
      const inBatch = state.entries.find((e) => parseDois(e.values.doi)[0]?.toLowerCase() === doi.toLowerCase())
      const saved = !inBatch && duplicateOf(doi, records().publications, own)
      if (inBatch) existing.push({ doi, title: inBatch.values.title || '這一批裡已經有的卡片', inBatch: true })
      else if (saved) existing.push({ doi, ...saved })
      return !saved && !inBatch
    })
    state.queue = { running: fresh.length > 0, done: 0, total: fresh.length, existing }
    stopQueue = false
    for (const doi of fresh) {
      if (stopQueue) break
      let key
      const first = state.entries.length === 1 && isEmpty(state.entries[0])
      if (first) key = state.entries[0].key
      else key = add(blankEntry(state.tab, records()))
      if (!key) {
        state.message = `一次最多 ${MAX_ENTRIES} 筆，剩下的 DOI 沒有加入`
        break
      }
      input(indexOf(key), 'doi', doi)
      await importDoi(key)
      state.queue = { ...state.queue, done: state.queue.done + 1 }
    }
    state.queue = { ...state.queue, running: false }
  }
  function stopAll() {
    stopQueries()
    state.queue = { running: false, done: 0, total: 0, existing: [] }
  }
  // 停止一次貼多個、取消每張卡片的查詢（晚到的結果因為 controller 不在了而不填）
  function stopQueries() {
    stopQueue = true
    for (const controller of controllers.values()) controller.abort()
    controllers.clear()
    state.queue = { ...state.queue, running: false }
    if (state.entries.some((entry) => entry.doi?.loading)) state.entries = state.entries.map((entry) => (entry.doi?.loading ? { ...entry, doi: { loading: false, message: '' } } : entry))
  }

  // ===== 檢查 =====
  function checkEntry(entry) {
    const errors = checkRecord(state.tab, entry.values, { records: records(), own: ownOf(entry) })
    if ((entry.values.awards ?? []).some((award) => !String(award.title_zh ?? '').trim() || !award.date)) errors.awards = '每個得獎都要填獎項名稱與日期'
    return errors
  }
  // 同一批裡同名的成員、相同標題或 DOI 的著作：提醒，不擋
  function warningsOf(entry) {
    const same = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase() && String(a ?? '').trim() !== ''
    const others = filled.value.filter((e) => e.key !== entry.key)
    const result = []
    if (state.tab === 'members' && others.some((e) => same(e.values.name_zh, entry.values.name_zh))) result.push('這一批裡有同名的成員，請確認是不是重複')
    if (state.tab === 'publications') {
      if (others.some((e) => same(e.values.title, entry.values.title))) result.push('這一批裡有相同標題的著作，請確認是不是重複')
      if (others.some((e) => same(e.values.doi, entry.values.doi))) result.push('這一批裡有相同 DOI 的著作，請確認是不是重複')
    }
    return result
  }
  const numberOf = (key) => indexOf(key) + 1

  // ===== 存檔 =====
  // 回傳是否存好（離開前詢問的「儲存」存好才離開）；儲存中再按一次拿到同一次的結果
  function save() {
    saving ??= run().finally(() => { saving = null })
    return saving
  }
  async function run() {
    stopQueries()   // 查詢中的 DOI 先停：晚到的結果不能填進正在存（或存好清空）的卡片
    clearMessages()
    const entries = filled.value
    if (!entries.length) {
      state.message = '還沒有填任何一筆'
      return false
    }
    const errors = Object.fromEntries(entries.map((entry) => [entry.key, checkEntry(entry)]).filter(([, e]) => Object.keys(e).length))
    if (Object.keys(errors).length) {
      state.errors = errors
      return false
    }
    // 只填了中文、英文空白，或內容還是範例：列出第幾筆的哪幾格，合成一次詢問（不擋，選「回去修改」才不存）
    const per = (labelsOf) => entries.flatMap((entry) => {
      const labels = labelsOf(entry)
      return labels.length ? [`第 ${numberOf(entry.key)} 筆的${labels.join('、')}`] : []
    })
    const english = per((entry) => missingEnglish(recordCells(state.tab, entry.values, null)))
    const samples = per((entry) => leftoverSamples(sampleCells(state.tab, entry.values, null)))
    if ((english.length || samples.length) && notify.askBeforeSave && !(await notify.askBeforeSave({ english, samples }))) return false
    state.saving = true
    const keep = (list) => {
      // saveNew 回傳的進度寫回卡片（產生的 id、送出紀錄、已上傳的照片、換好 id 的論文得獎與領域）
      const byKey = new Map(list.map((entry) => [entry.key, entry]))
      state.entries = state.entries.map((entry) => {
        const next = byKey.get(entry.key)
        return next ? { ...entry, values: next.values, newId: next.newId, basis: next.basis, sent: next.sent, uploaded: next.uploaded ?? '', uploadedFor: next.uploadedFor ?? '' } : entry
      })
      state.removed = state.removed.map((entry) => byKey.get(entry.key) ?? entry)
      remember()
    }
    let result
    try {
      result = await saveNew({ tab: state.tab, entries: [...entries, ...state.removed], io, onProgress: ({ entries: list }) => keep(list) })
    } catch {
      // 不該發生（saveNew 會把 Google 的錯誤換成 failed）；發生了也要解除鎖定，卡片留著讓使用者再存一次
      state.message = '儲存時發生錯誤，請再試一次'
      return false
    } finally {
      state.saving = false
    }
    keep(result.entries)
    if (result.status === 'saved') {
      const count = entries.length
      const tab = state.tab
      state.entries = [withDoi(blankEntry(tab, records()))]
      state.removed = []
      state.undo = null
      state.photoLost = false
      drafts.remove(draftKey(tab))
      notify.unsaved()
      notify.toast({ text: `已存進試算表，共 ${count} 筆，明天凌晨 3 點更新後會出現在網站上`, action: { label: '看等待上線', run: () => { location.hash = '#/pending' } } })
      return true
    }
    if (result.status === 'invalid') {
      state.failedKeys = result.failedKeys ?? []
      state.syncErrors = result.errors ?? []
    } else if (result.status === 'conflict') {
      state.message = result.idTaken ? '有人同時在新增資料，請稍後再按一次儲存' : '試算表裡的資料剛被別人改過，請重新整理後再試'
    } else {
      state.message = result.message
    }
    return false
  }

  // 「全部不要」：清空；曾經送出、但沒收到結果的，重新讀試算表並提示（同單筆）
  async function discardAll() {
    if (state.saving) return
    const unsure = [...state.entries, ...state.removed].flatMap((entry) => entry.sent)
    const tab = state.tab
    stopAll()
    state.entries = [withDoi(blankEntry(tab, records()))]
    state.removed = []
    state.undo = null
    state.photoLost = false
    state.restored = false
    clearMessages()
    drafts.remove(draftKey(tab))
    notify.unsaved()
    await reportUnsure({ entries: unsure, io, notify })
  }

  // 有紅框的卡片：「第 2 筆、第 5 筆還有必填沒填」
  const errorCards = computed(() => [...Object.keys(state.errors), ...state.failedKeys].filter((key, i, all) => all.indexOf(key) === i && indexOf(key) !== -1).sort((a, b) => indexOf(a) - indexOf(b)))

  return {
    state, dirty, filled, full, errorCards, open, close, addBlank, copyLast, copyAt, remove, undoRemove,
    input, confirm, setPhoto, unlock, importDoi, pasteDois, stop: () => { stopQueue = true }, save, discardAll,
    copiedOf, warningsOf, numberOf, ownOf, label: () => RECORDS[state.tab]?.label ?? '',
  }
}
