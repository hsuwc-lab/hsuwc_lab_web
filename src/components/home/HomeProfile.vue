<script setup>
// 首頁的教授完整介紹（原本的教授介紹頁）；照片、姓名、職稱已在 Hero，這裡不重複
// 簡介在 Hero（HomeHero.vue），這裡不重複
// 版面：左欄是學歷、經歷、研究專長、開設課程、學術服務，右欄是聯絡資訊（淺底區塊）
// 電腦版收合效果啟用時佔滿一個畫面，內容較多時自動長高
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getAcademicLinks, getProfessorSection, getResearchAreas, getSetting, hasHomeHonors, pick } from '../../utils/content.js'
import AcademicLinks from '../AcademicLinks.vue'
import CopyButton from '../CopyButton.vue'
import ResearchIcon from '../ResearchIcon.vue'
import ScrollHint from './ScrollHint.vue'
import ProfessorName from './ProfessorName.vue'

const { t, locale } = useI18n()

// 往下箭頭：③ 成就與榮譽沒有資料、整個不顯示時，直接到 ④ 訪客導覽
const nextSection = hasHomeHonors() ? '#honors' : '#guide'

// 取某個 section 的項目（依目前語言、依 order 排序，空白的不要）
const section = (id) => computed(() => getProfessorSection(id, locale.value))

// 研究專長：直接讀研究領域（research 分頁，和研究成果頁左欄同一份），不在 professor 分頁另外填
// 每一項連到研究成果頁並勾選該領域
const expertise = computed(() =>
  getResearchAreas().map((area) => ({ id: area.id, icon: area.icon, title: pick(area, 'title', locale.value) })),
)
const officeHours = section('Office Hours')
const contacts = section('聯絡資訊')

// 學歷、經歷：左邊期間、右邊內容；整項都沒填期間時不留期間欄
const TIMELINES = [
  { id: '學歷', label: 'professor.education' },
  { id: '經歷', label: 'professor.experience' },
]
const timelines = computed(() =>
  TIMELINES
    .map((item) => {
      const items = getProfessorSection(item.id, locale.value)
      return { ...item, items, hasPeriod: items.some((row) => row.period) }
    })
    .filter((item) => item.items.length),
)

// 左欄研究專長下方的兩個清單
const LISTS = [
  { id: '開設課程', label: 'professor.courses' },
  { id: '學術服務', label: 'professor.service' },
]
const lists = computed(() =>
  LISTS
    .map((item) => ({ ...item, items: getProfessorSection(item.id, locale.value) }))
    .filter((item) => item.items.length),
)

const address = computed(() => getSetting('address', locale.value))
const mapUrl = computed(() => getSetting('map_url', locale.value))

// 聯絡資訊的每一列是試算表裡的一段文字，例如「Email：hsuwc@…」「電話：03-…」
// 有「名稱：內容」的格式就拆成兩欄顯示（全形或半形冒號都可以）；網址開頭的 https: 不算名稱
// 內容是 Email 時，旁邊加上複製按鈕
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const contactRows = computed(() =>
  contacts.value.map((item) => {
    const match = item.text.match(/^([^:：]{1,20})[:：]\s*(.+)$/)
    const hasLabel = match && !/^https?$/i.test(match[1].trim())
    const value = hasLabel ? match[2].trim() : item.text
    return { label: hasLabel ? match[1].trim() : '', value, isEmail: EMAIL.test(value) }
  }),
)

const hasContact = computed(() => contactRows.value.length || officeHours.value.length || address.value)
// 學術連結（ORCID、Google Scholar、Scopus、CV）：和研究成果頁共用 AcademicLinks.vue，只顯示有填的；都沒填就整塊不顯示
const hasLinks = computed(() => getAcademicLinks(locale.value).length > 0)
const hasSide = computed(() => hasContact.value || hasLinks.value)
const hasMain = computed(() => timelines.value.length || expertise.value.length || lists.value.length)
</script>

