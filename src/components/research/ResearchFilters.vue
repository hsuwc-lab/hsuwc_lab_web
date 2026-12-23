<script setup>
// 研究成果頁清單上方的下拉選單：研究領域（兩個分頁都有）、年份與類型（只有研究著作）
// 篩選條件寫在網址上（?area=、?year=、?type=），分享連結、重新整理都能還原
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { getAreaOptionIds, getResearchArea, pick } from '../../utils/content.js'

const props = defineProps({
  tab: { type: String, required: true },     // 'projects' | 'pubs'
  rows: { type: Array, required: true },     // 這個分頁的全部資料（還沒篩選），用來決定選單有哪些選項
  count: { type: Number, default: null },    // 「共 N 筆」；null 時不顯示（選了「我的領域不在這裡」）
})

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()

// 網址裡都是字串，年份要轉成數字才能和資料比較
const currentArea = computed(() => route.query.area || '')
const currentYear = computed(() => Number(route.query.year) || 0)
const currentType = computed(() => route.query.type || '')

const areaOptions = computed(() =>
  getAreaOptionIds(props.rows, currentArea.value).map((id) => ({
    id,
    title: id === 'other' ? t('projects.otherArea') : pick(getResearchArea(id), 'title', locale.value),
  })),
)

// 研究著作的年份（已經是新到舊）與類型（只列出有資料的）
const TYPES = ['journal', 'conference', 'book', 'chapter']
const years = computed(() => [...new Set(props.rows.map((item) => item.year))])
const types = computed(() => TYPES.filter((type) => props.rows.some((item) => item.type === type)))

function setFilter(key, value) {
  router.replace({ query: { ...route.query, [key]: value || undefined } })
}
</script>

<template>
  <div class="filters">
    <label>
      {{ t('projects.area') }}
      <select :value="currentArea" @change="setFilter('area', $event.target.value)">
        <option value="">{{ t('filters.all') }}</option>
        <option v-for="area in areaOptions" :key="area.id" :value="area.id">{{ area.title }}</option>
      </select>
    </label>
    <template v-if="tab === 'pubs'">
      <label>
        {{ t('filters.year') }}
        <select :value="currentYear || ''" @change="setFilter('year', $event.target.value)">
          <option value="">{{ t('filters.all') }}</option>
          <option v-for="year in years" :key="year" :value="year">{{ year }}</option>
        </select>
      </label>
      <label>
        {{ t('filters.type') }}
        <select :value="currentType" @change="setFilter('type', $event.target.value)">
          <option value="">{{ t('filters.all') }}</option>
          <option v-for="type in types" :key="type" :value="type">{{ t(`publications.types.${type}`) }}</option>
        </select>
      </label>
    </template>
    <span v-if="count !== null" class="filters-count">{{ t('filters.count', { n: count }) }}</span>
  </div>
</template>
