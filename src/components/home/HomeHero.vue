<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getProfessor, getProfessorRoles, getProfessorRow, pick } from '../../utils/content.js'
import ScrollHint from './ScrollHint.vue'

const { locale } = useI18n()
const base = import.meta.env.BASE_URL

// 姓名固定中英文都顯示、不隨語言切換，所以不用 computed；沒有英文名就只顯示中文
const nameRow = getProfessorRow('name')
const nameZh = nameRow?.text_zh || ''
const nameEn = nameRow?.text_en || ''
const fullName = [nameZh, nameEn].filter(Boolean).join(' ')

// 【暫時】試算表還沒有 tagline 這一列時用的假資料，讓維護者先看到版面
// 只在「整列不存在」時使用；試算表加上這一列並同步後就以試算表為準（空白就不顯示）
// TODO：professor.json 出現 tagline 列之後，刪掉這段假資料與下面的 ?? TAGLINE_PLACEHOLDER
const TAGLINE_PLACEHOLDER = {
  text_zh: '以人為本的智慧服務，讓 AI 成為人的好夥伴',
  text_en: 'Human-centered AI, for smarter services',
}
const taglineRow = getProfessorRow('tagline') ?? TAGLINE_PLACEHOLDER

// 標語在「，」或「, 」之後切成幾段，每段不換行：放不下時只會在逗號後面換行
// 半形逗號切開的地方，畫面上要補回原本的空格
const taglineParts = computed(() => {
  const text = pick(taglineRow, 'text', locale.value)
  if (!text) return []
  return text.split(/(?<=，)|(?<=,)\s+/).filter(Boolean)
    .map((part, index, parts) => ({ text: part, space: index > 0 && parts[index - 1].endsWith(',') }))
})
const roles = computed(() => getProfessorRoles(locale.value))
const photo = getProfessor('photo', 'zh')   // 照片檔名只填在 text_zh
</script>

<template>
  <section class="hero full-screen">
    <div class="container hero-inner">
      <div class="hero-main">
        <!-- 收合時只有這一塊（中英文姓名）跟著移動與縮小，其他內容淡出 -->
        <div class="hero-head">
          <h1 class="hero-name">
            <span class="hero-name-zh" lang="zh-Hant">{{ nameZh }}</span>
            <span v-if="nameEn" class="hero-name-en" lang="en">{{ nameEn }}</span>
          </h1>
        </div>
        <p v-if="taglineParts.length" class="hero-tagline hero-fade">
          <template v-for="(part, index) in taglineParts" :key="index">{{ part.space ? ' ' : '' }}<span class="tagline-part">{{ part.text }}</span></template>
        </p>
        <!-- 職稱：外層 overflow: hidden 用來藏起每行最前面的分隔線（見下方樣式） -->
        <div v-if="roles.length" class="hero-roles hero-fade">
          <ul class="roles-list">
            <li v-for="role in roles" :key="role">{{ role }}</li>
          </ul>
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

/* 兩欄：左文字、右照片；照片右緣貼齊內容區右緣、上下置中
   照片寬度取「內容寬度的 40%」和「畫面高度扣掉導覽列的 60%」較小者，矮螢幕時照片不會高過一個畫面 */
.hero-inner {
  display: grid;
  grid-template-columns: minmax(0, 1fr) min(40%, calc((100vh - var(--nav-height)) * 0.6));
  gap: calc(48px * var(--home-scale));
  align-items: center;
  padding-top: calc(56px * var(--home-scale));
  padding-bottom: calc(56px * var(--home-scale));
}

/* 姓名：中文一行、英文一行，都是粗體 */
.hero-name { font-family: var(--font-hero); font-weight: 700; line-height: 1.2; }   /* 思源宋體只用在姓名與標語 */
.hero-name-zh {
  display: block;
  font-size: calc(clamp(2.8rem, 5.6vw, 4.4rem) * var(--home-scale));
  letter-spacing: 0.06em;
  color: var(--color-navy);
}
.hero-name-en {
  display: block;
  margin-top: calc(12px * var(--home-scale));
  font-size: calc(clamp(1.2rem, 1.9vw, 1.5rem) * var(--home-scale));
  color: var(--color-text-muted);
}

