<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import PageHeader from '../components/PageHeader.vue'
import NewsRow from '../components/NewsRow.vue'
import { getNews } from '../utils/content.js'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const CATEGORIES = ['News', 'Event', 'Award', 'Publication']
const all = computed(() => getNews())

// 下拉選單選項：只列出有資料的
const categories = computed(() => CATEGORIES.filter((category) => all.value.some((item) => item.category === category)))
const years = computed(() => [...new Set(all.value.map((item) => item.date.slice(0, 4)))])   // '2025-04-15' → '2025'

const currentCategory = computed(() => route.query.category || '')
const currentYear = computed(() => route.query.year || '')

// 每列的日期格式、語言由 NewsRow 處理，這裡只負責篩選
const items = computed(() =>
  all.value.filter((item) =>
    (!currentCategory.value || item.category === currentCategory.value) &&
    (!currentYear.value || item.date.startsWith(currentYear.value)),
  ),
)

function setFilter(key, value) {
  router.replace({ query: { ...route.query, [key]: value || undefined } })
}
</script>

<template>
  <PageHeader :title="t('news.title')" eyebrow="Latest News" />

  <div class="container content">
    <div class="filters">
      <label>
        {{ t('filters.category') }}
        <select :value="currentCategory" @change="setFilter('category', $event.target.value)">
          <option value="">{{ t('filters.all') }}</option>
          <option v-for="category in categories" :key="category" :value="category">{{ t(`categories.${category}`) }}</option>
        </select>
      </label>
      <label>
        {{ t('filters.year') }}
        <select :value="currentYear" @change="setFilter('year', $event.target.value)">
          <option value="">{{ t('filters.all') }}</option>
          <option v-for="year in years" :key="year" :value="year">{{ year }}</option>
        </select>
      </label>
      <span class="filters-count">{{ t('filters.count', { n: items.length }) }}</span>
    </div>

    <ul v-if="items.length" class="news-list">
      <NewsRow v-for="item in items" :key="item.id" :item="item" />
    </ul>

    <p v-else class="empty">
      {{ t('filters.empty') }}
      <RouterLink :to="{ name: 'news' }">{{ t('filters.clear') }}</RouterLink>
    </p>
  </div>
</template>

<style scoped>
.news-list { margin: 0; padding: 0; list-style: none; border-top: 1px solid var(--color-rule); }
</style>
