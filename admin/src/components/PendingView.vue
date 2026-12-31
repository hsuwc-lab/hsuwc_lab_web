<script setup>
// 等待上線：已存進試算表、但網站還沒更新的內容（每天凌晨 3 點同步後才會上網站）
// 後台表單裡的內容可以「修改」「還原」：欄位表單的格子、清單（教授完整介紹的區塊、研究領域）、教授照片，
// 以及一筆一筆的消息、成員、研究計畫、研究著作（records.js）
// 跨領域合作只列出來（跟著計畫或著作一起新增）；其他資料請在試算表修改
import { computed, onMounted, ref } from 'vue'
import { loadAll, saveList, saveOps, saveRecords, store } from '../store.js'
import { TABS } from '../../../shared/schema.js'
import { RECORDS } from '../records.js'
import { fieldColumns, formOfTarget, splitTarget } from '../forms.js'
import { rowKey } from '../lib/rows.js'
import { listItems, rebase } from '../lib/list.js'
import { listLines, displayValue, fieldLabel, restoreOrder, mergeNotes, recordStep as buildStep } from '../lib/pending.js'
import { columnDocErrors } from '../columnDocErrors.js'

const props = defineProps({
  changes: { type: Array, required: true },    // pendingChanges 的結果
  baseline: { type: Object, required: true },  // 上次同步的內容（外層的 siteData）
})
// restored：還原或復原寫進試算表之後通知外層（例如照片要換回中間畫面的舊照片）
const emit = defineEmits(['edit', 'toast', 'restored'])
// 讀不到文件的專欄：依文章合成一列（標題、哪幾個語言）
const docErrors = computed(() => [...new Set(columnDocErrors.map((e) => e.id))].map((id) => {
  const row = store.records.columns?.find((c) => c.id === id) ?? props.baseline.columns?.find((c) => c.id === id)
  return { id, title: RECORDS.columns.titleOf(row ?? { id }), langs: columnDocErrors.filter((e) => e.id === id).map((e) => (e.lang === 'en' ? '英文' : '中文')).join('、') }
}))

// 資料種類的中文名稱與順序
const GROUPS = [
  ['news', '消息'], ['members', '成員'], ['projects', '研究計畫'], ['publications', '研究著作'],
  ['undergrad_projects', '專題'], ['columns', '專欄'], ['professor', '教授資料'], ['research', '研究領域'],
  ['collab_fields', '跨領域合作'], ['settings', '網站文字'],
]
const KIND = { added: '新增', changed: '修改', removed: '刪除' }
const MARK = { added: '新增', removed: '刪除', changed: '修改' }
const FIELD_NAMES = { value_zh: '中文', value_en: 'English', text_zh: '中文', text_en: 'English' }

const groups = computed(() =>
  GROUPS.map(([tab, label]) => ({ tab, label, items: props.changes.filter((c) => c.tab === tab) })).filter((g) => g.items.length),
)

// 超過 80 字的只寫「內容有修改」，不然一頁會被長文字塞滿
const show = (value) => {
  if (value === true) return '勾選'
  if (value === false || value === '' || value == null) return '（空白）'
  return String(value)
}
const isLong = (item) => String(item.before ?? '').length > 80 || String(item.after ?? '').length > 80

// 可以在後台修改、還原的：屬於某個表單的內容
// 欄位表單與照片是改格子，刪除的列無法這樣還原；清單整份寫回，整個區塊被刪掉也能還原
const infoOf = (target) => formOfTarget(target)
const isRecord = (change) => Boolean(RECORDS[change.tab])
// 跨領域合作：新增的跟著計畫或著作，不能單獨還原；被刪掉的（合併或刪除）可以一筆一筆還原（lib/pending.js 的 recordStep）
const isCollabRemoved = (change) => change.tab === 'collab_fields' && change.kind === 'removed'
const byStep = (change) => isRecord(change) || isCollabRemoved(change)
// 合併的領域寫成「健康、醫療 → 醫療照護」
const merges = computed(() => mergeNotes(props.changes, store.records, props.baseline))
// 畫面上把 id 換成名稱時，已經被刪掉的領域用上次同步的名稱
const names = computed(() => ({
  ...store.records,
  collab_fields: [...(store.records.collab_fields ?? []), ...(props.baseline.collab_fields ?? []).filter((f) => !(store.records.collab_fields ?? []).some((now) => now.id === f.id))],
}))
const changeOf = (target) => props.changes.find((c) => c.target === target)
const editable = (change) => {
  if (byStep(change)) return true
  const info = infoOf(change.target)
  if (!info) return false
  return info.form.kind === 'list' || change.kind !== 'removed'
}
// 名稱：表單的名稱，表單有好幾格時再加上是哪一格
function labelOf(target) {
  const change = changeOf(target)
  if (change && byStep(change)) return change.title
  const { form, field } = infoOf(target)
  return field && form.fields.length > 1 ? `${form.label}・${field.label}` : form.label
}
const isPhoto = (change) => change.tab === 'professor' && change.key === '基本資料|photo'
const linesOf = (change) => listLines(change)
// 每一項都沒變、只是順序不同（例如經歷調換了先後）：兩邊都沒有標記，另外寫一行說明
const onlyOrder = (change) => {
  const { before, after } = linesOf(change)
  return before.length > 0 && after.length > 0 && ![...before, ...after].some((line) => line.mark)
}

