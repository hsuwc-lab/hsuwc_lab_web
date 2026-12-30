<script setup>
// 首頁精選獎項已經勾滿 5 則時彈出：列出勾著的獲獎（含這一則），新到舊，標出哪幾則會出現在首頁
// 可以直接取消勾選；按「完成」時取消的別則馬上寫進試算表（useRecordForm 的 answerHonors）
// 只改「放到首頁」，不改分類，所以首頁的獲獎次數不變
import { computed, onMounted, ref } from 'vue'
import { store } from '../store.js'
import { honorRows, HONOR_LIMIT } from '../lib/honors.js'

const props = defineProps({
  current: { type: Object, required: true },   // 這一則：{ id, date, title_zh, title_en }
  busy: { type: Boolean, default: false },
})
const emit = defineEmits(['done'])

const checks = ref({})
const rows = computed(() => honorRows(store.records.news ?? [], props.current, checks.value))
const done = () => emit('done', {
  unchecked: rows.value.filter((r) => !r.mine && !r.checked).map((r) => r.id),
  mine: rows.value.find((r) => r.mine).checked,
})
// Esc、「這一則先不放」：別則都不動，這一則不勾
const skip = () => emit('done', { unchecked: [], mine: false })

const dialog = ref(null)
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" class="honor" aria-labelledby="honor-title" @cancel.prevent="skip">
    <h2 id="honor-title">首頁最多顯示 {{ HONOR_LIMIT }} 則精選獎項</h2>
    <p class="sub">已經勾滿 {{ HONOR_LIMIT }} 則。勾著的依日期新到舊，只有前 {{ HONOR_LIMIT }} 則會出現在首頁；取消勾選只是不放在首頁，獲獎的次數不變。</p>
    <ul class="rows">
      <li v-for="row in rows" :key="row.id" :class="{ mine: row.mine }">
        <label>
          <input type="checkbox" :checked="row.checked" :disabled="busy" @change="checks = { ...checks, [row.id]: $event.target.checked }" />
          <span class="date">{{ row.date }}</span>
          <span class="title">{{ row.title }}<span v-if="row.mine" class="tag">這一則</span></span>
          <span class="state" :class="{ on: row.shown }">{{ row.shown ? '首頁顯示中' : row.checked ? '不會顯示' : '不放首頁' }}</span>
        </label>
      </li>
    </ul>
    <div class="actions">
      <button type="button" class="btn" :disabled="busy" @click="skip">這一則先不放</button>
      <button type="button" class="btn main" :disabled="busy" @click="done">{{ busy ? '儲存中…' : '完成' }}</button>
    </div>
  </dialog>
</template>

<style scoped>
.honor { width: min(560px, calc(100vw - 32px)); padding: 24px; border: 1px solid var(--rule); border-top: 3px solid var(--navy); border-radius: 4px; background: var(--bg); color: var(--ink); }
.honor::backdrop { background: #0006; }
h2 { font: 21px var(--disp); }
.sub { margin: 8px 0 14px; font-size: 14px; color: var(--mute); }
.rows { max-height: 50vh; overflow-y: auto; border-top: 1px solid var(--rule); }
.rows li { border-bottom: 1px solid var(--rule); }
.rows label { display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 4px 0; }
.mine { background: var(--bsoft); }
.date { flex: none; font-size: 13px; color: var(--mute); }
.title { flex: 1; min-width: 0; }
.tag { margin-left: 6px; font-size: 12px; color: var(--blue); }
.state { flex: none; font-size: 12px; color: var(--mute); }
.state.on { color: var(--blue); font-weight: 600; }
.actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 16px; }
</style>
