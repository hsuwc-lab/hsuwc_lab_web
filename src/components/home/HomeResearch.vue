<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import research from '../../data/research.json'
import { getSetting, hasHomeHonors, pick } from '../../utils/content.js'
import ResearchIcon from '../ResearchIcon.vue'
import ScrollHint from './ScrollHint.vue'

const { t, locale } = useI18n()

// 往下箭頭捲到下一個實際存在的區塊：④ 成就與榮譽沒有資料、不顯示時，直接到 ⑤
const nextSection = hasHomeHonors() ? '#honors' : '#team'

const areas = computed(() =>
  [...research]
    .sort((a, b) => a.order - b.order)
    .map((area) => ({
      id: area.id,
      icon: area.icon,
      title: pick(area, 'title', locale.value),
      desc: pick(area, 'desc', locale.value),
    })),
)
</script>

<template>
  <section id="research" class="section full-screen">
    <div class="container">
      <div class="section-head">
        <div>
          <p class="eyebrow">Our Focus</p>
          <h2 class="section-title">{{ t('home.researchAreas') }}</h2>
          <p class="section-intro">{{ getSetting('research_intro', locale) }}</p>
        </div>
      </div>

      <div class="areas">
        <RouterLink
          v-for="area in areas"
          :key="area.id"
          :to="{ name: 'research', query: { area: area.id } }"
          class="area"
        >
          <ResearchIcon :name="area.icon" />
          <div class="area-body">
            <h3 class="area-title">{{ area.title }}</h3>
            <p class="area-desc">{{ area.desc }}</p>
            <span class="area-more">{{ t('home.relatedWork') }} →</span>
          </div>
        </RouterLink>
      </div>
    </div>
    <ScrollHint :to="nextSection" />
  </section>
</template>

<style scoped>
/* 電腦版：領域有幾個就排幾欄（最多五欄），上方一條深藍粗線，欄與欄之間細線分隔 */
.areas {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  border-top: 2px solid var(--color-navy);
}
.area {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: calc(28px * var(--home-scale)) calc(22px * var(--home-scale));
  color: inherit;
  text-decoration: none;
}
.area:first-child { padding-left: 0; }
.area:last-child { padding-right: 0; }
.area + .area { border-left: 1px solid var(--color-rule); }
.area .research-icon { flex-shrink: 0; }
.area-body { display: flex; flex: 1; flex-direction: column; gap: 8px; }
.area-title { font-size: calc(1.15rem * var(--home-scale)); font-weight: 600; line-height: 1.3; }
.area-desc { flex: 1; color: var(--color-text-muted); }
.area-more { font-size: calc(0.875rem * var(--home-scale)); color: var(--color-blue); }
.area:hover .area-title { color: var(--color-blue); }
.area:hover .area-more { text-decoration: underline; }

/* 列表版：960px 以下，或領域超過五個時（欄寬太窄）
   每列左邊圖示、右邊名稱與介紹，列與列之間細線分隔 */
@media (max-width: 960px) {
  .areas { grid-auto-flow: row; grid-auto-columns: auto; }
  .area,
  .area:first-child,
  .area:last-child { flex-direction: row; gap: 20px; padding: 24px 0; }
  .area + .area { border-left: 0; border-top: 1px solid var(--color-rule); }
}
.areas:has(> .area:nth-child(6)) { grid-auto-flow: row; grid-auto-columns: auto; }
.areas:has(> .area:nth-child(6)) .area { flex-direction: row; gap: 20px; padding: 24px 0; }
.areas:has(> .area:nth-child(6)) .area + .area { border-left: 0; border-top: 1px solid var(--color-rule); }
</style>