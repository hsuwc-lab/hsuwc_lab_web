<script setup>
// 後台的最外層：未登入顯示登入頁，登入後顯示後台版面（上方列、左邊選單、中間的前台畫面、右側表單）
// 後台自己的網址用 hash（#/undergrad、#/pending），重新整理後留在同一頁
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { auth, login, logout } from './google/auth.js'
import { uploadPhoto } from './google/drive.js'
import { foldersFor } from './config.js'
import { photoName } from './lib/photo.js'
import { GoogleError } from './lib/errors.js'
import { SHEET_IDS, loadAll, missingRowMessage, saveList, saveRecords, store, usedMessage } from './store.js'
import { siteData } from '../../src/utils/siteData.js'
import { FORMS, PAGES, TIDY, fieldColumns, itemColumns, formOf, formOfTarget, knownDrafts, pageOfPath, splitTarget, toCell, toForm, upgradeDraft } from './forms.js'
import { toPreviewData } from './lib/previewData.js'
import { createDrafts } from './lib/drafts.js'
import { normalize } from './lib/save.js'
import { rowKey } from './lib/rows.js'
import { checkFields, checkList } from './lib/check.js'
import { listItems, newAreaId, rebase, sameList, usedBy } from './lib/list.js'
import { loginMessageOf } from './lib/errors.js'
import { pendingChanges } from './lib/pending.js'
import { missingEnglish } from './lib/english.js'
import { awardPreset } from './lib/names.js'
import LoginView from './components/LoginView.vue'
import TopBar from './components/TopBar.vue'
import SideMenu from './components/SideMenu.vue'
import SitePreview from './components/SitePreview.vue'
import EditPanel from './components/EditPanel.vue'
import ConflictDialog from './components/ConflictDialog.vue'
import ToastMessage from './components/ToastMessage.vue'
import LeaveDialog from './components/LeaveDialog.vue'
import PendingView from './components/PendingView.vue'
import RecordPanel from './components/RecordPanel.vue'
import RecordList from './components/RecordList.vue'
import CenterAlert from './components/CenterAlert.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import DocsLeftDialog from './components/DocsLeftDialog.vue'
import { RECORDS, recordKey, splitRecordKey, fieldsOf, columnsOf } from './records.js'
import { useRecordForm } from './useRecordForm.js'
import { useBatch } from './useBatch.js'
import BatchView from './components/BatchView.vue'
import CollabTidyView from './components/CollabTidyView.vue'
import ColumnTidyView from './components/ColumnTidyView.vue'
import { useCollabTidy } from './useCollabTidy.js'
import { useColumnTidy } from './useColumnTidy.js'
import { useCenterAlert } from './centerAlert.js'

const isTest = SHEET_IDS.isTest   // 不是正式網址時連的是測試複本；登入前後都提醒

