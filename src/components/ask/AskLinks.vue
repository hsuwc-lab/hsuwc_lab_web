<script setup>
// 一題（問題或閒聊）答案最下面的連結：links 欄的連結代碼（shared/askLinks.js）
//   頁面：「研究成果 →」（RouterLink，沿用目前網址的語言）
//   email、map：直接顯示 settings 的 Email 與地址，旁邊是複製與地圖圖示（沒填就不顯示）
// 問題（AskResult）與閒聊（AskChat）共用，規則只寫在這裡
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import CopyButton from '../CopyButton.vue'
import MapButton from '../MapButton.vue'
import { ASK_LINKS, linkCodes } from '../../../shared/askLinks.js'
import { getSetting } from '../../utils/content.js'

const props = defineProps({
  row: { type: Object, required: true },   // 這一題（要用它的 links 欄）
})
const { t, locale } = useI18n()

const codes = computed(() => linkCodes(props.row.links))
const pages = computed(() => codes.value.filter((code) => typeof ASK_LINKS[code] === 'object'))
const email = computed(() => (codes.value.includes('email') ? getSetting('email', locale.value) : ''))
const address = computed(() => (codes.value.includes('map') ? getSetting('address', locale.value) : ''))
const mapUrl = computed(() => getSetting('map_url', locale.value))
</script>

<template>
  <div v-if="pages.length || email || address" class="ask-link-block">
    <ul v-if="pages.length" class="ask-links">
      <li v-for="code in pages" :key="code">
        <RouterLink :to="ASK_LINKS[code]">{{ t(`ask.links.${code}`) }} →</RouterLink>
      </li>
    </ul>
    <p v-if="email" class="ask-contact">
      <!-- Email 點一下就全選，方便自己複製 -->
      <span class="ask-selectable">{{ email }}</span>
      <CopyButton :text="email" />
    </p>
    <p v-if="address" class="ask-contact">
      <span>{{ address }}</span>
      <MapButton v-if="mapUrl" :href="mapUrl" />
    </p>
  </div>
</template>

<style scoped>
.ask-links { display: flex; flex-wrap: wrap; gap: 4px 16px; margin: 8px 0 0; padding: 0; list-style: none; font-size: 0.92rem; }
.ask-links a { color: var(--color-blue); }
.ask-contact { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 4px; margin: 6px 0 0; color: var(--color-navy); }
.ask-selectable { user-select: all; overflow-wrap: anywhere; }
</style>
