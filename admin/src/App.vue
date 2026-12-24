<script setup>
// 後台的最外層：未登入顯示登入頁，登入後顯示後台版面（上方列、左邊選單、中間的前台畫面）
// 後台自己的網址用 hash（#/undergrad、#/pending），重新整理後留在同一頁
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { auth, logout } from './google/auth.js'
import { SHEET_IDS, loadAll, store } from './store.js'
import { siteData } from '../../src/utils/siteData.js'
import { PAGES, PAGE_TEXTS, pageOfPath } from './pageTexts.js'
import { toPreviewData } from './lib/previewData.js'
import LoginView from './components/LoginView.vue'
import TopBar from './components/TopBar.vue'
import SideMenu from './components/SideMenu.vue'
import SitePreview from './components/SitePreview.vue'

const isTest = SHEET_IDS.isTest   // 不是正式網址時連的是測試複本；登入前後都提醒

// ===== 後台的網址（hash）=====
const route = ref(readHash())
function readHash() {
  const id = location.hash.replace(/^#\/?/, '')
  if (id === 'pending') return 'pending'
  return PAGES.some((page) => page.id === id) ? id : 'home'
}
const onHash = () => { route.value = readHash() }
onMounted(() => window.addEventListener('hashchange', onHash))
onBeforeUnmount(() => window.removeEventListener('hashchange', onHash))
const page = computed(() => (route.value === 'pending' ? '' : route.value))

// ===== 中間的前台畫面 =====
const lang = ref('zh')
// 前台目前的網址；子頁面（學位論文、計畫詳情）也記下來，切換語言時停在同一頁
const sitePath = ref('/zh/')
const pathOf = (id) => `/${lang.value}${PAGES.find((p) => p.id === id).path}`   // 首頁是 /zh/

// 選單換頁 → 前台跟著換；同一頁的子頁面（例如學位論文）不要被拉回上層
watch(page, (id) => {
  if (id && pageOfPath(sitePath.value) !== id) sitePath.value = pathOf(id)
}, { immediate: true })

// 前台裡點連結換頁 → 選單跟著換，語言也跟著前台的語言切換
function onMoved(path) {
  sitePath.value = path
  const pathLang = path.split('/')[1]
  if (pathLang === 'zh' || pathLang === 'en') lang.value = pathLang
  const id = pageOfPath(path)
  if (route.value !== 'pending' && id !== route.value) location.hash = id === 'home' ? '#/' : `#/${id}`
}

function setLang(next) {
  lang.value = next
  sitePath.value = sitePath.value.replace(/^\/(zh|en)(?=\/|$)/, `/${next}`)
}

// ===== 編輯 =====
const editing = ref('')     // 正在編輯的項目（PAGE_TEXTS 的 target）
const edits = reactive({})  // 還沒存的內容：{ target: { value_zh, value_en } }
function openText(target) {
  editing.value = target
}

const placeholders = Object.fromEntries(PAGE_TEXTS.map((text) => [text.target, text.placeholder]))
const preview = computed(() => toPreviewData({ records: store.records, baseline: siteData, edits, placeholders }))

// ===== 登入後讀試算表 =====
watch(() => auth.status, (status) => {
  if (status === 'in' && store.status !== 'ready') loadAll()
}, { immediate: true })
</script>

<template>
  <div class="app">
    <p v-if="isTest" class="test-note">測試資料：存檔不會影響正式網站</p>
    <LoginView v-if="auth.status === 'out'" />
    <template v-else>
      <TopBar :lang="lang" @lang="setLang" @logout="logout" />

      <main v-if="store.status !== 'ready'" class="state">
        <p v-if="store.status === 'failed'" role="alert">{{ store.error }}</p>
        <p v-else>正在讀取試算表…</p>
        <div v-if="store.status === 'failed'" class="state-actions">
          <button v-if="store.errorKind !== 'forbidden'" type="button" class="btn main" @click="loadAll">再試一次</button>
          <button v-else type="button" class="btn" @click="logout">登出，改用研究室帳號</button>
        </div>
      </main>

      <div v-else class="body">
        <SideMenu :page="page" :editing="editing" @open="openText" />
        <main v-if="route === 'pending'" class="pending-page">
          <h1>等待上線</h1>
        </main>
        <SitePreview
          v-else
          :data="preview"
          :path="sitePath"
          :focus="editing"
          :sheet-errors="store.sheetErrors"
          @edit="openText"
          @moved="onMoved"
        />
      </div>
    </template>
  </div>
</template>

<style scoped>
.app { height: 100%; display: flex; flex-direction: column; }
.app > :last-child { flex: 1; min-height: 0; }
.body { flex: 1; display: flex; min-height: 0; }
.state { padding: 48px 20px; text-align: center; color: var(--mute); }
.state [role='alert'] { color: var(--bad); }
.state-actions { margin-top: 20px; }
.pending-page { flex: 1; overflow-y: auto; padding: 32px clamp(16px, 4vw, 48px); }
@media (max-width: 1100px) {
  .body { flex-direction: column; }
}
</style>
