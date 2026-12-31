<script setup>
// 整理系列與標籤：新增一個系列或標籤。系列與標籤沒有自己的分頁，新增時一起勾要套用的文章，存進那幾篇
// 系列：勾到的文章換成新系列（原本有別的系列的先確認）；標籤：加在原本標籤的後面
// 按鈕和「整理跨領域合作」的「＋ 新增領域」相同：按了變「－ 收合…」，收合時填到一半的留著，「取消」才清掉
import { computed, nextTick, ref, watch } from 'vue'
import ConfirmDialog from './ConfirmDialog.vue'
import { store } from '../store.js'
import { replacedSeries } from '../lib/columnTidy.js'
import { tagNameError } from '../lib/names.js'

const props = defineProps({
  kind: { type: String, required: true },          // 'series' | 'tag'
  tidy: { type: Object, required: true },          // useColumnTidy 的回傳值
  askEnglish: { type: Function, required: true },
  busy: { type: Boolean, default: false },
})
const emit = defineEmits(['dirty'])

const what = computed(() => (props.kind === 'series' ? '系列' : '標籤'))
const uid = computed(() => `tidy-add-${props.kind}`)
// 文章新到舊
const columns = computed(() => [...(store.records.columns ?? [])].sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? ''))))
const seriesOf = (c) => c.series_zh || c.series_en

const adding = ref(null)   // { zh, en, ids }
const open = ref(false)
const error = ref('')
const dirty = computed(() => Boolean(adding.value && (adding.value.zh.trim() || adding.value.en.trim() || adding.value.ids.length)))
watch(dirty, (value) => emit('dirty', value))

async function start() {
  adding.value ??= { zh: '', en: '', ids: [] }
  open.value = true
  await nextTick()
  document.getElementById(`${uid.value}-zh`)?.focus()
}
const collapse = () => { open.value = false }
function cancel() {
  adding.value = null
  open.value = false
  error.value = ''
  nextTick(() => document.getElementById(`${uid.value}-btn`)?.focus())
}

// 系列換掉原本的系列前先確認
const confirming = ref(null)   // [{ title, series }]
// 回傳是否存好（離開前詢問的「儲存」也用它）
async function submit(confirmed = false) {
  if (!adding.value) return true
  open.value = true
  const { zh, en, ids } = adding.value
  if (!zh.trim()) { error.value = '請填中文名稱'; return false }
  if (props.kind === 'tag' && tagNameError({ zh, en })) { error.value = tagNameError({ zh, en }); return false }
  if (!ids.length) { error.value = '請至少勾一篇文章'; return false }
  if (props.kind === 'series' && !confirmed) {
    const replaced = replacedSeries(store.records.columns ?? [], ids).filter((row) => row.series !== zh.trim())
    if (replaced.length) { confirming.value = replaced; return false }
  }
  if (!en.trim() && !(await props.askEnglish(['英文名稱']))) return false
  const to = { zh: zh.trim(), en: en.trim() }
  const result = props.kind === 'series' ? await props.tidy.addSeries({ ids, to }) : await props.tidy.addTag({ ids, to })
  if (result.status === 'saved') { adding.value = null; open.value = false; error.value = ''; return true }
  error.value = result.status === 'taken'
    ? `已經有「${result.field.zh || result.field.en}」；要加到文章，請打開那篇文章選這個${what.value}`
    : props.tidy.state.message
  return false
}
async function confirmReplace() {
  confirming.value = null
  await submit(true)
}
defineExpose({ save: submit, cancel: () => { adding.value = null; open.value = false } })
</script>

<template>
  <div class="tidy-add">
    <button :id="`${uid}-btn`" type="button" class="btn add-btn" :aria-expanded="open" :aria-controls="uid" @click="open ? collapse() : start()">{{ open ? `－ 收合${what}` : `＋ 新增${what}` }}</button>
    <form v-if="adding" v-show="open" :id="uid" class="add" @submit.prevent="submit()" @keydown.esc.stop="cancel">
      <h3>新增{{ what }}</h3>
      <div class="add-fields">
        <label><span>中文名稱 <span class="req">必填</span></span><input :id="`${uid}-zh`" v-model="adding.zh" type="text" autocomplete="off" /></label>
        <label><span>英文名稱</span><input v-model="adding.en" type="text" lang="en" autocomplete="off" /></label>
      </div>
      <fieldset class="pick">
        <legend>套用到哪幾篇文章 <span class="req">至少一篇</span></legend>
        <p class="hint">{{ kind === 'series' ? '一篇文章只能有一個系列，原本有別的系列的會換成這個（存檔前會再確認）' : '加在文章原本的標籤後面' }}</p>
        <ul>
          <li v-for="c in columns" :key="c.id">
            <label>
              <input v-model="adding.ids" type="checkbox" :value="c.id" />
              <span>{{ c.title_zh || c.title_en || c.id }}</span>
              <span v-if="!c.publish" class="extra">草稿</span>
              <span v-if="kind === 'series' && seriesOf(c)" class="extra">目前：{{ seriesOf(c) }}</span>
            </label>
          </li>
        </ul>
      </fieldset>
      <p v-if="error" class="err" role="alert">{{ error }}</p>
      <div class="add-actions">
        <button type="button" class="btn" :disabled="busy" @click="cancel">取消</button>
        <button type="submit" class="btn main" :disabled="busy">{{ busy ? '儲存中…' : '新增' }}</button>
      </div>
    </form>
    <ConfirmDialog
      v-if="confirming" :title="`換成新的系列「${adding?.zh.trim()}」？`" :danger="false" confirm="換成新的系列" :busy="busy"
      :text="`這幾篇原本有系列，會換成「${adding?.zh.trim()}」：\n${confirming.map((row) => `${row.title}（原本：${row.series}）`).join('\n')}`"
      @confirm="confirmReplace" @cancel="confirming = null"
    />
  </div>
</template>

<style scoped>
.add-btn { margin-bottom: 16px; }
.add { margin-bottom: 16px; padding: 16px 18px; border-left: 3px solid var(--blue); background: var(--bsoft); }
h3 { font: 18px var(--disp); margin-bottom: 10px; }
.add-fields { display: flex; flex-wrap: wrap; gap: 10px 16px; }
.add-fields label { flex: 1 1 180px; display: flex; flex-direction: column; gap: 4px; font-size: 14px; }
.add-fields input { min-height: 44px; padding: 8px 11px; border: 1px solid var(--rule); border-radius: 4px; background: var(--bg); color: var(--ink); }
.req { color: var(--bad); font-size: 12px; }
.pick { margin: 14px 0 0; padding: 0; border: 0; }
legend { font-size: 14px; font-weight: 600; }
.hint { margin: 4px 0 6px; font-size: 14px; color: var(--mute); }
.pick ul { max-height: 240px; overflow-y: auto; padding: 4px 10px; border: 1px solid var(--rule); border-radius: 4px; background: var(--bg); }
.pick label { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; min-height: 40px; font-size: 14px; }
.pick input { width: 20px; height: 20px; }
.extra { font-size: 13px; color: var(--mute); }
.err { margin-top: 8px; font-size: 14px; color: var(--bad); }
.add-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 10px; }
</style>
