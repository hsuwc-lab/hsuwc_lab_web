<!-- 研究成果頁：研究計畫與研究著作兩個分頁；左欄依本室研究領域與合作主題篩選，清單上方是研究領域介紹橫幅，最下方是分享列 -->

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import PageHeader from '../components/PageHeader.vue'
import AcademicLinks from '../components/AcademicLinks.vue'
import ShareBar from '../components/ShareBar.vue'
import QrDialog from '../components/QrDialog.vue'
import CopyButton from '../components/CopyButton.vue'
import ResearchFilters from '../components/research/ResearchFilters.vue'
import CollabFilter from '../components/research/CollabFilter.vue'
import ResearchAreaBanner from '../components/research/ResearchAreaBanner.vue'
import ProjectList from '../components/research/ProjectList.vue'
import PublicationList from '../components/research/PublicationList.vue'
import FeaturedPublications from '../components/research/FeaturedPublications.vue'
import {
  areaKeys, collabKeys, collabQuery, getCollabOptions, getFeaturedPublications, getProjects, getPublications, getResearchAreas,
  getSetting, matchesSide, parseAreaQuery, parseCollabQuery, pick,
} from '../utils/content.js'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()

// 目前分頁寫在網址 ?tab=pubs，分享連結、重新整理、上一頁都能回到同一個分頁
// 沒有 tab 或值不認得時一律顯示研究計畫
const currentTab = computed(() => (route.query.tab === 'pubs' ? 'pubs' : 'projects'))

// 切換分頁時保留網址上其他的篩選參數（例如 ?area=hci、?fields=health），只換 tab
// 研究計畫是預設分頁，網址不寫 tab，讓連結短一點
const tabs = computed(() => [
  { key: 'projects', label: t('research.projects'), to: { name: 'research', query: { ...route.query, tab: undefined } } },
  { key: 'pubs', label: t('research.publications'), to: { name: 'research', query: { ...route.query, tab: 'pubs' } } },
])

// 「清除篩選」：清掉所有篩選條件（領域、年份、類型、合作主題），但停在目前的分頁
const clearTo = computed(() => ({
  name: 'research',
  query: currentTab.value === 'pubs' ? { tab: 'pubs' } : {},
}))

// settings 的文字（中英文依語言）
const intro = computed(() => getSetting('collab_intro', locale.value))
const openText = computed(() => getSetting('collab_open_text', locale.value))
const email = computed(() => getSetting('email', locale.value))

// ===== 篩選條件 =====
// 資料只在建置時決定，讀一次就好
const allProjects = getProjects()
const allPublications = getPublications()
const allRows = computed(() => (currentTab.value === 'pubs' ? allPublications : allProjects))

// 年份、類型（只有研究著作；清單上方的下拉選單）
function matchesYearType(item) {
  if (currentTab.value !== 'pubs') return true
  const year = Number(route.query.year) || 0
  const type = route.query.type || ''
  return (!year || item.year === year) && (!type || item.type === type)
}

// 本室研究領域（左欄第一組，可複選，符合任一個）：?area=hci,healthcare
const areaIds = computed(() => parseAreaQuery(route.query))

// ===== 第二層篩選：合作主題（左欄核取方塊） =====
// 網址：?fields=a,b（符合任一個）、加上 &match=all（全部都要有）；「我的領域不在這裡」是 ?fields=none
const collab = computed(() => parseCollabQuery(route.query, Boolean(openText.value), areaIds.value.length))
// 左欄合計勾了幾個（研究領域＋合作主題）；兩個以上才出現「符合任一／同時符合」切換
const sideCount = computed(() => areaIds.value.length + collab.value.ids.length)

// 網址有不認得的領域或主題、只勾一個主題卻寫了 match=all 時，把網址整理乾淨（replace，不增加上一頁紀錄）
// 例如 QR code 印出去之後主題被刪掉，掃進來的人仍看得到其他條件；舊連結的 ?area=other 也會被拿掉
watch(
  () => [route.query.area, route.query.fields, route.query.match],
  ([area, fields, match]) => {
    if (route.name !== 'research') return   // 正要離開這一頁時不動作
    const clean = { area: areaIds.value.length ? areaIds.value.join(',') : undefined, ...collabQuery(collab.value, areaIds.value.length) }
    if ((area ?? undefined) !== clean.area || (fields ?? undefined) !== clean.fields || (match ?? undefined) !== clean.match) {
      router.replace({ query: { ...route.query, ...clean }, hash: route.hash })   // hash 也帶著（例如 /collaborate?…#x 轉進來時）
    }
  },
  { immediate: true },
)

