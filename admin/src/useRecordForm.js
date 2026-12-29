// 一筆資料（消息、成員、研究計畫、研究著作）的表單流程：打開、草稿、存檔、刪除
// 畫面在 components/RecordPanel.vue；App.vue 只負責接線（離開前詢問、中間畫面）
// 草稿的 key 是「分頁:id」，新增的是「分頁:new」，連同第一次存檔時產生的 id 一起存：斷線後再存一次用同一個 id
import { computed, reactive } from 'vue'
import { RECORDS, fieldsOf, columnsOf, recordKey } from './records.js'
import { recordToForm, formToRecord, changedFields, checkRecord, clearHidden, awardNews } from './lib/convert.js'
import { makeId } from './lib/ids.js'
import { resolveCollab } from './lib/collab.js'
import { saveOps, store } from './store.js'
import { TABS } from '../../shared/schema.js'
import { uploadPhoto } from './google/drive.js'
import { foldersFor } from './config.js'
import { photoName } from './lib/photo.js'
import { GoogleError } from './lib/errors.js'

const SAVED = '已存進試算表，明天凌晨 3 點更新後會出現在網站上'

// 衝突時說明是哪一格：「標題（English）」
function columnLabel(tab, column) {
  const field = fieldsOf(tab).find((f) => columnsOf(f).includes(column))
  if (!field) return column
  return field.languages === 2 ? `${field.label}（${column.endsWith('_en') ? 'English' : '中文'}）` : field.label
}
const shown = (value) => (value === true ? '是' : value === false ? '否' : String(value ?? ''))
const pick = (record, columns) => Object.fromEntries(columns.map((column) => [column, record[column]]))