<template>
  <section id="profile" class="section profile">
    <div class="container">
      <p class="eyebrow profile-eyebrow">Profile</p>
      <h2 class="section-title profile-title">{{ t('home.profile') }}</h2>
      <!-- 電腦版收合動畫啟用時，標題改成教授姓名：Hero 的姓名一路縮小移到這裡（HomeView.vue 的 updateName）
           這一份只是視覺（aria-hidden），姓名的 h1 在 Hero；「教授介紹」改為只給螢幕閱讀器 -->
      <div class="profile-name" aria-hidden="true">
        <ProfessorName />
      </div>

      <div v-if="hasMain || hasSide" class="profile-grid" :class="{ 'is-single': !hasMain || !hasSide }">
        <!-- 左欄：主要內容 -->
        <div v-if="hasMain" class="profile-main">
          <section v-for="timeline in timelines" :key="timeline.id" class="block">
            <h3 class="block-heading">{{ t(timeline.label) }}</h3>
            <dl class="timeline" :class="{ 'no-period': !timeline.hasPeriod }">
              <div v-for="(item, index) in timeline.items" :key="index" class="timeline-row">
                <dt v-if="timeline.hasPeriod">{{ item.period }}</dt>
                <dd>{{ item.text }}</dd>
              </div>
            </dl>
          </section>

          <section v-if="expertise.length" class="block">
            <h3 class="block-heading">{{ t('professor.expertise') }}</h3>
            <ul class="expertise">
              <li v-for="item in expertise" :key="item.id">
                <RouterLink :to="{ name: 'research', query: { area: item.id } }">
                  <ResearchIcon :name="item.icon" class="expertise-icon" />{{ item.title }}<span class="expertise-arrow" aria-hidden="true">→</span>
                </RouterLink>
              </li>
            </ul>
          </section>

          <section v-for="list in lists" :key="list.id" class="block">
            <h3 class="block-heading">{{ t(list.label) }}</h3>
            <ul class="plain-list">
              <li v-for="(item, index) in list.items" :key="index">{{ item.text }}</li>
            </ul>
          </section>
        </div>

        <!-- 右欄：聯絡資訊（和其他內容分開，白底區塊）＋學術連結 -->
        <aside v-if="hasSide" class="profile-side">
          <section v-if="hasContact" class="contact">
            <h3 class="block-heading">{{ t('professor.contact') }}</h3>
            <dl class="contact-list">
              <div v-for="(row, index) in contactRows" :key="`c${index}`" class="contact-row">
                <dt v-if="row.label">{{ row.label }}</dt>
                <dd>
                  <span class="contact-value">{{ row.value }}</span>
                  <CopyButton v-if="row.isEmail" :text="row.value" class="contact-copy" />
                </dd>
              </div>
              <div v-if="officeHours.length" class="contact-row">
                <dt>{{ t('professor.officeHours') }}</dt>
                <dd v-for="(item, index) in officeHours" :key="`o${index}`">{{ item.text }}</dd>
              </div>
              <div v-if="address" class="contact-row">
                <dt>{{ t('professor.address') }}</dt>
                <dd>
                  <span class="contact-value">{{ address }}</span>
                  <!-- 地圖圖示：在新分頁開啟 Google 地圖；外觀同 Email 旁的複製按鈕（細線圖示、輔助藍） -->
                  <a
                    v-if="mapUrl"
                    :href="mapUrl"
                    target="_blank"
                    rel="noopener"
                    class="icon-btn contact-icon"
                    :aria-label="t('common.openMap')"
                    :title="t('common.openMap')"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.5"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
                      <circle cx="12" cy="10" r="2.3" />
                    </svg>
                  </a>
                </dd>
              </div>
            </dl>
          </section>

          <section v-if="hasLinks" class="block side-links">
            <h3 class="block-heading">{{ t('academic.label') }}</h3>
            <AcademicLinks />
          </section>
        </aside>
      </div>
    </div>
    <ScrollHint :to="nextSection" />
  </section>
</template>

<style scoped>
/* 底色和 Hero 相同（淺藍灰），兩頁看起來是同一張紙 */
.profile { background: var(--color-bg-soft); }

/* 標題位置的教授姓名：平常不顯示，只有收合動畫啟用時取代「Profile／教授介紹」
   --pname-k 是相對 Hero 姓名的大小；寬度依內容，transform 以左上角為準（動畫要和 Hero 的姓名對齊） */
.profile-name { display: none; --pname-k: 0.64; width: fit-content; transform-origin: 0 0; }

/* 兩欄：左欄主要內容較寬、右欄聯絡資訊；上方一條深藍粗線 */
.profile-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.8fr) minmax(0, 1fr);
  gap: calc(56px * var(--home-scale));
  margin-top: calc(24px * var(--home-scale));
  padding-top: calc(28px * var(--home-scale));
  border-top: 2px solid var(--color-navy);
}
.profile-grid.is-single { grid-template-columns: minmax(0, 1fr); }
/* 左欄向右縮排，和上方的姓名標題、深藍粗線錯開，層次較清楚 */
.profile-main { padding-left: calc(40px * var(--home-scale)); }

.block + .block { margin-top: calc(26px * var(--home-scale)); }
/* 項目名稱：小型藍色標籤 */
.block-heading {
  margin-bottom: 10px;
  font-family: var(--font-sans);
  font-size: calc(0.78rem * var(--home-scale));
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--color-blue);
}

/* 學歷、經歷：每筆一列，只用間距分開（不加分隔線） */
.timeline { margin: 0; }
.timeline-row {
  display: grid;
  grid-template-columns: calc(130px * var(--home-scale)) minmax(0, 1fr);
  gap: 16px;
  padding: 3px 0;
}
.timeline-row dt { font-variant-numeric: tabular-nums; color: var(--color-text-muted); }
.timeline-row dd { margin: 0; }
.timeline.no-period .timeline-row { grid-template-columns: minmax(0, 1fr); }