function setAreas(ids) {
  router.replace({ query: { ...route.query, area: ids.length ? ids.join(',') : undefined } })
}
function toggleArea(id) {
  setAreas(areaIds.value.includes(id) ? areaIds.value.filter((x) => x !== id) : [...areaIds.value, id])
}

function setCollab(next) {
  router.replace({ query: { ...route.query, ...collabQuery({ ...collab.value, ...next }, areaIds.value.length) } })
}
// 勾或取消一個主題；勾主題時一定會離開「我的領域不在這裡」
function toggleField(id) {
  const ids = collab.value.ids.includes(id) ? collab.value.ids.filter((x) => x !== id) : [...collab.value.ids, id]
  setCollab({ ids, none: false })
}
// 「我的領域不在這裡」：選了就清掉其他勾選
function toggleNone() {
  setCollab({ ids: [], none: !collab.value.none, match: 'any' })
}
// 左欄的「清除選擇」：研究領域與合作主題一起清掉（年份、類型不動）
function clearSide() {
  router.replace({ query: { ...route.query, area: undefined, ...collabQuery({ ids: [], none: false, match: 'any' }) } })
}
function onToggle(groupKey, id) {
  if (groupKey === 'own') toggleArea(id)
  else toggleField(id)
}
function setMatch(match) {
  setCollab({ match })
}

// 年份、類型先套用；左欄的勾選另外用 matchesSide 一起比對（見 content.js）
const byYearType = computed(() => allRows.value.filter(matchesYearType))

// 左欄每個選項旁邊的筆數：「勾了它之後，它會帶來幾筆」
//   符合任一（聯集）：有這個選項的筆數，不受其他勾選影響
//   同時符合（交集）：有這個選項、而且符合其他所有勾選的筆數
function optionCount(has, others) {
  const rows = byYearType.value.filter(has)
  if (collab.value.match !== 'all') return rows.length
  return rows.filter((row) => matchesSide(row, others.areas, others.fields, 'all')).length
}
const without = (list, id) => list.filter((x) => x !== id)

// 跨領域合作只列標記數最多的前 8 個（約剛好一個畫面高），其餘從「依學群查看全部」的浮動框勾選
const CROSS_LIMIT = 8

// 左欄：本室研究領域（research 分頁，全部列出）、跨領域合作（只列出有成果標記的主題，依總標記數排序，見 content.js 的 getCollabOptions）；沒有選項的組不顯示
const sideGroups = computed(() =>
  [
    {
      key: 'own',
      selected: areaIds.value,
      options: getResearchAreas().map((area) => ({
        id: area.id,
        label: pick(area, 'title', locale.value),
        count: optionCount((row) => areaKeys(row).includes(area.id), { areas: without(areaIds.value, area.id), fields: collab.value.ids }),
      })),
    },
    {
      key: 'cross',
      selected: collab.value.ids,
      limit: CROSS_LIMIT,
      options: getCollabOptions().map((field) => ({
        id: field.id,
        label: pick(field, 'name', locale.value),
        count: optionCount((row) => collabKeys(row).includes(field.id), { areas: areaIds.value, fields: without(collab.value.ids, field.id) }),
      })),
    },
  ].filter((group) => group.options.length),
)
const hasSideFilter = computed(() => sideGroups.value.length > 0)

// 代表著作（研究著作分頁）：只在沒有任何篩選時顯示（領域、合作主題、年份、類型、我的領域不在這裡）
// 有篩選時訪客是在找特定的東西，代表著作反而擋在結果前面；這些著作在下方的年份清單照常列出
const featured = getFeaturedPublications()
const showFeatured = computed(() =>
  currentTab.value === 'pubs'
  && !areaIds.value.length && !collab.value.ids.length && !collab.value.none
  && !route.query.year && !route.query.type,
)

// 860px 以下：手機先看到成果。沒勾研究領域時不顯示研究領域介紹橫幅（元件不掛上去，輪播計時也不會跑）；
// 勾了領域才顯示，讓訪客知道勾的是什麼。電腦版不變（一律顯示）
const narrow = ref(false)
let narrowMedia = null
function onNarrowChange() { narrow.value = narrowMedia.matches }
onMounted(() => {
  narrowMedia = window.matchMedia('(max-width: 860px)')
  onNarrowChange()
  narrowMedia.addEventListener('change', onNarrowChange)
})
onBeforeUnmount(() => narrowMedia?.removeEventListener('change', onNarrowChange))
const showBanner = computed(() => !narrow.value || areaIds.value.length > 0)

