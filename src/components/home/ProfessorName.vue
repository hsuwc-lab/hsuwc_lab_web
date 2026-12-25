<script setup>
// 職稱＋教授姓名：「教授 許文錦」一行、「Prof. Wen-Chin Hsu」一行
// 首頁 Hero（h1）與完整介紹的標題（收合後名字移過去的那一份）共用，兩邊的字型與比例才會完全一致：
// 收合動畫靠「把完整介紹那一份放大到和 Hero 一樣大」來接手，比例不同就會對不齊
// 姓名與職稱都是中英文各一行、不隨語言切換；沒有英文名就只顯示中文那行
import { computed } from 'vue'
import { getProfessorRow } from '../../utils/content.js'

defineProps({
  tag: { type: String, default: 'div' },   // Hero 用 h1；完整介紹那一份只是視覺，用 div
})

const nameRow = computed(() => getProfessorRow('name'))
const titleRow = computed(() => getProfessorRow('title'))
const nameZh = computed(() => nameRow.value?.text_zh || '')
const nameEn = computed(() => nameRow.value?.text_en || '')
const titleZh = computed(() => titleRow.value?.text_zh || '')
const titleEn = computed(() => titleRow.value?.text_en || '')
const hasTitle = computed(() => Boolean(titleZh.value || titleEn.value))
</script>

<template>
  <!-- 兩欄的表格排法：左欄職稱、右欄姓名，中英文姓名的開頭對齊（「Wen-Chin Hsu」對齊「許文錦」）
       沒有職稱時只有一欄 -->
  <component :is="tag" class="pname" :class="{ 'has-title': hasTitle }">
    <span v-if="hasTitle" class="pname-title pname-title-zh" lang="zh-Hant">{{ titleZh }}</span>
    <span class="pname-zh" lang="zh-Hant">{{ nameZh }}</span>
    <template v-if="nameEn">
      <span v-if="hasTitle" class="pname-title pname-title-en" lang="en">{{ titleEn }}</span>
      <span class="pname-en" lang="en">{{ nameEn }}</span>
    </template>
  </component>
</template>

<style scoped>
/* 大小由外層的 --pname-k 決定（Hero 為 1，完整介紹的標題較小）
   字級、欄距、行距全部乘同一個倍率，放大縮小時比例不變 */
.pname {
  display: grid;
  grid-template-columns: auto;
  justify-content: start;
  align-items: baseline;   /* 同一行的職稱與姓名對齊文字基線 */
  row-gap: calc(10px * var(--home-scale) * var(--pname-k, 1));
  margin: 0;
  font-family: var(--font-hero);   /* 思源宋體只用在教授姓名與標語 */
  font-weight: 700;
  line-height: 1.2;
}
.pname.has-title {
  grid-template-columns: auto auto;
  column-gap: calc(14px * var(--home-scale) * var(--pname-k, 1));
}
.pname-zh {
  font-size: calc(clamp(2.2rem, 4vw, 3.4rem) * var(--home-scale) * var(--pname-k, 1));
  letter-spacing: 0.06em;
  color: var(--color-navy);
}
.pname-en {
  font-size: calc(clamp(1rem, 1.5vw, 1.2rem) * var(--home-scale) * var(--pname-k, 1));
  color: var(--color-text-muted);
}
/* 職稱：字較小、較淡，放在姓名前面 */
.pname-title { font-weight: 500; letter-spacing: 0.04em; color: var(--color-text-muted); }
.pname-title-zh { font-size: calc(clamp(2.2rem, 4vw, 3.4rem) * 0.5 * var(--home-scale) * var(--pname-k, 1)); }
.pname-title-en { font-size: calc(clamp(1rem, 1.5vw, 1.2rem) * var(--home-scale) * var(--pname-k, 1)); }
</style>
