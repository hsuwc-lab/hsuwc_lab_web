<script setup>
// 整理專欄的系列與標籤：一整頁，操作同「整理跨領域合作」（搜尋、篇數、展開文章、編輯名稱、勾選合併）
// 規則在 lib/columnTidy.js，存檔在 useColumnTidy.js；清單與合併視窗共用 TidyList、MergeDialog
// 不提供刪除：系列與標籤沒有文章使用時就會自己消失
import { computed, ref } from 'vue'
import TidyList from './TidyList.vue'
import MergeDialog from './MergeDialog.vue'
import ColumnTidyAdd from './ColumnTidyAdd.vue'
import ConfirmDialog from './ConfirmDialog.vue'
import { store } from '../store.js'
import { recordKey } from '../records.js'
import { seriesUsage, tagUsage, tidyNameError, mergeKeepError } from '../lib/columnTidy.js'
import { tagPairs } from '../../../shared/related.js'

const props = defineProps({
  tidy: { type: Object, required: true },          // useColumnTidy 的回傳值
})
const emit = defineEmits(['close', 'open', 'dirty'])

const columns = computed(() => store.records.columns ?? [])
const countText = (rows) => {
  const drafts = rows.filter((c) => !c.publish).length
  return `${rows.length} 篇${drafts ? `，其中 ${drafts} 篇是草稿` : ''}`
}
const toItems = (list) => list.map((item) => ({
  key: item.key, zh: item.zh, en: item.en, total: item.rows.length, count: countText(item.rows), variants: item.enVariants, rowsOf: item.rows, deletable: true,
  rows: item.rows.map((c) => ({ id: c.id, target: recordKey('columns', c.id), title: c.title_zh || c.title_en || c.id, extra: c.publish ? '' : '草稿' })),
}))

const lists = ref({})   // 兩區各自的 TidyList
// 兩區各自的編輯與新增，有一個還沒存就算（離開前先詢問）
const dirty = ref({ series: false, tag: false, addSeries: false, addTag: false })
const setDirty = (kind, value) => { dirty.value = { ...dirty.value, [kind]: value }; emit('dirty', Object.values(dirty.value).some(Boolean)) }
const adds = ref({})   // 兩區各自的 ColumnTidyAdd

function sectionOf(kind) {
  const items = toItems(kind === 'series' ? seriesUsage(columns.value) : tagUsage(columns.value))
  const what = kind === 'series' ? '系列' : '標籤'
  return {
    id: kind, title: what, what, empty: `還沒有${what}`, items,
    nameError: (item, values) => tidyNameError(kind, item, values, items),
    editNote: (item, values) => `會影響 ${countText(item.rowsOf).replace(' 篇', ' 篇文章')}${values.zh.trim() !== item.zh ? `，網站上的${what}會一起換成新名稱` : ''}`,
    save: (item, values) => rename(kind, item, values),
    remove: (item) => askRemove(kind, item),
    removeRow: (item, row) => askRemoveRow(kind, item, row),
  }
}
const series = computed(() => sectionOf('series'))
const tags = computed(() => sectionOf('tag'))

const run = (kind, from, to, expected) => (kind === 'series'
  ? props.tidy.renameSeries({ fromKeys: from, to, expected })
  : props.tidy.renameTag({ fromTags: from, to, expected }))

// 改名稱（含只統一英文）：英文空白時沿用其他表單的提醒；篇數剛剛變了就不寫，請使用者看過再按一次
async function rename(kind, item, values) {
  const result = await run(kind, [item.key], { zh: values.zh.trim(), en: values.en.trim() }, item.total)
  if (result.status === 'saved') return true
  if (result.status === 'changed') return `篇數剛剛變了（有人同時在改），現在會影響 ${result.total} 篇，請看過再按一次「儲存」`
  return props.tidy.state.message
}

