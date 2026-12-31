<script setup>
// 專題成員：上面是已加入的人（可以上移、下移、移除），下面一個搜尋框，只能從名單選（維護者決定，不能直接打名字）
// 名單上沒有時，提示先新增成員（emit add-member，App.vue 打開新增成員並帶入姓名）
// 值是 { list: [成員 id，或舊資料直接打的姓名], pending: 搜尋框的字 }
// 未公開、找不到的成員與舊資料的姓名照樣留在清單裡並說明，要使用者自己移除（不自動拿掉）
import { computed, nextTick, ref } from 'vue'
import { store } from '../../store.js'
import { describeNames } from '../../lib/names.js'

const props = defineProps({
  field: { type: Object, required: true },
  column: { type: String, required: true },
  value: { type: Object, default: () => ({ list: [], pending: '' }) },
  error: { type: String, default: '' },
  note: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['input', 'add-member'])

const id = computed(() => `f-${props.field.target}-${props.column}`.replace(/[^\w-]/g, '_'))
const input = ref(null)
const members = computed(() => store.records.members ?? [])
const rows = computed(() => describeNames(props.value.list, members.value))
const STATE_NOTE = { hidden: '未公開，網站上不會顯示', missing: '找不到這位成員，網站上不會顯示' }

const text = computed(() => props.value.pending.trim())
// 名單上符合的成員（已加入的不列）；同名的靠 extra 分辨
const matches = computed(() => {
  const q = text.value.toLowerCase()
  if (!q) return []
  const chosen = new Set(props.value.list)
  const found = members.value.filter((m) => !chosen.has(m.id) && [m.name_zh, m.name_en].some((n) => String(n ?? '').toLowerCase().includes(q)))
  return describeNames(found.map((m) => m.id), members.value)
})

const set = (list, pending = props.value.pending) => emit('input', { list, pending })
function pick(memberId) {
  set([...props.value.list, memberId], '')
  input.value?.focus()
}
// Enter：符合的剛好一位（或剛好一位同名）就選他；中文輸入法選字時的 Enter 不算
function onEnter(event) {
  if (event.isComposing || event.keyCode === 229 || !text.value) return
  event.preventDefault()
  const same = members.value.filter((m) => !props.value.list.includes(m.id) && (m.name_zh === text.value || m.name_en === text.value))
  const only = same.length === 1 ? same[0].id : matches.value.length === 1 ? matches.value[0].token : ''
  if (only) pick(only)
}
function move(index, step) {
  const list = [...props.value.list]
  ;[list[index], list[index + step]] = [list[index + step], list[index]]
  set(list)
}
async function remove(index) {
  set(props.value.list.filter((_, i) => i !== index))
  await nextTick()
  input.value?.focus()   // 移除的按鈕不見了，焦點留在這一欄
}
</script>

<template>
  <div class="field" :class="{ 'has-error': error }" :data-field="`${field.target}.${column}`">
    <label class="field-label" :for="id">{{ field.label }}</label>

    <ol v-if="rows.length" class="names">
      <li v-for="(row, index) in rows" :key="row.token" :class="row.state">
        <span class="who">
          {{ row.name }}<span v-if="row.extra" class="extra">（{{ row.extra }}）</span>
          <span v-if="row.state === 'text'" class="tag">直接輸入（舊資料）</span>
          <span v-if="STATE_NOTE[row.state]" class="state">{{ STATE_NOTE[row.state] }}</span>
        </span>
        <span class="acts">
          <button type="button" class="btn small" :disabled="disabled || index === 0" :aria-label="`把 ${row.name} 上移`" @click="move(index, -1)">上移</button>
          <button type="button" class="btn small" :disabled="disabled || index === rows.length - 1" :aria-label="`把 ${row.name} 下移`" @click="move(index, 1)">下移</button>
          <button type="button" class="btn small" :disabled="disabled" :aria-label="`移除 ${row.name}`" @click="remove(index)">移除</button>
        </span>
      </li>
    </ol>

    <input
      :id="id" ref="input" type="text" :value="value.pending" placeholder="輸入姓名搜尋，從名單選；英文頁會顯示英文姓名"
      :disabled="disabled" :aria-invalid="error ? 'true' : undefined"
      @input="set(value.list, $event.target.value)" @keydown.enter="onEnter"
    />
    <ul v-if="text" class="options">
      <li v-for="m in matches" :key="m.token">
        <button type="button" class="link" :disabled="disabled" @click="pick(m.token)">
          {{ m.name }}<span v-if="m.extra" class="extra">（{{ m.extra }}）</span><span v-if="m.state === 'hidden'" class="state">未公開</span>
        </button>
      </li>
    </ul>
    <p v-if="text && !matches.length && field.inBatch" class="missing">
      名單上沒有「{{ text }}」。請先到研究團隊新增這位成員，這批內容會保留；這一格的字要清掉才能存檔
    </p>
    <p v-else-if="text && !matches.length" class="missing">
      名單上沒有「{{ text }}」，請先新增這位成員
      <button type="button" class="btn small" :disabled="disabled" @click="emit('add-member', text)">＋ 新增成員</button>
    </p>
    <p v-if="error" class="field-err">{{ error }}</p>
    <p v-if="note" class="hint">{{ note }}</p>
  </div>
</template>

<style scoped>
.names { margin: 6px 0 10px; }
.names li { display: flex; align-items: center; gap: 8px; min-height: 44px; border-bottom: 1px solid var(--rule); }
.who { flex: 1; min-width: 0; }
.acts { flex: none; display: flex; gap: 4px; }
.acts .btn { padding: 0 8px; white-space: nowrap; }
.extra, .tag { margin-left: 4px; font-size: 13px; color: var(--mute); }
.state { display: block; font-size: 13px; color: var(--warnt); }
.hidden .who, .missing .who { color: var(--mute); }
.options { margin-top: 4px; }
.options .link { padding: 6px 0; text-align: left; }
.options .state { display: inline; margin-left: 6px; }
.missing { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin-top: 6px; font-size: 14px; color: var(--warnt); }
</style>
