<script setup>
import LogoMark from './LogoMark.vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getSetting } from '../utils/content.js'
import CopyButton from './CopyButton.vue'
import MapButton from './MapButton.vue'

const { t, locale } = useI18n()
const setting = (key) => getSetting(key, locale.value)

const links = ['home', 'research', 'column', 'undergrad', 'people', 'news']   // 和導覽列同樣的六項、同樣順序
const year = new Date().getFullYear()   // 版權年份自動產生

const shortName = computed(() => setting('lab_short_name'))
const fullName = computed(() => setting('lab_name'))
</script>

<template>
  <footer class="footer">
    <div class="container footer-main">
      <RouterLink :to="{ name: 'intro' }" class="brand" data-edit="settings:lab_name">
        <LogoMark class="brand-mark" />
        <span class="brand-text">
          <span class="brand-name">{{ shortName || fullName }}</span>
          <span v-if="shortName" class="brand-sub">{{ fullName }}</span>
        </span>
      </RouterLink>

      <nav :aria-label="t('common.footerNav')">
        <ul class="footer-links">
          <li v-for="name in links" :key="name">
            <RouterLink :to="{ name }">{{ t(`nav.${name}`) }}</RouterLink>
          </li>
        </ul>
      </nav>

      <div class="contact" data-edit="settings:email">
        <!-- Email 旁邊是複製圖示、地址旁邊是地圖圖示（和全站一致；CopyButton.vue、MapButton.vue） -->
        <p v-if="setting('email')" class="contact-line">
          <span>{{ t('common.email') }}：<span class="selectable">{{ setting('email') }}</span></span>
          <CopyButton :text="setting('email')" class="contact-icon" />
        </p>
        <p v-if="setting('address')" class="contact-line">
          <span>{{ setting('address') }}</span>
          <MapButton v-if="setting('map_url')" :href="setting('map_url')" class="contact-icon" />
        </p>
      </div>
    </div>

    <div class="container footer-bottom">
      <span data-edit="settings:copyright">© {{ year }} {{ setting('copyright') }}</span>
      <!-- 「最後更新日期」等第七部分同步腳本完成後再加 -->
    </div>
  </footer>
</template>

<style scoped>
.footer { color: var(--color-footer-text); background: var(--color-chrome); }
.footer-main {
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: 24px 28px;
  align-items: start;
  padding-top: 40px;
  padding-bottom: 24px;
}
.brand { display: flex; align-items: center; gap: 12px; line-height: 1.3; text-decoration: none; }
.brand-mark { flex: none; height: 38px; color: #fff; }
.brand-text { display: flex; flex-direction: column; }
.brand-name { font-family: var(--font-display); font-size: 1.2rem; color: #fff; }
.brand-sub { font-size: 0.75rem; color: var(--color-footer-muted); }

.footer-links { display: flex; flex-wrap: wrap; gap: 6px 16px; margin: 0; padding: 0; list-style: none; font-size: 0.9rem; }
.footer-links a, .contact a { color: var(--color-footer-text); text-decoration: none; }
.footer-links a:hover, .contact a:hover { color: #fff; text-decoration: underline; }

.contact { font-size: 0.85rem; text-align: right; }
.contact p + p { margin-top: 2px; }
/* 文字＋圖示按鈕一行；圖示用淺色（Footer 是深藍底），點擊範圍不撐高這一行 */
.contact-line { display: flex; justify-content: flex-end; align-items: center; gap: 2px; }
.contact-icon { --icon-btn-color: var(--color-footer-text); --icon-btn-hover: rgb(255 255 255 / 0.12); margin: -6px -6px -6px 0; }
.selectable { user-select: all; }   /* 點一下就能全選，方便複製 Email */

.footer-bottom {
  padding-top: 16px;
  padding-bottom: 28px;
  font-size: 0.8rem;
  color: var(--color-footer-muted);
  border-top: 1px solid rgba(255, 255, 255, 0.15);
}

/* 960px 以下單欄：三欄並排時中間的選單太窄，英文選單會被擠成好幾行；單欄時聯絡資訊也跟著靠左 */
@media (max-width: 960px) {
  .footer-main { grid-template-columns: 1fr; }
  .contact { text-align: left; }
  .contact-line { justify-content: flex-start; }
}
</style>