<script setup>
// 首頁最後一頁的「訪客導覽」：依來訪目的分流到對應頁面，下方接 Footer
// 研究團隊（成員頭像）已移到 Hero 右欄（HeroTeam.vue）
// 每個連結下面的一句說明來自 settings（guide_collab_text、guide_admissions_text、guide_undergrad_text），空白時不顯示
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getSetting } from '../../utils/content.js'

const { t, locale } = useI18n()

// more：說明下方的小字連結，告訴訪客會去到哪一頁
const GUIDE = [
  { label: 'home.guide.collaboration', more: 'research.title', text: 'guide_collab_text', to: { name: 'research' } },
  { label: 'home.guide.admissions', more: 'nav.people', text: 'guide_admissions_text', to: { name: 'people' } },   // 成員頁最上方（先看到現在的團隊）；Join us 那一格才連到 #join
  { label: 'home.guide.undergrad', more: 'undergrad.title', text: 'guide_undergrad_text', to: { name: 'undergrad' } },
]

const items = computed(() => GUIDE.map((item) => ({ ...item, desc: getSetting(item.text, locale.value) })))
</script>

<template>
  <section id="guide" class="section guide-section full-screen">
    <div class="container">
      <p class="eyebrow">Visitor Guide</p>
      <h2 class="section-title">{{ t('home.visitorGuide') }}</h2>
      <ul class="guide">
        <li v-for="item in items" :key="item.label">
          <!-- 整格可點：標題、說明、「研究成果 →」都在同一個連結裡 -->
          <RouterLink :to="item.to" class="guide-link">
            <span class="guide-title">{{ t(item.label) }}</span>
            <span v-if="item.desc" class="guide-desc" :data-edit="`settings:${item.text}`">{{ item.desc }}</span>
            <span class="guide-more">{{ t(item.more) }} →</span>
          </RouterLink>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
/* 淺藍底；電腦版和下方的 Footer 合為一頁：高度是一個畫面扣掉 Footer，內容在淺藍底中垂直置中
   Footer 高度隨內容與語言改變，由 HomeView 量測後寫進 --home-footer-height（量到之前當作 0，最多高出一個 Footer） */
.guide-section { background: var(--color-bg-soft); border-top: 1px solid var(--color-rule); text-align: center; }
@media (min-width: 961px) and (min-height: 640px) {
  /* 寫成 .guide-section.full-screen 讓權重高於 base.css 的 .home-page .full-screen */
  .guide-section.full-screen {
    min-height: calc(100vh - var(--nav-height) - var(--home-footer-height, 0px));
    /* 內容已由 flex 垂直置中，上下內距只是最少留白；矮螢幕（例如 1280×720）縮小，④＋Footer 才放得進一個畫面 */
    padding-top: min(72px, 6vh);
    padding-bottom: min(72px, 6vh);
  }
}

/* 三欄：上方一條深藍粗線，欄與欄之間細線（同完整介紹的分隔方式） */
.guide {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  max-width: calc(880px * var(--home-scale));
  margin: calc(32px * var(--home-scale)) auto 0;
  padding: 0;
  list-style: none;
  text-align: left;
  border-top: 2px solid var(--color-navy);
}
.guide li + li { border-left: 1px solid var(--color-rule); }
.guide-link {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: calc(22px * var(--home-scale)) calc(24px * var(--home-scale));
  color: var(--color-navy);
  text-decoration: none;
}
.guide-title { font-family: var(--font-display); font-size: calc(1.2rem * var(--home-scale)); }
.guide-desc { margin-top: 6px; font-size: calc(0.88rem * var(--home-scale)); line-height: 1.65; color: var(--color-text-muted); }
/* margin-top: auto：三欄說明長短不同時，「→」連結仍對齊在同一條線 */
.guide-more { margin-top: auto; padding-top: 12px; font-size: calc(0.85rem * var(--home-scale)); color: var(--color-blue); }
.guide-link:hover { background: var(--color-blue-soft); }
.guide-link:hover .guide-title { color: var(--color-blue); text-decoration: underline; text-underline-offset: 4px; }

/* 720px 以下：上下排列，以細線分隔 */
@media (max-width: 720px) {
  .guide-section { text-align: left; }
  .guide { grid-template-columns: minmax(0, 1fr); }
  .guide li + li { border-left: 0; border-top: 1px solid var(--color-rule); }
  .guide-link { padding: 18px 2px; }
}
</style>
