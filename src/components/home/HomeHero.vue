<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getProfessor, getProfessorRow, getProfessorSection, photoUrl, pick } from '../../utils/content.js'
import ScrollHint from './ScrollHint.vue'
import ProfessorName from './ProfessorName.vue'
import HeroTeam from './HeroTeam.vue'

const { locale } = useI18n()

// 照片的 alt：中英文姓名（姓名本身由 ProfessorName.vue 顯示）
const fullName = computed(() => {
  const nameRow = getProfessorRow('name')
  return [nameRow?.text_zh, nameRow?.text_en].filter(Boolean).join(' ')
})

// 標語：professor 基本資料的 tagline（選填，沒有這一列或空白時不顯示）
const taglineRow = computed(() => getProfessorRow('tagline'))

// 標語在「，」或「, 」之後切成幾段，每段不換行：放不下時只會在逗號後面換行
// 半形逗號切開的地方，畫面上要補回原本的空格
const taglineParts = computed(() => {
  const text = pick(taglineRow.value, 'text', locale.value)
  if (!text) return []
  return text.split(/(?<=，)|(?<=,)\s+/).filter(Boolean)
    .map((part, index, parts) => ({ text: part, space: index > 0 && parts[index - 1].endsWith(',') }))
})
// 多個職稱（roles，例如「教授｜研究中心主任」）：title 已經在姓名行，只有試算表填了 roles 才另外列出
const roles = computed(() =>
  getProfessor('roles', locale.value).split(/[｜|]/).map((part) => part.trim()).filter(Boolean),
)

// 簡介：放在標語下方（較小的字）；試算表 professor「簡介」可以有好幾段
const bio = computed(() => getProfessorSection('簡介', locale.value))
const photo = computed(() => getProfessor('photo', 'zh'))   // 照片檔名只填在 text_zh
</script>

<template>
  <section class="hero full-screen">
    <div class="container hero-inner">
      <!-- 左欄：照片在上、職稱＋姓名在下 -->
      <div class="hero-main">
        <div class="hero-photo-col hero-fade">
          <img v-if="photo" :src="photoUrl('professor', photo)" :alt="fullName" class="hero-photo" data-edit="professor:基本資料|photo" />
          <div v-else class="hero-photo hero-photo-empty" aria-hidden="true" data-edit="professor:基本資料|photo"></div>
        </div>
        <!-- 電腦版收合時，這裡的姓名由完整介紹標題那一份接手（見 HomeView.vue 的 updateName），本身改為透明 -->
        <div class="hero-head" data-edit="professor:基本資料|name">
          <ProfessorName tag="h1" />
        </div>
        <!-- 職稱：外層 overflow: hidden 用來藏起每行最前面的分隔線（見下方樣式） -->
        <div v-if="roles.length" class="hero-roles hero-fade" data-edit="professor:基本資料|roles">
          <ul class="roles-list">
            <li v-for="role in roles" :key="role">{{ role }}</li>
          </ul>
        </div>
      </div>

      <!-- 右欄：標語＋簡介＋研究團隊（教授帶領的學生，接在教授自己的介紹下面） -->
      <div class="hero-intro hero-fade">
        <p v-if="taglineParts.length" class="hero-tagline" data-edit="professor:基本資料|tagline">
          <template v-for="(part, index) in taglineParts" :key="index">{{ part.space ? ' ' : '' }}<span class="tagline-part">{{ part.text }}</span></template>
        </p>
        <p v-for="(item, index) in bio" :key="index" class="hero-bio" data-edit="professor:簡介">{{ item.text }}</p>
        <HeroTeam />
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

/* 兩欄：左欄照片＋姓名是主角（依內容寬度，照片與姓名都比右欄的字大）、右欄標語＋簡介是輔助（限制寬度），上下置中 */
.hero-inner {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: calc(72px * var(--home-scale));
  align-items: center;
  padding-top: calc(56px * var(--home-scale));
  padding-bottom: calc(56px * var(--home-scale));
}

