<script setup>
// 跨領域合作：先選學群，再選這個學群已有的領域名稱，或「＋ 新增領域名稱」；可以加好幾個，選好的列在上面
// 值是陣列：已有的是 id，新增的是 { name_zh, name_en, group }（存檔時才寫進 collab_fields 分頁，見 lib/collab.js）
import { computed, nextTick, ref } from 'vue'
import { store } from '../../store.js'
import { collabGroups, sameField, similarFields } from '../../lib/collab.js'

const props = defineProps({
  field: { type: Object, required: true },
  column: { type: String, required: true },
  value: { type: Array, default: () => [] },
  error: { type: String, default: '' },
  note: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['input'])

const groups = computed(() => collabGroups(store.records.collab_fields))
const group = ref('')
const adding = ref(false)
const nameZh = ref('')
const nameEn = ref('')
const addError = ref('')
const added = ref('')   // 剛加入的名稱：在按鈕旁邊說一聲，不用捲回上方的清單確認
const zhInput = ref(null)

const nameOf = (item) => {
  if (typeof item !== 'string') return `${item.name_zh}（新增）`
  const found = (store.records.collab_fields ?? []).find((f) => f.id === item)
  return found ? found.name_zh || found.name_en : '（找不到這個領域）'
}
const fields = computed(() => store.records.collab_fields ?? [])
const groupName = (field) => field.group || '其他'
// 打名稱時列出相近的既有領域（不分學群），點一下直接帶入，避免同一個領域新增兩次
const similar = computed(() => {
  const found = [...similarFields(nameZh.value, fields.value), ...similarFields(nameEn.value, fields.value)]
  return [...new Set(found)]
})
const choices = computed(() => groups.value.find((g) => g.group === group.value)?.fields.filter((f) => !props.value.includes(f.id)) ?? [])

function pickGroup(name) {
  group.value = name
  adding.value = false
  added.value = ''
}
function add(item) {
  emit('input', [...props.value, item])
  added.value = `已加入「${nameOf(item).replace(/（新增）$/, '')}」`
}
// 從相近的清單直接帶入既有的領域
function useExisting(field) {
  if (!props.value.includes(field.id)) add(field.id)
  nameZh.value = ''
  nameEn.value = ''
  nextTick(() => zhInput.value?.focus())
}
const remove = (index) => emit('input', props.value.filter((_, i) => i !== index))
function addNew() {
  if (!nameZh.value.trim()) {
    addError.value = '請填中文名稱'
    return
  }
  if (!nameEn.value.trim()) {
    addError.value = '請填英文名稱'   // 英文必填（維護者決定）
    return
  }
  // 名稱和既有的領域相同：直接帶入原本的，不新增
  const same = sameField(nameZh.value, fields.value) ?? (nameEn.value.trim() ? sameField(nameEn.value, fields.value) : undefined)
  const pending = props.value.filter((item) => typeof item !== 'string')
  if (same || sameField(nameZh.value, pending)) {
    if (same && !props.value.includes(same.id)) add(same.id)
    added.value = same ? `已有這個領域，直接帶入「${same.name_zh || same.name_en}」` : `「${nameZh.value.trim()}」已經加入過了`
    nameZh.value = ''
    nameEn.value = ''
    addError.value = ''
    nextTick(() => zhInput.value?.focus())
    return
  }
  // 「其他」不是學群：存成空白，前台歸到「其他」
  add({ name_zh: nameZh.value.trim(), name_en: nameEn.value.trim(), group: group.value === '其他' ? '' : group.value })
  // 可能一次要新增好幾個：欄位留著、清空，游標回到中文名稱
  nameZh.value = ''
  nameEn.value = ''
  addError.value = ''
  nextTick(() => zhInput.value?.focus())
}
// 完成：框裡還有字就順便加入，不會打了字卻沒加到
function finish() {
  if (nameZh.value.trim()) addNew()
  adding.value = false
}
function openNew() {
  adding.value = true
  added.value = ''
  nextTick(() => zhInput.value?.focus())
}
</script>

<template>
  <div class="field" :class="{ 'has-error': error }" :data-field="`${field.target}.${column}`">
    <p :id="`l-${field.target}-${column}`" class="field-label">{{ field.label }}</p>
    <ul v-if="value.length" class="chosen">
      <li v-for="(item, index) in value" :key="typeof item === 'string' ? item : `new-${index}`">
        <span>{{ nameOf(item) }}</span>
        <button type="button" class="link" :disabled="disabled" :aria-label="`移除${nameOf(item)}`" @click="remove(index)">移除</button>
      </li>
    </ul>

    <div class="groups" role="group" :aria-labelledby="`l-${field.target}-${column}`">
      <button
        v-for="g in groups"
        :key="g.group"
        type="button"
        class="btn small"
        :class="{ on: group === g.group }"
        :aria-pressed="group === g.group"
        :disabled="disabled"
        @click="pickGroup(g.group)"
      >{{ g.group }}</button>
    </div>
    <p v-if="!group" class="hint">先選合作對象的學群</p>

    <div v-else class="step">
      <button v-for="f in choices" :key="f.id" type="button" class="btn small" :disabled="disabled" @click="add(f.id)">＋ {{ f.name }}</button>
      <button v-if="!adding" type="button" class="btn small add-new" :disabled="disabled" @click="openNew">＋ 新增領域名稱</button>
      <div v-else class="new">
        <label :for="`n-zh-${field.target}-${column}`">中文名稱<span class="req">必填</span></label>
        <input :id="`n-zh-${field.target}-${column}`" ref="zhInput" v-model="nameZh" type="text" lang="zh-Hant" @keydown.enter.prevent="addNew" />
        <label :for="`n-en-${field.target}-${column}`">英文名稱<span class="req">必填</span></label>
        <input :id="`n-en-${field.target}-${column}`" v-model="nameEn" type="text" lang="en" @keydown.enter.prevent="addNew" />
        <p v-if="addError" class="field-err">{{ addError }}</p>
        <div v-if="similar.length" class="similar">
          <p class="hint">已經有相近的領域，是同一個的話請直接點選：</p>
          <button
            v-for="field in similar"
            :key="field.id"
            type="button"
            class="btn small white"
            :disabled="value.includes(field.id)"
            @click="useExisting(field)"
          >{{ field.name_zh || field.name_en }}（{{ groupName(field) }}）{{ value.includes(field.id) ? '・已選' : '' }}</button>
        </div>
        <p class="hint">按「加入」後才會放進上方的清單；可以接著加好幾個，按「儲存」時一起寫進試算表</p>
        <div class="new-actions">
          <button type="button" class="btn small" @click="finish">完成</button>
          <button type="button" class="btn small main" @click="addNew">加入</button>
        </div>
      </div>
      <p v-if="added" class="added" role="status">{{ added }}</p>
    </div>
    <!-- 存檔時的錯誤（例如「有一個跨領域合作已經被合併或刪除，請重新選」），樣式同其他欄位；單筆與新增多筆共用這個元件 -->
    <p v-if="error" class="field-err">{{ error }}</p>
    <p v-if="note" class="hint">{{ note }}</p>
  </div>
</template>

<style scoped>
.chosen { margin-bottom: 10px; }
.chosen li { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 4px 10px; border: 1px solid var(--rule); border-radius: 4px; margin-bottom: 6px; }
.chosen .link { padding: 6px 0; }
.groups, .step { display: flex; flex-wrap: wrap; gap: 8px; }
.groups .on { background: var(--navy); border-color: var(--navy); color: var(--on); }
.step { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--rule); }
.new { width: 100%; }
.new label { display: block; margin: 8px 0 4px; font-size: 14px; font-weight: 600; }
.new .req { margin-left: 8px; font-size: 13px; color: var(--bad); }
.new-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 10px; }
.added { width: 100%; font-size: 14px; color: var(--blue); }
.white { background: var(--bg); }
.white:hover:not([disabled]) { background: var(--bsoft); }
/* 新增名稱和既有領域的按鈕分開：藍色虛線框，一眼看得出是「新增一個」 */
.add-new { border-style: dashed; border-color: var(--blue); color: var(--blue); }
.similar { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; padding: 10px; border-radius: 4px; background: var(--warn); }
.similar .hint { width: 100%; margin: 0; color: var(--warnt); }
</style>