// 標題帶「QR code」按鈕：和最下方分享列同一個網址、同一個對話框元件（QrDialog.vue）
const qrDialog = ref(null)

// 最後顯示的清單
const rows = computed(() => byYearType.value.filter((row) => matchesSide(row, areaIds.value, collab.value.ids, collab.value.match)))
// 「同時符合」零筆時，提示改看「符合任一」的筆數
const anyCount = computed(() => byYearType.value.filter((row) => matchesSide(row, areaIds.value, collab.value.ids, 'any')).length)
const showAllEmpty = computed(() => collab.value.match === 'all' && !rows.value.length && anyCount.value > 0)

// ===== 分享 =====
// 分享 /collaborate 短網址：不含語言，掃 QR code 的人依自己瀏覽器的語言看到中文或英文版
// 網址要包含網站子路徑（BASE_URL），查詢參數照目前網址帶過去，讓對方看到同樣的篩選結果
const shareUrl = computed(() => {
  const search = route.fullPath.includes('?') ? route.fullPath.slice(route.fullPath.indexOf('?')).split('#')[0] : ''
  return `${window.location.origin}${import.meta.env.BASE_URL}collaborate${search}`
})
</script>

<template>
  <!-- Vue Router 判斷「目前頁面」時不看 query，兩個分頁會同時亮，所以由這裡指定目前分頁 -->
  <PageHeader
    :title="t('research.title')"
    eyebrow="Research Outputs"
    :lead="intro"
    pre-line
    :tabs="tabs"
    :current-tab="currentTab"
  >
    <!-- 教授的學術連結：放在說明下方、分頁列上方，兩個分頁都看得到 -->
    <AcademicLinks class="research-links" />
    <!-- 合作洽詢＋QR code：外領域學者一進來就看得到怎麼聯絡（最下方的分享列與洽詢文字也保留） -->
    <div class="header-contact">
      <i18n-t v-if="email" keypath="share.contact" tag="p" scope="global" class="header-contact-text">
        <template #email>
          <span class="contact-email">
            <span class="selectable">{{ email }}</span>
            <CopyButton :text="email" />
          </span>
        </template>
      </i18n-t>
      <button type="button" class="link-button header-qr" aria-haspopup="dialog" @click="qrDialog.open($event.currentTarget)">
        {{ t('share.qr') }}
      </button>
    </div>
    <QrDialog ref="qrDialog" :url="shareUrl" />
  </PageHeader>

  <div class="container content" :class="{ 'research-layout': hasSideFilter }">
    <CollabFilter
      v-if="hasSideFilter"
      :groups="sideGroups"
      :none="collab.none"
      :show-not-listed="Boolean(openText)"
      @toggle="onToggle"
      @toggle-none="toggleNone"
      @clear="clearSide"
    />

    <div class="research-main">
      <!-- 研究領域介紹：沒勾領域時輪播全部，勾一個固定在那個領域，勾多個在勾選的領域之間輪播 -->
      <!-- 860px 以下沒勾領域時不顯示（見 showBanner） -->
      <ResearchAreaBanner v-if="showBanner" :selected="areaIds" :tab="currentTab" />

      <ResearchFilters :tab="currentTab" :rows="allRows" :count="collab.none ? null : rows.length" />

      <!-- 選了「我的領域不在這裡」：清單換成說明與聯絡 Email -->
      <div v-if="collab.none" class="open-text">
        <p class="open-text-body">{{ openText }}</p>
        <p v-if="email" class="open-text-email">
          {{ t('common.email') }}：<span class="contact-email"><span class="selectable">{{ email }}</span><CopyButton :text="email" /></span>
        </p>
      </div>

      <template v-else>
        <!-- 左欄合計勾兩個以上（研究領域＋合作主題）時，可以切換「符合任一」（聯集）與「同時符合」（交集） -->
        <fieldset v-if="sideCount >= 2" class="match-switch">
          <legend class="visually-hidden">{{ t('collab.match') }}</legend>
          <label :class="{ 'is-active': collab.match === 'any' }">
            <input type="radio" name="collab-match" value="any" :checked="collab.match === 'any'" @change="setMatch('any')" />
            {{ t('collab.any') }}
          </label>
          <label :class="{ 'is-active': collab.match === 'all' }">
            <input type="radio" name="collab-match" value="all" :checked="collab.match === 'all'" @change="setMatch('all')" />
            {{ t('collab.all') }}
          </label>
        </fieldset>

        <FeaturedPublications v-if="showFeatured" :items="featured" />
        <PublicationList v-if="currentTab === 'pubs'" :items="rows" />
        <ProjectList v-else :items="rows" />

        <p v-if="showAllEmpty" class="empty">
          {{ t('collab.noAll') }}
          <button type="button" class="link-button" @click="setMatch('any')">{{ t('collab.showAny', { n: anyCount }) }}</button>
        </p>
        <p v-else-if="!rows.length" class="empty">
          {{ t('filters.empty') }}
          <RouterLink :to="clearTo">{{ t('filters.clear') }}</RouterLink>
        </p>
      </template>

      <section class="research-share">
        <ShareBar :url="shareUrl" :heading="t('share.pageTitle')" variant="outline" />
        <!-- 選了「我的領域不在這裡」時，上方說明已經有 Email，這裡不再重複 -->
        <!-- i18n-t：把 Email＋複製按鈕塞進「合作洽詢：{email}」，中英文的標點各自寫在 locales 裡 -->
        <i18n-t v-if="email && !collab.none" keypath="share.contact" tag="p" scope="global" class="share-contact">
          <template #email>
            <span class="contact-email">
              <span class="selectable">{{ email }}</span>
              <CopyButton :text="email" />
            </span>
          </template>
        </i18n-t>
      </section>
    </div>
  </div>
