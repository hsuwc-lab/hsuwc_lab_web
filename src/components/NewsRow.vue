<!-- 消息純文字列：日期｜分類標籤｜標題（有 link 才可點）與摘要 -->
<!-- 消息與獲獎頁、專題研究頁的「專題獲獎」共用，外層的 <ul class="news-list"> 由頁面自己放 -->

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { pick } from '../utils/content.js'

const props = defineProps({
  item: { type: Object, required: true },    // news.json 的一筆原始資料
  headingLevel: { type: Number, default: 2 }, // 標題用 h2 或 h3：放在有 h2 區塊標題的頁面裡要用 3
})

const { t, locale } = useI18n()

const date = computed(() => props.item.date.replaceAll('-', '.'))   // 2025-04-15 → 2025.04.15
const title = computed(() => pick(props.item, 'title', locale.value))
const summary = computed(() => pick(props.item, 'summary', locale.value))
</script>

<template>
  <li class="news-row" :data-edit="`news:${item.id}`">
    <span class="news-date">{{ date }}</span>
    <span class="tag" :class="`tag-${item.category.toLowerCase()}`">{{ t(`categories.${item.category}`) }}</span>
    <div class="news-body">
      <component :is="`h${headingLevel}`" class="news-title">
        <a v-if="item.link" :href="item.link" target="_blank" rel="noopener">{{ title }} ↗</a>
        <template v-else>{{ title }}</template>
      </component>
      <p v-if="summary" class="news-summary">{{ summary }}</p>
    </div>
  </li>
</template>

<style scoped>
.news-row {
  display: grid;
  grid-template-columns: 110px 110px minmax(0, 1fr);
  gap: 20px;
  align-items: baseline;
  padding: 20px 4px;
  border-bottom: 1px solid var(--color-rule);
}
.news-date { font-size: 0.9rem; font-variant-numeric: tabular-nums; color: var(--color-text-muted); }
.news-title { font-family: inherit; font-size: 1.05rem; font-weight: 400; line-height: 1.5; }
.news-title a { color: var(--color-text); text-decoration: none; }
.news-title a:hover { color: var(--color-blue); text-decoration: underline; }
.news-summary { margin: 4px 0 0; font-size: 0.9rem; color: var(--color-text-muted); }

@media (max-width: 720px) {
  .news-row { grid-template-columns: auto minmax(0, 1fr); gap: 6px 14px; }
  .news-body { grid-column: 1 / -1; }
}
</style>
