<script setup>
// 刪除或放棄專欄後：後台不會刪除 Google 文件，列出留在雲端的是哪幾份，每份可以打開去刪（文件裡「檔案 → 移至垃圾桶」）
// 按過「前往刪除」的那一份反灰（後台看不到文件有沒有真的刪掉，只標「已前往」）
import { onMounted, ref } from 'vue'

defineProps({
  docs: { type: Array, required: true },   // [{ label: '中文文件：標題', url }]
})
const emit = defineEmits(['close'])
const visited = ref([])

const dialog = ref(null)
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" class="docs-left" aria-labelledby="docs-left-title" @cancel.prevent="emit('close')">
    <h2 id="docs-left-title">Google 文件還留在雲端</h2>
    <p class="sub">後台不會刪除 Google 文件。不需要的話，請打開文件，在選單按「檔案 → 移至垃圾桶」：</p>
    <ul class="rows">
      <li v-for="doc in docs" :key="doc.url">
        <span class="name" :class="{ done: visited.includes(doc.url) }">{{ doc.label }}</span>
        <span v-if="visited.includes(doc.url)" class="btn small is-done" aria-disabled="true">已前往</span>
        <a v-else :href="doc.url" target="_blank" rel="noopener noreferrer" class="btn small" @click="visited = [...visited, doc.url]">前往刪除 ↗</a>
      </li>
    </ul>
    <div class="actions">
      <button type="button" class="btn main" @click="emit('close')">知道了</button>
    </div>
  </dialog>
</template>

<style scoped>
.docs-left { width: min(480px, calc(100vw - 32px)); padding: 24px; border: 1px solid var(--rule); border-top: 3px solid var(--navy); border-radius: 4px; background: var(--bg); color: var(--ink); }
.docs-left::backdrop { background: #0006; }
h2 { font: 21px var(--disp); }
.sub { margin: 8px 0 14px; font-size: 14px; color: var(--mute); }
.rows { border-top: 1px solid var(--rule); }
.rows li { display: flex; align-items: center; gap: 10px; min-height: 48px; border-bottom: 1px solid var(--rule); }
.name { flex: 1; min-width: 0; }
.name.done { color: var(--mute); }
.is-done { opacity: 0.45; cursor: default; }
.actions { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
