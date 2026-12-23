<script setup>
// 從外面傳進來的屬性：只有 title 必填，其他可以不給
const props = defineProps({
  title: { type: String, required: true },       // 頁面標題
  eyebrow: { type: String, default: '' },        // 小型英文標籤
  lead: { type: String, default: '' },           // 標題下方一行說明
  preLine: { type: Boolean, default: false },    // 說明來自試算表、要保留儲存格內的換行時設為 true
  crumbs: { type: Array, default: () => [] },    // 麵包屑：[{ label, to }]
  tabs: { type: Array, default: () => [] },      // 子選單：[{ label, to }]，搭配 currentTab 時每項要多一個 key
  // 由外部指定目前分頁（填分頁的 key）。不給時依網址自動判斷；
  // 但 Vue Router 判斷時不看 query，分頁只差在 ?tab= 的頁面（研究成果）一定要給
  currentTab: { type: String, default: '' },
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
  <header class="page-header">
    <div class="container">
      <nav v-if="crumbs.length" class="crumbs" aria-label="breadcrumb">
        <template v-for="(crumb, index) in crumbs" :key="index">
          <span v-if="index" class="crumb-sep" aria-hidden="true">›</span>
          <RouterLink :to="crumb.to">{{ crumb.label }}</RouterLink>
        </template>
      </nav>

      <p v-if="eyebrow" class="eyebrow">{{ eyebrow }}</p>
      <!-- 標題右側的插槽（例如成員頁的「想加入實驗室？↓」）：721px 以上和標題同一行、不增加標題帶高度；720px 以下放在標題下方 -->
      <div v-if="$slots.aside" class="title-row">
        <h1 class="page-title">{{ title }}</h1>
        <div class="title-aside"><slot name="aside" /></div>
      </div>
      <h1 v-else class="page-title">{{ title }}</h1>
      <p v-if="lead" class="page-lead" :class="{ 'is-pre-line': preLine }">{{ lead }}</p>
      <!-- 說明下方的額外內容（例如專題研究頁的聯絡 Email）；沒放就什麼都不顯示 -->
      <slot />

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
.title-row { display: flex; justify-content: space-between; align-items: baseline; gap: 8px 24px; }
.title-aside { flex: none; }
@media (max-width: 720px) {
  .title-row { flex-direction: column; align-items: flex-start; }
}
.page-lead { max-width: 40em; margin-top: 12px; color: var(--color-text-muted); }
.page-lead.is-pre-line { white-space: pre-line; }   /* 只有指定的頁面保留換行，其他頁照舊 */

.tabs { display: flex; gap: 4px; margin-top: 32px; overflow-x: auto; }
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
</style>