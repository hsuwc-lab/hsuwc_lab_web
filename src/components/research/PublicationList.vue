<!-- 研究成果頁的「研究著作」分頁：依年份分組的論文列表（篩選列在 ResearchView） -->

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { paperLink, splitList } from '../../utils/content.js'
import CollabTags from './CollabTags.vue'

// 要顯示的著作由研究成果頁篩選好再傳進來（已經是年份新到舊，見 ResearchView.vue）
const props = defineProps({
  items: { type: Array, required: true },
})

// 著作的文字不分語言，只有標籤文字會隨語言變
const { t } = useI18n()

// 依年份分組：[{ year: 2025, items: [...] }, { year: 2024, items: [...] }]
const groups = computed(() => {
  const result = []
  for (const item of props.items) {
    const entry = { ...item, link: paperLink(item), indexes: splitList(item.index) }
    const last = result[result.length - 1]
    if (last && last.year === item.year) {
      last.items.push(entry)
    } else {
      result.push({ year: item.year, items: [entry] })
    }
  }
  return result
})
</script>

<template>
  <section v-for="group in groups" :key="group.year" class="year-group">
    <h2 class="year">{{ group.year }}</h2>
    <ol class="pub-list">
      <li v-for="item in group.items" :key="item.id" class="pub" :data-edit="`publications:${item.id}`">
        <p class="pub-labels">
          <span class="label label-blue">{{ t(`publications.types.${item.type}`) }}</span>
          <span v-for="index in item.indexes" :key="index" class="label">{{ index }}</span>
          <span v-if="item.author_role && item.author_role !== 'co_author'" class="pub-role">
            {{ t(`publications.roles.${item.author_role}`) }}
          </span>
        </p>
        <h3 class="pub-title">{{ item.title }}</h3>
        <p class="pub-authors">{{ item.authors }}</p>
        <p class="pub-venue">
          <em>{{ item.venue }}</em><template v-if="item.details">, {{ item.details }}</template>
        </p>
        <a v-if="item.link" :href="item.link" target="_blank" rel="noopener" class="pub-link">
          {{ t('publications.read') }} ↗
        </a>
        <CollabTags :row="item" />
      </li>
    </ol>
  </section>
</template>

<style scoped>
.year-group {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr);
  gap: 32px;
  padding: 32px 0;
  border-top: 1px solid var(--color-rule);
}
.year { font-size: 2rem; font-weight: 400; color: var(--color-navy); font-variant-numeric: tabular-nums; }

.pub-list { margin: 0; padding: 0; list-style: none; }
.pub + .pub { margin-top: 28px; }
.pub-labels { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0 0 8px; }
.pub-role { margin-left: 4px; font-size: 0.8rem; color: var(--color-text-muted); }
.pub-title { font-family: inherit; font-size: 1.1rem; font-weight: 600; line-height: 1.5; }
.pub-authors { margin: 4px 0 0; color: var(--color-text); }
.pub-venue { margin: 2px 0 0; color: var(--color-text-muted); }
.pub-link { display: inline-block; margin-top: 8px; font-size: 0.9rem; }

/* 720px 以下：年份放在上方 */
@media (max-width: 720px) {
  .year-group { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  .year { font-size: 1.5rem; }
}
</style>