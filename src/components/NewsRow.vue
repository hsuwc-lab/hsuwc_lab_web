<!-- 消息純文字列：日期｜分類標籤｜標題（有 link 才可點，連到第一個）與摘要；其他連結列在摘要下方 -->
<!-- 消息與獲獎頁、專題研究頁的「專題獲獎」共用，外層的 <ul class="news-list"> 由頁面自己放 -->

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { pick } from '../utils/content.js'
import { newsLinks } from '../../shared/related.js'

const props = defineProps({
  item: { type: Object, required: true },    // news.json 的一筆原始資料
  headingLevel: { type: Number, default: 2 }, // 標題用 h2 或 h3：放在有 h2 區塊標題的頁面裡要用 3
})

const { t, locale } = useI18n()

const date = computed(() => props.item.date.replaceAll('-', '.'))   // 2025-04-15 → 2025.04.15
const title = computed(() => pick(props.item, 'title', locale.value))
const summary = computed(() => pick(props.item, 'summary', locale.value))
// 相關連結一行一個：標題連到第一個，第二個以後列在摘要下方
const links = computed(() => newsLinks(props.item.link))
</script>

<template>
  <li class="news-row" :data-edit="`news:${item.id}`">
    <span class="news-date">{{ date }}</span>
    <span class="tag" :class="`tag-${item.category.toLowerCase()}`">{{ t(`categories.${item.category}`) }}</span>
    <div class="news-body">
      <component :is="`h${headingLevel}`" class="news-title">
        <a v-if="links.length" :href="links[0].url" target="_blank" rel="noopener">{{ title }} ↗</a>
        <template v-else>{{ title }}</template>
      </component>
      <p v-if="summary" class="news-summary">{{ summary }}</p>
      <p v-if="links.length > 1" class="news-links">
        <a v-for="link in links.slice(1)" :key="link.url" :href="link.url" target="_blank" rel="noopener">{{ link.isVideo ? t('undergrad.video') : link.host }} ↗</a>
      </p>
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
.news-links { display: flex; flex-wrap: wrap; gap: 4px 16px; margin: 6px 0 0; font-size: 0.9rem; }
.news-links a { color: var(--color-blue); text-decoration: underline; text-underline-offset: 3px; }

@media (max-width: 720px) {
  .news-row { grid-template-columns: auto minmax(0, 1fr); gap: 6px 14px; }
  .news-body { grid-column: 1 / -1; }
}
</style>
