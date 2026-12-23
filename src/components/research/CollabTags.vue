<script setup>
// 一筆計畫或著作的合作主題標籤：同領域（淺藍底）在前、跨領域（細框）在後；沒有就整個不顯示
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { collabGroup, getCollabTags, pick } from '../../utils/content.js'

const props = defineProps({
  row: { type: Object, required: true },
})

const { locale } = useI18n()
const tags = computed(() => getCollabTags(props.row))
</script>

<template>
  <ul v-if="tags.length" class="collab-tags">
    <li v-for="tag in tags" :key="tag.id" class="collab-tag" :class="`collab-${collabGroup(tag)}`">
      {{ pick(tag, 'name', locale) }}
    </li>
  </ul>
</template>

<style scoped>
.collab-tags { display: flex; flex-wrap: wrap; gap: 6px; margin: 12px 0 0; padding: 0; list-style: none; }
.collab-tag { padding: 1px 10px; font-size: 0.78rem; border: 1px solid transparent; border-radius: 3px; }
/* 顏色和篩選左欄的組別小標題一致（CollabFilter.vue 的 .collab-legend-same、.collab-legend-cross），改一邊要一起改 */
.collab-same { color: var(--color-blue); background: var(--color-blue-soft); }
.collab-cross { color: var(--color-navy); background: transparent; border-color: var(--color-rule); }
</style>
