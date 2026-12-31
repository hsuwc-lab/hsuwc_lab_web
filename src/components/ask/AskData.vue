<script setup>
// 答案下方附上的網站資料（問答的 data 欄）：內容由 shared/askData.js 的 faqData 即時算出來，這裡只負責顯示
// 每一種代碼的樣子：
//   獲獎、著作、消息：「共 N 項，近期的有」＋最多 3 筆（只有一筆、或全部都列出來時不寫「近期的有」）
//   計畫：「共 N 項」＋執行中的優先，附期間
//   開設課程、Office Hours：全部列出；研究領域：每個連到研究成果頁並勾選那個領域
//   成員：現任各身分的人數＋碩博士畢業生人數；推薦論文：隨機一篇，附「閱讀論文」與「換一篇」
//   最後更新：「網站內容最後更新於 …」
// 外層（AskResult）只在 faqData 不是 null 時才放這個元件，所以這裡不處理「沒有資料」
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { docView } from '../../../shared/askDocs.js'
import { faqDataOf } from '../../utils/ask.js'

const props = defineProps({
  row: { type: Object, required: true },   // 這一題（要用它的 data 欄）
})
const { t, locale } = useI18n()

const code = computed(() => props.row.data)

// 推薦論文是隨機挑的：挑好的那一篇存起來，畫面重新算的時候才不會一直換；按「換一篇」才重挑（不會挑到同一篇）
const picked = ref(null)
function pickPaper(except) {
  picked.value = faqDataOf(props.row, locale.value, { except })
}
if (code.value === 'recommend') pickPaper()
function changePaper() {
  pickPaper(picked.value.items[0].doc.id)
}

const data = computed(() => (code.value === 'recommend' ? picked.value : faqDataOf(props.row, locale.value)))

// 著作用「篇」，其他用「項」
const unit = computed(() => (code.value === 'publications' ? 'papers' : 'items'))

// 列表開頭那一句：有總數寫「共 N 項」，還有沒列出來的再接「近期的有」
const lead = computed(() => {
  const parts = []
  // t(代號, 數量)：英文依數量選單複數（"… | …" 的寫法，同首頁成就數字）
  if (data.value.total !== undefined) parts.push(t(`ask.data.total.${unit.value}`, data.value.total))
  if (data.value.more) parts.push(t('ask.data.recent'))
  return parts.join(t('ask.data.joiner'))
})

const rows = computed(() => (data.value.items ?? []).map((item) => ({
  ...item,
  view: docView(item.doc, locale.value),
})))

// 計畫的期間：「2025-08 – 迄今」
const periodText = (period) => `${period.start} – ${period.end || t('projects.present')}`

// 成員：「博士生 1 位、碩士生 2 位；碩博士畢業生 20 位」
const membersText = computed(() => {
  const current = (data.value.current ?? []).map((group) => t('ask.data.memberCount', { label: t(`degrees.${group.degree}`), n: group.n }))
  const parts = [current.join(t('ask.data.listJoiner'))].filter(Boolean)
  if (data.value.graduates) parts.push(t('ask.data.graduates', { n: data.value.graduates }))
  return parts.join(t('ask.data.groupJoiner'))
})
</script>

<template>
  <div class="ask-data">
    <!-- 獲獎、著作、計畫、消息、推薦論文：列出幾筆 -->
    <template v-if="data.items">
      <p v-if="lead" class="ask-data-lead">{{ lead }}</p>
      <ul class="ask-data-list">
        <li v-for="item in rows" :key="item.doc.id">
          <span v-if="item.period" class="ask-data-label">{{ periodText(item.period) }}</span>
          <span v-else-if="item.label" class="ask-data-label">{{ item.label }}</span>
          <span v-if="item.tagKey" class="ask-data-tag">{{ t(item.tagKey) }}</span>
          <!-- 推薦論文：標題不連結，下面另外放「閱讀論文」 -->
          <span v-if="code === 'recommend'" class="ask-data-title">{{ item.view.title }}</span>
          <a v-else-if="item.view.href" :href="item.view.href" target="_blank" rel="noopener">{{ item.view.title }} ↗</a>
          <RouterLink v-else-if="item.view.to" :to="item.view.to">{{ item.view.title }}</RouterLink>
          <span v-if="item.view.meta && !item.label && !item.period" class="ask-data-meta">{{ item.view.meta }}</span>
        </li>
      </ul>
      <p v-if="code === 'recommend'" class="ask-data-actions">
        <a v-if="rows[0]?.view.href" :href="rows[0].view.href" target="_blank" rel="noopener">{{ t('publications.read') }} ↗</a>
        <button v-if="data.canChange" type="button" class="ask-data-change" @click="changePaper">{{ t('ask.data.change') }}</button>
      </p>
    </template>

    <!-- 開設課程、Office Hours -->
    <ul v-else-if="data.lines" class="ask-data-list">
      <li v-for="(line, i) in data.lines" :key="i">{{ line }}</li>
    </ul>

    <!-- 研究領域 -->
    <ul v-else-if="data.areas" class="ask-data-areas">
      <li v-for="area in data.areas" :key="area.id">
        <RouterLink :to="area.to">{{ area.title }} →</RouterLink>
      </li>
    </ul>

    <p v-else-if="data.current" class="ask-data-text">{{ membersText }}</p>

    <p v-else-if="data.date" class="ask-data-text">{{ t('ask.data.updated', { date: data.date }) }}</p>
  </div>
</template>

<style scoped>
.ask-data { margin-top: 8px; }
.ask-data p { margin: 0; }
.ask-data-lead { font-size: 0.85rem; color: var(--color-text-muted); }
.ask-data-list { margin: 4px 0 0; padding: 0; list-style: none; }
.ask-data-list li { padding: 6px 0; font-size: 0.92rem; line-height: 1.5; border-top: 1px solid var(--color-rule); overflow-wrap: anywhere; }
.ask-data-list a { color: var(--color-navy); }
.ask-data-list a:hover { color: var(--color-blue); }
.ask-data-label { margin-right: 8px; font-variant-numeric: tabular-nums; color: var(--color-text-muted); }
/* 學生的獎：同首頁精選獎項的身分標籤 */
.ask-data-tag { margin-right: 6px; padding: 1px 6px; font-size: 0.75rem; color: var(--color-blue); background: var(--color-blue-soft); border-radius: 4px; }
.ask-data-title { color: var(--color-navy); }
.ask-data-meta { display: block; font-size: 0.8rem; color: var(--color-text-muted); }
.ask-data-areas { display: flex; flex-direction: column; gap: 2px; margin: 4px 0 0; padding: 0; list-style: none; font-size: 0.92rem; }
.ask-data-areas a { color: var(--color-blue); }
.ask-data-text { line-height: 1.7; }
.ask-data .ask-data-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; margin-top: 4px; font-size: 0.92rem; }
.ask-data-actions a { color: var(--color-blue); }
.ask-data-change {
  padding: 0;
  font: inherit;
  color: var(--color-blue);
  text-decoration: underline;
  text-underline-offset: 3px;
  background: none;
  border: 0;
  cursor: pointer;
}
</style>