</template>

<style scoped>
.research-links { margin-top: 16px; }

/* 標題帶的合作洽詢＋QR code：一行，左邊洽詢、右邊 QR code；手機可以換行，字小一點不讓標題帶高出太多 */
.header-contact { display: flex; flex-wrap: wrap; align-items: center; gap: 0 6px; margin-top: 12px; font-size: 0.9rem; color: var(--color-text-muted); }
/* display: contents：「合作洽詢：」、Email、QR code 各自是一段，手機放不下時 Email 和 QR code 一起換到第二行，
   不會變成三行（不讓標題帶高出太多）；QR code 一律靠右 */
.header-contact-text { display: contents; }
.header-qr { flex: none; margin-left: auto; padding-left: 10px; font-size: 0.9rem; }

/* 有左欄選項時：左欄篩選、右欄清單；沒有時維持單欄寬度 */
.research-layout { display: grid; grid-template-columns: 220px minmax(0, 1fr); gap: 48px; align-items: start; }
.research-main { min-width: 0; }

.match-switch { display: inline-flex; flex-wrap: wrap; margin: 0 0 24px; padding: 0; border: 0; }
.match-switch label {
  position: relative;
  padding: 6px 14px;
  font-size: 0.85rem;
  color: var(--color-text-muted);
  border: 1px solid var(--color-rule);
  cursor: pointer;
}
.match-switch label:first-of-type { border-radius: var(--radius) 0 0 var(--radius); }
.match-switch label:last-of-type { margin-left: -1px; border-radius: 0 var(--radius) var(--radius) 0; }
.match-switch label.is-active { z-index: 1; color: var(--color-navy); font-weight: 600; background: var(--color-blue-soft); border-color: var(--color-navy); }
/* 原生圓鈕藏起來但保留鍵盤操作（Tab 進來後用左右鍵切換），焦點外框畫在外層 label 上 */
.match-switch input { position: absolute; opacity: 0; pointer-events: none; }
.match-switch label:has(input:focus-visible) { outline: 2px solid var(--color-blue); outline-offset: 2px; }

.link-button {
  padding: 0;
  font: inherit;
  color: var(--color-blue);
  text-decoration: underline;
  background: none;
  border: 0;
  cursor: pointer;
}
.link-button:hover { color: var(--color-navy); }

.open-text { padding: 32px 0; border-top: 2px solid var(--color-navy); }
.open-text-body { max-width: 40em; white-space: pre-line; }   /* 保留儲存格內的換行 */
.open-text-email { margin-top: 16px; color: var(--color-text-muted); }
.open-text-email .contact-email { color: var(--color-text-muted); }
.selectable { user-select: all; }   /* 點一下就能全選，方便複製 Email */

.research-share { margin-top: 56px; padding-top: 32px; border-top: 1px solid var(--color-rule); }
.share-contact { margin-top: 16px; font-size: 0.9rem; color: var(--color-text-muted); overflow-wrap: anywhere; }
/* Email 文字＋複製按鈕（CopyButton.vue），同研究團隊頁「想加入實驗室？」 */
.contact-email { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; color: var(--color-navy); vertical-align: middle; }
.contact-email .selectable { min-width: 0; overflow-wrap: anywhere; }

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* 860px 以下：左欄收成清單上方的按鈕（CollabFilter.vue） */
@media (max-width: 860px) {
  .research-layout { grid-template-columns: minmax(0, 1fr); gap: 24px; }
}
</style>
