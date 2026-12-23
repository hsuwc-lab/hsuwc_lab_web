<!-- 研究成果頁：研究計畫與研究著作兩個分頁 -->

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import PageHeader from '../components/PageHeader.vue'
import AcademicLinks from '../components/AcademicLinks.vue'
import ProjectList from '../components/research/ProjectList.vue'
import PublicationList from '../components/research/PublicationList.vue'

const { t } = useI18n()
const route = useRoute()

// 目前分頁寫在網址 ?tab=pubs，分享連結、重新整理、上一頁都能回到同一個分頁
// 沒有 tab 或值不認得時一律顯示研究計畫
const currentTab = computed(() => (route.query.tab === 'pubs' ? 'pubs' : 'projects'))

// 切換分頁時保留網址上其他的篩選參數（例如 ?area=hci），只換 tab
// 研究計畫是預設分頁，網址不寫 tab，讓連結短一點
const tabs = computed(() => [
  { key: 'projects', label: t('research.projects'), to: { name: 'research', query: { ...route.query, tab: undefined } } },
  { key: 'pubs', label: t('research.publications'), to: { name: 'research', query: { ...route.query, tab: 'pubs' } } },
])

// 「清除篩選」：清掉所有篩選條件，但停在目前的分頁
const clearTo = computed(() => ({
  name: 'research',
  query: currentTab.value === 'pubs' ? { tab: 'pubs' } : {},
}))
</script>

<template>
  <!-- Vue Router 判斷「目前頁面」時不看 query，兩個分頁會同時亮，所以由這裡指定目前分頁 -->
  <PageHeader :title="t('research.title')" eyebrow="Research Outputs" :tabs="tabs" :current-tab="currentTab">
    <!-- 教授的學術連結：放在標題下方、分頁列上方，兩個分頁都看得到 -->
    <AcademicLinks class="research-links" />
  </PageHeader>

  <div class="container content">
    <PublicationList v-if="currentTab === 'pubs'" :clear-to="clearTo" />
    <ProjectList v-else :clear-to="clearTo" />
  </div>
</template>

<style scoped>
.research-links { margin-top: 16px; }
</style>