/* 照片：直式 4:5，放在姓名上方
   寬度取 300px 和「畫面高度扣掉導覽列的 42%」較小者，矮螢幕時照片＋姓名仍放得進一個畫面 */
.hero-photo-col {
  width: min(calc(300px * var(--home-scale)), calc((100vh - var(--nav-height)) * 0.42));
  margin-bottom: calc(28px * var(--home-scale));
}
.hero-photo { display: block; width: 100%; aspect-ratio: 4 / 5; object-fit: cover; border-radius: var(--radius); }
.hero-photo-empty { background: var(--color-blue-soft); border: 1px solid var(--color-rule); }

/* 姓名寬度依內容（收合動畫量測姓名的大小時要用） */
.hero-head { width: fit-content; }

/* 右欄：左邊一條細線和姓名欄分開 */
.hero-intro { max-width: 34em; padding-left: calc(40px * var(--home-scale)); border-left: 1px solid var(--color-rule); }

/* 標語：右欄的標題，比姓名小 */
.hero-tagline {
  font-family: var(--font-hero);
  font-size: calc(clamp(1.3rem, 2vw, 1.75rem) * var(--home-scale));
  font-weight: 500;
  line-height: 1.45;
  color: var(--color-navy);
  text-wrap: pretty;   /* 單一段比畫面還寬、只好在段內換行時，避免最後一個字單獨一行 */
}
/* 每段是 inline-block：整句放得下就是一行，放不下時先在逗號後面換行，不會在句子中間斷開
   手機版不加 nowrap：某一段比畫面還寬時才在段內換行，不會撐出橫向捲動 */
.tagline-part { display: inline-block; }
/* 721px 以上每段不換行 */
@media (min-width: 721px) {
  .tagline-part { white-space: nowrap; }
}

/* 簡介：標語下方的較小字 */
.hero-bio {
  max-width: 34em;
  margin-top: calc(24px * var(--home-scale));
  font-size: calc(0.98rem * var(--home-scale));
  line-height: 1.85;
  color: var(--color-text-muted);
}
.hero-bio + .hero-bio { margin-top: 12px; }
.hero-bio:first-child { margin-top: 0; }   /* 沒有標語時 */
.hero-tagline + .hero-bio { margin-top: calc(28px * var(--home-scale)); }

/* 職稱（只有試算表填了 roles 才顯示）：黑體，項目之間細直線
   每項的直線畫在左邊，再把整串往左移「直線＋左內距」並由外層裁掉，
   所以每一行最前面的直線都看不到，行尾也不會多一條 */
.hero-roles { margin-top: calc(20px * var(--home-scale)); overflow: hidden; }
/* 左欄寬度依內容（auto）：職稱可以把左欄撐得比照片寬一點，中文職稱才排得成一行；
   但最多 360px，英文職稱很長時才不會把右欄擠出畫面（放不下時在職稱之間換行） */
.hero-roles { width: max-content; max-width: calc(360px * var(--home-scale)); }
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

  /* 職稱＋姓名：收合時由完整介紹標題那一份（疊在這裡、一樣大）接手，一路縮小、移到完整介紹的標題位置
     （HomeView.vue 的 updateName）；接手後這裡的姓名改為透明，但保留在原位與無障礙樹裡（h1） */
  .home-stage[data-name-fly] .hero-head { opacity: 0; }

  /* 照片、標語、簡介、職稱列、往下箭頭：在前 40% 的進度內淡出 */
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

/* 960px 以下：欄距縮小 */
@media (max-width: 960px) {
  .hero-inner { gap: 40px; }
  .hero-intro { padding-left: 28px; }
}

/* 720px 以下：上下排列，依序為照片、姓名、標語、簡介 */
@media (max-width: 720px) {
  .hero-inner { grid-template-columns: minmax(0, 1fr); gap: 28px; padding-top: 40px; padding-bottom: 48px; }
  .hero-photo-col { width: min(200px, 50vw); margin-bottom: 20px; }
  .hero-intro { padding-left: 0; border-left: 0; }
  .hero-roles { max-width: 100%; }   /* 單欄時最寬到畫面寬，不撐出橫向捲動 */
}
</style>
