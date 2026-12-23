<script setup>
// 一筆計畫或著作的合作主題標籤（細框）；沒有就整個不顯示
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getCollabTags, pick } from '../../utils/content.js'

const props = defineProps({
  row: { type: Object, required: true },
})

const { locale } = useI18n()
const tags = computed(() => getCollabTags(props.row))
</script>

<template>
  <ul v-if="tags.length" class="collab-tags">
    <li v-for="tag in tags" :key="tag.id" class="collab-tag">
      {{ pick(tag, 'name', locale) }}
    </li>
  </ul>
</template>

<style scoped>
.collab-tags { display: flex; flex-wrap: wrap; gap: 6px; margin: 12px 0 0; padding: 0; list-style: none; }
.collab-tag { padding: 1px 10px; font-size: 0.78rem; color: var(--color-navy); background: transparent; border: 1px solid var(--color-rule); border-radius: 3px; }
/* 樣式和篩選左欄「跨領域合作」的組別小標題一致（CollabFilter.vue 的 .collab-legend-cross），改一邊要一起改 */
</style>
