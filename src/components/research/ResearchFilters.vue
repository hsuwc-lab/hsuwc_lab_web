<script setup>
// 研究成果頁清單上方的篩選列：年份與類型（只有研究著作）、「共 N 筆」
// 研究領域改在左欄勾選（CollabFilter.vue）；篩選條件寫在網址上（?year=、?type=），分享連結、重新整理都能還原
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'

const props = defineProps({
  tab: { type: String, required: true },     // 'projects' | 'pubs'
  rows: { type: Array, required: true },     // 這個分頁的全部資料（還沒篩選），用來決定選單有哪些選項
  count: { type: Number, default: null },    // 「共 N 筆」；null 時不顯示（選了「我的領域不在這裡」）
})

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

// 網址裡都是字串，年份要轉成數字才能和資料比較
const currentYear = computed(() => Number(route.query.year) || 0)
const currentType = computed(() => route.query.type || '')

// 研究著作的年份（已經是新到舊）與類型（只列出有資料的）
const TYPES = ['journal', 'conference', 'book', 'chapter']
const years = computed(() => [...new Set(props.rows.map((item) => item.year))])
const types = computed(() => TYPES.filter((type) => props.rows.some((item) => item.type === type)))

function setFilter(key, value) {
  router.replace({ query: { ...route.query, [key]: value || undefined } })
}
</script>

<template>
  <div v-if="tab === 'pubs' || count !== null" class="filters">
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
