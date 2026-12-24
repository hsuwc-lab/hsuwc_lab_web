<script setup>
// 畫面下方的短訊息（已存進試算表、已還原…），幾秒後自己消失；可以帶一個按鈕（例如「復原」）
import { onBeforeUnmount, watch } from 'vue'

const props = defineProps({
  toast: { type: Object, default: null },   // { text, action?: { label, run } }
})
const emit = defineEmits(['close'])

let timer
watch(() => props.toast, (toast) => {
  clearTimeout(timer)
  if (toast) timer = setTimeout(() => emit('close'), toast.action ? 10000 : 6000)
})
onBeforeUnmount(() => clearTimeout(timer))

function run() {
  const action = props.toast.action
  emit('close')
  action.run()
}
</script>

<template>
  <div class="toast-area" role="status" aria-live="polite">
    <div v-if="toast" class="toast">
      <span>{{ toast.text }}</span>
      <button v-if="toast.action" type="button" class="toast-btn" @click="run">{{ toast.action.label }}</button>
      <button type="button" class="toast-x" aria-label="關閉訊息" @click="emit('close')">✕</button>
    </div>
  </div>
</template>

<style scoped>
.toast-area { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 30; width: min(560px, calc(100vw - 32px)); }
.toast { display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-radius: 4px; background: var(--navy); color: var(--on); box-shadow: 0 2px 8px #0003; }
.toast span { flex: 1; }
.toast-btn { background: none; border: 1px solid currentColor; border-radius: 4px; color: inherit; min-height: 36px; padding: 0 12px; }
.toast-x { background: none; border: 0; color: inherit; width: 36px; height: 36px; }
</style>