// drafts：lib/drafts.js；notify：{ toast(訊息), unsaved()（左邊選單重新數「未儲存」）, focus(格子), lang(語言) }
export function useRecordForm({ drafts, notify }) {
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
  })
  const isNew = computed(() => Boolean(state.tab) && !state.id)
  const key = computed(() => (state.tab ? recordKey(state.tab, state.id) : ''))
  const dirty = computed(() => Boolean(state.tab) && changedFields(state.tab, state.values, state.opened ?? state.initial).length > 0)

  function clearMessages() {
    state.errors = []
    state.refs = []
    state.message = ''
    state.fieldErrors = {}
  }
  const current = (tab, id) => store.records[tab]?.find((row) => row.id === id) ?? null

  // 打開一筆（id 是 null 代表新增）；找不到（別人剛刪掉）回傳 false
  function open(tab, id) {
    const record = id ? current(tab, id) : null
    if (id && !record) return false
    const draft = drafts.get(recordKey(tab, id))
    state.tab = tab
    state.id = id
    state.initial = id ? null : formToRecord(tab, { ...recordToForm(tab, {}), ...RECORDS[tab].defaults(store.records, new Date()) })
    state.opened = draft?.opened ?? (record && { ...record })
    state.values = draft?.values ?? recordToForm(tab, record ?? state.initial)
    // 草稿裡的 blob: 網址在重新整理後就失效了（照片不存草稿），換回原本的照片
    if (String(state.values.photo ?? '').startsWith('blob:')) state.values = { ...state.values, photo: record?.photo ?? '' }
    state.photo = null
    state.uploaded = ''
    state.newId = draft?.id ?? ''
    state.restored = Boolean(draft)
    state.conflict = null
    clearMessages()
    return true
  }
  function close() {
    state.tab = ''
    state.id = null
  }

  function remember() {
    if (dirty.value || state.newId) drafts.set(key.value, { opened: state.opened, values: state.values, id: state.newId })
    else drafts.remove(key.value)
    notify.unsaved()
  }

  // 打字：隱藏的格子立刻清空（例如分類改掉「獲獎」）；紅框只重新檢查原本有問題的格子
  function input(at, value) {
    const tidy = fieldsOf(state.tab).find((field) => field.key === at)?.tidy
    state.values = clearHidden(state.tab, { ...state.values, [at]: tidy ? tidy(value) : value })
    state.errors = []
    state.message = ''
    if (Object.keys(state.fieldErrors).length) {
      const now = checkRecord(state.tab, state.values)
      state.fieldErrors = Object.fromEntries(Object.keys(state.fieldErrors).filter((k) => now[k]).map((k) => [k, now[k]]))
    }
    remember()
  }

  // 選好新照片（或按「換一張」清掉）
  function setPhoto(photo) {
    state.photo = photo
    state.uploaded = ''
    input('photo', photo?.url ?? state.opened?.photo ?? '')
  }

  function discard() {
    clearMessages()
    state.photo = null
    state.uploaded = ''
    state.values = recordToForm(state.tab, state.opened ?? state.initial)
    state.restored = false
    remember()
  }
  // 不要找回的草稿：改回試算表現在的內容
  function dropDraft() {
    clearMessages()
    if (state.id) state.opened = { ...current(state.tab, state.id) }
    state.newId = ''
    discard()
  }

  // 存好之後：表單換成試算表現在的內容（新增的變成修改這一筆）
  function afterSave(id) {
    if (!state.id) drafts.remove(recordKey(state.tab, null))
    state.id = id
    state.newId = ''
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
    const fieldErrors = checkRecord(tab, state.values)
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
      const resolved = resolveCollab({ chosen: chosen.filter((item) => typeof item === 'string'), added: chosen.filter((item) => typeof item !== 'string'), records: store.records.collab_fields })
      inserts = resolved.inserts.map((row) => ({ type: 'insert', tab: 'collab_fields', id: row.id, values: row, label: row.name_zh }))
      values = { ...values, collab_fields: resolved.ids }
    }
    // 著作在教授的試算表、領域在學生的試算表，不能一次寫：先寫領域，成功了表單就記住 id，再存一次只存著作
    if (inserts.length && TABS[tab].from !== TABS.collab_fields.from) {
      const step = await saveOps({ ops: inserts })
      if (step.status !== 'saved') return failedSave(step)
      state.values = values
      remember()
      inserts = []
    }
    // 新增：先產生 id（照片檔名、得獎消息都要用），記進草稿：斷線後其實已經存進去，再存一次才會認出是同一筆
    if (!state.id && !state.newId) {
      state.newId = makeId(tab, formToRecord(tab, values), (store.records[tab] ?? []).map((row) => row.id), new Date())
      remember()
    }
    // 論文得獎：每一則先給消息 id，同樣記進草稿，再存一次才不會變成兩則
    const giveIds = (taken = []) => {
      const awards = state.values.awards ?? []
      const used = [...(store.records.news ?? []).map((n) => n.id), ...taken, ...awards.map((a) => a.id).filter(Boolean)]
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
        await uploadPhoto({ blob: state.photo.blob, name, folderId: foldersFor(location.hostname)[field.folder] })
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
      const main = state.id
        ? { type: 'update', tab, id, opened: state.opened, values: pick(record, changedFields(tab, values, state.opened).filter((c) => c in record)), label }
        : { type: 'insert', tab, id, values: { ...record, id }, label }
      const news = (values.awards ?? []).map((award) => ({
        type: 'insert', tab: 'news', id: award.id, values: { ...awardNews({ ...record, id }, award), id: award.id }, label: award.title_zh,
      }))
      return [...inserts, main, ...news]
    }
    // id 被別人用掉（idTaken）：換掉被占用的那幾個 id 再存，最多三次
    let result
    const taken = []
    for (let tries = 0; tries < 3; tries++) {
      result = await saveOps({ ops: opsFor(state.id ?? state.newId) })
      if (result.status !== 'conflict' || !result.idTaken) break
      taken.push(...result.conflicts.filter((c) => c.field === null && c.mine).map((c) => c.id))
      if (!state.id && taken.includes(state.newId)) {
        state.newId = makeId(tab, formToRecord(tab, values), [...(store.records[tab] ?? []).map((row) => row.id), ...taken], new Date())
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
    const result = await saveOps({ ops: [{ type: 'delete', tab: state.tab, id: state.id, opened: state.opened, label }] })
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
      state.errors = result.errors
      state.refs = result.refs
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

  return { state, isNew, key, dirty, open, close, input, setPhoto, discard, dropDraft, save, remove, useMine: () => rebase(true), useTheirs: () => rebase(false), previewDrafts }
}
