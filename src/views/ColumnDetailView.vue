<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import PageHeader from '../components/PageHeader.vue'
import { getColumn, getColumns, getMember, getProfessorRow, pick, splitList } from '../utils/content.js'
import { tagPairs } from '../../shared/related.js'

const { t, locale } = useI18n()
const route = useRoute()

const crumbs = computed(() => [{ label: t('nav.column'), to: { name: 'column' } }])

// 依網址的 id 取文章；找不到時是 undefined
const column = computed(() => getColumn(route.params.id))

const title = computed(() => pick(column.value, 'title', locale.value))
const series = computed(() => pick(column.value, 'series', locale.value))
const date = computed(() => column.value?.date.replaceAll('-', '.') || '')
// 標籤：連到列表頁時用中文（網址不隨語言改變），顯示用目前語言（英文空白時顯示中文）
const tags = computed(() => tagPairs(column.value?.tags, column.value?.tags_en).map((tag) => ({ key: tag.zh, label: (locale.value === 'en' && tag.en) || tag.zh })))

// 內文：目前語言沒有版本時改用另一種語言，並顯示提示
const otherLang = computed(() => (locale.value === 'zh' ? 'en' : 'zh'))
const usingOther = computed(() => !column.value?.[`content_${locale.value}`])
const contentLang = computed(() => (usingOther.value ? otherLang.value : locale.value))
const content = computed(() =>
  (column.value?.[`content_${contentLang.value}`] || '').replaceAll('{{BASE}}', import.meta.env.BASE_URL),
)

// 作者：author_ids 空白代表教授；有填就依 id 找成員（人名中英文一起顯示）
const authors = computed(() => {
  const ids = splitList(column.value?.author_ids)
  const rows = ids.length
    ? ids.map((id) => getMember(id)).filter(Boolean)
    : [getProfessorRow('name')].filter(Boolean)
  return rows.map((row) => [row.name_zh || row.text_zh, row.name_en || row.text_en].filter(Boolean).join(' '))
})

// 同系列的其他文章（最多 3 篇）
const related = computed(() => {
  if (!column.value) return []
  const key = column.value.series_zh || column.value.series_en
  if (!key) return []
  return getColumns()
    .filter((item) => item.id !== column.value.id && (item.series_zh || item.series_en) === key)
    .slice(0, 3)
    .map((item) => ({ id: item.id, title: pick(item, 'title', locale.value), date: item.date.replaceAll('-', '.') }))
})
</script>

<template>
  <template v-if="column">
    <PageHeader :title="title" :eyebrow="series" :crumbs="crumbs" share grow-title />

    <div class="container content article" :data-edit="`columns:${column.id}`">
      <p class="article-meta">
        <span>{{ t('column.author') }}：{{ authors.join('、') }}</span>
        <span>{{ date }}</span>
      </p>

      <p v-if="usingOther" class="article-notice">{{ t('column.otherLanguage') }}</p>

      <!-- 內文是同步腳本產生的 HTML -->
      <div class="prose" :lang="contentLang === 'zh' ? 'zh-Hant' : 'en'" v-html="content"></div>

      <p v-if="tags.length" class="article-tags">
        <RouterLink v-for="tag in tags" :key="tag.key" :to="{ name: 'column', query: { tag: tag.key } }" class="label">{{ tag.label }}</RouterLink>
      </p>

      <!-- 分享列在標題帶右下角（PageHeader 的 share），這裡只留原文連結 -->
      <div v-if="column.original_url" class="article-actions">
        <a :href="column.original_url" target="_blank" rel="noopener" class="btn btn-ghost">
          {{ t('column.original') }} ↗
        </a>
      </div>

      <section v-if="related.length" class="related">
        <h2 class="related-heading">{{ t('column.sameSeries') }}</h2>
        <ul>
          <li v-for="item in related" :key="item.id">
            <span class="related-date">{{ item.date }}</span>
            <RouterLink :to="{ name: 'column-detail', params: { id: item.id } }">{{ item.title }}</RouterLink>
          </li>
        </ul>
      </section>

      <RouterLink :to="{ name: 'column' }" class="back">← {{ t('column.back') }}</RouterLink>
    </div>
  </template>

  <!-- 網址的 id 不存在，或文章未上架 -->
  <template v-else>
    <PageHeader :title="t('column.notFound')" :crumbs="crumbs" />
    <div class="container content">
      <RouterLink :to="{ name: 'column' }">← {{ t('column.back') }}</RouterLink>
    </div>
  </template>
</template>

<style scoped>
.article { max-width: calc(720px + 32px); }   /* 內文限制寬度，每行不要太長才好讀 */
.article-meta { display: flex; flex-wrap: wrap; gap: 8px 24px; margin: 0 0 32px; font-size: 0.9rem; color: var(--color-text-muted); }
.article-notice { padding: 10px 14px; margin-bottom: 24px; font-size: 0.9rem; color: var(--tag-award-text); background: var(--tag-award-bg); border-radius: var(--radius); }

/* v-html 的內容不屬於這個元件的模板，scoped 樣式套不到，要用 :deep() */
.prose { font-size: 1.05rem; line-height: 1.9; }
.prose :deep(p) { margin: 0 0 1.2em; }
.prose :deep(h2) { margin: 2em 0 0.6em; font-size: 1.4rem; font-weight: 400; }
.prose :deep(h3) { margin: 1.6em 0 0.5em; font-size: 1.15rem; }
/* h4：文件用了「標題 1」時整篇降一級（scripts/sync/columns.js），原本的「標題 3」會變成 h4 */
.prose :deep(h4) { margin: 1.4em 0 0.4em; font-family: var(--font-sans); font-size: 1rem; font-weight: 600; }
.prose :deep(ul), .prose :deep(ol) { margin: 0 0 1.2em; padding-left: 1.4em; }
.prose :deep(img) { max-width: 100%; height: auto; margin: 1em 0; border-radius: var(--radius); }
.prose :deep(blockquote) { margin: 1.5em 0; padding-left: 1em; color: var(--color-text-muted); border-left: 3px solid var(--color-rule); }

.article-tags { display: flex; flex-wrap: wrap; gap: 6px; margin: 32px 0 0; }
.article-tags .label { text-decoration: none; }

.article-actions { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 16px; margin-top: 32px; padding-top: 24px; border-top: 1px solid var(--color-rule); }

.related { margin-top: 48px; }
.related-heading { margin-bottom: 12px; font-family: inherit; font-size: 0.8rem; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-blue); }
.related ul { margin: 0; padding: 0; list-style: none; }
.related li { display: flex; gap: 16px; padding: 10px 0; border-bottom: 1px solid var(--color-rule); }
.related-date { flex: none; font-size: 0.85rem; color: var(--color-text-muted); font-variant-numeric: tabular-nums; }

.back { display: inline-block; margin-top: 40px; }
</style>