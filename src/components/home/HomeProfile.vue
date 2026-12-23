<script setup>
// 首頁的教授完整介紹（原本的教授介紹頁）；照片、姓名、職稱已在 Hero，這裡不重複
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getProfessorSection, getSetting } from '../../utils/content.js'
import ScrollHint from './ScrollHint.vue'

const { t, locale } = useI18n()

// 各項：id 對應試算表 section，label 對應介面文字，layout 決定怎麼排
//   text：一段一段的文字
//   period：左邊期間、右邊內容（學歷、經歷）
//   list：項目清單
const SECTIONS = [
  { id: '簡介', label: 'professor.bio', layout: 'text' },
  { id: '學歷', label: 'professor.education', layout: 'period' },
  { id: '經歷', label: 'professor.experience', layout: 'period' },
  { id: '研究專長', label: 'professor.expertise', layout: 'list' },
  { id: '開設課程', label: 'professor.courses', layout: 'list' },
  { id: '學術服務', label: 'professor.service', layout: 'list' },
  { id: 'Office Hours', label: 'professor.officeHours', layout: 'text' },
]

// 沒有內容的項目不顯示
const sections = computed(() =>
  SECTIONS
    .map((section) => {
      const items = getProfessorSection(section.id, locale.value)
      // 學歷、經歷整項都沒填期間時，不留左邊的期間欄
      return { ...section, items, hasPeriod: items.some((item) => item.period) }
    })
    .filter((section) => section.items.length > 0),
)

// 聯絡資訊：教授的聯絡資訊＋實驗室地址與地圖
const contacts = computed(() => getProfessorSection('聯絡資訊', locale.value))
const address = computed(() => getSetting('address', locale.value))
const mapUrl = computed(() => getSetting('map_url', locale.value))
</script>

<template>
  <section id="profile" class="section profile">
    <div class="container">
      <p class="eyebrow">Profile</p>
      <h2 class="section-title">{{ t('home.profile') }}</h2>

      <div v-if="sections.length || contacts.length || address" class="profile-rows">
        <div v-for="section in sections" :key="section.id" class="profile-row">
          <h3 class="profile-heading">{{ t(section.label) }}</h3>

          <div v-if="section.layout === 'text'">
            <p v-for="(item, index) in section.items" :key="index" class="profile-text">{{ item.text }}</p>
          </div>

          <dl v-else-if="section.layout === 'period'" class="timeline" :class="{ 'no-period': !section.hasPeriod }">
            <div v-for="(item, index) in section.items" :key="index" class="timeline-row">
              <dt v-if="section.hasPeriod">{{ item.period }}</dt>
              <dd>{{ item.text }}</dd>
            </div>
          </dl>

          <ul v-else class="profile-list">
            <li v-for="(item, index) in section.items" :key="index">{{ item.text }}</li>
          </ul>
        </div>

        <div v-if="contacts.length || address" class="profile-row">
          <h3 class="profile-heading">{{ t('professor.contact') }}</h3>
          <div class="profile-contact">
            <p v-for="(item, index) in contacts" :key="index">{{ item.text }}</p>
            <p v-if="address">{{ address }}</p>
            <p v-if="address && mapUrl">
              <a :href="mapUrl" target="_blank" rel="noopener">{{ t('common.openMap') }}</a>
            </p>
          </div>
        </div>
      </div>
    </div>
    <ScrollHint to="#research" />
  </section>
</template>

<style scoped>
/* 每一項一列：左邊項目名稱、右邊內容，列與列之間細線分隔 */
.profile-rows { margin-top: 28px; border-top: 2px solid var(--color-navy); }
.profile-row {
  display: grid;
  grid-template-columns: calc(200px * var(--home-scale)) minmax(0, 1fr);
  gap: 32px;
  padding: calc(22px * var(--home-scale)) 0;
}
.profile-row + .profile-row { border-top: 1px solid var(--color-rule); }
.profile-heading {
  padding-top: 3px;   /* 小字標題和右邊第一行文字對齊 */
  font-family: var(--font-sans);
  font-size: calc(0.8rem * var(--home-scale));
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--color-blue);
}

.profile-text { max-width: 42em; line-height: 1.8; }
.profile-text + .profile-text { margin-top: 12px; }

.timeline { margin: 0; }
.timeline-row { display: grid; grid-template-columns: calc(140px * var(--home-scale)) minmax(0, 1fr); gap: 16px; padding: 3px 0; }
.timeline-row dt { font-variant-numeric: tabular-nums; color: var(--color-text-muted); }
.timeline-row dd { margin: 0; }
.timeline.no-period .timeline-row { grid-template-columns: minmax(0, 1fr); }

.profile-list { padding-left: 1.2em; }
.profile-list li + li { margin-top: 4px; }

.profile-contact p { overflow-wrap: anywhere; }
.profile-contact p + p { margin-top: 4px; }

/* 電腦版收合效果：完整介紹從下方蓋到 Hero 上，收合完成時佔畫面下方 2/3
   高度依內容，可以自由捲動；最少 2/3 個畫面高，內容很少時 Hero 仍能完整收合 */
@media (min-width: 961px) and (min-height: 640px) and (prefers-reduced-motion: no-preference) {
  .profile {
    position: relative;
    z-index: 1;                              /* 疊在黏住的 Hero 上面 */
    min-height: calc((100vh - var(--nav-height)) * 2 / 3);
    background: var(--color-bg);             /* 不透明，才蓋得住 Hero */
    border-top: 1px solid var(--color-rule);
  }
}

/* 720px 以下：項目名稱在上、內容在下 */
@media (max-width: 720px) {
  .profile-row { grid-template-columns: minmax(0, 1fr); gap: 10px; }
  .timeline-row { grid-template-columns: minmax(0, 1fr); gap: 0; }
  .timeline-row + .timeline-row { margin-top: 6px; }
}
</style>
