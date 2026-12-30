<script setup>
// 參與成員：搜尋姓名、勾選；值是成員 id 的陣列
// 同名的（同一個人碩士、博士各一筆）後面註明身分與入學年
import { computed, ref } from 'vue'
import zh from '../../../../src/locales/zh.json'
import { store } from '../../store.js'

const props = defineProps({
  field: { type: Object, required: true },
  column: { type: String, required: true },
  value: { type: Array, default: () => [] },
  error: { type: String, default: '' },
  note: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['input'])

const query = ref('')
const people = computed(() => {
  const members = store.records.members ?? []
  const count = (name) => members.filter((m) => m.name_zh === name).length
  return members.map((m) => ({
    id: m.id,
    name: [m.name_zh, m.name_en].filter(Boolean).join(' '),
    extra: count(m.name_zh) > 1 ? `${zh.degrees[m.degree] ?? ''}・${m.entry_year ?? ''} 入學` : '',
  }))
})
// 已勾的一律列在上面；沒勾的照搜尋篩選
const rows = computed(() => {
  const q = query.value.trim().toLowerCase()
  const chosen = people.value.filter((p) => props.value.includes(p.id))
  const others = people.value.filter((p) => !props.value.includes(p.id) && (!q || p.name.toLowerCase().includes(q)))
  return [...chosen, ...(q ? others : [])]
})
function toggle(id, on) {
  emit('input', on ? [...props.value, id] : props.value.filter((v) => v !== id))
}
</script>

<template>
  <div class="field" :class="{ 'has-error': error }" :data-field="`${field.target}.${column}`">
    <label class="field-label" :for="`f-${field.target}-${column}`">{{ field.label }}</label>
    <input :id="`f-${field.target}-${column}`" v-model="query" type="search" placeholder="搜尋姓名，例如 王" :disabled="disabled" />
    <ul class="people">
      <li v-for="person in rows" :key="person.id">
        <label>
          <input type="checkbox" :checked="value.includes(person.id)" :disabled="disabled" @change="toggle(person.id, $event.target.checked)" />
          <span>{{ person.name }}<span v-if="person.extra" class="extra">（{{ person.extra }}）</span></span>
        </label>
      </li>
    </ul>
    <p v-if="!rows.length && query.trim()" class="hint">找不到「{{ query.trim() }}」；新成員請先到研究團隊新增</p>
    <p v-if="error" class="field-err">{{ error }}</p>
    <p v-if="note" class="hint">{{ note }}</p>
  </div>
</template>

<style scoped>
.people { margin-top: 6px; }
.people label { display: flex; align-items: center; gap: 10px; min-height: 40px; }
.people input { width: 20px; height: 20px; min-height: 0; }
.extra { color: var(--mute); font-size: 14px; }
</style>
