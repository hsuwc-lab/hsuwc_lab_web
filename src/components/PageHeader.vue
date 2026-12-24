<script setup>
// 內頁的淺藍標題帶：麵包屑、小標籤、標題、說明、子選單
// share：標題帶右下角放分享列（複製連結、LINE、Facebook、QR code）與下一行的「Email＋複製」，並固定高度
//   首頁、消息與獲獎以外的內頁都打開（研究成果、教授專欄、專欄文章、專題研究、成員、學位論文、計畫詳情）
//   分享的一律是「目前的網址」（含語言與篩選條件、結尾加 /，和 static-pages.js 產生的網址一致），每頁規則相同
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { getSetting } from '../utils/content.js'
import ShareBar from './ShareBar.vue'
import CopyButton from './CopyButton.vue'

// 從外面傳進來的屬性：只有 title 必填，其他可以不給
const props = defineProps({
  title: { type: String, required: true },       // 頁面標題
  eyebrow: { type: String, default: '' },        // 小型英文標籤
  lead: { type: String, default: '' },           // 標題下方一行說明（share 打開時最多顯示 2 行）
  preLine: { type: Boolean, default: false },    // 說明來自試算表、要保留儲存格內的換行時設為 true
  // 說明來自哪一格（例如 settings:people_intro），寫成 data-edit 屬性，後台預覽靠它知道點到的是哪一段；沒傳就沒有這個屬性
  leadEdit: { type: String, default: '' },
  crumbs: { type: Array, default: () => [] },    // 麵包屑：[{ label, to }]
  tabs: { type: Array, default: () => [] },      // 子選單：[{ label, to }]，搭配 currentTab 時每項要多一個 key
  // 由外部指定目前分頁（填分頁的 key）。不給時依網址自動判斷；
  // 但 Vue Router 判斷時不看 query，分頁只差在 ?tab= 的頁面（研究成果）一定要給
  currentTab: { type: String, default: '' },
  share: { type: Boolean, default: false },      // 右下角放 Email 與分享列，並固定標題帶高度（見上方說明）
  // 標題不限行數，標題帶至少和其他頁一樣高、標題長時往下長（計畫詳情、專欄文章：標題是資料，長度不定，不能截掉）
  growTitle: { type: Boolean, default: false },
})

const { t, locale } = useI18n()
const route = useRoute()

const email = computed(() => getSetting('email', locale.value))

// 分享網址：網站完整路徑＋目前路徑（結尾加 /，GitHub Pages 實際提供的就是這個網址，對方打開不用再轉一次）＋查詢參數；不含 hash
const shareUrl = computed(() => {
  const path = route.path.replace(/^\/+|\/+$/g, '')
  const query = route.fullPath.includes('?') ? route.fullPath.slice(route.fullPath.indexOf('?')).split('#')[0] : ''
  return `${window.location.origin}${import.meta.env.BASE_URL}${path}/${query}`
})

// 外部指定目前分頁時：自己加上 is-active 與 aria-current，並蓋掉 RouterLink 依網址自動加的 aria-current
// 沒指定時回傳空物件，交給 RouterLink 的 exact-active-class 與內建 aria-current 處理
function tabAttrs(tab) {
  if (!props.currentTab) return {}
  const active = tab.key === props.currentTab
  return { class: { 'is-active': active }, 'aria-current': active ? 'page' : null }
}
</script>

<template>
  <header class="page-header" :class="{ 'has-share': share, 'grow-title': growTitle }">
    <div class="container header-inner">
      <nav v-if="crumbs.length" class="crumbs" aria-label="breadcrumb">
        <template v-for="(crumb, index) in crumbs" :key="index">
          <span v-if="index" class="crumb-sep" aria-hidden="true">›</span>
          <RouterLink :to="crumb.to">{{ crumb.label }}</RouterLink>
        </template>
      </nav>

      <p v-if="eyebrow" class="eyebrow">{{ eyebrow }}</p>
      <h1 class="page-title">{{ title }}</h1>
      <p v-if="lead" class="page-lead" :class="{ 'is-pre-line': preLine }" :data-edit="leadEdit || undefined">{{ lead }}</p>
      <!-- 說明下方的額外內容（例如研究成果頁的學術連結）；沒放就什麼都不顯示 -->
      <slot />

      <!-- 最下面一列：左邊子選單（有的話）、右邊分享列＋Email -->
      <div v-if="tabs.length || share" class="header-bottom">
        <nav v-if="tabs.length" class="tabs">
          <RouterLink
            v-for="tab in tabs"
            :key="tab.label"
            :to="tab.to"
            class="tab"
            :exact-active-class="currentTab ? '' : 'is-active'"
            v-bind="tabAttrs(tab)"
          >{{ tab.label }}</RouterLink>
        </nav>
        <div v-if="share" class="header-share">
          <ShareBar :url="shareUrl" />
          <p v-if="email" class="header-email">
            {{ t('common.email') }}：<span class="selectable">{{ email }}</span>
            <CopyButton :text="email" class="header-copy" />
          </p>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.page-header {
  padding-top: 48px;
  background: var(--color-bg-soft);
  border-bottom: 1px solid var(--color-rule);
}
/* 沒有子選單時，標題帶下方留白；有子選單時由子選單貼齊底線 */
.page-header .container { padding-bottom: 40px; }
.page-header .container:has(.tabs) { padding-bottom: 0; }

