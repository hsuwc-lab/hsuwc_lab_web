<script setup>
// 等待上線：已存進試算表、但網站還沒更新的內容（每天凌晨 3 點同步後才會上網站）
// 後台表單裡的格子可以「修改」「還原」；其他資料只列出來，請在試算表修改
import { computed, onMounted, ref } from 'vue'
import { loadAll, saveRecords, store } from '../store.js'
import { fieldColumns, formOfTarget, splitTarget } from '../forms.js'
import { rowKey } from '../lib/rows.js'

const props = defineProps({
  changes: { type: Array, required: true },    // pendingChanges 的結果
  baseline: { type: Object, required: true },  // 上次同步的內容（外層的 siteData）
})
const emit = defineEmits(['edit', 'toast'])

// 資料種類的中文名稱與順序
const GROUPS = [
  ['news', '消息'], ['members', '成員'], ['projects', '研究計畫'], ['publications', '研究著作'],
  ['undergrad_projects', '專題'], ['columns', '專欄'], ['professor', '教授資料'], ['research', '研究領域'],
  ['collab_fields', '跨領域合作'], ['settings', '網站文字'],
]
const KIND = { added: '新增', changed: '修改', removed: '刪除' }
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

// 可以在後台修改、還原的：表單裡的格子（刪除的列無法用改格子的方式還原）
const targetOf = (change) => `${change.tab}:${change.key}`
const editable = (change) => change.kind !== 'removed' && Boolean(formOfTarget(targetOf(change)))
// 名稱：表單的名稱，表單有好幾格時再加上是哪一格
function labelOf(target) {
  const { form, field } = formOfTarget(target)
  return form.fields.length > 1 ? `${form.label}・${field.label}` : form.label
}

// 進入這一頁時重新讀一次試算表：別人剛存的、直接在試算表改的都會列出來
const loadError = ref('')
onMounted(async () => { loadError.value = await loadAll({ quiet: true }) })

// ===== 還原 =====
const checked = ref([])
const busy = ref(false)
const failures = ref([])

const columnsOf = (target) => fieldColumns(formOfTarget(target).field)
const pick = (target, row) => Object.fromEntries(columnsOf(target).map((f) => [f, row?.[f] ?? '']))
const find = (list, target) => {
  const { tab, key } = splitTarget(target)
  return list?.find((r) => rowKey(tab, r) === key)
}
const currentOf = (target) => pick(target, find(store.records[splitTarget(target).tab], target))
const baselineOf = (target) => pick(target, find(props.baseline[splitTarget(target).tab], target))
const item = (target, opened, values) => ({ ...splitTarget(target), label: labelOf(target), opened, values })

// 還原＝把上次同步的內容寫回試算表，照存檔的規則檢查
// 回傳 { target, before（還原前試算表的內容）, result }
async function restoreOne(target) {
  const before = currentOf(target)
  const result = await saveRecords({ items: [item(target, before, baselineOf(target))] })
  return { target, before, result }
}

function reasonOf(result) {
  if (result.status === 'conflict') return '有人剛改過這一段，請重新整理後再試'
  if (result.status === 'invalid') return result.errors.join('；')
  return result.message
}

// 多筆時逐筆執行，列出沒有成功的
async function restore(targets) {
  busy.value = true
  failures.value = []
  const done = []
  for (const target of targets) {
    const { before, result } = await restoreOne(target)
    if (result.status === 'saved') done.push({ target, before })
    else failures.value.push(`${labelOf(target)}：${reasonOf(result)}`)
  }
  busy.value = false
  checked.value = checked.value.filter((t) => !done.some((d) => d.target === t))
  if (done.length) emit('toast', { text: '已還原', action: { label: '復原', run: () => undo(done) } })
}

// 復原：把還原前的內容寫回去
async function undo(done) {
  busy.value = true
  failures.value = []
  for (const { target, before } of done) {
    const result = await saveRecords({ items: [item(target, baselineOf(target), before)] })
    if (result.status !== 'saved') failures.value.push(`${labelOf(target)}：${reasonOf(result)}`)
  }
  busy.value = false
  if (!failures.value.length) emit('toast', { text: '已復原' })
}

const restorable = computed(() => props.changes.filter(editable).map(targetOf))
</script>

<template>
  <main class="pending">
    <h1>等待上線</h1>
    <p class="lead">已存進試算表、網站還沒更新的內容。每天凌晨 3 點更新後會出現在網站上，這裡就會清空。</p>
    <p v-if="loadError" class="err" role="alert">{{ loadError }}（下面是上次讀到的內容）</p>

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
      <p v-if="!group.items.some(editable)" class="note">請在試算表修改</p>
      <ul>
        <li v-for="change in group.items" :key="`${change.kind}:${change.key}`" class="item">
          <div class="item-head">
            <input
              v-if="editable(change)"
              v-model="checked"
              type="checkbox"
              :value="targetOf(change)"
              :aria-label="`勾選 ${labelOf(targetOf(change))}`"
            />
            <span class="kind" :class="change.kind">{{ KIND[change.kind] }}</span>
            <span class="title">{{ editable(change) ? labelOf(targetOf(change)) : change.title }}</span>
            <template v-if="editable(change)">
              <button type="button" class="link" @click="emit('edit', targetOf(change))">修改</button>
              <button type="button" class="link" :disabled="busy" @click="restore([targetOf(change)])">還原</button>
            </template>
          </div>
          <ul v-if="change.fields.length" class="fields">
            <li v-for="item in change.fields" :key="item.field">
              <span class="field">{{ FIELD_NAMES[item.field] ?? item.field }}</span>
              <template v-if="isLong(item)">內容有修改</template>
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
.foot { margin-top: 40px; font-size: 14px; color: var(--mute); }
</style>
