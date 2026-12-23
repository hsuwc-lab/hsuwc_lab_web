<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getProfessor, getProfessorRow } from '../../utils/content.js'
import AcademicLinks from '../AcademicLinks.vue'
import ScrollHint from './ScrollHint.vue'

const { locale } = useI18n()
const base = import.meta.env.BASE_URL

// 姓名固定中英文都顯示、不隨語言切換，所以不用 computed；沒有英文名就只顯示中文
const nameRow = getProfessorRow('name')
const nameZh = nameRow?.text_zh || ''
const nameEn = nameRow?.text_en || ''
const fullName = [nameZh, nameEn].filter(Boolean).join(' ')

const title = computed(() => getProfessor('title', locale.value))
const bio = computed(() => getProfessor('short_bio', locale.value))
const photo = getProfessor('photo', 'zh')   // 照片檔名只填在 text_zh
</script>

<template>
  <section class="hero snap-full">
    <div class="container hero-inner">
      <div class="hero-main">
        <!-- 收合時只有這一塊（姓名與職稱）跟著移動與縮小，其他內容淡出 -->
        <div class="hero-head">
          <h1 class="hero-name">
            <span class="hero-name-part">{{ nameZh }}</span>
            <!-- 空格寫成 {{ ' ' }}：Vue 編譯時會拿掉標籤之間的空白，複製姓名時中英文會黏在一起 -->
            <template v-if="nameEn">{{ ' ' }}<span class="hero-name-part" lang="en">{{ nameEn }}</span></template>
          </h1>
          <p v-if="title" class="hero-role">{{ title }}</p>
        </div>
        <div class="hero-fade hero-extra">
          <p v-if="bio" class="hero-bio">{{ bio }}</p>
          <AcademicLinks />
        </div>
      </div>

      <div class="hero-photo-col hero-fade">
        <img v-if="photo" :src="`${base}images/professor/${photo}`" :alt="fullName" class="hero-photo" />
        <div v-else class="hero-photo hero-photo-empty" aria-hidden="true"></div>
      </div>
    </div>
    <!-- 包一層 hero-fade：收合時跟著淡出並設為 hidden，鍵盤不會停在被蓋住的箭頭上 -->
    <div class="hero-fade">
      <ScrollHint to="#profile" />
    </div>
  </section>
</template>

<style scoped>
.hero { background: var(--color-bg-soft); border-bottom: 1px solid var(--color-rule); }
/* Hero 的對齊點由外層舞台（HomeView 的 .home-stage）負責：收合時 Hero 是 sticky，標記會跟著黏住 */
.hero.snap-full::before { content: none; }
.hero-inner {
  display: grid;
  grid-template-columns: minmax(0, 1fr) calc(clamp(200px, 26%, 300px) * var(--home-scale));   /* 右欄只放照片 */
  gap: 56px;
  align-items: center;
  padding-top: 72px;
  padding-bottom: 64px;
}
.hero-main { container-type: inline-size; }   /* 讓姓名可以用 cqi（左欄寬度的百分比）設定字級 */
.hero-name { font-size: calc(clamp(2rem, 4.2vw, 3.2rem) * var(--home-scale)); font-weight: 300; line-height: 1.15; text-wrap: pretty; }
/* 720px 以上依左欄寬度縮小字級，中英文姓名盡量排成一行
   9cqi 約可讓「三個中文字＋十幾個英文字母」剛好一行；姓名更長時在中英文之間換行，不會超出版面 */
@media (min-width: 721px) {
  .hero-name { font-size: min(calc(3.2rem * var(--home-scale)), 9cqi); }
  .hero-name-part { white-space: nowrap; }   /* 要換行時只在中英文姓名之間換 */
}
.hero-role { margin-top: 10px; font-family: var(--font-display); font-style: italic; font-size: calc(clamp(1.05rem, 2vw, 1.3rem) * var(--home-scale)); color: var(--color-blue); }
.hero-extra { display: flex; flex-direction: column; gap: 18px; margin-top: 22px; }
.hero-extra:empty { display: none; }
.hero-bio { max-width: 36em; line-height: 1.8; color: var(--color-text); }

/* 右欄：左側細分隔線，直式 4:5 照片 */
.hero-photo-col { padding-left: 32px; border-left: 1px solid var(--color-rule); }
.hero-photo { width: 100%; aspect-ratio: 4 / 5; object-fit: cover; border-radius: var(--radius); }
.hero-photo-empty { background: var(--color-blue-soft); border: 1px solid var(--color-rule); }

/* 電腦版收合效果：--progress 由 HomeView 提供（0 = 整頁，1 = 收合完成）
   只用 transform 與 opacity，捲動時不會觸發重排 */
@media (min-width: 961px) and (min-height: 640px) and (prefers-reduced-motion: no-preference) {
  /* Hero 黏在導覽列下方不動，完整介紹從下方蓋上來，看起來就像 Hero 在縮短 */
  /* 寫成 .hero.snap-full 讓權重高於 base.css 的 .snap-page .snap-full（position: relative） */
  .hero.snap-full {
    position: sticky;
    top: var(--nav-height);
    border-bottom: 0;          /* 分隔線改由完整介紹上緣提供，避免兩條線疊在一起 */
  }

  /* 姓名與職稱：中心點移到上方 1/3 的正中央，並縮小到 60%
     --head-shift 由 HomeView 量測（姓名上下的內容高度不固定，CSS 算不出來）；
     量到之前先用「從畫面中央移到 1/6 處」的距離代替 */
  .hero-head {
    transform-origin: left center;
    transform:
      translateY(calc(var(--progress) * var(--head-shift, (var(--nav-height) - 100vh) / 3)))
      scale(calc(1 - 0.4 * var(--progress)));
  }

  /* 介紹、學術連結、照片：在前 40% 的進度內淡出 */
  .hero-fade { opacity: max(0, 1 - 2.5 * var(--progress)); }
  .hero-photo-col { transform: translateY(calc(var(--progress) * -24px)); }

  /* 淡出後設為 hidden，滑鼠點不到、鍵盤 Tab 也不會停在看不見的連結上
     40% = 收合距離（畫面高度扣掉導覽列的 2/3）的 40% */
  @supports (animation-timeline: view()) {
    .hero-fade {
      animation: hero-hide linear both;
      animation-timeline: --stage;
      animation-range: contain 0% contain calc((100vh - var(--nav-height)) * 2 / 3 * 0.4);
    }
  }
  .home-stage[data-collapsed] .hero-fade { visibility: hidden; }  /* JS 備援 */
}
@keyframes hero-hide {
  to { visibility: hidden; }
}

@media (max-width: 960px) {
  .hero-inner { gap: 40px; }
  .hero-photo-col { padding-left: 28px; }
}

/* 720px 以下：照片在上、文字在下，姓名自然換行 */
@media (max-width: 720px) {
  .hero-inner { grid-template-columns: minmax(0, 1fr); gap: 28px; padding-top: 40px; padding-bottom: 48px; }
  .hero-photo-col { order: -1; width: 160px; padding-left: 0; border-left: 0; }
}
</style>
