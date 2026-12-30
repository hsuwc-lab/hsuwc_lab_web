<script setup>
// 右側「全部消息」（之後成員、計畫、著作沿用）：列出每一筆，可以搜尋，點了打開那一筆的表單
// 前台不會列出的（例如沒公開的成員）也找得到；有草稿的標「未儲存」
import { computed, ref } from 'vue'
import { RECORDS, recordKey } from '../records.js'
import { store } from '../store.js'
import { columnDocErrors } from '../columnDocErrors.js'

const props = defineProps({
  tab: { type: String, required: true },
  unsaved: { type: Array, default: () => [] },   // 有草稿的 key（「分頁:id」）
})
const emit = defineEmits(['open', 'close'])

const record = computed(() => RECORDS[props.tab])
const query = ref('')
const rows = computed(() => {
  const words = query.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return [...(store.records[props.tab] ?? [])]
    .sort(record.value.sort)
    // 專欄：上次更新時讀不到文件的，標「讀不到文件」
    .map((row) => ({ id: row.id, title: record.value.titleOf(row), meta: [...record.value.metaOf(row), props.tab === 'columns' && columnDocErrors.some((e) => e.id === row.id) ? '讀不到文件' : ''].filter(Boolean) }))
    .filter((row) => words.every((word) => [row.title, ...row.meta].join(' ').toLowerCase().includes(word)))
})
</script>

<template>
  <aside class="panel" :aria-label="`全部${record.label}`" @keydown.esc="emit('close')">
    <div class="panel-head">
      <h2>全部{{ record.label }}</h2>
      <button type="button" class="x" aria-label="關閉" @click="emit('close')">✕</button>
    </div>
    <div class="search">
      <label class="sr-only" for="record-search">搜尋</label>
      <input id="record-search" v-model="query" type="search" placeholder="搜尋標題、日期…" />
    </div>
    <ul class="rows">
      <li v-for="row in rows" :key="row.id">
        <button type="button" class="row" @click="emit('open', recordKey(tab, row.id))">
          <span class="meta">{{ row.meta.join('・') }}</span>
          <span class="title">{{ row.title }}</span>
          <span v-if="unsaved.includes(recordKey(tab, row.id))" class="unsaved">未儲存</span>
        </button>
      </li>
      <li v-if="!rows.length" class="none">沒有符合的{{ record.label }}</li>
    </ul>
  </aside>
</template>

<style scoped>
.panel { flex: 0 0 420px; display: flex; flex-direction: column; border-left: 1px solid var(--rule); background: var(--bg); min-height: 0; }
.panel-head { display: flex; align-items: center; gap: 8px; padding: 12px 20px; border-bottom: 1px solid var(--rule); }
.panel-head h2 { flex: 1; font: 21px var(--disp); }
.x { background: none; border: 0; width: 44px; height: 44px; font-size: 20px; color: var(--ink); }
.search { padding: 12px 20px; border-bottom: 1px solid var(--rule); }
.search input { width: 100%; min-height: 44px; padding: 8px 11px; border: 1px solid light-dark(#a9b6c4, #4a5b6e); border-radius: 4px; background: var(--bg); color: var(--ink); }
.rows { flex: 1; overflow-y: auto; }
.row { display: grid; grid-template-columns: 1fr auto; gap: 2px 8px; width: 100%; padding: 10px 20px; border: 0; border-bottom: 1px solid var(--rule); background: none; color: var(--ink); text-align: left; }
.row:hover { background: var(--bsoft); }
.meta { grid-column: 1; font-size: 13px; color: var(--mute); }
.title { grid-column: 1; line-height: 1.5; }
.unsaved { grid-column: 2; grid-row: 1 / 3; align-self: center; font-size: 12px; padding: 0 6px; border-radius: 4px; background: var(--warn); color: var(--warnt); }
.none { padding: 20px; color: var(--mute); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

@media (max-width: 1100px) {
  .panel { position: fixed; inset: 0; z-index: 20; border-left: 0; }
}
</style>
