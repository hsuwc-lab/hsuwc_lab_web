<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PageHeader from '../components/PageHeader.vue'
import NewsRow from '../components/NewsRow.vue'
import RichText from '../components/RichText.vue'
import {
  getSetting, getSettingText, getUndergradAwards, getUndergradMembers, getUndergradProjectGroups, isAwardedItem, pick,
} from '../utils/content.js'
import { isYoutubeUrl } from '../../shared/related.js'
import { parseRichText, isRichTextEmpty } from '../utils/richText.js'

const { t, locale } = useI18n()

const intro = computed(() => getSetting('undergrad_intro', locale.value))

// 加入專題：內容全部來自 settings 的 undergrad_text（目前語言空白時用另一語言），程式裡不放任何文字
// 解析後沒有內容（兩個語言都空白）時整個區塊不顯示，連標題都不出現
const joinText = computed(() => getSettingText('undergrad_text', locale.value))
const hasJoin = computed(() => !isRichTextEmpty(parseRichText(joinText.value)))

// 資料只在建置時決定，讀一次就好；文字語言在畫面上用 pick 切換
const awards = computed(() => getUndergradAwards())
// 專題獲獎先只列最新 5 則（日期新到舊），其他的按「顯示全部」在原地展開，舊的獎不會從網站上消失
const AWARD_LIMIT = 5
const showAllAwards = ref(false)
const shownAwards = computed(() => (showAllAwards.value ? awards.value : awards.value.slice(0, AWARD_LIMIT)))
const groups = computed(() => getUndergradProjectGroups())

// 成員可以填成員 id 或姓名，半形逗號、全形逗號、頓號都可以當分隔符號
// （比 area、member_ids 等代碼欄位寬鬆：填中文姓名時打頓號最自然）。
// 拆法與 id 換姓名的規則在 shared/related.js；這裡只依語言接起來：中文頁用頓號、英文頁用逗號
const memberNames = (project) => getUndergradMembers(project, locale.value).join(locale.value === 'zh' ? '、' : ', ')

// 影片只放文字連結、不內嵌播放器；不是 YouTube 網址的不顯示（同步時已經警告過）
const videoUrl = (project) => (isYoutubeUrl(project.video_url) ? project.video_url.trim() : '')
</script>

<template>
  <!-- Email＋複製在標題帶右下角（PageHeader 的 share），和其他內頁一致 -->
  <PageHeader :title="t('undergrad.title')" eyebrow="Undergraduate" :lead="intro" lead-edit="settings:undergrad_intro" pre-line share />

  <div class="container content">
    <!-- id="awards"、id="projects"：小幫手的網站導覽直接帶到這兩個區塊（畫面不變） -->
    <section v-if="awards.length" id="awards" class="undergrad-section">
      <h2 class="undergrad-heading">{{ t('undergrad.awards') }}</h2>
      <ul class="news-list">
        <NewsRow v-for="item in shownAwards" :key="item.id" :item="item" :heading-level="3" />
      </ul>
      <button v-if="awards.length > AWARD_LIMIT" type="button" class="awards-toggle" :aria-expanded="showAllAwards" @click="showAllAwards = !showAllAwards">
        {{ showAllAwards ? t('undergrad.showLatestAwards', { n: AWARD_LIMIT }) : t('undergrad.showAllAwards', { n: awards.length }) }}
      </button>
    </section>

    <!-- 加入專題：放在獲獎之後、歷屆專題之前；包成淺底面板，和上下兩個白底清單區隔 -->
    <section v-if="hasJoin" id="join" class="undergrad-section join-panel">
      <h2 class="undergrad-heading">{{ t('undergrad.join') }}</h2>
      <RichText :text="joinText" :heading-level="3" data-edit="settings:undergrad_text" />
    </section>

    <section id="projects" class="undergrad-section">
      <h2 class="undergrad-heading">{{ t('undergrad.projects') }}</h2>

      <p v-if="!groups.length" class="empty">{{ t('undergrad.none') }}</p>

      <div v-for="group in groups" :key="group.key" class="year-group">
        <h3 class="group-title">{{ group.key }}</h3>
        <ul class="project-list">
          <li v-for="project in group.items" :key="project.id" class="project-row" :data-edit="`undergrad_projects:${project.id}`">
            <p class="project-title">
              {{ pick(project, 'title', locale) }}
              <!-- 獲獎標籤：只看獲獎消息有沒有連到這個專題（related_id），樣式與文字同消息頁的分類標籤 -->
              <span v-if="isAwardedItem(project.id)" class="tag tag-award project-award">{{ t('categories.Award') }}</span>
            </p>
            <p v-if="pick(project, 'desc', locale)" class="project-desc">{{ pick(project, 'desc', locale) }}</p>
            <p v-if="memberNames(project)" class="project-members">{{ memberNames(project) }}</p>
            <p v-if="videoUrl(project)" class="project-video">
              <a :href="videoUrl(project)" target="_blank" rel="noopener">{{ t('undergrad.video') }} ↗</a>
            </p>
          </li>
        </ul>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* 專題獲獎的「顯示全部」：文字連結的樣子（輔助藍＋底線），在清單下方靠右 */
.awards-toggle {
  display: block; margin: 12px 0 0 auto; padding: 8px 0; border: 0; background: none;
  font: inherit; font-size: 0.9rem; color: var(--color-blue); text-decoration: underline; text-underline-offset: 3px; cursor: pointer;
}

.undergrad-section + .undergrad-section { margin-top: 64px; }
.undergrad-heading { margin-bottom: 16px; font-size: 1.6rem; font-weight: 400; }   /* 同研究團隊頁的區塊標題 */

/* 加入專題面板：獲獎、歷屆專題都是白底細線清單，這裡改用淺藍灰底＋上緣深藍粗線，
   一眼看出是「行動說明」而不是另一份清單（同首頁完整介紹聯絡資訊區塊的上緣粗線做法）。
   只在內容寬度內，不做滿版色塊 */
.join-panel {
  padding: 36px 40px 40px;
  background: var(--color-bg-soft);
  border-top: 3px solid var(--color-navy);
  border-radius: 0 0 var(--radius) var(--radius);
}
.join-panel .undergrad-heading { margin-bottom: 20px; }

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
/* 標籤跟在題目後面同一行；題目是 --font-display，標籤改回內文字體，和消息頁的分類標籤一樣 */
.project-award { margin-left: 8px; font-family: var(--font-sans); vertical-align: 0.15em; }
.project-video { margin-top: 6px; font-size: 0.9rem; }

@media (max-width: 720px) {
  .join-panel { padding: 28px 20px 32px; }
}
</style>
