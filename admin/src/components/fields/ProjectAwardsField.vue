<script setup>
// 專題的獲獎消息（不是試算表的欄）：列出連到這個專題的獲獎消息，按鈕從這裡新增一則（App.vue 的 addProjectAward）
// field.memberId 是這一筆的 id（RecordPanel 傳的，名稱沿用成員）；還沒存過的專題沒有 id，不能連
import { computed } from 'vue'
import { store } from '../../store.js'

const props = defineProps({
  field: { type: Object, required: true },
  column: { type: String, required: true },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['open', 'add-award'])

const awards = computed(() => (store.records.news ?? [])
  .filter((n) => props.field.memberId && n.category === 'Award' && n.related_id === props.field.memberId)
  .sort((a, b) => String(b.date).localeCompare(String(a.date))))
</script>

<template>
  <div class="field" :data-field="`${field.target}.${column}`">
    <p class="field-label">{{ field.label }}</p>
    <ul v-if="awards.length" class="awards">
      <li v-for="news in awards" :key="news.id">
        <span class="date">{{ news.date }}</span>
        <span class="title">{{ news.title_zh || news.title_en }}</span>
        <button type="button" class="link" @click="emit('open', `news:${news.id}`)">打開</button>
      </li>
    </ul>
    <button v-if="field.memberId" type="button" class="btn small" :disabled="disabled" @click="emit('add-award')">＋ 新增這個專題的獲獎消息</button>
    <p v-else class="hint">先儲存這個專題，才能新增獲獎消息</p>
  </div>
</template>

<style scoped>
.awards { margin: 4px 0 10px; }
.awards li { display: flex; align-items: baseline; gap: 10px; min-height: 40px; border-bottom: 1px solid var(--rule); }
.date { flex: none; font-size: 13px; color: var(--mute); }
.title { flex: 1; min-width: 0; }
.awards .link { flex: none; padding: 6px 0; }
</style>