/* 研究專長：標籤 */
.expertise { display: flex; flex-wrap: wrap; gap: 8px; padding: 0; list-style: none; }
.expertise a {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 12px;
  font-size: calc(0.9rem * var(--home-scale));
  color: var(--color-navy);
  text-decoration: none;
  background: var(--color-bg);
  border: 1px solid var(--color-rule);
  border-radius: var(--radius);
  transition: border-color 0.15s, background-color 0.15s;
}
/* 蓋過 ResearchIcon.vue 預設的大小 */
.expertise .expertise-icon { width: 16px; height: 16px; color: var(--color-blue); }
/* 滑鼠移上去或鍵盤停下時才出現「→」，提示可以點 */
.expertise-arrow { color: var(--color-blue); opacity: 0; transform: translateX(-3px); transition: opacity 0.15s, transform 0.15s; }
.expertise a:hover, .expertise a:focus-visible { color: var(--color-navy); background: var(--color-blue-soft); border-color: var(--color-blue); }
.expertise a:hover .expertise-arrow, .expertise a:focus-visible .expertise-arrow { opacity: 1; transform: none; }
@media (prefers-reduced-motion: reduce) {
  .expertise a, .expertise-arrow { transition: none; }
}

/* 聯絡資訊：完整介紹的底色和 Hero 一樣是淺藍灰，這裡用白底和其他內容分開 */
.contact {
  padding: calc(22px * var(--home-scale)) calc(24px * var(--home-scale));
  background: var(--color-bg);
  border-top: 2px solid var(--color-blue);
  border-radius: 0 0 var(--radius) var(--radius);
}
.contact-list { margin: 0; }
.contact-row + .contact-row { margin-top: 14px; }
.contact-row dt { font-size: calc(0.8rem * var(--home-scale)); color: var(--color-text-muted); }
.contact-row dd { margin: 2px 0 0; overflow-wrap: anywhere; }
.contact-row dd:has(.contact-copy, .contact-icon) { display: flex; align-items: center; gap: 4px; }
.contact-value { min-width: 0; color: var(--color-navy); user-select: all; }   /* 點一下就能全選，方便手動複製 */
.contact-copy, .contact-icon { flex: none; margin: -6px 0; }   /* 按鈕的點擊範圍不撐高這一行 */
/* 學術連結：聯絡資訊區塊下方，左右內距和聯絡資訊的文字對齊 */
.side-links { margin-top: calc(24px * var(--home-scale)); padding: 0 calc(24px * var(--home-scale)); }

/* 地圖圖示連結：和 CopyButton.vue 的 .copy-btn 同樣的大小與顏色 */
.icon-btn { display: inline-flex; padding: 6px; color: var(--color-blue); border-radius: var(--radius); }
.icon-btn:hover { color: var(--color-blue); background: var(--color-blue-soft); }
.icon-btn:focus-visible { outline: 2px solid var(--color-blue); outline-offset: 2px; }
.icon-btn svg { width: 18px; height: 18px; }

.plain-list { padding: 0; list-style: none; }
.plain-list li { padding: 3px 0; }

/* 電腦版收合效果：完整介紹從下方上升，最後蓋住整個 Hero、佔滿一個畫面（內容垂直置中）
   內容比畫面高時自動長高，可以自由捲動（utils/homeSnap.js 的自由捲動區） */
@media (min-width: 961px) and (min-height: 640px) and (prefers-reduced-motion: no-preference) {
  .profile {
    position: relative;
    z-index: 1;                              /* 疊在黏住的 Hero 上面 */
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-height: calc(100vh - var(--nav-height));
    padding-top: 40px;
    padding-bottom: 56px;                    /* 下內距要放得下往下箭頭 */
    /* 底色和 Hero 相同、不加上緣分隔線：蓋上來時看不出交界，姓名移動時不會被切成兩半 */
    background: var(--color-bg-soft);        /* 不透明，才蓋得住 Hero */
  }
  .profile > .container { width: 100%; }
  .profile-name { display: block; }
  .profile-eyebrow { display: none; }
  /* 「教授介紹」只給螢幕閱讀器（畫面上由姓名取代），區塊仍有標題 */
  .profile-title {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}
/* 矮螢幕（例如 1280×720 的筆電）：縮小標題與間距，讓目前的資料量放得進一個畫面 */
@media (min-width: 961px) and (min-height: 640px) and (max-height: 800px) and (prefers-reduced-motion: no-preference) {
  .profile { padding-top: 24px; padding-bottom: 44px; }
  .profile .section-title { font-size: 1.75rem; }
  .profile-grid { margin-top: 14px; padding-top: 18px; }
  .block + .block { margin-top: 16px; }
  .block-heading { margin-bottom: 6px; }
  .timeline-row, .plain-list li { padding: 2px 0; }
  .contact { padding: 16px 20px; }
  .contact-row + .contact-row { margin-top: 8px; }
}

/* 960px 以下：上下排列，聯絡資訊在主要內容下方 */
@media (max-width: 960px) {
  .profile-main { padding-left: 24px; }
  .profile-grid { grid-template-columns: minmax(0, 1fr); gap: 36px; }
}

/* 720px 以下：期間在上、內容在下 */
@media (max-width: 720px) {
  .profile-main { padding-left: 0; }   /* 手機寬度窄，不縮排 */
  .timeline-row { grid-template-columns: minmax(0, 1fr); gap: 0; }
}
</style>
