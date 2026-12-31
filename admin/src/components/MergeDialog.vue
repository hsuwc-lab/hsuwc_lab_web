<script setup>
// 合併的確認視窗（跨領域合作、專欄的系列與標籤共用）：選保留哪一個、合併後共幾篇、每一篇原本是什麼
// preview(保留的 key) → { summary, rows: [{ title, before }], drafts, blocked（不能合併的原因，例如保留的沒有英文）} 由頁面算；changed 是「篇數剛剛變了」或沒有存好的說明
// drafts：這台電腦用到要刪除名稱的草稿，合併後一起換
import { computed, onMounted, ref } from 'vue'

const props = defineProps({
  what: { type: String, required: true },      // 「領域」「系列」「標籤」
  items: { type: Array, required: true },      // [{ key, zh, en, total }]
  preview: { type: Function, required: true },
  changed: { type: String, default: '' },
  busy: { type: Boolean, default: false },
})
const emit = defineEmits(['confirm', 'cancel'])

// 預設保留用得最多的
const keep = ref([...props.items].sort((a, b) => b.total - a.total)[0]?.key)
const result = computed(() => props.preview(keep.value))
const dialog = ref(null)
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" class="merge" aria-labelledby="merge-title" @cancel.prevent="!busy && emit('cancel')">
    <h2 id="merge-title">合併{{ items.length }}個{{ what }}</h2>
    <fieldset class="keep" :disabled="busy">
      <legend>保留哪一個名稱？</legend>
      <label v-for="item in items" :key="item.key">
        <input v-model="keep" type="radio" name="merge-keep" :value="item.key" />
        <span>{{ item.zh || item.en }}<span v-if="item.en && item.zh" class="en" lang="en"> {{ item.en }}</span></span>
        <span class="n">{{ item.total }} 篇</span>
      </label>
    </fieldset>
    <p v-if="changed" class="changed" role="alert">{{ changed }}</p>
    <p v-if="result.blocked" class="changed" role="alert">{{ result.blocked }}</p>
    <p class="summary">{{ result.summary }}</p>
    <ul v-if="result.rows.length" class="rows">
      <li v-for="(row, index) in result.rows" :key="index"><span>{{ row.title }}</span><span class="before">原本：{{ row.before }}</span></li>
    </ul>
    <p v-if="result.drafts?.length" class="drafts">這台電腦還沒存的草稿也會一起換成保留的名稱：{{ result.drafts.join('、') }}</p>
    <p class="warn">其他名稱會刪除，合併後不能自動復原。</p>
    <div class="actions">
      <button type="button" class="btn" :disabled="busy" @click="emit('cancel')">取消</button>
      <button type="button" class="btn main" :disabled="busy || !keep || Boolean(result.blocked)" @click="emit('confirm', keep)">{{ busy ? '合併中…' : '合併' }}</button>
    </div>
  </dialog>
</template>

<style scoped>
.merge { width: min(560px, calc(100vw - 32px)); max-height: calc(100vh - 48px); padding: 24px; border: 1px solid var(--rule); border-top: 3px solid var(--navy); border-radius: 4px; background: var(--bg); color: var(--ink); }
.merge::backdrop { background: #0006; }
h2 { font: 21px var(--disp); margin-bottom: 12px; }
.keep { border: 0; padding: 0; margin: 0 0 12px; }
legend { font-size: 14px; font-weight: 600; margin-bottom: 6px; }
.keep label { display: flex; align-items: center; gap: 10px; min-height: 44px; }
.keep input { width: 20px; height: 20px; }
.en { color: var(--mute); }
.n { margin-left: auto; font-size: 14px; color: var(--mute); }
.changed { padding: 8px 12px; border-radius: 4px; background: var(--warn); color: var(--warnt); font-size: 14px; }
.summary { margin-top: 10px; font-weight: 600; }
.rows { max-height: 220px; overflow-y: auto; margin-top: 6px; font-size: 14px; }
.rows li { display: flex; flex-wrap: wrap; gap: 0 10px; padding: 4px 0; border-bottom: 1px solid var(--rule); }
.before { color: var(--mute); }
.drafts { margin-top: 10px; font-size: 14px; color: var(--blue); }
.warn { margin: 12px 0 18px; font-size: 14px; color: var(--bad); }
.actions { display: flex; justify-content: flex-end; gap: 10px; }
</style>