.hero-tagline {
  margin-top: calc(48px * var(--home-scale));
  font-family: var(--font-hero);
  font-size: calc(clamp(1.2rem, 2vw, 1.6rem) * var(--home-scale));
  font-weight: 500;
  line-height: 1.5;
  color: var(--color-navy);
  text-wrap: pretty;   /* 手機版自然換行時，避免最後一個字單獨一行 */
}
/* 721px 以上每段不換行：整句放得下就是一行，放不下只在逗號後面換行 */
@media (min-width: 721px) {
  .tagline-part { display: inline-block; white-space: nowrap; }
}

/* 職稱：黑體，項目之間細直線
   每項的直線畫在左邊，再把整串往左移「直線＋左內距」並由外層裁掉，
   所以每一行最前面的直線都看不到，行尾也不會多一條 */
.hero-roles { margin-top: calc(28px * var(--home-scale)); overflow: hidden; }
.roles-list {
  --role-pad: calc(14px * var(--home-scale));
  display: flex;
  flex-wrap: wrap;
  row-gap: 6px;
  margin: 0 0 0 calc(-1 * (var(--role-pad) + 1px));
  padding: 0;
  list-style: none;
  font-family: var(--font-sans);
  font-size: calc(0.95rem * var(--home-scale));
  font-weight: 600;
  line-height: 1.3;
  color: var(--color-navy);
}
.roles-list li { padding: 0 var(--role-pad); border-left: 1px solid var(--color-rule); }

/* 右欄：直式 4:5 照片 */
.hero-photo { display: block; width: 100%; aspect-ratio: 4 / 5; object-fit: cover; border-radius: var(--radius); }
.hero-photo-empty { background: var(--color-blue-soft); border: 1px solid var(--color-rule); }

/* 電腦版收合效果：--progress 由 HomeView 提供（0 = 整頁，1 = 收合完成）
   只用 transform 與 opacity，捲動時不會觸發重排 */
@media (min-width: 961px) and (min-height: 640px) and (prefers-reduced-motion: no-preference) {
  /* Hero 黏在導覽列下方不動，完整介紹從下方蓋上來，看起來就像 Hero 在縮短 */
  /* 寫成 .hero.full-screen 讓權重高於 base.css 的 .home-page .full-screen（position: relative） */
  .hero.full-screen {
    position: sticky;
    top: var(--nav-height);
    border-bottom: 0;          /* 分隔線改由完整介紹上緣提供，避免兩條線疊在一起 */
  }

  /* 中英文姓名：中心點移到上方 1/3 的正中央，並縮小到 60%
     --head-shift 由 HomeView 量測（Hero 內容上下置中，姓名的起始位置要看標語、職稱有幾行，CSS 算不出來）；
     量到之前先用「從畫面中央移到 1/6 處」的距離代替 */
  .hero-head {
    transform-origin: left center;
    transform:
      translateY(calc(var(--progress) * var(--head-shift, (var(--nav-height) - 100vh) / 3)))
      scale(calc(1 - 0.4 * var(--progress)));
  }

  /* 標語、職稱、照片、往下箭頭：在前 40% 的進度內淡出 */
  .hero-fade { opacity: max(0, 1 - 2.5 * var(--progress)); }
  .hero-photo-col { transform: translateY(calc(var(--progress) * -24px)); }

  /* 淡出後設為 hidden，滑鼠點不到、鍵盤 Tab 也不會停在看不見的元素上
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

/* 720px 以下：照片在最上方、滿版（抵銷 container 左右 16px 內距），下方依序為姓名、標語、職稱 */
@media (max-width: 720px) {
  .hero-inner { grid-template-columns: minmax(0, 1fr); gap: 28px; padding-top: 0; padding-bottom: 48px; }
  .hero-photo-col { order: -1; margin: 0 -16px; }
  .hero-photo { height: 92vw; aspect-ratio: auto; object-position: 50% 20%; border-radius: 0; }
  .hero-photo-empty { border: 0; border-bottom: 1px solid var(--color-rule); }
}
</style>
