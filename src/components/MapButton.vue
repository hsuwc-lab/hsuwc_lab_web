<script setup>
// 地圖圖示連結：按下在新分頁開啟 Google 地圖（settings map_url），不內嵌地圖
// 外觀和 CopyButton.vue 一樣（細線圖示、同樣大小），兩個常一起出現在地址、Email 旁邊
// 顏色用 --icon-btn-color、--icon-btn-hover 調整（深藍底的 Footer 要用淺色）
import { useI18n } from 'vue-i18n'

defineProps({
  href: { type: String, required: true },
})

const { t } = useI18n()
</script>

<template>
  <a
    :href="href"
    target="_blank"
    rel="noopener"
    class="map-btn"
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
</template>

<style scoped>
/* 和 CopyButton.vue 的 .copy-btn 同樣的大小與顏色，改一邊要一起改 */
.map-btn {
  display: inline-flex;
  flex: none;
  padding: 6px;
  color: var(--icon-btn-color, var(--color-blue));
  vertical-align: middle;
  border-radius: var(--radius);
}
.map-btn:hover { color: var(--icon-btn-color, var(--color-blue)); background: var(--icon-btn-hover, var(--color-blue-soft)); }
.map-btn:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
.map-btn svg { width: 18px; height: 18px; }
</style>
