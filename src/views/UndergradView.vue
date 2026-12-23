<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import PageHeader from '../components/PageHeader.vue'
import NewsRow from '../components/NewsRow.vue'
import CopyButton from '../components/CopyButton.vue'
import { getSetting, getUndergradAwards, getUndergradProjectGroups, pick } from '../utils/content.js'

const { t, locale } = useI18n()

const intro = computed(() => getSetting('undergrad_intro', locale.value))
const email = computed(() => getSetting('email', locale.value))

// 資料只在建置時決定，讀一次就好；文字語言在畫面上用 pick 切換
const awards = getUndergradAwards()
const groups = getUndergradProjectGroups()

// 成員姓名是純文字，半形逗號、全形逗號、頓號都可以當分隔符號。
// 這一欄刻意比 area、member_ids 等代碼欄位（共用的 splitList，只認半形逗號）寬鬆：
// 填的是中文姓名，打頓號最自然，不該因為分隔符號不同就整串黏在一起。
// 拆開後去掉前後空白與空項目，再依語言接起來：中文頁用頓號、英文頁用逗號
const memberNames = (project) => String(project.members ?? '')
  .split(/[,，、]/)
  .map((name) => name.trim())
  .filter(Boolean)
  .join(locale.value === 'zh' ? '、' : ', ')
</script>

<template>
  <PageHeader :title="t('undergrad.title')" eyebrow="Undergraduate" :lead="intro" pre-line>
    <p v-if="intro && email" class="intro-email">
      {{ t('common.email') }}：<span class="selectable">{{ email }}</span>
      <CopyButton :text="email" class="intro-copy" />
    </p>
  </PageHeader>

  <div class="container content">
    <section v-if="awards.length" class="undergrad-section">
      <h2 class="undergrad-heading">{{ t('undergrad.awards') }}</h2>
      <ul class="news-list">
        <NewsRow v-for="item in awards" :key="item.id" :item="item" :heading-level="3" />
      </ul>
    </section>

    <section class="undergrad-section">
      <h2 class="undergrad-heading">{{ t('undergrad.projects') }}</h2>

      <p v-if="!groups.length" class="empty">{{ t('undergrad.none') }}</p>

      <div v-for="group in groups" :key="group.key" class="year-group">
        <h3 class="group-title">{{ group.key }}</h3>
        <ul class="project-list">
          <li v-for="project in group.items" :key="project.id" class="project-row">
            <p class="project-title">{{ pick(project, 'title', locale) }}</p>
            <p v-if="pick(project, 'desc', locale)" class="project-desc">{{ pick(project, 'desc', locale) }}</p>
            <p v-if="memberNames(project)" class="project-members">{{ memberNames(project) }}</p>
          </li>
        </ul>
      </div>
    </section>
  </div>
</template>

<style scoped>
.intro-email { margin-top: 8px; font-size: 0.9rem; color: var(--color-text-muted); }
.intro-copy { margin: -6px 0; }   /* 複製按鈕的點擊範圍不撐高這一行 */
.selectable { user-select: all; }   /* 點一下就能全選，方便複製 Email */

.undergrad-section + .undergrad-section { margin-top: 64px; }
.undergrad-heading { margin-bottom: 16px; font-size: 1.6rem; font-weight: 400; }   /* 同研究團隊頁的區塊標題 */

.news-list { margin: 0; padding: 0; list-style: none; border-top: 1px solid var(--color-rule); }

.year-group + .year-group { margin-top: 40px; }
/* 年份標題：同學位論文頁的屆別標題（小型藍字） */
.group-title {
  margin-bottom: 4px;
  font-family: inherit;
  font-size: 1.05rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  font-variant-numeric: tabular-nums;
  color: var(--color-blue);
}

/* 每個專題一列，列與列之間細線，不用圖片 */
.project-list { margin: 0; padding: 0; list-style: none; border-top: 1px solid var(--color-rule); }
.project-row { padding: 20px 4px; border-bottom: 1px solid var(--color-rule); }
.project-title { font-family: var(--font-display); font-size: 1.1rem; line-height: 1.5; color: var(--color-navy); }
.project-desc { margin-top: 4px; font-size: 0.95rem; color: var(--color-text); }
.project-members { margin-top: 6px; font-size: 0.9rem; color: var(--color-text-muted); }
</style>