// ===== 刪除、把文章移除：從文章拿掉，有文章在用時先警告、列出是哪幾篇，確認後才寫 =====
const confirming = ref(null)   // { title, text, confirm, run }
const removeError = ref('')
const titleOf = (c) => `${c.title_zh || c.title_en || c.id}${c.publish ? '' : '（草稿）'}`
function askRemove(kind, item, changed = '') {
  const what = kind === 'series' ? '系列' : '標籤'
  const drafts = props.tidy.draftsUsing(kind, [item.key])
  confirming.value = {
    title: `刪除${what}「${item.zh || item.en}」？`,
    text: [
      changed,
      `有 ${item.rowsOf.length} 篇文章正在使用這個${what}${item.rowsOf.some((c) => !c.publish) ? `（其中 ${item.rowsOf.filter((c) => !c.publish).length} 篇是草稿）` : ''}，刪除後會從這些文章拿掉：`,
      ...item.rowsOf.map(titleOf),
      drafts.length && `這台電腦還沒存的草稿也會一起拿掉：${drafts.join('、')}`,
    ].filter(Boolean).join('\n'),
    confirm: '刪除',
    run: async () => {
      const result = kind === 'series' ? await props.tidy.removeSeries({ keys: [item.key], expected: item.total }) : await props.tidy.removeTag({ tags: [item.key], expected: item.total })
      if (result.status === 'changed') {
        const now = (kind === 'series' ? series.value : tags.value).items.find((it) => it.key === item.key)
        return now ? askRemove(kind, now, `篇數剛剛變了（有人同時在改），現在是 ${result.total} 篇，請看過再按一次「刪除」`) : null
      }
      removeError.value = result.status === 'saved' ? '' : props.tidy.state.message
      return null
    },
  }
  return true   // 「篇數剛剛變了」時換成新的確認視窗，confirmRemove 才不會把它關掉
}
function askRemoveRow(kind, item, row) {
  const what = kind === 'series' ? '系列' : '標籤'
  confirming.value = {
    title: `把「${row.title}」從${what}「${item.zh || item.en}」移除？`,
    text: `只拿掉這一篇的${what}，文章的其他內容不動。`,
    confirm: '移除',
    run: async () => {
      const result = kind === 'series' ? await props.tidy.removeSeries({ keys: [item.key], ids: [row.id] }) : await props.tidy.removeTag({ tags: [item.key], ids: [row.id] })
      removeError.value = result.status === 'saved' ? '' : props.tidy.state.message
      return null
    },
  }
}
async function confirmRemove() {
  const { run } = confirming.value
  const next = await run()
  if (!next) confirming.value = null
}

// ===== 合併 =====
const merging = ref(null)   // { kind, keys, changed }
const itemsOf = (kind) => (kind === 'series' ? series.value : tags.value).items
const mergeItems = computed(() => (merging.value ? merging.value.keys.map((key) => itemsOf(merging.value.kind).find((item) => item.key === key)).filter(Boolean) : []))
const beforeOf = (kind, c) => (kind === 'series' ? (c.series_zh || c.series_en) : tagPairs(c.tags, c.tags_en).map((p) => p.zh).join('、'))
function preview(keep) {
  const { kind, keys } = merging.value
  const rows = [...new Set(mergeItems.value.flatMap((item) => item.rowsOf))]
  return {
    summary: `合併後共 ${countText(rows)}`,
    rows: rows.map((c) => ({ title: `${c.title_zh || c.title_en || c.id}${c.publish ? '' : '（草稿）'}`, before: beforeOf(kind, c) })),
    total: rows.length,
    drafts: props.tidy.draftsUsing(kind, keys.filter((key) => key !== keep)),
    blocked: mergeKeepError(mergeItems.value.find((item) => item.key === keep), mergeItems.value.filter((item) => item.key !== keep)),
  }
}
async function confirmMerge(keep) {
  const { kind, keys } = merging.value
  const kept = mergeItems.value.find((item) => item.key === keep)
  const result = await run(kind, keys, { zh: kept.zh, en: kept.en }, preview(keep).total)
  if (result.status === 'saved') { merging.value = null; return }
  merging.value = { ...merging.value, changed: result.status === 'changed' ? `篇數剛剛變了（有人同時在改），現在合併後共 ${result.total} 篇，請看過再按一次「合併」` : props.tidy.state.message }
}

