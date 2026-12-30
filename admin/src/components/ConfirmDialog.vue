<script setup>
// 確認視窗（刪除前、只填了中文時）：按 Esc 或「取消」不做任何事
import { onMounted, ref } from 'vue'

defineProps({
  title: { type: String, required: true },
  text: { type: String, default: '' },
  confirm: { type: String, required: true },   // 確認按鈕的文字
  cancel: { type: String, default: '取消' },    // 取消按鈕的文字
  danger: { type: Boolean, default: true },     // 確認按鈕用紅框（刪除）；false 是一般的主要按鈕
  busy: { type: Boolean, default: false },
})
const emit = defineEmits(['confirm', 'cancel'])

const dialog = ref(null)
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" class="confirm" aria-labelledby="confirm-title" @cancel.prevent="emit('cancel')">
    <h2 id="confirm-title">{{ title }}</h2>
    <p v-if="text" class="sub">{{ text }}</p>
    <div class="actions">
      <button type="button" class="btn" :disabled="busy" @click="emit('cancel')">{{ cancel }}</button>
      <button type="button" class="btn" :class="danger ? 'danger' : 'main'" :disabled="busy" @click="emit('confirm')">{{ busy ? '處理中…' : confirm }}</button>
    </div>
  </dialog>
</template>

<style scoped>
.confirm { width: min(440px, calc(100vw - 32px)); padding: 24px; border: 1px solid var(--rule); border-top: 3px solid var(--navy); border-radius: 4px; background: var(--bg); color: var(--ink); }
.confirm::backdrop { background: #0006; }
h2 { font: 21px var(--disp); }
.sub { margin: 8px 0 20px; font-size: 14px; color: var(--mute); white-space: pre-line; }
.actions { display: flex; justify-content: flex-end; gap: 10px; }
.danger { border-color: var(--bad); color: var(--bad); }
</style>
