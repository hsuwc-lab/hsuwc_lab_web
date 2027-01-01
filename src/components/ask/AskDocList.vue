<script setup>
// 小幫手搜尋到的網站資料：依種類分組（研究著作、研究計畫…），先列前幾筆，其餘按「再看 N 筆」
// 每一筆的標題與連結由 shared/askDocs.js 的 docView 決定（站內用 RouterLink，站外開新分頁）
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { docView, groupDocs } from '../../../shared/askDocs.js'

const props = defineProps({
  docs: { type: Array, required: true },   // 比對規則排好序的資料（最相關的在前）
  limit: { type: Number, default: 5 },
})
const { t, locale } = useI18n()

const showAll = ref(false)
// 先只取前幾筆再分組：最相關的那幾筆一定先看到
const visible = computed(() => (showAll.value ? props.docs : props.docs.slice(0, props.limit)))
const groups = computed(() => groupDocs(visible.value).map((group) => ({
  kind: group.kind,
  rows: group.docs.map((doc) => ({ key: `${doc.kind}:${doc.id}`, ...docView(doc, locale.value) })),
})))
const hidden = computed(() => props.docs.length - visible.value.length)
</script>

<template>
  <div class="ask-docs">
    <section v-for="group in groups" :key="group.kind" class="ask-doc-group">
      <p class="ask-doc-kind">{{ t(`ask.kinds.${group.kind}`) }}</p>
      <ul>
        <li v-for="row in group.rows" :key="row.key">
          <a v-if="row.href" :href="row.href" target="_blank" rel="noopener">{{ row.title }} ↗</a>
          <RouterLink v-else-if="row.to" :to="row.to">{{ row.title }}</RouterLink>
          <span v-else>{{ row.title }}</span>
          <span v-if="row.metaKey || row.meta" class="ask-doc-meta">
            {{ row.metaKey ? t(row.metaKey, row.metaParams ?? {}) : row.meta }}
          </span>
        </li>
      </ul>
    </section>
    <button v-if="hidden > 0" type="button" class="ask-more" @click="showAll = true">
      {{ t('ask.showMore', { n: hidden }) }}
    </button>
  </div>
</template>

<style scoped>
.ask-docs { margin-top: 8px; }
.ask-doc-group + .ask-doc-group { margin-top: 10px; }
/* 種類：小型藍色大寫標籤（同全站的小標籤） */
.ask-doc-kind { margin: 0 0 2px; font-size: 0.75rem; font-weight: 600; letter-spacing: 0.06em; color: var(--color-blue); }
.ask-docs ul { margin: 0; padding: 0; list-style: none; }
.ask-docs li { padding: 6px 0; font-size: 0.92rem; line-height: 1.5; border-top: 1px solid var(--color-rule); overflow-wrap: anywhere; }
.ask-docs a { color: var(--color-navy); }
.ask-docs a:hover { color: var(--color-blue); }
.ask-doc-meta { display: block; font-size: 0.8rem; color: var(--color-text-muted); }
.ask-more {
  margin-top: 6px;
  padding: 0;
  font: inherit;
  font-size: 0.85rem;
  color: var(--color-blue);
  text-decoration: underline;
  text-underline-offset: 3px;
  background: none;
  border: 0;
  cursor: pointer;
}
</style>
