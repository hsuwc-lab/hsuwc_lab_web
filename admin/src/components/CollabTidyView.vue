<script setup>
// 整理跨領域合作：一整頁（位置與版面同新增多筆），依學群列出全部領域，可以改名稱、合併、刪除沒有人用的
// 規則在 lib/collabTidy.js，存檔在 useCollabTidy.js；清單與合併視窗和「整理系列與標籤」共用（TidyList、MergeDialog）
import { computed, ref } from 'vue'
import TidyList from './TidyList.vue'
import MergeDialog from './MergeDialog.vue'
import ConfirmDialog from './ConfirmDialog.vue'
import ConflictDialog from './ConflictDialog.vue'
import { store } from '../store.js'
import { recordKey } from '../records.js'
import { COLLAB_CLUSTERS } from '../../../shared/clusters.js'
import { collabUsage, mergeSteps, mergeBlock, groupOf, nameTaken, draftsUsing, replaceInDrafts } from '../lib/collabTidy.js'

const props = defineProps({
  tidy: { type: Object, required: true },          // useCollabTidy 的回傳值
  drafts: { type: Object, required: true },
  askEnglish: { type: Function, required: true },  // 英文空白時的提醒（同其他表單）
})
const emit = defineEmits(['close', 'open', 'dirty', 'drafts'])

const OTHER = '其他'
const records = computed(() => store.records)
const nameOf = (field) => field?.name_zh || field?.name_en || ''
const countText = (projects, publications) => `${projects + publications} 篇：計畫 ${projects}、著作 ${publications}`
const fieldsText = (text) => String(text ?? '').split(',').map((id) => id.trim()).filter(Boolean)
  .map((id) => nameOf(records.value.collab_fields?.find((f) => f.id === id)) || id).join('、')

const items = computed(() => collabUsage(records.value).map(({ field, projects, publications, total }) => ({
  key: field.id, zh: field.name_zh, en: field.name_en, group: COLLAB_CLUSTERS.includes(field.group) ? field.group : OTHER, editGroup: field.group ?? '',
  total, count: countText(projects.length, publications.length), deletable: total === 0,
  rows: [
    ...projects.map((row) => ({ target: recordKey('projects', row.id), title: `計畫｜${row.title_zh || row.title_en || row.id}` })),
    ...publications.map((row) => ({ target: recordKey('publications', row.id), title: `著作｜${row.title || row.id}` })),
  ],
})))

const section = computed(() => ({
  id: 'collab', title: '跨領域合作', what: '領域', empty: '還沒有跨領域合作的領域。新增計畫或著作時就可以加',
  items: items.value, grouped: true, groups: [...COLLAB_CLUSTERS, OTHER], groupOptions: COLLAB_CLUSTERS,
  nameError(item, values) {
    if (!values.zh.trim()) return { message: '請填中文名稱' }
    const taken = nameTaken(values.zh, item.key, records.value) ?? nameTaken(values.en, item.key, records.value)
    if (!taken) return null
    // 不同學群不能合併：只說明，不出現「合併」
    if (groupOf(taken) !== groupOf(openedOf(item.key))) return { message: `已經有「${nameOf(taken)}」（${groupOf(taken)}），不同學群的領域不能合併；請換一個名稱，或先把學群改成一樣再合併` }
    return { message: `已經有「${nameOf(taken)}」，要合併嗎？`, mergeWith: { key: taken.id } }
  },
  editNote(item, values) {
    const renamed = values.zh.trim() !== (item.zh ?? '') || values.en.trim() !== (item.en ?? '')
    return renamed && item.total ? `會影響 ${item.count}，網站上的標籤會一起換成新名稱` : ''
  },
  save: rename,
  mergeError: (keys) => mergeBlock(keys, records.value),
  remove: (item) => { removing.value = item },
}))

// ===== 改名稱 =====
const conflict = ref(null)   // { opened, values }：別人同時改過，讓使用者選
const openedOf = (key) => records.value.collab_fields.find((f) => f.id === key)
async function rename(item, values, force = false) {
  const opened = openedOf(item.key)
  const next = { name_zh: values.zh, name_en: values.en, group: values.group }
  // 英文空白時沿用其他表單的提醒（不擋存檔）；打開時就沒有英文、這次中文也沒改的不問（同 lib/english.js）
  const askEn = !values.en.trim() && (values.zh.trim() !== (opened.name_zh ?? '').trim() || (opened.name_en ?? '').trim())
  if (!force && askEn && !(await props.askEnglish(['英文名稱']))) return false
  const result = await props.tidy.rename({ opened, values: next, force })
  if (result.status === 'saved') return true
  if (result.status === 'conflict') { conflict.value = { item, values }; return false }
  if (result.status === 'taken') return `已經有「${nameOf(result.field)}」，要合併請勾選兩個後按「合併」`
  return props.tidy.state.message
}
const list = ref(null)
async function useMine() {
  const { item, values } = conflict.value
  conflict.value = null
  if (await rename(item, values, true)) list.value?.cancelEdit()
}
function useTheirs() {
  conflict.value = null
  list.value?.cancelEdit()
}

