<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import PageHeader from '../components/PageHeader.vue'
import MemberCard from '../components/MemberCard.vue'
import ScrollRow from '../components/ScrollRow.vue'
import CopyButton from '../components/CopyButton.vue'
import CapybaraTyping from '../components/CapybaraTyping.vue'
import defaultAvatar from '../assets/default-avatar.svg'
import { classYear, getAlumniGroups, getMemberGroups, getSetting, getThesisGroups } from '../utils/content.js'

const {t, locale} = useI18n()
const base = import.meta.env.BASE_URL

const tabs = computed(() => [
  { label: t('nav.members'), to: { name: 'people' } },
  { label: t('nav.theses'), to: { name: 'theses' } },
])

//現任成員與校友名單
const memberGroups = computed(() => getMemberGroups())
const alumniGroups = computed(() => getAlumniGroups())

//有學位論文的屆別：只有這些屆的標題旁才顯示「學位論文 →」（規則和論文頁共用）
const thesisClasses = computed(() => new Set(getThesisGroups().map((group) => group.key)))

//校友區塊標題（中：級別 / 英：西元年）
function alumniTitle(classOf){
  return t('degrees.alumni', { year: classYear(classOf, locale.value) })
}

//校友頭像
const avatar = (member) => (member.photo ? 
  `${base}images/members/${member.photo}` : defaultAvatar
)

// 標題帶的說明（settings people_intro，成員與學位論文兩頁共用；保留換行，最多顯示 2 行，空白時不顯示）
const intro = computed(() => getSetting('people_intro', locale.value))
const joinText = computed(() => getSetting('join_text', locale.value))
const email = computed(() => getSetting('email', locale.value))

</script>

<template>
  <PageHeader :title="t('nav.members')" eyebrow="Our People" :lead="intro" lead-edit="settings:people_intro" pre-line :tabs="tabs" share />

  <div class="container content">
    <!-- 現任成員：格子排列 -->
    <section class="people-section">
      <h2 class="people-heading">{{ t('people.current') }}</h2>
      <div v-for="group in memberGroups" :key="group.key" class="member-group">
        <h3 class="group-title">{{ t(`people.groups.${group.key}`) }}</h3>
        <ul class="member-grid">
          <li v-for="member in group.items" :key="member.id">
            <MemberCard :id="member.id" :member="member" :label="t(`degrees.${member.degree}`)" />
          </li>
        </ul>
      </div>
    </section>

    <!-- 想加入實驗室？（join_text 空白時不顯示）：放在現任成員與歷屆畢業生之間，
         包成和專題研究頁「加入專題」相同的淺底面板，和上下兩份成員名單區隔 -->
    <section v-if="joinText" id="join" class="people-section join-panel">
      <div class="join-body">
        <h2 class="people-heading">{{ t('people.joinTitle') }}</h2>
        <p class="join-text" data-edit="settings:join_text">{{ joinText }}</p>
        <div v-if="email" class="join-email">
          <span>{{ email }}</span>
          <CopyButton :text="email" />
        </div>
      </div>
      <!-- 右側空白放水豚背影對著筆電打字，螢幕滿版到面板右緣（裝飾；720px 以下沒有空間就不顯示） -->
      <CapybaraTyping class="join-capybara" />
    </section>

    <!-- 歷屆畢業生：每屆一列，放不下時左右拖拉 -->
    <section v-if="alumniGroups.length" class="people-section">
      <h2 class="people-heading">{{ t('people.alumni') }}</h2>
      <ScrollRow
        v-for="group in alumniGroups"
        :key="group.key"
        :label="alumniTitle(group.key)"
        :step="2"
        class="alumni-group"
      >
        <template #head>
          <div class="alumni-head">
            <h3 class="group-title">{{ alumniTitle(group.key) }}</h3>
            <RouterLink
              v-if="thesisClasses.has(group.key)"
              :to="{ name: 'theses', hash: `#class-${group.key}` }"
              class="link-more"
            >{{ t('people.thesesLink') }} →</RouterLink>
          </div>
        </template>

        <div v-for="member in group.items" :id="member.id" :key="member.id" class="alumni-card">
          <img :src="avatar(member)" alt="" class="alumni-avatar" loading="lazy" />
          <p class="alumni-name-zh">{{ member.name_zh }}</p>
          <p v-if="member.name_en" class="alumni-name-en">{{ member.name_en }}</p>
          <p class="alumni-degree">{{ t(`people.graduated.${member.degree}`) }}</p>
        </div>
      </ScrollRow>
    </section>

  </div>
</template>

<style scoped>
.people-section + .people-section { margin-top: 64px; }
.people-heading { margin-bottom: 8px; font-size: 1.6rem; font-weight: 400; }
.group-title {
  margin: 32px 0 0;
  padding-top: 16px;
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--color-blue);
  border-top: 1px solid var(--color-rule);
}
.member-group .group-title { margin-bottom: 20px; }

/* 現任成員：格子自動依寬度決定一列幾位 */
.member-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 32px 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* 校友：每屆一個 ScrollRow，裡面是固定寬度的直式小卡片 */
/* 屆別標題＋右側「學位論文 →」：以文字基線對齊 */
.alumni-head { display: flex; align-items: baseline; gap: 16px; width: 100%; }
/* 屆別字級放大，和旁邊同樣是藍色小字的「學位論文 →」拉開層級 */
.alumni-head .group-title { font-size: 1.05rem; }
.alumni-card { width: 170px; text-align: center; }
.alumni-avatar {
  display: block;
  width: 96px;
  aspect-ratio: 1;
  margin: 0 auto 10px;
  object-fit: cover;
  background: var(--color-blue-soft);
  border: 1px solid var(--color-rule);
  border-radius: 50%;
}
.alumni-name-zh { margin: 0; font-family: var(--font-display); color: var(--color-navy); }
.alumni-name-en { margin: 0; font-size: 0.85rem; }
.alumni-degree { margin: 2px 0 0; font-size: 0.8rem; color: var(--color-text-muted); }

/* 加入實驗室：和專題研究頁「加入專題」同樣的面板——淺藍灰底＋上緣深藍粗線，
   只在內容寬度內、不做滿版；標題沿用本頁區塊標題 */
.join-panel {
  padding: 36px 40px 40px;
  background: var(--color-bg-soft);
  border-top: 3px solid var(--color-navy);
  border-radius: 0 0 var(--radius) var(--radius);
}
.join-panel .people-heading { margin-bottom: 20px; }
/* 右側放水豚剪影：絕對定位貼齊面板右、下緣（滿版到邊），超出面板的部分裁掉；
   文字欄讓出水豚的寬度，不會被蓋住。水豚的動畫只用 transform，面板本身不動 */
.join-panel { --capybara-w: clamp(200px, 26%, 300px); position: relative; overflow: hidden; }
.join-body { margin-right: calc(var(--capybara-w) - 16px); }
.join-capybara {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: var(--capybara-w);
  color: var(--color-navy);
}

/* pre-line：保留試算表儲存格內的換行；最寬約 40em，同「加入專題」的引言 */
.join-text { max-width: 40em; color: var(--color-text); white-space: pre-line; }
.join-email {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 20px;
  color: var(--color-navy);
  font-size: 1.05rem;
  overflow-wrap: anywhere;
}

@media (max-width: 720px) {
  .member-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .alumni-card { width: 140px; }
  .alumni-avatar { width: 80px; }
  .join-panel { padding: 28px 20px 32px; }
  .join-body { margin-right: 0; }
  .join-capybara { display: none; }
}
</style>