const busy = computed(() => props.tidy.state.saving)
// 離開前詢問的「儲存」：兩區各自在編輯、新增的都存，全部存好才離開
async function save() {
  for (const part of [...Object.values(adds.value), ...Object.values(lists.value)]) if (part && !(await part.save())) return false
  return true
}
defineExpose({ cancel: () => { Object.values(lists.value).forEach((list) => list?.cancelEdit()); Object.values(adds.value).forEach((add) => add?.cancel()) }, save })
</script>

<template>
  <main class="tidy" aria-label="整理系列與標籤" :aria-busy="busy">
    <fieldset class="lock" :disabled="busy">
      <div class="head">
        <h1>整理系列與標籤</h1>
        <button type="button" class="x" aria-label="關閉" @click="emit('close')">✕</button>
      </div>
      <p class="lead">更改系列/標籤名稱後，使用到它的每一篇文章（含草稿）都會一併更新。</p>
      <p class="lead">刪除系列/標籤則會自動從曾使用到的文章中移除該tag；</p>
      <p class="lead">重複的系列/標籤名稱可以勾選後合併成一個；</p>
      <p class="lead">沒有文章使用的系列與標籤會自己消失。</p>
      <p class="warn" role="note">請不要再用 Google 表單重新送出舊文章，會把舊的系列與標籤寫回來</p>
      <p v-if="removeError" class="err" role="alert">{{ removeError }}</p>
      <TidyList :ref="(el) => { lists.series = el }" :section="series" :busy="busy" @open="emit('open', $event)" @merge="merging = { kind: 'series', keys: $event, changed: '' }" @dirty="setDirty('series', $event)">
        <template #top><ColumnTidyAdd :ref="(el) => { adds.series = el }" kind="series" :tidy="tidy" :busy="busy" @dirty="setDirty('addSeries', $event)" /></template>
      </TidyList>
      <TidyList :ref="(el) => { lists.tag = el }" :section="tags" :busy="busy" @open="emit('open', $event)" @merge="merging = { kind: 'tag', keys: $event, changed: '' }" @dirty="setDirty('tag', $event)">
        <template #top><ColumnTidyAdd :ref="(el) => { adds.tag = el }" kind="tag" :tidy="tidy" :busy="busy" @dirty="setDirty('addTag', $event)" /></template>
      </TidyList>
    </fieldset>
    <ConfirmDialog v-if="confirming" :key="confirming.text" :title="confirming.title" :text="confirming.text" :confirm="confirming.confirm" :busy="busy" @confirm="confirmRemove" @cancel="confirming = null" />
    <MergeDialog v-if="merging" :what="merging.kind === 'series' ? '系列' : '標籤'" :items="mergeItems" :preview="preview" :changed="merging.changed" :busy="busy" @cancel="merging = null" @confirm="confirmMerge" />
  </main>
</template>

<style scoped>
.lock { display: contents; }
.tidy { flex: 1; min-width: 0; overflow-y: auto; padding: 24px clamp(16px, 4vw, 48px) 0; background: var(--deep); }
.head { display: flex; align-items: center; gap: 8px; }
.head h1 { flex: 1; font: 30px/1.25 var(--disp); }
.x { background: none; border: 0; width: 44px; height: 44px; font-size: 20px; color: var(--ink); }
.lead { margin: 6px 0 12px; color: var(--mute); max-width: 46em; }
.err { margin-bottom: 14px; padding: 8px 12px; border-left: 3px solid var(--bad); background: var(--bg); color: var(--bad); font-size: 14px; }
.warn { margin-bottom: 20px; padding: 8px 12px; border-radius: 4px; background: var(--warn); color: var(--warnt); font-size: 14px; }
</style>