// ===== 刪除沒有人用的 =====
const removing = ref(null)
const removeError = ref('')
async function confirmRemove() {
  const result = await props.tidy.remove(removing.value.key)
  removeError.value = result.status === 'saved' ? '' : props.tidy.state.message
  removing.value = null
}

// ===== 合併 =====
const merging = ref(null)   // { keys, changed }
const mergeItems = computed(() => (merging.value?.keys ?? []).map((key) => items.value.find((item) => item.key === key)).filter(Boolean))
function preview(keep) {
  const fromIds = merging.value.keys.filter((key) => key !== keep)
  const steps = mergeSteps({ fromIds, toId: keep, records: records.value })
  if (steps.error) return { summary: steps.error, rows: [], drafts: [] }
  const uses = (row) => String(row.collab_fields ?? '').split(',').map((id) => id.trim()).some((id) => merging.value.keys.includes(id))
  const rows = [
    ...(records.value.projects ?? []).filter(uses).map((row) => ({ title: `計畫｜${row.title_zh || row.title_en || row.id}`, before: fieldsText(row.collab_fields) })),
    ...(records.value.publications ?? []).filter(uses).map((row) => ({ title: `著作｜${row.title || row.id}`, before: fieldsText(row.collab_fields) })),
  ]
  return { summary: `合併後共 ${countText(steps.projects, steps.publicationsCount)}`, rows, total: steps.total, drafts: draftsUsing(props.drafts, fromIds) }
}
async function confirmMerge(keep) {
  const fromIds = merging.value.keys.filter((key) => key !== keep)
  const result = await props.tidy.merge({ fromIds, toId: keep, expected: preview(keep).total })
  if (result.status === 'changed') {
    merging.value = { ...merging.value, changed: `篇數剛剛變了（有人同時在改），現在合併後共 ${countText(result.projects, result.publications)}，請看過再按一次「合併」` }
    return
  }
  if (result.status !== 'saved') {
    merging.value = { ...merging.value, changed: props.tidy.state.message }
    return
  }
  replaceInDrafts(props.drafts, fromIds, keep)
  emit('drafts')
  merging.value = null
}

const busy = computed(() => props.tidy.state.saving)
defineExpose({ cancel: () => list.value?.cancelEdit(), save: () => list.value?.save() ?? true })
</script>

<template>
  <main class="tidy" aria-label="整理跨領域合作" :aria-busy="busy">
    <fieldset class="lock" :disabled="busy">
      <div class="head">
        <h1>整理跨領域合作</h1>
        <button type="button" class="x" aria-label="關閉" @click="emit('close')">✕</button>
      </div>
      <p class="lead">看每個領域用在哪些計畫與著作；改名稱只改這個領域，用到它的計畫與著作會一起換成新名稱。重複的領域可以勾選後合併成一個。</p>
      <p v-if="removeError" class="err" role="alert">{{ removeError }}</p>
      <TidyList ref="list" :section="section" :busy="busy" @open="emit('open', $event)" @merge="merging = { keys: $event, changed: '' }" @dirty="emit('dirty', $event)" />
    </fieldset>
    <MergeDialog v-if="merging" what="領域" :items="mergeItems" :preview="preview" :changed="merging.changed" :busy="busy" @cancel="merging = null" @confirm="confirmMerge" />
    <ConfirmDialog v-if="removing" title="刪除這個領域？" :text="`「${removing.zh || removing.en}」沒有計畫或著作使用，刪除後選單裡就不會再出現。`" confirm="刪除" :busy="busy" @confirm="confirmRemove" @cancel="removing = null" />
    <ConflictDialog v-if="conflict" :conflicts="tidy.state.conflict?.conflicts ?? []" multi @mine="useMine" @theirs="useTheirs" />
  </main>
</template>

<style scoped>
.lock { display: contents; }
.tidy { flex: 1; min-width: 0; overflow-y: auto; padding: 24px clamp(16px, 4vw, 48px) 0; background: var(--deep); }
.head { display: flex; align-items: center; gap: 8px; }
.head h1 { flex: 1; font: 30px/1.25 var(--disp); }
.x { background: none; border: 0; width: 44px; height: 44px; font-size: 20px; color: var(--ink); }
.lead { margin: 6px 0 18px; color: var(--mute); max-width: 46em; }
.err { margin-bottom: 14px; padding: 8px 12px; border-left: 3px solid var(--bad); background: var(--bg); color: var(--bad); font-size: 14px; }
</style>