// 進入這一頁時重新讀一次試算表：別人剛存的、直接在試算表改的都會列出來
const loadError = ref('')
onMounted(async () => { loadError.value = await loadAll({ quiet: true }) })

// ===== 還原 =====
const checked = ref([])
const busy = ref(false)
const failures = ref([])

// 一筆內容「現在」與「上次同步」的樣子；write 把它寫成指定的樣子（還原、復原共用）
// 欄位表單：那幾格；照片：檔名（同步過的照片在網站上已經有 <主檔名>.jpg，寫回上次同步的檔名，同步會直接沿用）
// 清單：整份（每一項的欄位）
function cellsOf(target) {
  const { field } = infoOf(target)
  const columns = field ? fieldColumns(field) : ['text_zh']
  const { tab, key } = splitTarget(target)
  const pick = (list) => {
    const row = list?.find((r) => rowKey(tab, r) === key)
    return Object.fromEntries(columns.map((column) => [column, row?.[column] ?? '']))
  }
  return {
    current: () => pick(store.records[tab]),
    baseline: () => pick(props.baseline[tab]),
    write: (opened, values) => saveRecords({ items: [{ tab, key, label: labelOf(target), opened, values }] }),
  }
}
function listOf(target) {
  const { form } = infoOf(target)
  const at = { tab: form.tab, section: form.section }
  const values = (records) => listItems(records[form.tab], at).map((item) => item.values)
  return {
    current: () => values(store.records),
    baseline: () => values(props.baseline),
    // 以試算表現在的清單為 opened，要寫的每一項依 id（研究領域）或位置對回原本的列
    write: (_opened, list) => {
      const opened = listItems(store.records[form.tab], at)
      const items = rebase(list.map((v) => ({ origin: null, values: v })), opened, form.tab)
      return saveList({ ...at, opened, items })
    },
  }
}
const accessOf = (target) => (infoOf(target).form.kind === 'list' ? listOf(target) : cellsOf(target))

// 還原＝把上次同步的內容寫回試算表，照存檔的規則檢查（研究領域還有計畫或著作在用時不能刪，會擋下並說明）
// 回傳 { target, before（還原前試算表的內容）, result }
// 一筆資料的還原：新增的＝刪除（被引用時擋下並說明）、修改的＝寫回舊內容、刪除的＝用原本的 id 重新新增、
// 改成未公開的＝改回公開。undo 是「復原」要做的反向操作
// 一筆資料的還原步驟寫在 lib/pending.js 的 recordStep（可以用 Node 測試）
const recordStep = (change) => buildStep(change, store.records, props.baseline)

async function restoreOne(target) {
  const access = accessOf(target)
  const before = access.current()
  const result = await access.write(before, access.baseline())
  return { target, before, result }
}

function reasonOf(result) {
  if (result.status === 'conflict') return '有人剛改過這一段，請重新整理後再試'
  if (result.status === 'invalid') return result.errors.join('；')
  return result.message
}

// 多筆時逐筆執行，列出沒有成功的；一筆一筆的資料照 restoreOrder 的順序（被引用的先加、引用別人的先刪）
async function restore(targets) {
  busy.value = true
  failures.value = []
  const done = []
  const records = restoreOrder(targets.map(changeOf).filter((change) => change && byStep(change)).map((change) => ({ ...recordStep(change), target: change.target })))
  for (const target of targets.filter((t) => !records.some((step) => step.target === t))) {
    const { before, result } = await restoreOne(target)
    if (result.status === 'saved') done.push({ target, before })
    else failures.value.push(`${labelOf(target)}：${reasonOf(result)}`)
  }
  for (const step of records) {
    const result = await saveOps({ ops: [step.op] })
    if (result.status === 'saved') done.push({ target: step.target, undo: step.undo })
    else failures.value.push(`${labelOf(step.target)}：${reasonOf(result)}`)
  }
  busy.value = false
  checked.value = checked.value.filter((t) => !done.some((d) => d.target === t))
  if (done.length) {
    emit('restored', done.map((d) => d.target))
    // 還原時要提醒的（例如專欄還原成草稿、文件連結要重新貼上）
    const notes = records.filter((step) => step.note && done.some((d) => d.target === step.target)).map((step) => step.note)
    emit('toast', { text: ['已還原', ...notes].join('。'), action: { label: '復原', run: () => undo(done) } })
  }
}

