<script setup>
// 首頁 Hero 右欄、簡介下方的「研究團隊」：現任博士生與碩士生的圓形頭像，可左右捲動
// 放在教授簡介下面、和教授照片同一個畫面，呈現「教授帶領團隊」；頭像比教授照片小很多，主從關係才清楚
// 成員的挑選與排序寫在 content.js 的 getCurrentMembers（博士生 → 碩士生，同身分依入學年）
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getCurrentMembers } from '../../utils/content.js'
import defaultAvatar from '../../assets/default-avatar.svg'
import ScrollRow from '../ScrollRow.vue'

const { t } = useI18n()
const base = import.meta.env.BASE_URL

const members = computed(() =>
  getCurrentMembers().map((member) => ({
    id: member.id,
    nameZh: member.name_zh,
    nameEn: member.name_en,
    degree: t(`degrees.${member.degree}`),
    photo: member.photo,
  })),
)
</script>

<template>
  <div class="hero-team">
    <ScrollRow :label="t('home.teamList')" :step="5" compact>
      <template #head>
        <h2 class="team-heading">
          <span class="eyebrow">Our People</span>
          <span class="team-title">{{ t('home.meetTeam') }}</span>
        </h2>
      </template>

      <div v-for="member in members" :key="member.id" class="person" data-edit="sheet:members">
        <img :src="member.photo ? `${base}images/members/${member.photo}` : defaultAvatar" alt="" class="avatar" />
        <p class="person-name">{{ member.nameZh }}</p>
        <!-- 沒有英文名時保留一行空白，讓每格的學籍身分對齊同一高度 -->
        <p class="person-name-en" :aria-hidden="!member.nameEn">{{ member.nameEn || ' ' }}</p>
        <p class="person-degree">{{ member.degree }}</p>
      </div>

      <RouterLink :to="{ name: 'people', hash: '#join' }" class="person person-join">
        <div class="avatar" aria-hidden="true">+</div>
        <p class="person-name">{{ t('home.joinUs') }}</p>
        <p class="person-name-en" aria-hidden="true">&nbsp;</p>
        <p class="person-degree">{{ t('home.viewTeam') }}</p>
      </RouterLink>
    </ScrollRow>
  </div>
</template>

<style scoped>
/* 和上方簡介之間一條細線 */
.hero-team {
  margin-top: calc(32px * var(--home-scale));
  padding-top: calc(20px * var(--home-scale));
  border-top: 1px solid var(--color-rule);
}
/* 沒有標語也沒有簡介時，團隊是右欄第一個，不需要上面那條線 */
.hero-team:first-child { margin-top: 0; padding-top: 0; border-top: 0; }

/* 標題：小標籤 Our People＋「研究團隊」同一行 */
.team-heading { display: flex; align-items: baseline; gap: 12px; margin: 0; font-weight: 400; }
.team-heading .eyebrow { margin: 0; }
.team-title { font-family: var(--font-display); font-size: calc(1.15rem * var(--home-scale)); color: var(--color-navy); }

/* 一次五格（四位成員＋下一位的開頭，或最後的 Join us）；四個間距 12px */
.person {
  flex: 0 0 calc((100% - 48px) / 5);
  text-align: center;
  color: inherit;
  text-decoration: none;
}
.avatar {
  display: grid;
  place-items: center;
  width: calc(64px * var(--home-scale));
  aspect-ratio: 1;
  margin: 0 auto 8px;
  object-fit: cover;
  font-family: var(--font-display);
  font-size: calc(1.3rem * var(--home-scale));
  color: var(--color-navy);
  background: var(--color-blue-soft);
  border: 1px solid var(--color-rule);
  border-radius: 50%;
}
.person-name { font-size: calc(0.85rem * var(--home-scale)); font-weight: 600; line-height: 1.35; }
/* 英文名較長時截斷成一行，格子高度才一致（完整姓名在研究團隊頁） */
.person-name-en {
  overflow: hidden;
  font-size: calc(0.72rem * var(--home-scale));
  line-height: 1.35;
  color: var(--color-text-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.person-degree { margin-top: 1px; font-size: calc(0.72rem * var(--home-scale)); color: var(--color-text-muted); }

/* Join us：虛線圓框 */
.person-join .avatar { font-family: var(--font-sans); color: var(--color-blue); background: var(--color-bg); border: 1px dashed var(--color-blue); }
.person-join .person-name, .person-join .person-degree { color: var(--color-blue); }
.person-join:hover .avatar { background: var(--color-blue-soft); }

/* 720px 以下：Hero 上下排列，一次約顯示三個半 */
@media (max-width: 720px) {
  .person { flex-basis: calc((100% - 36px) / 3.5); }
}
</style>
