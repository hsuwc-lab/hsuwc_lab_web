<script setup>
// 畫面中間淡入、停幾秒再淡出的錯誤（例如成員還被計畫引用、不能刪除）：表單很長時，下方的錯誤可能沒看到
// 表單裡的錯誤與「打開…」連結照樣保留，這裡只是提醒；點一下或按 Esc 也會關掉
import { onBeforeUnmount, watch } from 'vue'

const props = defineProps({
  alert: { type: Object, default: null },   // { title, text }；text 可以有換行
})
const emit = defineEmits(['close'])

let timer
watch(() => props.alert, (alert) => {
  clearTimeout(timer)
  if (alert) timer = setTimeout(() => emit('close'), 4000)
})
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <Transition name="center-alert">
    <div v-if="alert" class="center-alert" role="alert" @click="emit('close')" @keydown.esc="emit('close')">
      <p class="title">{{ alert.title }}</p>
      <p class="text">{{ alert.text }}</p>
    </div>
  </Transition>
</template>

<style scoped>
.center-alert {
  position: fixed; top: 50%; left: 50%; z-index: 60; transform: translate(-50%, -50%);
  width: min(460px, calc(100vw - 32px)); padding: 20px 24px;
  border: 1px solid var(--bad); border-top-width: 3px; border-radius: 4px;
  background: var(--bg); color: var(--ink); box-shadow: 0 6px 24px #0003; cursor: pointer;
}
.title { font: 19px var(--disp); color: var(--bad); margin-bottom: 6px; }
.text { white-space: pre-line; line-height: 1.6; }
.center-alert-enter-active, .center-alert-leave-active { transition: opacity 0.4s ease; }
.center-alert-enter-from, .center-alert-leave-to { opacity: 0; }
@media (prefers-reduced-motion: reduce) {
  .center-alert-enter-active, .center-alert-leave-active { transition: none; }
}
</style>
