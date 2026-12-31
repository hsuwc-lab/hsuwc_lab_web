<script setup>
// 專欄的系列：表單上只有一個格子（顯示目前的系列）。點進去時下方浮出清單：第一個是「＋ 新增系列」，
// 下面依使用次數列出全部（可以捲動）；打字搜尋現有系列（lib/series.js，含草稿），
// 點一下帶入中英文；沒有相符的、或還沒打字時，清單裡有「＋ 新增系列」，在清單裡直接填中英文。
// 搜尋的字不寫進表單；打開舊文章時不改寫它原本的英文名稱（只有選了或新增了才改）
import { computed, nextTick, ref } from 'vue'
import { store } from '../../store.js'
import { seriesOptions, searchSeries } from '../../lib/series.js'
import { usePopover } from '../usePopover.js'

const props = defineProps({
  field: { type: Object, required: true },
  column: { type: String, required: true },
  values: { type: Object, required: true },   // 表單的全部值（要同時讀寫 series_zh、series_en）
  error: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
})
// input 也要宣告（雖然不用）：沒宣告時，RecordPanel 的 @input 會掛到最外層元素，
// 格子裡打字的原生事件冒上去，被當成值寫進表單（變成「[object InputEvent]」）
const emit = defineEmits(['set', 'input'])

const id = computed(() => `f-${props.field.target}-series`)
const root = ref(null)
const query = ref('')
const adding = ref(false)
// 點到這一格外面、或焦點移到外面才關（usePopover.js）；關的時候搜尋的字與新增中的都清掉
const { open, close, onEsc } = usePopover(root, () => { adding.value = false; query.value = '' })
const draft = ref({ zh: '', en: '' })
const options = computed(() => seriesOptions(store.records.columns ?? []))
const found = computed(() => searchSeries(options.value, query.value))
const current = computed(() => [props.values.series_zh, props.values.series_en].filter(Boolean).join('／'))
// 沒有相符的、或還沒打字：可以新增
const canAdd = computed(() => !query.value.trim() || !found.value.exact)

function start() {
  if (props.disabled || open.value) return
  open.value = true
  query.value = ''
  adding.value = false
}
function choose(zh, en) {
  emit('set', { series_zh: zh, series_en: en })
  close()
}
async function startAdding() {
  adding.value = true
  draft.value = { zh: query.value.trim(), en: '' }
  await nextTick()
  root.value?.querySelector('.add-zh')?.focus()
}
function confirmAdd() {
  if (!draft.value.zh.trim() || !draft.value.en.trim()) return   // 中英文都必填（維護者決定）
  choose(draft.value.zh.trim(), draft.value.en.trim())
}
</script>

<template>
  <div ref="root" class="field series" :class="{ 'has-error': error }" :data-field="`${field.target}.${column}`" @keydown.esc="onEsc">
    <label class="field-label" :for="id">{{ field.label }}</label>
    <input
      :id="id" type="text" autocomplete="off" :disabled="disabled"
      :value="open ? query : current" :placeholder="open ? '輸入關鍵字搜尋系列' : '不屬於任何系列'"
      :aria-expanded="open" :aria-controls="`${id}-pop`"
      @focus="start" @input="query = $event.target.value; adding = false"
    />
    <div v-if="open" :id="`${id}-pop`" class="pop">
      <template v-if="!adding">
        <!-- 「新增」放第一個方便點；下面依使用次數多到少列出全部，清單可以捲動看完 -->
        <button v-if="canAdd" type="button" class="item add" @click="startAdding">＋ 新增系列{{ query.trim() ? `「${query.trim()}」` : '' }}</button>
        <button v-for="o in found.matches" :key="o.zh" type="button" class="item" @click="choose(o.zh, o.en)">{{ o.zh }}{{ o.en ? `／${o.en}` : '' }}</button>
        <button v-if="current" type="button" class="item none" @click="choose('', '')">不屬於任何系列</button>
      </template>
      <form v-else class="add-form" @submit.prevent="confirmAdd">
        <input v-model="draft.zh" class="add-zh" type="text" placeholder="系列名稱（中文，必填）" aria-label="系列名稱（中文）" />
        <input v-model="draft.en" type="text" lang="en" placeholder="Series name (English, required)" aria-label="系列名稱（English）" />
        <div class="add-actions">
          <button type="button" class="btn small" @click="adding = false">取消</button>
          <button type="submit" class="btn small main" :disabled="!draft.zh.trim() || !draft.en.trim()">加入</button>
        </div>
      </form>
    </div>
    <p v-if="error" class="field-err">{{ error }}</p>
  </div>
</template>

<style scoped>
.series { position: relative; }
/* 浮在格子下方、蓋在表單上，不把表單撐高 */
.pop {
  position: absolute; left: 0; right: 0; z-index: 5; margin-top: 4px; max-height: 260px; overflow-y: auto;
  /* 淺藍底＋上緣藍線：和表單的白色格子分得開，一看就知道是浮出來的選單 */
  border: 1px solid var(--rule); border-top: 3px solid var(--blue); border-radius: 0 0 4px 4px; background: var(--bsoft); box-shadow: 0 4px 16px #0002;
}
.item { display: block; width: 100%; min-height: 40px; padding: 8px 12px; border: 0; background: none; text-align: left; color: var(--ink); }
.item:hover, .item:focus-visible { background: var(--bg); }
.item.add { color: var(--blue); font-weight: 600; border-bottom: 1px solid var(--rule); }
.item.none { color: var(--mute); border-top: 1px solid var(--rule); }
.add-form { display: grid; gap: 8px; padding: 10px 12px; }
.add-actions { display: flex; justify-content: flex-end; gap: 8px; }
</style>
