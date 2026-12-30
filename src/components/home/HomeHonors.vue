<script setup>
// 首頁「成就與榮譽」：一行統計數字＋精選獎項清單
// 數字與清單的挑選規則寫在 src/utils/content.js（getHomeStats、getFeaturedAwards、hasHomeHonors）
import { newsLinks } from '../../../shared/related.js'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getFeaturedAwards, getHomeStats, hasHomeHonors, pick } from '../../utils/content.js'
import ScrollHint from './ScrollHint.vue'

const { t, locale } = useI18n()

// 用 computed：後台預覽會換掉資料（src/utils/siteData.js），正式網站上資料不會變
const stats = computed(() => getHomeStats())
const awards = computed(() => getFeaturedAwards())
const visible = computed(() => hasHomeHonors())

// 學生的獎在標題前加小標籤；教授的獎不加
const STUDENT_TAGS = ['undergrad', 'ms', 'phd']
const awardRows = computed(() =>
  awards.value.map((item) => ({
    id: item.id,
    year: item.date.slice(0, 4),
    title: pick(item, 'title', locale.value),
    link: newsLinks(item.link)[0]?.url ?? '',   // 相關連結一行一個，首頁只連第一個
    tag: STUDENT_TAGS.includes(item.award_to) ? t(`home.awardTo.${item.award_to}`) : '',
  })),
)
</script>

<template>
  <!-- 數字和清單都沒有時，整個區塊不顯示 -->
  <section v-if="visible" id="honors" class="section honors full-screen">
    <div class="container">
      <p class="eyebrow">Achievements</p>
      <h2 class="section-title">{{ t('home.honors') }}</h2>

      <!-- 英文的單複數由 vue-i18n 依數字挑選（locales 用 | 分隔單數與複數） -->
      <!-- 外層裁掉每一行最前面的間隔點（見樣式 .stats-wrap） -->
      <div v-if="stats.length" class="stats-wrap" data-edit="settings:home_stats">
        <ul class="stats">
          <li v-for="stat in stats" :key="stat.key">
            <span class="stat-num">{{ stat.count }}</span> {{ t(`home.stats.${stat.key}`, stat.count) }}
          </li>
        </ul>
      </div>

      <template v-if="awards.length">
        <h3 class="awards-heading">{{ t('home.featuredAwards') }}</h3>
        <ul class="awards">
          <li v-for="award in awardRows" :key="award.id" class="award" :data-edit="`news:${award.id}`">
            <span class="award-year">{{ award.year }}</span>
            <span class="award-body">
              <span v-if="award.tag" class="label label-blue award-tag">{{ award.tag }}</span>
              <a v-if="award.link" :href="award.link" target="_blank" rel="noopener" class="award-title">{{ award.title }} ↗</a>
              <span v-else class="award-title">{{ award.title }}</span>
            </span>
          </li>
        </ul>
        <p class="awards-more">
          <RouterLink :to="{ name: 'news', query: { category: 'Award' } }" class="link-more">{{ t('home.viewAllAwards') }} →</RouterLink>
        </p>
      </template>
    </div>
    <ScrollHint to="#guide" />
  </section>
</template>

<style scoped>
.honors { border-top: 1px solid var(--color-rule); }

/* 統計：一行小字橫排，項目之間用間隔點，放不下時自然換行
   間隔點畫在每一項的「前面」，整串往左移一個間隔點的寬度、由外層裁掉：
   所以每一行最前面的點都看不到，行尾也不會多一個點（手機換行時也一樣；同 Hero 職稱列的做法） */
.stats-wrap { margin-top: 20px; overflow: hidden; }
.stats {
  --sep-w: 32px;   /* 間隔點佔的寬度（點的左右各約 14px） */
  display: flex;
  flex-wrap: wrap;
  gap: 4px 0;
  margin: 0 0 0 calc(-1 * var(--sep-w));
  padding: 0;
  list-style: none;
  font-size: calc(0.95rem * var(--home-scale));
  color: var(--color-text-muted);
}
.stats li::before { content: '·'; display: inline-block; width: var(--sep-w); text-align: center; color: var(--color-text-muted); }
.stat-num { font-family: var(--font-display); font-size: 1.25em; color: var(--color-navy); }

/* 精選獎項：年份＋標題，細線分隔 */
.awards-heading {
  margin-top: 36px;
  font-family: var(--font-sans);
  font-size: calc(0.8rem * var(--home-scale));
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--color-blue);
}
.awards { margin-top: 12px; padding: 0; list-style: none; border-top: 1px solid var(--color-rule); }
.award {
  display: grid;
  grid-template-columns: calc(64px * var(--home-scale)) minmax(0, 1fr);
  gap: 16px;
  align-items: baseline;
  padding: calc(14px * var(--home-scale)) 2px;
  border-bottom: 1px solid var(--color-rule);
}
.award-year { font-variant-numeric: tabular-nums; color: var(--color-text-muted); }
.award-tag { margin-right: 10px; vertical-align: 1px; }
.award-title { color: var(--color-text); }
a.award-title { text-decoration: none; }
a.award-title:hover { color: var(--color-blue); text-decoration: underline; }

.awards-more { margin-top: 16px; text-align: right; }
</style>
