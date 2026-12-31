<script setup>
// 表單有還沒儲存的變更時，要關閉、改開別的項目或登出：先問一次，不直接離開
import { onMounted, ref } from 'vue'

defineProps({
  label: { type: String, required: true },     // 正在改的項目名稱
  saving: { type: Boolean, default: false },
})
const emit = defineEmits(['keep', 'discard', 'save'])

const dialog = ref(null)
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <!-- 按 Esc＝繼續編輯，不會不小心丟掉內容 -->
  <dialog ref="dialog" class="leave" aria-labelledby="leave-title" @cancel.prevent="emit('keep')">
    <h2 id="leave-title">這一段還沒儲存</h2>
    <p class="sub">「{{ label }}」有還沒儲存的變更。不儲存的話，剛才輸入的內容會不見。</p>
    <div class="actions">
      <button type="button" class="btn" :disabled="saving" @click="emit('keep')">繼續編輯</button>
      <button type="button" class="btn" :disabled="saving" @click="emit('discard')">放棄變更</button>
      <button type="button" class="btn main" :disabled="saving" @click="emit('save')">{{ saving ? '儲存中…' : '儲存' }}</button>
    </div>
  </dialog>
</template>

<style scoped>
.leave { width: min(440px, calc(100vw - 32px)); padding: 24px; border: 1px solid var(--rule); border-top: 3px solid var(--navy); border-radius: 4px; background: var(--bg); color: var(--ink); }
.leave::backdrop { background: #0006; }
h2 { font: 21px var(--disp); }
.sub { margin: 8px 0 20px; font-size: 14px; color: var(--mute); }
.actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 10px; }
</style>