// 復原：把還原前的內容寫回去
async function undo(done) {
  busy.value = true
  failures.value = []
  // 反過來的順序：還原時先加的，復原時最後刪
  for (const { target, before, undo: step } of [...done].reverse()) {
    let result
    if (step) result = await saveOps({ ops: [step] })
    else {
      const access = accessOf(target)
      result = await access.write(access.baseline(), before)
    }
    if (result.status !== 'saved') failures.value.push(`${step?.label ?? labelOf(target)}：${reasonOf(result)}`)
  }
  busy.value = false
  emit('restored', done.map((d) => d.target))
  if (!failures.value.length) emit('toast', { text: '已復原' })
}

const restorable = computed(() => props.changes.filter(editable).map((change) => change.target))
</script>

<template>
  <main class="pending">
    <h1>等待上線</h1>
    <p class="lead">已存進試算表、網站還沒更新的內容。每天凌晨 3 點更新後會出現在網站上，這裡就會清空。</p>
    <p v-if="loadError" class="err" role="alert">{{ loadError }}（下面是上次讀到的內容）</p>

    <!-- 上次更新時讀不到的專欄文件（meta.json 的 column_doc_errors）：網站先保留上次的內文 -->
    <div v-if="docErrors.length" class="doc-errors" role="note">
      <p>上次更新時讀不到這幾篇專欄的 Google 文件，網站先保留上次的內文。請確認文件在「專欄」資料夾裡：</p>
      <ul>
        <li v-for="item in docErrors" :key="item.id">
          <button type="button" class="link" @click="emit('edit', `columns:${item.id}`)">{{ item.title }}（{{ item.langs }}）</button>
        </li>
      </ul>
    </div>

    <p v-if="!changes.length" class="empty">沒有等待上線的內容</p>

    <div v-if="restorable.length" class="bulk">
      <button type="button" class="btn" :disabled="!checked.length || busy" @click="restore(checked)">
        {{ checked.length ? `還原勾選的 ${checked.length} 筆` : '還原勾選的項目' }}
      </button>
    </div>
    <div v-if="failures.length" class="err" role="alert">
      <p>這幾筆沒有成功：</p>
      <ul><li v-for="failure in failures" :key="failure">{{ failure }}</li></ul>
    </div>

    <section v-for="group in groups" :key="group.tab" class="group">
      <h2>{{ group.label }}</h2>
      <template v-if="group.tab === 'collab_fields'">
        <p v-for="line in merges" :key="line" class="merge-line">合併：{{ line }}</p>
        <p class="note">新增的領域跟著計畫或著作一起新增，不能單獨還原。刪除的領域可以還原，但不會自動加回原本的計畫與著作</p>
      </template>
      <p v-else-if="!group.items.some(editable)" class="note">請在試算表修改</p>
      <ul>
        <li v-for="change in group.items" :key="`${change.kind}:${change.key}`" class="item">
          <div class="item-head">
            <input
              v-if="editable(change)"
              v-model="checked"
              type="checkbox"
              :value="change.target"
              :aria-label="`勾選 ${labelOf(change.target)}`"
            />
            <span class="kind" :class="change.kind">{{ change.hidden ? '改成未公開' : KIND[change.kind] }}</span>
            <span class="title">{{ editable(change) ? labelOf(change.target) : change.title }}</span>
            <template v-if="editable(change)">
              <!-- 已經從試算表刪掉的一筆沒有表單可以打開，只能還原 -->
              <button v-if="!(byStep(change) && change.kind === 'removed' && !change.hidden)" type="button" class="link" @click="emit('edit', change.target)">修改</button>
              <button type="button" class="link" :disabled="busy" @click="restore([change.target])">還原</button>
            </template>
          </div>
          <!-- 清單：上次同步（網站上）與現在（試算表）兩邊並排，每項一行 -->
          <p v-if="change.list && onlyOrder(change)" class="order-note">只調換了順序</p>
          <div v-if="change.list" class="lists">
            <div v-for="side in ['before', 'after']" :key="side" class="list-side">
              <p class="list-head">{{ side === 'before' ? '網站上' : '等待上線' }}</p>
              <ol v-if="linesOf(change)[side].length">
                <li v-for="(line, index) in linesOf(change)[side]" :key="index" :class="line.mark && `is-${line.mark}`">
                  <span v-if="line.mark" class="mark">{{ MARK[line.mark] }}</span>{{ line.text || '（空白）' }}
                </li>
              </ol>
              <p v-else class="list-empty">（沒有內容）</p>
            </div>
          </div>
          <ul v-else-if="change.fields.length" class="fields">
            <li v-for="item in change.fields" :key="item.field">
              <span class="field">{{ isPhoto(change) ? '檔名' : isRecord(change) ? fieldLabel(change.tab, item.field) : FIELD_NAMES[item.field] ?? item.field }}</span>
              <template v-if="isLong(item)">內容有修改</template>
              <template v-else-if="isRecord(change)">
                <span class="before">{{ displayValue(change.tab, item.field, item.before, names) }}</span> → <span class="after">{{ displayValue(change.tab, item.field, item.after, names) }}</span>
              </template>
              <template v-else><span class="before">{{ show(item.before) }}</span> → <span class="after">{{ show(item.after) }}</span></template>
            </li>
          </ul>
        </li>
      </ul>
    </section>

    <p class="foot">專欄的 Google 文件內文有沒有修改，這裡看不出來</p>
  </main>
