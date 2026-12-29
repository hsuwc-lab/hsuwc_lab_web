<script setup>
// 首頁「成就與榮譽」要顯示哪些數字、什麼順序：四個核取方塊，勾選的可以上移、下移
// 值是半形逗號分隔的代碼（'pubs,projects'），只寫 home_stats 的中文那一欄
// 旁邊的數字用試算表現在的內容、和前台同一套算法（shared/stats.js）計算
import { computed, nextTick, ref } from 'vue'
import zh from '../../../../src/locales/zh.json'
import { STAT_KEYS, countStat } from '../../../../shared/stats.js'
import { store } from '../../store.js'

const props = defineProps({
  field: { type: Object, required: true },
  column: { type: String, required: true },
  value: { type: String, default: '' },
  error: { type: String, default: '' },
  note: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['input'])

const chosen = computed(() => props.value.split(',').filter(Boolean))
// 勾選的照順序排在前面，沒勾的排在後面
const rows = computed(() => [...chosen.value, ...STAT_KEYS.filter((key) => !chosen.value.includes(key))])
const count = (key) => countStat(key, store.records)
const label = (key) => `${count(key)} ${zh.home.stats[key]}`

function toggle(key, on) {
  emit('input', (on ? [...chosen.value, key] : chosen.value.filter((k) => k !== key)).join(','))
}

// 移動後焦點跟著那一項
const box = ref(null)
async function move(key, step) {
  const list = [...chosen.value]
  const index = list.indexOf(key)
  list.splice(index, 1)
  list.splice(index + step, 0, key)
  emit('input', list.join(','))
  await nextTick()
  const row = box.value?.querySelector(`[data-stat="${key}"]`)
  const wanted = row?.querySelector(step < 0 ? '.up' : '.down')
  ;(wanted && !wanted.disabled ? wanted : row?.querySelector(step < 0 ? '.down' : '.up'))?.focus()
}
</script>

<template>
  <div class="field" :data-field="`${field.target}.${column}`">
    <p class="field-label">{{ field.label }}</p>
    <ul ref="box" class="stats">
      <li v-for="key in rows" :key="key" class="stat" :data-stat="key">
        <label class="stat-check">
          <input type="checkbox" :checked="chosen.includes(key)" :disabled="disabled" @change="toggle(key, $event.target.checked)" />
          <span>
            {{ label(key) }}
            <small v-if="count(key) === 0" class="zero">目前是 0，不會顯示</small>
          </span>
        </label>
        <template v-if="chosen.includes(key)">
          <button type="button" class="btn small up" :disabled="chosen.indexOf(key) === 0" :aria-label="`把「${label(key)}」上移`" @click="move(key, -1)">上移</button>
          <button type="button" class="btn small down" :disabled="chosen.indexOf(key) === chosen.length - 1" :aria-label="`把「${label(key)}」下移`" @click="move(key, 1)">下移</button>
        </template>
      </li>
    </ul>
    <p v-if="!chosen.length" class="hint">首頁不顯示數字</p>
    <p class="hint">精選獎項要在消息裡設定，目前請在試算表修改</p>
  </div>
</template>

<style scoped>
.stats { display: grid; gap: 8px; }
.stat { display: flex; align-items: center; gap: 8px; padding: 6px 10px; border: 1px solid var(--rule); border-radius: 4px; }
.stat-check { flex: 1; display: flex; align-items: center; gap: 10px; min-height: 40px; cursor: pointer; }
.stat-check input { width: 20px; height: 20px; flex: none; accent-color: var(--blue); }
.zero { display: block; font-size: 13px; color: var(--mute); }
</style>
