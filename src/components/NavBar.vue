<!-- 導覽列元件 -->

<script setup>
import LogoMark from './LogoMark.vue'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { getSetting } from '../utils/content.js'
import ThemeToggle from './ThemeToggle.vue'

const route = useRoute()
const { t, locale } = useI18n()
const setting = (key) => getSetting(key, locale.value)

// 品牌區：有簡稱時顯示「簡稱＋全名」，沒有簡稱只顯示全名
const shortName = computed(() => setting('lab_short_name'))
const fullName = computed(() => setting('lab_name'))

// 主選單：name 對應路由名稱，label 對應介面文字代號
// 順序固定（改版 2A 決定），Footer 的頁面連結也用同樣順序
const items = [
  { name: 'home', label: 'nav.home' },
  { name: 'research', label: 'nav.research' },
  { name: 'column', label: 'nav.column' },
  { name: 'undergrad', label: 'nav.undergrad' },
  {
    name: 'people',
    label: 'nav.people',
    children: [
      { name: 'people', label: 'nav.members' },
      { name: 'theses', label: 'nav.theses' },
    ],
  },
  { name: 'news', label: 'nav.news' },
]

// 目前頁面屬於哪個主選單：子頁面、詳情頁都歸到上層
const SECTION_OF = {
  home: 'home',
  research: 'research',
  'project-detail': 'research',
  column: 'column',
  'column-detail': 'column',
  undergrad: 'undergrad',
  people: 'people',
  theses: 'people',
  news: 'news',
}
const currentSection = computed(() => SECTION_OF[route.name])

// 電腦版的白色底線只有一條，用 transform 滑到目前的項目（換頁時從上一頁滑過來）
// 滑鼠移到別的項目時先滑過去預覽，移出選單再滑回目前頁面
// 只認滑鼠：手機點一下也會觸發 pointerenter，卻沒有 pointerleave，底線會停在錯的地方
const hoverIndex = ref(-1)
const activeIndex = computed(() => items.findIndex((item) => item.name === currentSection.value))
const barIndex = computed(() => (hoverIndex.value >= 0 ? hoverIndex.value : activeIndex.value))

// 「研究團隊」的下拉選單要像從底線長出來，所以動畫一前一後接起來：
// 打開：底線先滑到「研究團隊」，滑完（transitionend）選單才往下長
// 收起：選單先收回底線裡，收完底線才滑走（要去的位置先記在 pendingIndex）
// 鍵盤的 :focus-within 不走這套，焦點一到就打開（CSS），按 Tab 才進得去
const SUB_INDEX = items.findIndex((item) => item.children)
const subOpen = ref(false)
const barSettled = ref(true)
let pendingIndex = null

// 沒有動畫（減少動態效果、1259px 以下的直式選單）時不會有 transitionend，不能等
const animated = () =>
  window.matchMedia('(min-width: 1260px) and (prefers-reduced-motion: no-preference)').matches

watch(barIndex, () => {
  barSettled.value = !animated()
})

function setHover(index) {
  if (subOpen.value && index !== SUB_INDEX && animated()) {
    subOpen.value = false
    pendingIndex = index
    return
  }
  pendingIndex = null
  subOpen.value = false
  // watch 要等到下一輪才執行，這裡馬上要判斷，所以底線有動就先在這裡標成「還在滑」
  const before = barIndex.value
  hoverIndex.value = index
  if (barIndex.value !== before) barSettled.value = !animated()
  // 底線已經停在「研究團隊」（例如目前就在研究團隊頁、或選單收到一半又移回來）就直接長
  if (index === SUB_INDEX && barIndex.value === SUB_INDEX && barSettled.value) subOpen.value = true
}
function onItemEnter(event, index) {
  if (event.pointerType === 'mouse') setHover(index)
}
function onListLeave(event) {
  if (event.pointerType === 'mouse') setHover(-1)
}
function onBarEnd(event) {
  if (event.propertyName !== 'transform') return
  barSettled.value = true
  if (hoverIndex.value === SUB_INDEX && barIndex.value === SUB_INDEX) subOpen.value = true
}
function onSubmenuEnd(event) {
  if (event.target !== event.currentTarget || event.propertyName !== 'clip-path') return
  if (subOpen.value || pendingIndex === null) return
  hoverIndex.value = pendingIndex
  pendingIndex = null
}

// 語言切換：停在同一頁，只換網址裡的語言
const languageLink = (lang) => ({
  name: route.name,
  params: { ...route.params, lang },
  query: route.query,
  hash: route.hash,
})

// 滑鼠點了「研究團隊」或下拉選單裡的連結後，焦點會留在那個連結上，:focus-within 讓下拉選單在滑鼠移開後還開著
// 所以滑鼠點的（event.detail 是點擊次數，大於 0）就把焦點拿掉；鍵盤按 Enter 的 detail 是 0，保留焦點，
// 鍵盤使用者按 Tab 才能接著往下走，不會跳回頁首
function releaseFocus(event) {
  if (event.detail > 0) event.currentTarget.blur()
}

