<!-- 研究成果頁「研究著作」分頁：年份清單上方的「代表著作」
     列出 publications 勾選 featured 的著作（年份新到舊）；這些著作在下方的年份清單仍照常列出
     要不要顯示由 ResearchView 決定（沒有任何篩選時才顯示），一篇都沒有時這裡也不顯示 -->

<script setup>
import { useI18n } from 'vue-i18n'
import { paperLink } from '../../utils/content.js'

defineProps({
  items: { type: Array, required: true },
})

const { t } = useI18n()
</script>

<template>
  <section v-if="items.length" class="featured" aria-labelledby="featured-title">
    <h2 id="featured-title" class="featured-title">{{ t('publications.featured') }}</h2>
    <!-- 精簡：只有標題、期刊名、年份、閱讀論文；細線分隔，不用卡片 -->
    <ol class="featured-list">
      <li v-for="item in items" :key="item.id" class="featured-item" :data-edit="`publications:${item.id}`">
        <p class="featured-name">{{ item.title }}</p>
        <p class="featured-meta">
          <span><em>{{ item.venue }}</em><template v-if="item.venue && item.year">, </template>{{ item.year }}</span>
          <a v-if="paperLink(item)" :href="paperLink(item)" target="_blank" rel="noopener" class="featured-link">
            {{ t('publications.read') }} ↗
          </a>
        </p>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.featured { margin-bottom: 8px; padding-bottom: 24px; }
.featured-title { margin-bottom: 12px; font-size: 1.3rem; font-weight: 400; color: var(--color-navy); }
.featured-list { margin: 0; padding: 0; list-style: none; border-top: 2px solid var(--color-navy); }
.featured-item { padding: 12px 0; border-bottom: 1px solid var(--color-rule); }
.featured-name { font-weight: 600; line-height: 1.5; }
.featured-meta { display: flex; flex-wrap: wrap; column-gap: 12px; margin-top: 2px; font-size: 0.9rem; color: var(--color-text-muted); }
/* 用 column-gap 隔開：「閱讀論文」換到下一行時不會留著左邊的空白 */
.featured-link { white-space: nowrap; }
</style>
