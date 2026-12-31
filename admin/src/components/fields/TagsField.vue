<script setup>
// 專欄標籤：表單上是已加入的標籤＋一個格子。點進去時下方浮出清單：第一個是「＋ 新增標籤」，下面依使用次數列出全部（可以捲動）；
// 打字搜尋現有文章用過的標籤，點一下加入；
// 沒有相符的、或還沒打字時，清單裡有「＋ 新增標籤」，在清單裡直接填中英文（lib/names.js 的 addTags，不分大小寫視為同一個）。
// 清單每一項是 { zh, en }，寫進試算表的 tags 與 tags_en（依位置配對）。
// 值是 { list, pending }：pending 是格子裡打了還沒加入的字，存檔時擋下（同專題成員）
import { computed, nextTick, ref } from 'vue'
import { store } from '../../store.js'
import { addTags, tagNameError } from '../../lib/names.js'
import { tagOptions } from '../../lib/series.js'
import { usePopover } from '../usePopover.js'

const props = defineProps({
  field: { type: Object, required: true },
  column: { type: String, required: true },
  value: { type: Object, default: () => ({ list: [], pending: '' }) },
  error: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['input'])

const id = computed(() => `f-${props.field.target}-${props.column}`)
const root = ref(null)
const input = ref(null)
const adding = ref(false)
// 點到這一格外面、或焦點移到外面才關（usePopover.js）
const { open, onEsc } = usePopover(root, () => { adding.value = false })
const draft = ref({ zh: '', en: '' })
// 在清單裡新增時名稱有逗號（或中文有頓號）：擋下並說明
const draftError = computed(() => tagNameError(draft.value))
const lower = (t) => String(t ?? '').toLowerCase()
const label = (tag) => (tag.en && tag.en !== tag.zh ? `${tag.zh}／${tag.en}` : tag.zh)
// 現有文章用過的標籤，依使用次數多到少
const existing = computed(() => tagOptions(store.records.columns ?? []))
const text = computed(() => props.value.pending.trim())
const matches = computed(() => existing.value.filter((t) => !props.value.list.some((x) => lower(x.zh) === lower(t.zh)) && (!text.value || lower(t.zh).includes(lower(text.value)) || lower(t.en).includes(lower(text.value)))))
// 沒有相符的（不分大小寫完全相同）、或還沒打字：可以新增
const canAdd = computed(() => !text.value || ![...existing.value, ...props.value.list].some((t) => lower(t.zh) === lower(text.value) || lower(t.en) === lower(text.value)))

const add = (tagText) => {
  emit('input', addTags(props.value, tagText, existing.value))
  adding.value = false
  input.value?.focus()
}
async function startAdding() {
  adding.value = true
  draft.value = { zh: text.value, en: '' }
  await nextTick()
  root.value?.querySelector('.add-name')?.focus()
}
function onEnter(event) {
  if (event.isComposing || event.keyCode === 229 || !text.value) return
  event.preventDefault()
  add(props.value.pending)
}
async function remove(index) {
  emit('input', { ...props.value, list: props.value.list.filter((_, i) => i !== index) })
  await nextTick()
  input.value?.focus()
}
</script>

<template>
  <div ref="root" class="field tags-field" :class="{ 'has-error': error }" :data-field="`${field.target}.${column}`" @keydown.esc="onEsc">
    <label class="field-label" :for="id">{{ field.label }}</label>
    <ul v-if="value.list.length" class="tags">
      <li v-for="(tag, index) in value.list" :key="tag.zh">
        {{ label(tag) }}<button type="button" class="x" :disabled="disabled" :aria-label="`移除標籤 ${tag.zh}`" @click="remove(index)">×</button>
      </li>
    </ul>
    <input
      :id="id" ref="input" type="text" autocomplete="off" :value="value.pending" placeholder="輸入關鍵字搜尋標籤" :disabled="disabled"
      :aria-expanded="open" :aria-controls="`${id}-pop`"
      @focus="open = true" @input="emit('input', { ...value, pending: $event.target.value }); adding = false" @keydown.enter="onEnter"
    />
    <div v-if="open" :id="`${id}-pop`" class="pop">
      <template v-if="!adding">
        <!-- 「新增」放第一個方便點；下面依使用次數多到少列出全部，清單可以捲動看完 -->
        <button v-if="canAdd" type="button" class="item add" @click="startAdding">＋ 新增標籤{{ text ? `「${text}」` : '' }}</button>
        <button v-for="tag in matches" :key="tag.zh" type="button" class="item" @click="add(tag)">{{ label(tag) }}</button>
      </template>
      <form v-else class="add-form" @submit.prevent="draft.zh.trim() && draft.en.trim() && !draftError && add({ ...draft })">
        <input v-model="draft.zh" class="add-name" type="text" placeholder="標籤名稱（中文，必填）" aria-label="標籤名稱（中文）" />
        <input v-model="draft.en" type="text" lang="en" placeholder="Tag (English, required)" aria-label="標籤名稱（English）" />
        <div class="add-actions">
          <button type="button" class="btn small" @click="adding = false">取消</button>
          <button type="submit" class="btn small main" :disabled="!draft.zh.trim() || !draft.en.trim() || Boolean(draftError)">加入</button>
        </div>
        <p v-if="draftError" class="field-err" role="alert">{{ draftError }}</p>
      </form>
    </div>
    <p v-if="error" class="field-err">{{ error }}</p>
  </div>
</template>

<style scoped>
.tags-field { position: relative; }
.tags { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 8px; }
.tags li { display: flex; align-items: center; gap: 2px; padding: 2px 4px 2px 10px; border: 1px solid var(--rule); border-radius: 4px; font-size: 14px; }
.x { min-width: 32px; min-height: 32px; border: 0; background: none; color: var(--mute); }
/* 浮在格子下方、蓋在表單上，不把表單撐高 */
.pop {
  position: absolute; left: 0; right: 0; z-index: 5; margin-top: 4px; max-height: 260px; overflow-y: auto;
  /* 淺藍底＋上緣藍線：和表單的白色格子分得開，一看就知道是浮出來的選單 */
  border: 1px solid var(--rule); border-top: 3px solid var(--blue); border-radius: 0 0 4px 4px; background: var(--bsoft); box-shadow: 0 4px 16px #0002;
}
.item { display: block; width: 100%; min-height: 40px; padding: 8px 12px; border: 0; background: none; text-align: left; color: var(--ink); }
.item:hover, .item:focus-visible { background: var(--bg); }
.item.add { color: var(--blue); font-weight: 600; border-bottom: 1px solid var(--rule); }
.add-form { display: grid; gap: 8px; padding: 10px 12px; }
.add-actions { display: flex; justify-content: flex-end; gap: 8px; }
</style>
