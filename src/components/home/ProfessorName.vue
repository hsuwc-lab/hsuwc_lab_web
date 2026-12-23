<script setup>
// 職稱＋教授姓名：「教授 許文錦」一行、「Prof. Wen-Chin Hsu」一行
// 首頁 Hero（h1）與完整介紹的標題（收合後名字移過去的那一份）共用，兩邊的字型與比例才會完全一致：
// 收合動畫靠「把完整介紹那一份放大到和 Hero 一樣大」來接手，比例不同就會對不齊
// 姓名與職稱都是中英文各一行、不隨語言切換；沒有英文名就只顯示中文那行
import { getProfessorRow } from '../../utils/content.js'

defineProps({
  tag: { type: String, default: 'div' },   // Hero 用 h1；完整介紹那一份只是視覺，用 div
})

const nameRow = getProfessorRow('name')
const titleRow = getProfessorRow('title')
const nameZh = nameRow?.text_zh || ''
const nameEn = nameRow?.text_en || ''
const titleZh = titleRow?.text_zh || ''
const titleEn = titleRow?.text_en || ''
</script>

<template>
  <component :is="tag" class="pname">
    <span class="pname-zh" lang="zh-Hant">
      <span v-if="titleZh" class="pname-title">{{ titleZh }}</span>{{ nameZh }}
    </span>
    <span v-if="nameEn" class="pname-en" lang="en">
      <span v-if="titleEn" class="pname-title">{{ titleEn }}</span>{{ nameEn }}
    </span>
  </component>
</template>

<style scoped>
/* 大小由外層的 --pname-k 決定（Hero 為 1，完整介紹的標題較小）
   中文行、英文行、行距全部乘同一個倍率，放大縮小時比例不變 */
.pname {
  margin: 0;
  font-family: var(--font-hero);   /* 思源宋體只用在教授姓名與標語 */
  font-weight: 700;
  line-height: 1.2;
}
.pname-zh {
  display: block;
  font-size: calc(clamp(2.8rem, 5.2vw, 4.4rem) * var(--home-scale) * var(--pname-k, 1));
  letter-spacing: 0.06em;
  color: var(--color-navy);
}
.pname-en {
  display: block;
  margin-top: calc(12px * var(--home-scale) * var(--pname-k, 1));
  font-size: calc(clamp(1.2rem, 1.9vw, 1.5rem) * var(--home-scale) * var(--pname-k, 1));
  color: var(--color-text-muted);
}
/* 職稱放在姓名前面、同一行，字較小 */
.pname-title { margin-right: 0.4em; font-weight: 500; letter-spacing: 0.04em; color: var(--color-text-muted); }
.pname-zh .pname-title { font-size: 0.5em; }
</style>