// 手機版選單開關；換頁後自動收起
const menuOpen = ref(false)
watch(() => route.fullPath, () => {
  menuOpen.value = false
})
</script>

<template>
  <header class="nav">
    <div class="container nav-inner">
      <RouterLink :to="{ name: 'intro' }" class="brand">
        <LogoMark class="brand-mark" />
        <span class="brand-text">
          <span class="brand-name">{{ shortName || fullName }}</span>
          <span v-if="shortName" class="brand-sub">{{ fullName }}</span>
        </span>
      </RouterLink>

      <button
        type="button"
        class="menu-toggle"
        :aria-expanded="menuOpen"
        aria-controls="site-menu"
        :aria-label="t('common.menu')"
        @click="menuOpen = !menuOpen"
      >
        {{ menuOpen ? '✕' : '☰' }}
      </button>

      <div id="site-menu" class="menu" :class="{ 'is-open': menuOpen }">
        <nav :aria-label="t('common.mainNav')">
          <ul class="menu-list" @pointerleave="onListLeave">
            <li
              v-for="(item, index) in items"
              :key="item.name"
              class="menu-item"
              :class="{ 'has-sub': item.children, 'is-open': item.children && subOpen }"
              @pointerenter="onItemEnter($event, index)"
            >
              <RouterLink
                :to="{ name: item.name }"
                class="menu-link"
                :class="{ 'is-active': currentSection === item.name }"
                :aria-current="currentSection === item.name ? 'page' : undefined"
                @click="item.children && releaseFocus($event)"
              >
                {{ t(item.label) }}
              </RouterLink>
              <ul v-if="item.children" class="submenu" @transitionend="onSubmenuEnd">
                <li v-for="child in item.children" :key="child.name">
                  <RouterLink :to="{ name: child.name }" class="submenu-link" @click="releaseFocus">
                    {{ t(child.label) }}
                  </RouterLink>
                </li>
              </ul>
            </li>
            <!-- 純裝飾：目前頁面已由 aria-current 告訴螢幕閱讀器 -->
            <li
              class="menu-bar"
              :class="{ 'is-hidden': barIndex < 0 }"
              :style="{ '--bar-index': Math.max(barIndex, 0) }"
              aria-hidden="true"
              @transitionend="onBarEnd"
            ></li>
          </ul>
        </nav>

        <div class="tools" role="group" :aria-label="t('common.language')">
          <RouterLink
            :to="languageLink('zh')"
            class="lang"
            :class="{ 'is-current': locale === 'zh' }"
            lang="zh-Hant"
          >中文</RouterLink>
          <span aria-hidden="true">|</span>
          <RouterLink
            :to="languageLink('en')"
            class="lang"
            :class="{ 'is-current': locale === 'en' }"
            lang="en"
          >EN</RouterLink>
          <ThemeToggle />
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.nav {
  position: sticky;   /* 捲動時固定在頂端 */
  top: 0;
  z-index: 50;        /* 疊在其他內容上面 */
  background: var(--color-chrome);  /* 和 Footer 同色 */
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
}
.nav-inner { display: flex; align-items: center; gap: 24px; min-height: var(--nav-height); }

/* 品牌區固定寬度，切換語言時選單才不會被推動；放不下時折成兩行
   240px 剛好放得下英文全名副標；再窄英文版會折行，再寬六個選單就放不下 */
.brand { position: relative; display: flex; flex: 0 0 240px; align-items: center; min-width: 0; line-height: 1.25; text-decoration: none; }
/* 圖案掛在品牌文字左側的頁邊空白：文字仍和頁面內容切齊，選單位置也不受影響。
   需要約 61px 的頁邊，所以 1259px 以下（空白不夠）改為收合選單，圖案排回文字左邊 */