</template>

<style scoped>
.doc-errors { margin: 12px 0 18px; padding: 10px 14px; border-left: 3px solid var(--warnt); border-radius: 0 4px 4px 0; background: var(--warn); color: var(--warnt); font-size: 14px; }
.doc-errors ul { margin-top: 4px; padding-left: 1.2em; list-style: disc; }
.doc-errors .link { padding: 2px 0; color: inherit; }
.pending { flex: 1; overflow-y: auto; padding: 32px clamp(16px, 4vw, 48px) 80px; max-width: 960px; }
h1 { font: 32px/1.25 var(--disp); }
.lead { margin-top: 8px; color: var(--mute); }
.empty { margin-top: 32px; color: var(--mute); }
.bulk { margin-top: 24px; }
.err { margin-top: 16px; color: var(--bad); font-size: 14px; }
.err ul { padding-left: 1.2em; list-style: disc; }
.group { margin-top: 32px; }
.group h2 { font: 22px var(--disp); padding-bottom: 6px; border-bottom: 1px solid var(--rule); }
.note { margin-top: 6px; font-size: 14px; color: var(--mute); }
.merge-line { margin-top: 6px; font-weight: 600; }
.item { padding: 12px 0; border-bottom: 1px solid var(--rule); }
.item-head { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.item-head input { width: 20px; height: 20px; accent-color: var(--blue); }
.kind { font-size: 13px; padding: 1px 8px; border-radius: 4px; background: var(--bsoft); color: var(--blue); white-space: nowrap; }
.kind.added { background: light-dark(#e8f2ec, #1c3127); color: light-dark(#2f6b4a, #9acdb0); }
.kind.removed { background: var(--warn); color: var(--warnt); }
.title { flex: 1; font-weight: 600; }
.link[disabled] { opacity: 0.45; cursor: default; }
.fields { margin-top: 6px; padding-left: 30px; font-size: 14px; color: var(--mute); }
.fields li { white-space: pre-line; }
.field { display: inline-block; min-width: 6em; margin-right: 8px; color: var(--ink); }
.after { color: var(--ink); }
.order-note { margin-top: 6px; padding-left: 30px; font-size: 14px; color: var(--mute); }
.lists { margin-top: 8px; padding-left: 30px; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; font-size: 14px; }
.list-head { color: var(--mute); margin-bottom: 4px; }
.list-side ol { padding-left: 1.6em; list-style: decimal; color: var(--mute); }
.list-side li { padding: 2px 0; color: var(--ink); white-space: pre-line; }
.list-side li.is-removed { color: var(--mute); text-decoration: line-through; }
.list-empty { color: var(--mute); }
.mark { display: inline-block; margin-right: 6px; padding: 0 6px; font-size: 12px; border-radius: 4px; background: var(--bsoft); color: var(--blue); text-decoration: none; }
.is-added .mark { background: light-dark(#e8f2ec, #1c3127); color: light-dark(#2f6b4a, #9acdb0); }
.is-removed .mark { background: var(--warn); color: var(--warnt); }
@media (max-width: 720px) { .lists { grid-template-columns: 1fr; padding-left: 0; } }
.foot { margin-top: 40px; font-size: 14px; color: var(--mute); }
</style>
