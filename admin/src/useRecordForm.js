// 一筆資料（消息、成員、研究計畫、研究著作）的表單流程：打開、草稿、存檔、刪除
// 畫面在 components/RecordPanel.vue；App.vue 只負責接線（離開前詢問、中間畫面）
// 草稿的 key 是「分頁:id」，新增的是「分頁:new」，連同第一次存檔時產生的 id 一起存：斷線後再存一次用同一個 id
import { computed, reactive } from 'vue'
import { RECORDS, fieldsOf, columnsOf, recordKey } from './records.js'
import { recordToForm, formToRecord, changedFields, checkRecord, clearHidden } from './lib/convert.js'
import { makeId } from './lib/ids.js'
import { resolveCollab } from './lib/collab.js'
import { saveOps, store } from './store.js'
import { TABS } from '../../shared/schema.js'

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

  function discard() {
    clearMessages()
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
    remember()
    notify.toast({ text: SAVED })
  }

  // 回傳是否存好（離開前詢問的「儲存」存好才離開）
  async function save() {
    const { tab } = state
    clearMessages()
    const fieldErrors = checkRecord(tab, state.values)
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
    const record = formToRecord(tab, values)
    const label = RECORDS[tab].titleOf(record)
    let result
    if (!state.id) {
      // 新增：id 被別人用掉（idTaken）時換下一個再存，最多三次
      const taken = []
      for (let tries = 0; tries < 3; tries++) {
        if (!state.newId) {
          state.newId = makeId(tab, record, [...(store.records[tab] ?? []).map((row) => row.id), ...taken], new Date())
          remember()   // 先記下 id：斷線後其實已經存進去，再存一次才會認出是同一筆
        }
        result = await saveOps({ ops: [...inserts, { type: 'insert', tab, id: state.newId, values: { ...record, id: state.newId }, label }] })
        if (result.status !== 'conflict' || !result.idTaken) break
        taken.push(state.newId)
        state.newId = ''
      }
      if (result.status === 'saved') afterSave(state.newId)
    } else {
      const changed = changedFields(tab, values, state.opened)
      result = await saveOps({ ops: [...inserts, { type: 'update', tab, id: state.id, opened: state.opened, values: pick(record, changed), label }] })
      if (result.status === 'saved') afterSave(state.id)
    }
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

  return { state, isNew, key, dirty, open, close, input, discard, dropDraft, save, remove, useMine: () => rebase(true), useTheirs: () => rebase(false), previewDrafts }
}