// ===== 後台的網址（hash）=====
const route = ref(readHash())
function readHash() {
  const id = location.hash.replace(/^#\/?/, '')
  if (id === 'pending') return 'pending'
  // 整理名稱的整頁：#/collab
  const tidy = TIDY.find((t) => t.hash === id)
  if (tidy) return `tidy:${tidy.id}`
  // 新增多筆：#/batch/news
  // 不提供新增多筆的（專欄）網址打不開，回到首頁
  if (id.startsWith('batch/') && RECORDS[id.slice('batch/'.length)] && !RECORDS[id.slice('batch/'.length)].noBatch) return `batch:${id.slice('batch/'.length)}`
  return PAGES.some((page) => page.id === id) ? id : 'home'
}
// 從新增多筆的頁面離開（點左邊選單的頁面）：還有沒存的內容先問一次，選「繼續編輯」就留在原頁
// 程式自己換頁（goPage，已經問過了）不再問；儲存中一律不換頁（存好時表單會換成試算表的內容，換頁會打斷）
let allowLeave = false
let hereHash = location.hash
const onHash = () => {
  const next = readHash()
  if (busy.value && next !== route.value) {
    history.replaceState(null, '', hereHash)
    allowLeave = false
    toast.value = BUSY
    return
  }
  if (!allowLeave && next !== route.value && ((batchTab.value && batch.dirty.value) || (tidyId.value && tidyDirty.value)) && !leaving.value) {
    const here = location.hash
    history.replaceState(null, '', hereHash)
    leaving.value = { then: () => { allowLeave = true; location.hash = here } }
    return
  }
  allowLeave = false
  hereHash = location.hash
  route.value = next
}
onMounted(() => window.addEventListener('hashchange', onHash))
onBeforeUnmount(() => window.removeEventListener('hashchange', onHash))
const batchTab = computed(() => (route.value.startsWith('batch:') ? route.value.slice('batch:'.length) : ''))
const tidyId = computed(() => (route.value.startsWith('tidy:') ? route.value.slice('tidy:'.length) : ''))
const page = computed(() => (route.value === 'pending' ? '' : batchTab.value ? RECORDS[batchTab.value].page : tidyId.value ? TIDY.find((t) => t.id === tidyId.value).page : route.value))
const goPage = (id) => {
  allowLeave = true
  location.hash = id === 'home' ? '#/' : `#/${id}`
}

// ===== 中間的前台畫面 =====
const lang = ref('zh')
// 前台目前的網址；子頁面（學位論文、計畫詳情）也記下來，切換語言時停在同一頁
const sitePath = ref('/zh/')
const pathOf = (id) => `/${lang.value}${PAGES.find((p) => p.id === id).path}`   // 首頁是 /zh/

// 選單換頁 → 前台跟著換；同一頁的子頁面（例如學位論文）不要被拉回上層
watch(page, (id) => {
  if (id && pageOfPath(sitePath.value) !== id) sitePath.value = pathOf(id)
}, { immediate: true })

// 前台裡點連結換頁 → 選單跟著換，語言也跟著前台的語言切換
function onMoved(path) {
  sitePath.value = path
  const pathLang = path.split('/')[1]
  if (pathLang === 'zh' || pathLang === 'en') lang.value = pathLang
  const id = pageOfPath(path)
  if (route.value !== 'pending' && id !== route.value) goPage(id)
}

function setLang(next) {
  lang.value = next
  sitePath.value = sitePath.value.replace(/^\/(zh|en)(?=\/|$)/, `/${next}`)
}

// ===== 試算表的值 =====
// 一格（field）在試算表裡現在的那一列；找不到（試算表少了這一列）是 undefined
function rowOf(target) {
  const { tab, key } = splitTarget(target)
  return store.records[tab]?.find((row) => rowKey(tab, row) === key)
}
// 一個表單在試算表裡現在的內容：{ target: { 欄位: 值 } }
function openedOf(form) {
  return Object.fromEntries(form.fields.map((field) => {
    const row = rowOf(field.target)
    return [field.target, Object.fromEntries(fieldColumns(field).map((column) => [column, row?.[column] ?? '']))]
  }))
}
// 試算表的值 → 表單裡顯示的值（「一行一個」要轉換，其他相同）
function toFormValues(form, opened) {
  return Object.fromEntries(form.fields.map((field) => [
    field.target,
    Object.fromEntries(fieldColumns(field).map((column) => [column, toForm(field, opened[field.target]?.[column])])),
  ]))
}
// 有沒有改過：用表單裡的樣子比，試算表裡「教授 | 系主任」這種寫法沒動過就不算改
function changedColumns(field, values, opened) {
  return fieldColumns(field).filter((column) =>
    normalize(values[field.target]?.[column]) !== normalize(toForm(field, opened[field.target]?.[column])))
}

// ===== 草稿與還沒存的內容 =====
// localStorage 在某些瀏覽器設定下一讀就丟錯，拿不到就當成沒有（drafts.js 會處理）
let storage
try { storage = window.localStorage } catch { storage = undefined }
const drafts = createDrafts(storage, isTest ? 'test' : 'live')
const unsaved = ref(knownDrafts(drafts.keys()))   // 左邊選單標示「未儲存」（草稿的 key 是表單 id）
const edits = reactive({})                         // 中間畫面要顯示的、還沒存的內容：{ target: { 欄位: 試算表格式的值 } }
const listEdits = reactive({})                     // 還沒存的清單：{ 清單的 target: { tab, section, items } }

// ===== 清單 =====
// 每一項加上畫面用的 key（v-for、紅框、焦點都靠它）；存進試算表時不用
let itemCount = 0
const withKeys = (items) => items.map((item) => ({ ...item, key: item.key ?? `i${++itemCount}` }))
const listOf = (current) => listItems(store.records[current.tab], { tab: current.tab, section: current.section })
const plainItems = (items) => items.map(({ origin, values }) => ({ origin, values }))

// ===== 表單 =====
const editing = ref('')   // 打開的表單 id
const form = reactive({ opened: {}, values: {}, restored: false, errors: [], message: '', fieldErrors: {}, missing: {}, photo: null, uploaded: '' })
// 照片：photo 是選好、裁好的新照片 { blob, url, low }；uploaded 是已經上傳、但還沒寫進試算表的檔名（再存一次只補寫試算表）
// photoPreview 是中間畫面顯示的照片（存好之後也繼續顯示，直到重新整理）
const photoPreview = ref('')
const savedPhoto = ref('')
const editingForm = computed(() => formOf(editing.value))
const dirty = computed(() => {
  if (batchTab.value) return batch.dirty.value
  if (tidyId.value) return tidyDirty.value
  if (rec.state.tab) return rec.dirty.value
  const current = editingForm.value
  if (!current) return false
  if (current.kind === 'photo') return Boolean(form.photo)
  if (current.kind === 'list') return !sameList(form.values, form.opened)
  return current.fields.some((field) => changedColumns(field, form.values, form.opened).length)
})
// 儲存中（含上傳照片）：欄位表單、清單表單、教授照片在這裡；一筆資料與新增多筆在各自的 state.saving
// 儲存中整個表單鎖住，也不能關閉、換項目、換頁、登出：存好時表單會換成試算表的內容，途中改的會默默不見
const formSaving = ref(false)
const busy = computed(() => formSaving.value || rec.state.saving || batch.state.saving || collabTidy.state.saving || columnTidy.state.saving)
const focusAt = ref(null)   // 要把游標放進哪一格：{ at: 'target.欄位', n }
const conflict = ref(null)  // { conflicts, current }
const toast = ref(null)
let focusCount = 0
const focusField = (at) => { focusAt.value = { at, n: ++focusCount } }

// 存檔前問一次「是否繼續」，不擋，選「回去修改」才不存：只填了中文、英文空白（lib/english.js）、
// 內容還是範例（lib/samples.js）。兩種同時有時合成一個視窗；四種表單（欄位、清單、一筆資料、新增多筆）共用
// englishAsk：{ english: [格子], samples: [格子], answer(是否繼續) }
const englishAsk = ref(null)
const askBeforeSave = ({ english = [], samples = [] }) => new Promise((resolve) => {
  englishAsk.value = { english, samples, answer: (yes) => { englishAsk.value = null; resolve(yes) } }
})
const askEnglish = (english) => askBeforeSave({ english })
// 刪除或放棄專欄後，留在雲端的 Google 文件（DocsLeftDialog.vue）
const docsLeft = ref(null)
const askTitle = (ask) => (ask.english.length && ask.samples.length ? '存檔前請確認' : ask.samples.length ? '內容還是範例' : '尚未填寫英文內容')
const askText = (ask) => [
  ask.samples.length && `內容還是範例：${ask.samples.join('、')}，請把範例改成這次的內容，或填上「」裡的字。`,
  ask.english.length && `尚未填寫英文內容：${ask.english.join('、')}還沒有英文，英文頁會先顯示中文。`,
  '要繼續儲存嗎？',
].filter(Boolean).join('\n')

// ===== 一筆一筆的資料（消息…）：流程在 useRecordForm.js，這裡只接線 =====
const rec = useRecordForm({
  drafts,
  notify: { toast: (t) => { toast.value = t }, unsaved: () => { unsaved.value = knownDrafts(drafts.keys()) }, focus: focusField, lang: (l) => setLang(l), askBeforeSave, docsLeft: (list) => { docsLeft.value = list }, addAward: (id) => openAward(id) },
})
const listing = ref('')   // 右側「全部消息」：分頁名稱

// ===== 整理跨領域合作、專欄的系列與標籤：流程在 useCollabTidy.js、useColumnTidy.js，畫面在 CollabTidyView.vue、ColumnTidyView.vue =====
const collabTidy = useCollabTidy({ notify: { toast: (t) => { toast.value = t } } })
const columnTidy = useColumnTidy({ drafts, notify: { toast: (t) => { toast.value = t }, unsaved: () => { unsaved.value = knownDrafts(drafts.keys()) } } })
const tidyView = ref(null)
const tidyDirty = ref(false)   // 正在原地編輯名稱、還沒存
watch(tidyId, () => { tidyDirty.value = false })
const closeTidy = () => guard(() => goPage(page.value))

// ===== 新增多筆：流程在 useBatch.js，畫面在 BatchView.vue =====
const batch = useBatch({ drafts, notify: { toast: (t) => { toast.value = t }, unsaved: () => { unsaved.value = knownDrafts(drafts.keys()) }, askBeforeSave } })
// 試算表讀好之後才打開（新卡片的預設值要用到教授姓名等資料）
watch([batchTab, () => store.status], ([tab, status]) => {
  if (tab && status === 'ready') batch.open(tab)
}, { immediate: true })
const closeBatch = () => guard(() => goPage(RECORDS[batchTab.value].page))
// 畫面中間淡入淡出的錯誤（centerAlert.js）：開始儲存時先收起上一次的
const { alert, show: showAlert, reasons, watchErrors } = useCenterAlert(busy)
// 紅框的格子 → 畫面上的名稱：一筆資料是「欄位」，表單是「target.欄位」，清單是「項目.欄位」
const LANG_NAMES = { zh: '中文', en: 'English' }
function recordLabel(at) {
  const field = fieldsOf(rec.state.tab).find((f) => f.key === at || columnsOf(f).includes(at))
  if (!field) return at
  return field.languages === 2 ? `${field.label}（${LANG_NAMES[at.slice(-2)]}）` : field.label
}
function formLabel(at) {
  const column = at.slice(at.lastIndexOf('.') + 1)
  const fields = editingForm.value?.fields ?? []
  const field = fields.find((f) => (f.target ? at.startsWith(`${f.target}.`) : itemColumns(f).includes(column)))
  if (!field) return '有一格'
  return field.languages === 2 ? `${field.label}（${LANG_NAMES[column.slice(-2)]}）` : field.label
}
watchErrors(() => rec.state, recordLabel)
watchErrors(() => form, formLabel)
// 新增多筆：哪幾張卡片有問題、同步的規則擋下、斷線
watch(() => Object.keys(batch.state.errors).length, (now, was) => {
  if (now && !was) showAlert([`原因：${Object.keys(batch.state.errors).map((key) => `第 ${batch.numberOf(key)} 筆`).join('、')}還有必填沒填或格式不對`])
}, { flush: 'sync' })
watch(() => batch.state.syncErrors, (now) => { if (now?.length) showAlert(reasons(now)) }, { flush: 'sync' })
watch(() => batch.state.message, (now) => { if (now) showAlert(reasons([now])) }, { flush: 'sync' })
// 左邊選單標示目前打開的項目
const activeKey = computed(() => (batchTab.value ? `batch:${batchTab.value}` : tidyId.value ? `tidy:${tidyId.value}` : editing.value || rec.key.value || (listing.value && `list:${listing.value}`)))
// 離開前詢問時的名稱
const leaveLabel = computed(() => {
  if (batchTab.value) return `這批新增的${RECORDS[batchTab.value].label}`
  if (tidyId.value) return TIDY.find((t) => t.id === tidyId.value).label   // 「整理跨領域合作」「整理系列與標籤」
  return rec.state.tab ? `這筆${RECORDS[rec.state.tab].label}` : editingForm.value?.label ?? ''
})

// stay：從中間畫面點進來的停在原頁（例如專題研究頁的專題獲獎）；從選單、清單打開的換到那一頁
// preset：新增時先填好的值（useRecordForm 的 open）
function openRecord({ tab, id }, stay, preset = null) {
  editing.value = ''
  if (!rec.open(tab, id, preset)) {
    // 試算表裡已經沒有這一筆：有草稿時說明並讓使用者選擇捨棄，不默默刪掉打的字
    const draftKey = recordKey(tab, id)
    toast.value = drafts.get(draftKey)
      ? { text: `這筆${RECORDS[tab].label}已經被刪除（試算表裡找不到），你輸入的內容還留在草稿裡`, action: { label: '捨棄草稿', run: () => rec.discardDraft(draftKey) } }
      : { text: '找不到這一筆，可能已經被刪除' }
    return
  }
  if (stay) return
  if (route.value !== RECORDS[tab].page) goPage(RECORDS[tab].page)
  sitePath.value = `/${lang.value}${RECORDS[tab].path(rec.state.values)}`
}

// 從專題新增獲獎消息：專題有沒存的變更照樣先問；已經有一則沒存的新消息時打開那份草稿、不蓋掉，並提示
// 新增專題勾了「有獲獎」時，存好後由 useRecordForm 直接呼叫 openAward（專題剛存好，不用再問）
function openAward(projectId) {
  // 停在專題研究頁：存好之後，中間畫面的題目旁立刻出現「獲獎」
  // 專題的題目、成員、影片連結先帶進去（lib/names.js 的 awardPreset）
  const project = store.records.undergrad_projects?.find((p) => p.id === projectId) ?? { id: projectId }
  openRecord({ tab: 'news', id: null }, true, awardPreset(project, store.records.members))
  if (rec.state.restored) toast.value = { text: '你有一則還沒存的消息，先處理完再新增這個專題的獲獎消息' }
}
// 專題成員名單上找不到：搜尋框的字先清掉（不然專題存不了），專題有沒存的變更照樣先問，
// 再打開新增成員，身分預選專題生、中文姓名帶入剛才打的字；已經有沒存的新成員時打開那份、不蓋掉
function addMemberFromProject(name) {
  rec.input('members', { ...rec.state.values.members, pending: '' })
  guard(() => {
    openRecord({ tab: 'members', id: null }, false, { name_zh: name, degree: 'undergrad' })
    if (rec.state.restored) toast.value = { text: '你有一位還沒存的新成員，先處理完再新增' }
  })
}
function addProjectAward() {
  const projectId = rec.state.id
  guard(() => openAward(projectId))
}

// 表單有還沒儲存的變更時，關閉、改開別的表單、登出前先問一次（LeaveDialog）
const leaving = ref(null)   // { then: 使用者決定後要做的事 }
const BUSY = { text: '正在儲存，存好之後再換' }
function guard(then) {
  if (busy.value) {
    toast.value = BUSY
    return
  }
  if (dirty.value) leaving.value = { then }
  else then()
}
function keepEditing() { leaving.value = null }
function leaveDiscard() {
  const { then } = leaving.value
  leaving.value = null
  discard()
  then()
}
async function leaveSave() {
  const { then } = leaving.value
  // 存檔失敗（衝突、檢查不通過、斷線）時留在表單，讓使用者看到原因
  const saved = await save({ leaving: true })
  leaving.value = null
  if (saved) then()
}

// 打開表單：可以傳表單 id，也可以傳前台點到的 data-edit（打開所屬的表單，游標放進那一格）
function openEdit(idOrTarget, fromPreview = false) {
  if (idOrTarget.startsWith('tidy:')) {
    const tidy = TIDY.find((t) => t.id === idOrTarget.slice('tidy:'.length))
    if (!tidy || tidy.id === tidyId.value) return
    guard(() => {
      editing.value = ''
      rec.close()
      listing.value = ''
      goPage(tidy.hash)
    })
    return
  }
  if (idOrTarget.startsWith('batch:')) {
    const tab = idOrTarget.slice('batch:'.length)
    if (tab === batchTab.value) return
    guard(() => {
      editing.value = ''
      rec.close()
      listing.value = ''
      goPage(`batch/${tab}`)
    })
    return
  }
  if (idOrTarget.startsWith('list:')) {
    guard(() => {
      editing.value = ''
      rec.close()
      listing.value = idOrTarget.slice('list:'.length)
      if (route.value !== RECORDS[listing.value].page) goPage(RECORDS[listing.value].page)
    })
    return
  }
  const recordAt = splitRecordKey(idOrTarget)
  if (recordAt) {
    if (rec.key.value !== idOrTarget) guard(() => openRecord(recordAt, fromPreview))
    return
  }
  const byTarget = formOfTarget(idOrTarget)
  const next = byTarget?.form ?? formOf(idOrTarget)
  if (!next) return
  // 欄位表單：游標放進被點到的那一格；清單表單（field 是 null）放進第一格
  const field = byTarget?.field
  const at = field ? `${field.target}.${fieldColumns(field)[lang.value === 'en' && field.languages === 2 ? 1 : 0]}` : null
  if (next.id === editing.value) {
    if (at) focusField(at)
    return
  }
  guard(() => showForm(next, at))
}

function showForm(next, at) {
  // 換到表單所在的頁面；「Footer」不換頁；研究領域在首頁也看得到（研究專長），在首頁打開時不換頁
  const stay = next.page === 'shared' || (next.alsoOn ?? []).includes(route.value)
  if (!stay && route.value !== next.page) goPage(next.page)
  if (next.path) sitePath.value = `/${lang.value}${next.path}`
  // 草稿連同當時看到的內容（opened）一起還原：存檔時才偵測得到別人在這之後的修改
  const draft = upgradeDraft(next, drafts.get(next.id))
  rec.close()
  editing.value = next.id
  // 照片不存草稿（照片檔案太大，放不進瀏覽器的儲存空間）
  if (next.kind === 'photo') {
    form.opened = rowOf(next.target)?.text_zh ?? ''
    form.photo = null
    form.uploaded = ''
    form.restored = false
    const { tab, key } = splitTarget(next.target)
    form.missing = rowOf(next.target) ? {} : { [next.target]: missingRowMessage({ tab, key, label: next.label }) }
    clearMessages()
    return
  }
  if (next.kind === 'list') {
    form.opened = draft?.opened ?? listOf(next)
    form.values = withKeys(draft?.values ?? form.opened)
    form.restored = Boolean(draft)
    form.missing = {}
    clearMessages()
    remember()
    focusField(null)
    return
  }
  const opened = openedOf(next)
  form.opened = draft?.opened ? { ...opened, ...draft.opened } : opened
  form.values = draft?.values ? { ...toFormValues(next, form.opened), ...draft.values } : toFormValues(next, form.opened)
  form.restored = Boolean(draft)
  form.missing = Object.fromEntries(next.fields.filter((field) => !rowOf(field.target)).map((field) => {
    const { tab, key } = splitTarget(field.target)
    return [field.target, missingRowMessage({ tab, key, label: field.label })]
  }))
  clearMessages()
  remember()
  focusField(at)
}

function clearMessages() {
  form.errors = []
  form.message = ''
  form.fieldErrors = {}
}

// 打字：立刻更新中間畫面並存草稿；紅框只重新檢查原本有問題的格子，改好就消失（不會邊打邊冒出新的紅框）
function onInput(target, column, value) {
  if (busy.value) return
  form.values = { ...form.values, [target]: { ...form.values[target], [column]: value } }
  form.errors = []
  form.message = ''
  if (Object.keys(form.fieldErrors).length) {
    const now = checkFields(editingForm.value.fields, form.values)
    form.fieldErrors = Object.fromEntries(Object.keys(form.fieldErrors).filter((at) => now[at]).map((at) => [at, now[at]]))
  }
  remember()
}

// 清單：整份換掉（ListField 每次都給整份新的清單）
function onUpdateList(items) {
  if (busy.value) return
  form.values = items
  form.errors = []
  form.message = ''
  if (Object.keys(form.fieldErrors).length) {
    const now = checkList(editingForm.value.fields, items)
    form.fieldErrors = Object.fromEntries(Object.keys(form.fieldErrors).filter((at) => now[at]).map((at) => [at, now[at]]))
  }
  remember()
}

// 編輯研究領域的某一項時，中間畫面開到 ?area=<id>，介紹停在那一則（只在研究成果頁）
function onFocusItem(key) {
  const current = editingForm.value
  if (current?.tab !== 'research' || pageOfPath(sitePath.value) !== 'research') return
  const item = form.values.find((it) => it.key === key)
  if (!item) return
  const path = `/${lang.value}/research?area=${encodeURIComponent(item.values.id || `new-${item.key}`)}`
  if (sitePath.value !== path) sitePath.value = path
}

// 照片：選好或換一張時，中間畫面立刻顯示
function onPhoto(photo) {
  if (busy.value) return
  form.photo = photo
  form.uploaded = ''   // 換了照片就要重新上傳
  form.message = ''
  photoPreview.value = photo?.url ?? savedPhoto.value
}

function remember() {
  const current = editingForm.value
  if (current.kind === 'photo') return
  if (current.kind === 'list') {
    if (dirty.value) {
      listEdits[current.target] = { tab: current.tab, section: current.section, items: form.values }
      drafts.set(current.id, { opened: form.opened, values: form.values })
    } else {
      delete listEdits[current.target]
      drafts.remove(current.id)
    }
    unsaved.value = knownDrafts(drafts.keys())
    return
  }
  for (const field of current.fields) {
    if (changedColumns(field, form.values, form.opened).length) {
      edits[field.target] = Object.fromEntries(fieldColumns(field).map((column) => [column, toCell(field, form.values[field.target]?.[column])]))
    } else {
      delete edits[field.target]
    }
  }
  if (dirty.value) drafts.set(current.id, { opened: form.opened, values: form.values })
  else drafts.remove(current.id)
  unsaved.value = knownDrafts(drafts.keys())
}

function discard() {
  if (batchTab.value) return batch.discardAll()
  if (tidyId.value) return tidyView.value?.cancel()
  if (rec.state.tab) return rec.discard()
  if (busy.value) return
  clearMessages()
  const current = editingForm.value
  if (current.kind === 'photo') {
    onPhoto(null)
    return
  }
  form.values = current.kind === 'list' ? withKeys(form.opened) : toFormValues(current, form.opened)
  form.restored = false
  remember()
}
function dropDraft() {
  if (busy.value) return
  clearMessages()
  const current = editingForm.value
  form.opened = current.kind === 'list' ? listOf(current) : openedOf(current)
  form.values = current.kind === 'list' ? withKeys(form.opened) : toFormValues(current, form.opened)
  form.restored = false
  remember()
}
// 有還沒儲存的變更時先問一次；沒有變更就直接關閉
function closeForm() {
  guard(() => {
    editing.value = ''
    rec.close()
  })
}

// 要寫的列：只放改過的格子（試算表的格式）
function itemsOf(current) {
  return current.fields
    .filter((field) => !(field.target in form.missing))
    .map((field) => ({ field, columns: changedColumns(field, form.values, form.opened) }))
    .filter(({ columns }) => columns.length)
    .map(({ field, columns }) => ({
      ...splitTarget(field.target),
      label: field.label,
      opened: form.opened[field.target],
      values: Object.fromEntries(columns.map((column) => [column, toCell(field, form.values[field.target][column])])),
    }))
}

// 回傳是否存好（LeaveDialog 存好才離開）；儲存中再按一次拿到同一次的結果，只寫一次
let formSave = null
// options.leaving：離開前詢問的「儲存」（存好後照使用者要去的地方走）
function save(options) {
  if (batchTab.value) return batch.save()
  if (tidyId.value) return tidyView.value?.save() ?? true   // 整理名稱：存原地編輯中的那一個，存好才離開
  if (rec.state.tab) return rec.save(options)
  formSave ??= saveForm().catch(() => {
    // 不該發生（store.js 會把 Google 的錯誤換成 failed）；發生了也要解除鎖定，內容留著讓使用者再存一次
    form.message = '儲存時發生錯誤，請再試一次'
    return false
  }).finally(() => {
    formSave = null
    formSaving.value = false
  })
  return formSave
}
async function saveForm() {
  formSaving.value = true
  const current = editingForm.value
  clearMessages()
  if (current.kind === 'list') return saveListForm(current)
  if (current.kind === 'photo') return savePhoto(current)
  // 1. 必填、網址、Email：有問題的格子變紅框，游標放進第一格；是另一種語言時自動切過去
  const fieldErrors = checkFields(current.fields, form.values)
  const first = Object.keys(fieldErrors)[0]
  if (first) {
    form.fieldErrors = fieldErrors
    const column = first.slice(first.lastIndexOf('.') + 1)
    if (column.endsWith('_en') !== (lang.value === 'en')) setLang(column.endsWith('_en') ? 'en' : 'zh')
    focusField(first)
    return false
  }
  // 2. 只填了中文、英文空白：問一次要不要繼續（打開時就沒英文、這次也沒改的不問）
  const english = missingEnglish(current.fields.filter((field) => field.languages === 2 && !(field.target in form.missing)).map((field) => {
    const [zh, en] = fieldColumns(field)
    const opened = form.opened[field.target] ?? {}
    return { label: field.label, zh: form.values[field.target]?.[zh], en: form.values[field.target]?.[en], was: { zh: toForm(field, opened[zh]), en: toForm(field, opened[en]) } }
  }))
  if (english.length && !(await askEnglish(english))) return false
  // 3. 寫進試算表
  const result = await saveRecords({ items: itemsOf(current) })
  // 存檔途中換成別的表單（LeaveDialog 會擋，保險起見）：只處理存好的情況
  if (editing.value !== current.id) {
    if (result.status === 'saved') {
      current.fields.forEach((field) => delete edits[field.target])
      drafts.remove(current.id)
      unsaved.value = knownDrafts(drafts.keys())
    }
    toast.value = { text: result.status === 'saved' ? '已存進試算表，明天凌晨 3 點更新後會出現在網站上' : `${current.label}沒有存進去，請打開再存一次` }
    return result.status === 'saved'
  }
  if (result.status === 'saved') {
    form.opened = openedOf(current)
    form.values = toFormValues(current, form.opened)
    form.restored = false
    remember()
    toast.value = { text: '已存進試算表，明天凌晨 3 點更新後會出現在網站上' }
    return true
  }
  if (result.status === 'conflict') {
    conflict.value = { conflicts: result.conflicts, current: result.current }
  } else if (result.status === 'invalid') {
    form.errors = result.errors
  } else {
    form.message = result.message   // 登入過期時另外會出現重新登入的視窗
  }
  return false
}

// 存清單：檢查每一項 → 新的研究領域產生正式 id → 整份寫入
async function saveListForm(current) {
  const fieldErrors = checkList(current.fields, form.values)
  const first = Object.keys(fieldErrors)[0]
  if (first) {
    form.fieldErrors = fieldErrors
    const column = first.slice(first.indexOf('.') + 1)
    if (column.endsWith('_en') !== (lang.value === 'en')) setLang(column.endsWith('_en') ? 'en' : 'zh')
    focusField(first)
    return false
  }
  // 只填了中文、英文空白：問一次要不要繼續（打開時就沒英文、這次也沒改的項目不問）
  const english = missingEnglish(form.values.flatMap((item, index) => current.fields.filter((field) => field.languages !== 1).map((field) => {
    const [zh, en] = itemColumns(field)
    const was = form.opened[item.origin]?.values
    return { label: `第 ${index + 1} 項的${field.label}`, zh: item.values[zh], en: item.values[en], was: was && { zh: was[zh], en: was[en] } }
  })))
  if (english.length && !(await askEnglish(english))) return false
  // 新的研究領域：id 由英文名稱產生，避開打開時已有的 id（同樣的內容再存一次會得到同樣的 id，不會重複新增）
  let items = plainItems(form.values)
  if (current.tab === 'research') {
    const used = form.opened.map((item) => item.values.id)
    items = items.map((item) => {
      if (item.origin !== null && item.origin !== undefined) return item
      const id = newAreaId(item.values.title_en, used)
      used.push(id)
      return { ...item, values: { ...item.values, id } }
    })
  }
  const result = await saveList({ tab: current.tab, section: current.section, opened: form.opened, items })
  if (editing.value !== current.id) return result.status === 'saved'
  if (result.status === 'saved') {
    form.opened = listOf(current)
    form.values = withKeys(form.opened)
    form.restored = false
    remember()
    toast.value = { text: '已存進試算表，明天凌晨 3 點更新後會出現在網站上' }
    return true
  }
  if (result.status === 'conflict') conflict.value = { list: true, current: result.current }
  else if (result.status === 'invalid') form.errors = result.errors
  else form.message = result.message
  return false
}

// 存照片：先上傳到雲端硬碟，再把新檔名寫進試算表
// 上傳成功、寫試算表失敗時記住檔名（form.uploaded），再存一次只補寫試算表，不重複上傳
async function savePhoto(current) {
  if (Object.keys(form.missing).length) return false
  if (!form.uploaded) {
    const name = photoName(current.prefix, new Date())
    try {
      await uploadPhoto({ blob: form.photo.blob, name, folderId: foldersFor(location.hostname)[current.folder] })
      form.uploaded = name
    } catch (error) {
      form.message = error instanceof GoogleError ? error.message : '上傳照片失敗，請再試一次'
      return false
    }
  }
  const { tab, key } = splitTarget(current.target)
  const result = await saveRecords({ items: [{ tab, key, label: current.label, opened: { text_zh: form.opened }, values: { text_zh: form.uploaded } }] })
  if (result.status === 'saved') {
    savedPhoto.value = form.photo?.url ?? savedPhoto.value
    form.opened = form.uploaded
    form.photo = null
    form.uploaded = ''
    toast.value = { text: '已存進試算表，新照片明天凌晨 3 點更新後才會出現在網站上' }
    return true
  }
  if (result.status === 'conflict') conflict.value = { photo: true, conflicts: result.conflicts.map((c) => ({ ...c, field: '', mine: '你選的新照片' })), current: result.current }
  else if (result.status === 'invalid') form.errors = result.errors
  else form.message = result.message
  return false
}

// 試算表已經是新照片、網站還沒更新（重新整理後中間畫面仍是舊照片，表單上說明）
const stem = (name) => String(name ?? '').replace(/\.[^.]+$/, '')
const photoWaiting = computed(() => {
  const current = editingForm.value
  if (current?.kind !== 'photo' || !form.opened) return false
  const base = siteData.professor.find((row) => row.section === '基本資料' && row.key === 'photo')?.text_zh
  return stem(form.opened) !== stem(base)
})

// 清單裡不能刪的項目：還有計畫或著作使用的研究領域（剛新增、還沒存的不算）
const locked = computed(() => {
  const current = editingForm.value
  if (current?.tab !== 'research' || !Array.isArray(form.values)) return {}
  return Object.fromEntries(form.values.flatMap((item) => {
    if (item.origin === null || item.origin === undefined) return []
    const uses = usedBy(item.values.id, store.records)
    return uses.length ? [[item.key, usedMessage(item.values.title_zh || item.values.id, uses).replace(/^「[^」]*」/, '')]] : []
  }))
})

// 對方改的是別格、我沒動的：直接用對方的內容（只有同一格兩邊都改了才需要選）
function mergeTheirs(current) {
  for (const field of editingForm.value.fields) {
    const theirs = current[field.target]
    if (!theirs) continue
    const changed = changedColumns(field, form.values, form.opened)
    const values = { ...form.values[field.target] }
    for (const column of fieldColumns(field)) if (!changed.includes(column)) values[column] = toForm(field, theirs[column])
    form.values = { ...form.values, [field.target]: values }
    form.opened = { ...form.opened, [field.target]: Object.fromEntries(fieldColumns(field).map((column) => [column, theirs[column] ?? ''])) }
  }
}
// 用我的：以剛才看到的對方內容當作新的「打開時的內容」再存一次；對方又改了，會再問一次
function useMine() {
  const { current, list, photo } = conflict.value
  conflict.value = null
  // 照片：以對方換的照片為新的「打開時的內容」，用我的照片再存一次（已上傳的不重傳）
  if (photo) {
    form.opened = Object.values(current)[0]?.text_zh ?? ''
    save()
    return
  }
  // 清單：以對方現在的清單為新的 opened，把我的整份寫進去
  if (list) {
    form.values = rebase(form.values, current, editingForm.value.tab)
    form.opened = current
    remember()
    save()
    return
  }
  mergeTheirs(current)
  remember()
  save()
}
function useTheirs() {
  const { current, conflicts, list, photo } = conflict.value
  conflict.value = null
  if (photo) {
    form.opened = Object.values(current)[0]?.text_zh ?? ''
    onPhoto(null)
    return
  }
  if (list) {
    form.opened = current
    form.values = withKeys(current)
    remember()
    return
  }
  // 先記下對方的內容，mergeTheirs 會把 opened 換成對方的
  for (const { tab, key, field: column, theirs } of conflicts) {
    const target = `${tab}:${key}`
    const field = editingForm.value.fields.find((item) => item.target === target)
    form.values = { ...form.values, [target]: { ...form.values[target], [column]: toForm(field, theirs) } }
  }
  mergeTheirs(current)
  remember()
}

// 中間畫面：空白時前台不顯示的格子，用提示文字當作入口
const placeholders = Object.fromEntries(FORMS.flatMap((item) => item.fields ?? []).filter((field) => field.placeholder).map((field) => [field.target, field.placeholder]))
const listPlaceholders = Object.fromEntries(FORMS.filter((item) => item.kind === 'list').map((item) => [item.target, item.placeholder]))
const preview = computed(() => toPreviewData({ records: store.records, baseline: siteData, edits, placeholders, lists: Object.values(listEdits), listPlaceholders, photo: photoPreview.value, drafts: rec.previewDrafts.value }))
// 中間畫面標出正在編輯的地方，並捲到那裡（被點到的那一格，或表單的第一格）
const previewFocus = computed(() => {
  if (rec.state.tab) return { targets: [rec.key.value], scrollTo: rec.key.value, n: focusAt.value?.n ?? 0 }
  const current = editingForm.value
  if (!current) return { targets: [], scrollTo: '' }
  if (current.kind !== 'fields') return { targets: [current.target], scrollTo: current.target, n: focusAt.value?.n ?? 0 }
  return { targets: current.fields.map((field) => field.target), scrollTo: focusAt.value?.at?.split('.')[0] ?? current.fields[0].target, n: focusAt.value?.n ?? 0 }
})

// 左邊選單標「尚未填寫」：表單裡每一格都空白
const emptyForms = computed(() => FORMS.filter((item) => {
  if (item.kind === 'list') return !listOf(item).length
  if (item.kind === 'photo') return !String(rowOf(item.target)?.text_zh ?? '').trim()
  return item.fields.every((field) => fieldColumns(field).every((column) => !String(rowOf(field.target)?.[column] ?? '').trim()))
}).map((item) => item.id))

// 等待上線頁還原（或復原）了教授照片：中間畫面不再顯示剛才選的新照片，改回試算表與網站上的樣子
function onRestored(targets) {
  const photo = FORMS.find((item) => item.kind === 'photo')
  if (!targets.includes(photo.target)) return
  savedPhoto.value = ''
  photoPreview.value = form.photo?.url ?? ''
}

// 等待上線：試算表現在的內容和上次同步的內容比對（上方列的筆數與等待上線頁）
const pending = computed(() => (store.status === 'ready' ? pendingChanges(store.records, siteData) : []))

// ===== 登入 =====
watch(() => auth.status, (status) => {
  if (status === 'in' && store.status !== 'ready') loadAll()
}, { immediate: true })

// 登入過期：表單與畫面都留著，重新登入後按「儲存」就能接著存
const reloginMessage = ref('')
function relogin() {
  reloginMessage.value = ''
  // login() 必須在點擊裡同步呼叫，前面不能有 await（否則登入視窗會被擋下）
  login().catch((error) => { reloginMessage.value = loginMessageOf(error.kind) })
}
function onLogout() {
  guard(() => {
    editing.value = ''
    rec.close()
    logout()   // 草稿不刪：下次登入還找得回來
  })
}

// 重新整理、關閉分頁或離開後台時，還有沒存的內容就讓瀏覽器先問一次
// （瀏覽器只顯示它自己的提醒文字，不能自訂）
function onBeforeUnload(event) {
  if (!busy.value && !dirty.value && !unsaved.value.length) return
  event.preventDefault()
  event.returnValue = ''   // 舊版 Chrome、Safari 要設定這個才會詢問
}
onMounted(() => window.addEventListener('beforeunload', onBeforeUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload))
</script>

<template>
  <div class="app">
    <p v-if="isTest" class="test-note">測試資料：存檔不會影響正式網站</p>
    <LoginView v-if="auth.status === 'out'" />
    <template v-else>
      <TopBar :lang="lang" :pending-count="pending.length" @lang="setLang" @logout="onLogout" />

      <main v-if="store.status !== 'ready'" class="state">
        <p v-if="store.status === 'failed'" role="alert">{{ store.error }}</p>
        <p v-else>正在讀取試算表…</p>
        <div v-if="store.status === 'failed'" class="state-actions">
          <button v-if="store.errorKind !== 'forbidden'" type="button" class="btn main" @click="loadAll">再試一次</button>
          <button v-else type="button" class="btn" @click="onLogout">登出，改用研究室帳號</button>
        </div>
      </main>

      <div v-else class="body">
        <SideMenu :page="page" :editing="activeKey" :unsaved="unsaved" :empty="emptyForms" @open="openEdit" />
        <BatchView v-if="batchTab" :batch="batch" @close="closeBatch" @open="openEdit" />
        <CollabTidyView v-else-if="tidyId === 'collab'" ref="tidyView" :tidy="collabTidy" :drafts="drafts" @close="closeTidy" @open="openEdit" @dirty="tidyDirty = $event" @drafts="unsaved = knownDrafts(drafts.keys())" />
        <ColumnTidyView v-else-if="tidyId === 'column'" ref="tidyView" :tidy="columnTidy" @close="closeTidy" @open="openEdit" @dirty="tidyDirty = $event" />
        <PendingView v-else-if="route === 'pending'" :changes="pending" :baseline="siteData" @edit="openEdit" @toast="toast = $event" @restored="onRestored" />
        <SitePreview
          v-else
          :data="preview"
          :path="sitePath"
          :focus="previewFocus"
          :sheet-errors="store.sheetErrors"
          @edit="openEdit($event, true)"
          @moved="onMoved"
        />
        <EditPanel
          v-if="editingForm && !batchTab"
          :form="editingForm"
          :lang="lang"
          :values="form.values"
          :dirty="dirty"
          :restored="form.restored"
          :saving="formSaving"
          :errors="form.errors"
          :message="form.message"
          :field-errors="form.fieldErrors"
          :missing="form.missing"
          :focus="focusAt"
          :locked="locked"
          @input="onInput"
          :waiting="photoWaiting"
          @photo="onPhoto"
          @update-list="onUpdateList"
          @focus-item="onFocusItem"
          @lang="setLang"
          @discard="discard"
          @drop-draft="dropDraft"
          @save="save"
          @close="closeForm"
        />
        <RecordPanel v-else-if="rec.state.tab && !batchTab" :form="rec" :lang="lang" :focus="focusAt" @lang="setLang" @close="closeForm" @add-award="addProjectAward" @add-member="addMemberFromProject" @open="openEdit" @path="sitePath = `/${lang}${$event}`" />
        <RecordList v-else-if="listing && !batchTab" :tab="listing" :unsaved="unsaved" @open="openEdit" @close="listing = ''" />
      </div>

      <LeaveDialog
        v-if="leaving && !conflict && !englishAsk"
        :label="leaveLabel"
        :saving="busy"
        @keep="keepEditing"
        @discard="leaveDiscard"
        @save="leaveSave"
      />
      <ConflictDialog v-if="conflict" :conflicts="conflict.conflicts ?? []" :multi="editingForm?.kind === 'photo' || editingForm?.fields?.length > 1" :list="conflict.list ? { form: editingForm, mine: form.values, theirs: conflict.current } : null" @mine="useMine" @theirs="useTheirs" />

      <div v-if="auth.status === 'expired'" class="expired">
        <div class="expired-box" role="alertdialog" aria-labelledby="expired-title">
          <p id="expired-title">登入已過期，請重新登入</p>
          <p class="expired-sub">你填的內容還在，登入後再按一次儲存</p>
          <button type="button" class="btn main" @click="relogin">使用 Google 帳號登入</button>
          <p v-if="reloginMessage" class="expired-err" role="alert">{{ reloginMessage }}</p>
        </div>
      </div>
    </template>
    <ConfirmDialog
      v-if="englishAsk"
      :title="askTitle(englishAsk)"
      :text="askText(englishAsk)"
      :cancel="englishAsk.samples.length ? '回去修改' : '回去填寫'"
      confirm="繼續儲存"
      :danger="false"
      @confirm="englishAsk.answer(true)"
      @cancel="englishAsk.answer(false)"
    />
    <DocsLeftDialog v-if="docsLeft" :docs="docsLeft" @close="docsLeft = null" />
    <ToastMessage :toast="toast" @close="toast = null" />
    <CenterAlert :alert="alert" @close="alert = null" />
  </div>
</template>

<style scoped>
.app { height: 100%; display: flex; flex-direction: column; }
.app > main, .app > .body { flex: 1; min-height: 0; }
.body { display: flex; }
.state { padding: 48px 20px; text-align: center; color: var(--mute); }
.state [role='alert'] { color: var(--bad); }
.state-actions { margin-top: 20px; }
.expired { position: fixed; inset: 0; z-index: 40; display: grid; place-items: center; padding: 16px; background: #0006; }
.expired-box { width: min(100%, 380px); padding: 28px 24px; border-top: 3px solid var(--navy); border-radius: 4px; background: var(--bg); text-align: center; }
.expired-box #expired-title { font: 21px var(--disp); color: var(--navy); }
.expired-sub { margin: 8px 0 20px; font-size: 14px; color: var(--mute); }
.expired-err { margin-top: 12px; color: var(--bad); font-size: 14px; }
@media (max-width: 1100px) {
  .body { flex-direction: column; }
}
</style>
