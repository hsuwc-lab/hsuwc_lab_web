<script setup>
// 教授的學術連結（ORCID、Google Scholar、Scopus、CV）：一排文字連結
// 研究成果頁的標題帶使用（之後其他頁面也可以共用）；只顯示有填的，都沒填就整行不顯示
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getAcademicLinks } from '../utils/content.js'

const { t, locale } = useI18n()
const links = computed(() => getAcademicLinks(locale.value))
</script>

<template>
  <ul v-if="links.length" class="academic-links" data-edit="professor:基本資料|orcid_url" :aria-label="t('academic.label')">
    <li v-for="link in links" :key="link.key">
      <!-- 外部網站一律新分頁開啟；noopener 讓新分頁無法操控原本的分頁 -->
      <a :href="link.url" target="_blank" rel="noopener">{{ t(link.label) }}</a>
    </li>
  </ul>
</template>

<style scoped>
.academic-links {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 22px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: calc(0.9rem * var(--home-scale));   /* 內頁的 --home-scale 為 1，不受影響 */
}
.academic-links a { text-underline-offset: 3px; }
</style>
