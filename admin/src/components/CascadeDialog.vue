<script setup>
// 刪除專題時還連著獲獎消息：列出那幾則，預設全部勾選。勾的和專題一起刪除；
// 沒勾的保留、但不再連到這個專題（useRecordForm 的 removeWith，同一次寫入）
import { computed, onMounted, ref } from 'vue'
import { store } from '../store.js'

const props = defineProps({
  items: { type: Array, required: true },   // [{ tab: 'news', id, title }]
  busy: { type: Boolean, default: false },
})
const emit = defineEmits(['confirm', 'cancel'])

const rows = computed(() => props.items.map((item) => ({ ...item, date: store.records.news?.find((n) => n.id === item.id)?.date ?? '' })))
const chosen = ref(props.items.map((item) => item.id))
const toggle = (id, on) => { chosen.value = on ? [...chosen.value, id] : chosen.value.filter((x) => x !== id) }

const dialog = ref(null)
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" class="cascade" aria-labelledby="cascade-title" @cancel.prevent="emit('cancel')">
    <h2 id="cascade-title">這個專題還連著 {{ items.length }} 則獲獎消息</h2>
    <p class="sub">要一起刪除嗎？勾選的會和專題一起刪除；沒勾的會保留，但不再連到這個專題。</p>
    <ul class="rows">
      <li v-for="row in rows" :key="row.id">
        <label>
          <input type="checkbox" :checked="chosen.includes(row.id)" :disabled="busy" @change="toggle(row.id, $event.target.checked)" />
          <span class="date">{{ row.date }}</span>
          <span class="title">{{ row.title }}</span>
        </label>
      </li>
    </ul>
    <div class="actions">
      <button type="button" class="btn" :disabled="busy" @click="emit('cancel')">取消</button>
      <button type="button" class="btn danger" :disabled="busy" @click="emit('confirm', chosen)">
        {{ busy ? '處理中…' : chosen.length ? `刪除專題與 ${chosen.length} 則消息` : '刪除專題，保留消息' }}
      </button>
    </div>
  </dialog>
</template>

<style scoped>
.cascade { width: min(520px, calc(100vw - 32px)); padding: 24px; border: 1px solid var(--rule); border-top: 3px solid var(--navy); border-radius: 4px; background: var(--bg); color: var(--ink); }
.cascade::backdrop { background: #0006; }
h2 { font: 21px var(--disp); }
.sub { margin: 8px 0 14px; font-size: 14px; color: var(--mute); }
.rows { max-height: 50vh; overflow-y: auto; border-top: 1px solid var(--rule); }
.rows li { border-bottom: 1px solid var(--rule); }
.rows label { display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 4px 0; }
.date { flex: none; font-size: 13px; color: var(--mute); }
.title { flex: 1; min-width: 0; }
.actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 16px; }
.danger { border-color: var(--bad); color: var(--bad); }
</style>
