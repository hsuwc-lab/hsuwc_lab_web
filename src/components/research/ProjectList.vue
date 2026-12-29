<!-- 研究成果頁的「研究計畫」分頁：執行中／已結案兩組列表（篩選列在 ResearchView） -->

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { areaKeys, formatMonth, getResearchArea, pick } from '../../utils/content.js'
import CollabTags from './CollabTags.vue'

// 要顯示的計畫由研究成果頁篩選好再傳進來（篩選條件寫在網址上，見 ResearchView.vue）
const props = defineProps({
  items: { type: Array, required: true },
})

const { t, locale } = useI18n()

// 整理成畫面要用的樣子
const projects = computed(() =>
  props.items.map((project) => ({
    id: project.id,
    row: project,
    status: project.status,
    title: pick(project, 'title', locale.value),
    period: `${formatMonth(project.start)} – ${formatMonth(project.end) || t('projects.present')}`,
    pi: pick(project, 'pi', locale.value),
    funder: pick(project, 'funder', locale.value),
    projectNo: project.project_no,
    summary: pick(project, 'summary', locale.value),
    areas: areaKeys(project).map((key) =>
      key === 'other' ? t('projects.otherArea') : pick(getResearchArea(key), 'title', locale.value),
    ),
  })),
)

// 分成執行中、已結案兩組；沒有計畫的組不顯示
const groups = computed(() =>
  ['ongoing', 'completed']
    .map((status) => ({ status, items: projects.value.filter((project) => project.status === status) }))
    .filter((group) => group.items.length),
)
</script>

<template>
  <section v-for="group in groups" :key="group.status" class="project-group">
    <h2 class="group-title">{{ t(`projects.status.${group.status}`) }}</h2>
    <ul class="project-list">
      <li v-for="project in group.items" :key="project.id" class="project" :data-edit="`projects:${project.id}`">
        <p class="project-area">{{ project.areas.join('、') }}</p>
        <h3 class="project-title">
          <RouterLink :to="{ name: 'project-detail', params: { id: project.id } }">{{ project.title }}</RouterLink>
        </h3>
        <dl class="project-meta">
          <div><dt>{{ t('projects.period') }}</dt><dd>{{ project.period }}</dd></div>
          <div v-if="project.pi"><dt>{{ t('projects.pi') }}</dt><dd>{{ project.pi }}</dd></div>
          <div v-if="project.funder"><dt>{{ t('projects.funder') }}</dt><dd>{{ project.funder }}</dd></div>
          <div v-if="project.projectNo"><dt>{{ t('projects.projectNo') }}</dt><dd>{{ project.projectNo }}</dd></div>
        </dl>
        <p v-if="project.summary" class="project-summary">{{ project.summary }}</p>
        <CollabTags :row="project.row" />
      </li>
    </ul>
  </section>
</template>

<style scoped>
.project-group + .project-group { margin-top: 56px; }
.group-title { margin-bottom: 8px; font-size: 1.6rem; font-weight: 400; }

.project-list { margin: 0; padding: 0; list-style: none; border-top: 2px solid var(--color-navy); }
.project { padding: 28px 0; border-bottom: 1px solid var(--color-rule); }
.project-area { margin: 0 0 6px; font-size: 0.8rem; font-weight: 600; letter-spacing: 0.06em; color: var(--color-blue); }
.project-title { font-size: 1.3rem; font-weight: 400; line-height: 1.45; }
.project-title a { color: var(--color-navy); text-decoration: none; }
.project-title a:hover { color: var(--color-blue); text-decoration: underline; }

.project-meta { display: flex; flex-wrap: wrap; gap: 6px 28px; margin: 12px 0 0; font-size: 0.9rem; }
.project-meta div { display: flex; gap: 8px; }
.project-meta dt { color: var(--color-text-muted); }
.project-meta dd { margin: 0; }

.project-summary { max-width: 46em; margin: 12px 0 0; color: var(--color-text-muted); }
</style>