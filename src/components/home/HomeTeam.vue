<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getCurrentMembers } from '../../utils/content.js'
import defaultAvatar from '../../assets/default-avatar.svg'
import ScrollRow from '../ScrollRow.vue'

const { t } = useI18n()
const base = import.meta.env.BASE_URL

// 左欄：訪客導覽，依來訪目的分流到對應頁面
const GUIDE = [
  { label: 'home.guide.collaboration', to: { name: 'research' } },
  { label: 'home.guide.admissions', to: { name: 'people', hash: '#join' } },
  { label: 'home.guide.undergrad', to: { name: 'undergrad' } },
]

// 右欄：現任成員（已排好序）
const members = computed(() =>
  getCurrentMembers().map((member) => ({
    id: member.id,
    nameZh: member.name_zh,
    nameEn: member.name_en,
    degree: t(`degrees.${member.degree}`),
    photo: member.photo,
  })),
)
</script>

<template>
  <section id="team" class="section team full-screen">
    <div class="container duo">
      <!-- 左欄：訪客導覽 -->
      <div class="col">
        <p class="eyebrow">Visitor Guide</p>
        <h2 class="section-title">{{ t('home.visitorGuide') }}</h2>
        <ul class="guide">
          <li v-for="item in GUIDE" :key="item.label">
            <RouterLink :to="item.to" class="guide-link">{{ t(item.label) }}</RouterLink>
          </li>
        </ul>
      </div>

      <!-- 右欄：研究團隊 -->
      <div class="col col-team">
        <ScrollRow :label="t('home.teamList')" :step="4">
          <template #head>
            <p class="eyebrow">Our People</p>
            <h2 class="section-title">{{ t('home.meetTeam') }}</h2>
          </template>

          <div v-for="member in members" :key="member.id" class="person">
            <img :src="member.photo ? `${base}images/members/${member.photo}` : defaultAvatar" alt="" class="avatar" />
            <p class="person-name">{{ member.nameZh }}</p>
            <!-- 沒有英文名時保留一行空白，讓每格的學籍身分對齊同一高度 -->
            <p class="person-name-en" :aria-hidden="!member.nameEn">{{ member.nameEn || ' ' }}</p>
            <p class="person-degree">{{ member.degree }}</p>
          </div>

          <RouterLink :to="{ name: 'people', hash: '#join' }" class="person person-join">
            <div class="avatar" aria-hidden="true">+</div>
            <p class="person-name">{{ t('home.joinUs') }}</p>
            <p class="person-degree">{{ t('home.viewTeam') }}</p>
          </RouterLink>
        </ScrollRow>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* 淺藍底；電腦版和下方的 Footer 合為一頁：高度是一個畫面扣掉 Footer，內容在淺藍底中垂直置中
   Footer 高度隨內容與語言改變，由 HomeView 量測後寫進 --home-footer-height（量到之前當作 0，最多高出一個 Footer） */
.team { background: var(--color-bg-soft); border-top: 1px solid var(--color-rule); }
@media (min-width: 961px) and (min-height: 640px) {
  /* 寫成 .team.full-screen 讓權重高於 base.css 的 .home-page .full-screen */
  .team.full-screen {
    min-height: calc(100vh - var(--nav-height) - var(--home-footer-height, 0px));
    /* 內容已由 flex 垂直置中，上下內距只是最少留白；矮螢幕（例如 1280×720）縮小，⑤＋Footer 才放得進一個畫面 */
    padding-top: min(72px, 6vh);
    padding-bottom: min(72px, 6vh);
  }
}

/* 左右雙欄，中間細分隔線 */
.duo { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr); gap: 56px; }   /* 右欄較寬，讓四格頭像放得下較大尺寸 */
.col-team { padding-left: 56px; border-left: 1px solid var(--color-rule); min-width: 0; }

.guide { margin-top: 24px; padding: 0; list-style: none; border-top: 1px solid var(--color-rule); }
.guide li { border-bottom: 1px solid var(--color-rule); }
.guide-link {
  display: block;
  padding: calc(16px * var(--home-scale)) 2px;
  font-family: var(--font-display);
  font-size: calc(1.15rem * var(--home-scale));
  color: var(--color-navy);
  text-decoration: none;
}
.guide-link:hover { color: var(--color-blue); text-decoration: underline; text-underline-offset: 4px; }

.person {
  flex: 0 0 calc((100% - 48px) / 4);   /* 四格加三個間距剛好佔滿 */
  scroll-snap-align: start;
  text-align: center;
  color: inherit;
  text-decoration: none;
}
.avatar {
  display: grid;
  place-items: center;
  width: min(calc(120px * var(--home-scale)), 100%);   /* 960～1100px 之間格子較窄時，避免頭像超出格子 */
  aspect-ratio: 1;
  margin: 0 auto 12px;
  object-fit: cover;
  font-family: var(--font-display);
  font-size: calc(2rem * var(--home-scale));
  color: var(--color-navy);
  background: var(--color-blue-soft);
  border: 1px solid var(--color-rule);
  border-radius: 50%;
}
.person-name { font-size: calc(1.05rem * var(--home-scale)); font-weight: 600; line-height: 1.4; }
.person-degree { margin-top: 2px; font-size: calc(0.875rem * var(--home-scale)); color: var(--color-text-muted); }

/* Join us：虛線圓框 */
.person-join .avatar { font-family: var(--font-sans); color: var(--color-blue); background: var(--color-bg); border: 1px dashed var(--color-blue); }
.person-join .person-name, .person-join .person-degree { color: var(--color-blue); }
.person-join:hover .avatar { background: var(--color-blue-soft); }

@media (max-width: 960px) {
  .duo { grid-template-columns: minmax(0, 1fr); gap: 48px; }
  .col-team { padding-left: 0; padding-top: 48px; border-left: 0; border-top: 1px solid var(--color-rule); }
}
@media (max-width: 720px) {
  .person { flex-basis: calc((100% - 32px) / 2.5); }   /* 手機約顯示兩個半 */
  /* 手機版維持原本的尺寸 */
  .avatar { width: 96px; margin-bottom: 10px; font-size: 1.6rem; }
  .person-name { font-size: 0.95rem; }
  .person-degree { margin-top: 0; font-size: 0.8rem; }
}
</style>