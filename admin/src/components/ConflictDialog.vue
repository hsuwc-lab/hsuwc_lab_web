<script setup>
// 存檔時發現有人在你編輯的時候改了同一段：並排顯示兩邊，讓使用者選，不直接覆蓋
// 清單（教授的區塊、研究領域）並排列出兩邊的整份清單，每項一行
import { onMounted, ref } from 'vue'

defineProps({
  conflicts: { type: Array, required: true },   // [{ tab, key, label, field, mine, theirs }]
  multi: { type: Boolean, default: false },     // 表單有好幾格時，標出是哪一格
  list: { type: Object, default: null },        // 清單：{ form, mine: [{ values }], theirs: [{ values }] }
})
const emit = defineEmits(['mine', 'theirs'])

const LANG = { value_zh: '中文', value_en: 'English', text_zh: '中文', text_en: 'English' }
// 清單的一項寫成一行：期間＋內容，或研究領域的名稱
const lineOf = (item) => [item.values.period, item.values.text_zh || item.values.text_en, item.values.title_zh || item.values.title_en].filter(Boolean).join('　')
const dialog = ref(null)
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" class="conflict" aria-labelledby="conflict-title" @cancel.prevent>
    <h2 id="conflict-title">有人在你編輯的時候改了這一段</h2>
    <div v-if="list" class="pair">
      <p class="lang">{{ list.form.label }}</p>
      <div class="cols">
        <div><p class="who">你的內容</p><ol class="text"><li v-for="(item, i) in list.mine" :key="i">{{ lineOf(item) || '（空白）' }}</li></ol></div>
        <div><p class="who">對方的內容</p><ol class="text"><li v-for="(item, i) in list.theirs" :key="i">{{ lineOf(item) || '（空白）' }}</li></ol></div>
      </div>
    </div>
    <div v-for="item in conflicts" :key="`${item.tab}:${item.key}.${item.field}`" class="pair">
      <p class="lang">{{ [multi && item.label, LANG[item.field]].filter(Boolean).join('・') }}</p>
      <div class="cols">
        <div><p class="who">你的內容</p><p class="text">{{ item.mine || '（空白）' }}</p></div>
        <div><p class="who">對方的內容</p><p class="text">{{ item.theirs || '（空白）' }}</p></div>
      </div>
    </div>
    <div class="actions">
      <button type="button" class="btn" @click="emit('theirs')">用對方的</button>
      <button type="button" class="btn main" @click="emit('mine')">用我的</button>
    </div>
  </dialog>
</template>

<style scoped>
.conflict { width: min(720px, calc(100vw - 32px)); padding: 24px; border: 1px solid var(--rule); border-top: 3px solid var(--navy); border-radius: 4px; background: var(--bg); color: var(--ink); }
.conflict::backdrop { background: #0006; }
h2 { font: 21px var(--disp); margin-bottom: 16px; }
.pair { margin-bottom: 16px; }
.lang { font-weight: 600; margin-bottom: 6px; }
.cols { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.who { font-size: 13px; color: var(--mute); }
.text li { list-style: decimal inside; }
.text { white-space: pre-line; padding: 8px 10px; border: 1px solid var(--rule); border-radius: 4px; min-height: 3em; }
.actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 8px; }
@media (max-width: 560px) { .cols { grid-template-columns: 1fr; } }
</style>