.brand-mark { position: absolute; right: calc(100% + 12px); height: 36px; color: #fff; }
.brand-text { display: flex; flex-direction: column; min-width: 0; }
.brand-name { font-family: var(--font-display); font-size: 1.2rem; color: #fff; }
.brand-sub { font-size: 0.72rem; color: rgba(255, 255, 255, 0.7); text-wrap: balance; }

.menu { display: flex; flex: 1; align-items: center; gap: 24px; }
.menu-list { position: relative; display: flex; gap: 4px; margin: 0 auto; padding: 0; list-style: none; }
.menu-item { position: relative; }
/* 共用的白色底線：每個選單都是 7rem、間距 4px，第 n 項的位置就是 n ×（7rem＋4px），不用量版面
   改 .menu-link 的寬度或 .menu-list 的 gap 時，這裡要一起改 */
.menu-bar {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 7rem;
  height: 2px;
  background: #fff;
  pointer-events: none;
  transform: translateX(calc(var(--bar-index) * (7rem + 4px)));
}
.menu-bar.is-hidden { opacity: 0; }
@media (prefers-reduced-motion: no-preference) {
  /* 起步稍緩、停下柔和；尾巴不拖太長，下拉選單等滑完（transitionend）才長出來，才不會看起來停了卻還在等 */
  .menu-bar { transition: transform 0.7s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s; }
}
.menu-link {
  display: block;
  width: 7rem;          /* 每個選單固定寬度，中英文切換時位置不變；要放得下最長的「Undergraduate」 */
  padding: 8px 0;
  text-align: center;
  font-size: 0.95rem;
  color: rgba(255, 255, 255, 0.8);  /* 比純白淡一點，讓目前頁面的純白更明顯 */
  text-decoration: none;
  border-bottom: 2px solid transparent;
}
.menu-link:hover { color: #fff; }
.menu-link.is-active { color: #fff; font-weight: 600; }

/* 下拉選單：平常隱藏，滑鼠移入或鍵盤聚焦時顯示
   看起來是從白色底線往下長出來：緊接在底線下方、和底線同寬（7rem）、沒有上框線，
   用 clip-path 從上往下展開。visibility 讓收起時滑鼠點不到、鍵盤 Tab 不會停在裡面 */
.submenu {
  position: absolute;
  top: 100%;
  left: 0;
  width: 7rem;
  margin: 0;
  padding: 6px 0;
  list-style: none;
  background: var(--color-bg);
  border: 1px solid var(--color-rule);
  border-top: 0;
  border-radius: 0 0 var(--radius) var(--radius);
  clip-path: inset(0 0 100% 0);
  visibility: hidden;
}
/* 滑鼠：is-open 由程式在底線滑到之後加上（見 setHover）
   :focus-within 給鍵盤用；滑鼠點過連結後焦點會留在連結上，由 releaseFocus 拿掉，滑鼠移開才會收起 */
.has-sub.is-open .submenu,
.has-sub:focus-within .submenu { clip-path: inset(0); visibility: visible; }
/* 觸控裝置沒有滑鼠事件，照舊用 :hover（點一下時打開） */
@media (hover: none) {
  .has-sub:hover .submenu { clip-path: inset(0); visibility: visible; }
}
@media (min-width: 1260px) and (prefers-reduced-motion: no-preference) {
  /* 收起：往上收回底線裡，收完才隱藏（之後底線才滑走） */
  .submenu { transition: clip-path 0.3s ease-in, visibility 0s 0.3s; }
  .has-sub.is-open .submenu,
  .has-sub:focus-within .submenu { transition: clip-path 0.55s cubic-bezier(0.22, 1, 0.36, 1), visibility 0s; }
}
.submenu-link { display: block; padding: 6px 16px; font-size: 0.9rem; text-align: center; color: var(--color-text); text-decoration: none; }
.submenu-link:hover { background: var(--color-blue-soft); }

.tools { display: flex; align-items: center; gap: 8px; font-size: 0.875rem; color: rgba(255, 255, 255, 0.4); }
.lang { color: rgba(255, 255, 255, 0.75); text-decoration: none; }
.lang.is-current { color: #fff; font-weight: 600; }

.menu-toggle { display: none; }

/* 1259px 以下：收合成選單按鈕（1160px 還放得下選單，但左側空白放不下 Logo 圖案）
   品牌區 240＋選單 6×7rem＋工具列與間距約 1100px，再留一點給 Windows 捲軸與字型差異
   只有導覽列提早收合，其他區塊仍用 960px 斷點；之後增減選單項目要重新量 */
@media (max-width: 1259px) {
  .brand { flex: 0 1 auto; gap: 12px; }
  .brand-mark { position: static; flex: none; }
  .menu-toggle {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    margin-left: auto;
    font-size: 1.2rem;
    color: #fff;
    background: none;
    border: 1px solid rgba(255, 255, 255, 0.35);
    border-radius: var(--radius);
  }
  .menu {
    display: none;
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    flex-direction: column;
    align-items: stretch;
    padding: 8px 16px 16px;
    background: var(--color-chrome);
    border-bottom: 1px solid rgba(255, 255, 255, 0.12);
  }
  .menu.is-open { display: flex; }
  .menu-list { flex-direction: column; margin: 0; }
  .menu-link { width: auto; padding: 8px 12px; text-align: left; }
  /* 直式選單不滑動，目前頁面照舊畫在自己的底線上 */
  .menu-bar { display: none; }
  .menu-link.is-active { border-bottom-color: #fff; }
  .submenu { position: static; width: auto; padding: 0 0 0 16px; border: 0; clip-path: none; visibility: visible; }
  /* 手機版子選單直接放在深藍底上 */
  .submenu { background: none; }
  .submenu-link { text-align: left; color: rgba(255, 255, 255, 0.8); }
  .submenu-link:hover { background: rgba(255, 255, 255, 0.08); color: #fff; }
  .tools { padding: 8px 12px; }
}
</style>