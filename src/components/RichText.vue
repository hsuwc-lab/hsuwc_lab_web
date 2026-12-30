<script setup>
// 顯示試算表的多行說明文字（小標題、條列、段落），格式見 utils/richText.js
// 用法：<RichText :text="settings 的文字" :heading-level="3" />；加 stacked 時小節不並排，全部往下排成一欄
// 文字一律用 {{ }} 顯示，不用 v-html，內容裡的 HTML 標籤只會原樣顯示成文字。
// 內容是空的時候不輸出任何東西；要不要顯示整個區塊（含區塊標題）由使用的頁面用 isRichTextEmpty 判斷
import { computed } from 'vue'
import { parseRichText } from '../utils/richText.js'

const props = defineProps({
  text: { type: String, default: '' },
  // 小標題用哪一級 h：放在 h2 區塊標題下面就是 3
  headingLevel: { type: Number, default: 3 },
  // 小節一律往下排成一欄（不並排）：放在窄欄或清單位置時用（研究成果頁「我的領域不在這裡」）
  stacked: { type: Boolean, default: false },
})

const parsed = computed(() => parseRichText(props.text))
const headingTag = computed(() => `h${props.headingLevel}`)

// 小節少於三個時不要硬排三欄（一個小節被擠在左邊三分之一）：欄數最多等於小節數
const sectionCount = computed(() => Math.min(parsed.value.sections.length, 3))
</script>

<template>
  <div v-if="parsed.intro.length || parsed.sections.length" class="rich-text" :class="{ 'is-stacked': stacked }">
    <div v-if="parsed.intro.length" class="rt-flow">
      <template v-for="(block, i) in parsed.intro" :key="i">
        <p v-if="block.type === 'p'" class="rt-p">{{ block.text }}</p>
        <ul v-else class="rt-list">
          <li v-for="(item, j) in block.items" :key="j">{{ item }}</li>
        </ul>
      </template>
    </div>

    <div v-if="parsed.sections.length" class="rt-sections" :class="`rt-count-${sectionCount}`">
      <section v-for="(section, i) in parsed.sections" :key="i" class="rt-section">
        <component :is="headingTag" class="rt-heading">{{ section.heading }}</component>
        <div class="rt-flow">
          <template v-for="(block, j) in section.blocks" :key="j">
            <p v-if="block.type === 'p'" class="rt-p">{{ block.text }}</p>
            <ul v-else class="rt-list">
              <li v-for="(item, k) in block.items" :key="k">{{ item }}</li>
            </ul>
          </template>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
/* 引言、沒有小標題時的段落與條列：一行太長不好讀，最寬約 40em */
.rich-text > .rt-flow { max-width: 40em; }
.rt-flow > * + * { margin-top: 0.75em; }

.rt-p { color: var(--color-text); }

.rt-list { padding-left: 1.25em; }
.rt-list li + li { margin-top: 0.25em; }
.rt-list li::marker { color: var(--color-text-muted); }

/* 有小標題時小節並排：961px 以上最多三欄、721～960px 兩欄、720px 以下單欄
   minmax(0, 1fr) 讓很長的英文字也不會把欄撐破、造成橫向捲動 */
.rich-text > .rt-flow + .rt-sections { margin-top: 32px; }
.rt-sections {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 32px 40px;
}
.rt-count-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.rt-count-1 { grid-template-columns: minmax(0, 40em); }
/* stacked：不論幾個小節都排成一欄、最寬約 40em（選擇器比 .rt-count-* 具體，各寬度都蓋得過）；
   讀起來是同一篇文章，小標題只是粗體：不加上緣細線，間距和段落一樣 */
.is-stacked .rt-sections { grid-template-columns: minmax(0, 40em); gap: 0.75em; }
.rich-text.is-stacked > .rt-flow + .rt-sections { margin-top: 0.75em; }
.is-stacked .rt-section { padding-top: 0; border-top: 0; }
.is-stacked .rt-heading { margin-bottom: 0.25em; }

/* 每個小節上緣一條細線，不用卡片、圖示、底色 */
.rt-section { padding-top: 16px; border-top: 1px solid var(--color-rule); }
.rt-heading {
  margin-bottom: 10px;
  font-family: var(--font-sans);
  font-size: 1.05rem;
  font-weight: 600;
  line-height: 1.4;
  color: var(--color-navy);
}

.rt-p, .rt-list, .rt-heading { overflow-wrap: anywhere; }

@media (max-width: 960px) {
  .rt-count-3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 720px) {
  .rt-sections,
  .rt-count-2,
  .rt-count-3 { grid-template-columns: minmax(0, 1fr); }
  .rt-sections { gap: 28px; }
}
</style>
