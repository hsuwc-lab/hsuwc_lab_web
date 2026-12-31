<script setup>
// 整理跨領域合作：一整頁（位置與版面同新增多筆），依學群列出全部領域，可以改名稱、合併、刪除沒有人用的
// 規則在 lib/collabTidy.js，存檔在 useCollabTidy.js；清單與合併視窗和「整理系列與標籤」共用（TidyList、MergeDialog）
import { computed, nextTick, ref, watch } from 'vue'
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
const detailText = (projects, publications) => `計畫 ${projects}、著作 ${publications}`
const fieldsText = (text) => String(text ?? '').split(',').map((id) => id.trim()).filter(Boolean)
  .map((id) => nameOf(records.value.collab_fields?.find((f) => f.id === id)) || id).join('、')

const items = computed(() => collabUsage(records.value).map(({ field, projects, publications, total }) => ({
  key: field.id, zh: field.name_zh, en: field.name_en, group: COLLAB_CLUSTERS.includes(field.group) ? field.group : OTHER, editGroup: field.group ?? '',
  total, count: `${total} 篇`, detail: detailText(projects.length, publications.length), full: countText(projects.length, publications.length), deletable: total === 0,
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
    return renamed && item.total ? `會影響 ${item.full}，網站上的標籤會一起換成新名稱` : ''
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

// ===== 新增領域 =====
const adding = ref(null)   // { name_zh, name_en, group }
const addOpen = ref(false)   // 表單打開著（收合時 adding 還在）
const addError = ref('')
const addDirty = computed(() => Boolean(adding.value && Object.values(adding.value).some((v) => v.trim())))
const listDirty = ref(false)
const setListDirty = (value) => { listDirty.value = value; emit('dirty', value || addDirty.value) }
watch(addDirty, (value) => emit('dirty', value || listDirty.value))
async function startAdd() {
  if (!adding.value) {
    adding.value = { name_zh: '', name_en: '', group: '' }
    addError.value = ''
  }
  addOpen.value = true
  await nextTick()
  document.getElementById('tidy-add-zh')?.focus()
}
function collapseAdd() {
  addOpen.value = false
}
function cancelAdd() {
  adding.value = null
  addOpen.value = false
  addError.value = ''
  nextTick(() => document.getElementById('tidy-add-btn')?.focus())
}
// 回傳是否存好（離開前詢問的「儲存」也用它）
async function submitAdd() {
  if (!adding.value) return true
  addOpen.value = true   // 收合著時（離開前詢問的「儲存」）打開，存不進去才看得到原因
  if (!adding.value.name_zh.trim()) { addError.value = '請填中文名稱'; return false }
  if (!adding.value.name_en.trim() && !(await props.askEnglish(['英文名稱']))) return false
  const result = await props.tidy.add(adding.value)
  if (result.status === 'saved') { adding.value = null; addOpen.value = false; addError.value = ''; return true }
  addError.value = result.status === 'taken' ? `已經有「${nameOf(result.field)}」，不用再新增` : props.tidy.state.message
  return false
}

const busy = computed(() => props.tidy.state.saving)
defineExpose({
  cancel: () => { list.value?.cancelEdit(); adding.value = null; addOpen.value = false },
  save: async () => (await submitAdd()) && ((await list.value?.save()) ?? true),
})
</script>

<template>
  <main class="tidy" aria-label="整理跨領域合作" :aria-busy="busy">
    <fieldset class="lock" :disabled="busy">
      <div class="head">
        <h1>整理跨領域合作</h1>
        <button type="button" class="x" aria-label="關閉" @click="emit('close')">✕</button>
      </div>
      <p class="lead">此處提供編輯跨領域合作的領域內容。</p>
      <p class="lead">你可以將舊領域換成新的名稱，也可以合併相同學群中的多個領域，有使用到的計畫與著作會一起更新</p>
      <p v-if="removeError" class="err" role="alert">{{ removeError }}</p>
      <!-- 直接新增領域：新增後沒有計畫或著作用到前，前台左欄不會出現（左欄只列至少有一筆的） -->
      <!-- 按了變成「－ 收合領域」，再按收回來；收合只是藏起來，填到一半的留著（「取消」才清掉），沒存的內容不會默默不見 -->
      <button id="tidy-add-btn" type="button" class="btn add-btn" :aria-expanded="addOpen" aria-controls="tidy-add" @click="addOpen ? collapseAdd() : startAdd()">{{ addOpen ? '－ 收合領域' : '＋ 新增領域' }}</button>
      <form v-if="adding" v-show="addOpen" id="tidy-add" class="add" @submit.prevent="submitAdd" @keydown.esc.stop="cancelAdd">
        <h2>新增領域</h2>
        <div class="add-fields">
          <label><span>中文名稱 <span class="req">必填</span></span><input id="tidy-add-zh" v-model="adding.name_zh" type="text" autocomplete="off" /></label>
          <label>英文名稱<input v-model="adding.name_en" type="text" lang="en" autocomplete="off" /></label>
          <label>學群
            <select v-model="adding.group">
              <option value="">（不屬於任何學群）</option>
              <option v-for="name in COLLAB_CLUSTERS" :key="name" :value="name">{{ name }}</option>
            </select>
          </label>
        </div>
        <p class="hint">新增後要在計畫或著作裡選了這個領域，研究成果頁的左欄才會出現它</p>
        <p v-if="addError" class="err" role="alert">{{ addError }}</p>
        <div class="add-actions">
          <button type="button" class="btn" :disabled="busy" @click="cancelAdd">取消</button>
          <button type="submit" class="btn main" :disabled="busy">{{ busy ? '儲存中…' : '新增' }}</button>
        </div>
      </form>
      <TidyList ref="list" :section="section" :busy="busy" @open="emit('open', $event)" @merge="merging = { keys: $event, changed: '' }" @dirty="setListDirty" />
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
.add-btn { margin-bottom: 16px; }
.add { margin-bottom: 24px; padding: 16px 18px; border-left: 3px solid var(--blue); background: var(--bsoft); }
.add h2 { font: 18px var(--disp); margin-bottom: 10px; }
.add-fields { display: flex; flex-wrap: wrap; gap: 10px 16px; }
.add-fields label { flex: 1 1 180px; display: flex; flex-direction: column; gap: 4px; font-size: 14px; }
.add-fields input, .add-fields select { min-height: 44px; padding: 8px 11px; border: 1px solid var(--rule); border-radius: 4px; background: var(--bg); color: var(--ink); }
.req { color: var(--bad); font-size: 12px; }
.hint { margin-top: 8px; font-size: 14px; color: var(--mute); }
.add .err { margin: 8px 0 0; }
.add-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 10px; }
.err { margin-bottom: 14px; padding: 8px 12px; border-left: 3px solid var(--bad); background: var(--bg); color: var(--bad); font-size: 14px; }
</style>