.crumbs { margin-bottom: 12px; font-size: 0.85rem; color: var(--color-text-muted); }
.crumbs a { color: var(--color-text-muted); text-decoration: none; }
.crumbs a:hover { color: var(--color-navy); text-decoration: underline; }
.crumb-sep { margin: 0 8px; }

.page-title { font-size: clamp(2rem, 5vw, 2.75rem); font-weight: 400; }
.page-lead { max-width: 40em; margin-top: 12px; color: var(--color-text-muted); }
.page-lead.is-pre-line { white-space: pre-line; }   /* 只有指定的頁面保留換行，其他頁照舊 */

.header-bottom { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 12px 24px; margin-top: 32px; }
.tabs { display: flex; gap: 4px; overflow-x: auto; }
.tab {
  padding: 10px 16px;
  font-size: 0.95rem;
  color: var(--color-text-muted);
  text-decoration: none;
  white-space: nowrap;
  border-bottom: 2px solid transparent;
}
.tab:hover { color: var(--color-navy); }
.tab.is-active { color: var(--color-navy); font-weight: 600; border-bottom-color: var(--color-blue); }

/* 右下角：分享列在上一行、Email＋複製在下一行；整塊靠右（margin-left: auto），兩行的左邊切齊「分享」
   和子選單同一行時，下方留 40px（同沒有子選單的頁面的下內距），每頁的分享列都在同一個高度 */
.header-share { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; margin-left: auto; }
.header-share:not(:first-child) { padding-bottom: 40px; }
.header-email { display: inline-flex; align-items: center; gap: 4px; margin: 0; font-size: 0.85rem; color: var(--color-text-muted); }
.header-email .selectable { color: var(--color-navy); user-select: all; }
.header-copy { margin: -6px 0; }   /* 按鈕的點擊範圍不撐高這一行 */

/* 標題的說明最多 2 行（share 打開的頁面）：標題帶固定高度，說明太長時截斷，完整說明請保持在 2 行內 */
.has-share .page-lead { display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }

/* 721px 以上：所有放分享列的內頁標題帶一樣高（以內容最多的研究成果頁為準），分享列一律在右下角
   內容在上、最下面一列（子選單＋分享列）貼底；高度不足時以 overflow 隱藏，不讓版面跳動 */
@media (min-width: 721px) {
  /* 366px：研究成果頁（內容最多）在 721～1440px 實測需要 362px；內頁內容增加時要重新量 */
  .has-share { --page-header-height: 366px; padding-top: 0; }
  .has-share .header-inner {
    display: flex;
    flex-direction: column;
    height: var(--page-header-height);
    padding-top: 48px;
    overflow: hidden;
  }
  .has-share .header-bottom { margin-top: auto; padding-top: 24px; }
  /* 其他頁的標題最多 2 行，固定高度才放得下 */
  .has-share .page-title { display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  /* grow-title（計畫詳情、專欄文章）：標題不限行數；標題帶至少和其他頁一樣高，標題長時往下長，分享列仍在右下角 */
  .grow-title .header-inner { height: auto; min-height: var(--page-header-height); overflow: visible; }
  .grow-title .page-title { display: block; -webkit-line-clamp: unset; line-clamp: none; overflow: visible; }
}

/* 720px 以下：高度依內容；Email 與分享列接在內容下方、子選單上方，靠左 */
@media (max-width: 720px) {
  .header-bottom { flex-direction: column-reverse; align-items: stretch; gap: 8px; margin-top: 20px; }
  .header-share { align-items: flex-start; margin-left: 0; gap: 8px; }
  .header-share:not(:first-child) { padding-bottom: 0; }
}
</style>
