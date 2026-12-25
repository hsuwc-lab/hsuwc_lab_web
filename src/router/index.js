import i18n from '../locales/index.js'
import { createRouter, createWebHistory } from 'vue-router'
import MainLayout from '../layouts/MainLayout.vue'
import IntroView from '../views/IntroView.vue'
import HomeView from '../views/HomeView.vue'
import ColumnView from '../views/ColumnView.vue'
import ColumnDetailView from '../views/ColumnDetailView.vue'
import PeopleView from '../views/PeopleView.vue'
import ThesesView from '../views/ThesesView.vue'
import UndergradView from '../views/UndergradView.vue'
import ResearchView from '../views/ResearchView.vue'
import ProjectDetailView from '../views/ProjectDetailView.vue'
import NewsView from '../views/NewsView.vue'
import NotFoundView from '../views/NotFoundView.vue'
import { hasSeenIntro } from '../utils/introSeen.js'
import { preferredLanguage } from '../utils/language.js'
import { getColumn, getProject, getSetting, pick } from '../utils/content.js'
import { COLLAPSE_QUERY, collapsedTop } from '../utils/homeCollapse.js'

const routes = [
  // 進站判斷：第一次到 Intro，之後直接到首頁
  {
    path: '/',
    redirect: () => (hasSeenIntro() ? `/${preferredLanguage()}/` : '/intro'),
  },
  { path: '/intro', name: 'intro', component: IntroView },

  // 合作洽詢短網址（不含語言）：已經印在 QR code 上；現在的分享列改成分享目前網址，這條只保留給印出去的 QR code 與舊連結
  // ⚠️ 已經印成 QR code 發出去，不可移除或改名；部署時另外複製一份 collaborate.html（見 deploy.yml）
  // 依瀏覽器語言轉到研究成果頁，查詢參數（?fields=、?tab= 等篩選條件）與 hash 原樣帶過去
  // 不經過 Intro、也不記錄「已看過 Intro」：掃 QR code 的人要直接看到成果
  {
    path: '/collaborate',
    redirect: (to) => ({ name: 'research', params: { lang: preferredLanguage() }, query: to.query, hash: to.hash }),
  },

  // 正式頁面：網址第一層是語言，共用 MainLayout
  {
    path: '/:lang(zh|en)',
    component: MainLayout,
    children: [
      { path: '', name: 'home', component: HomeView },
      // 研究成果：研究計畫與研究著作兩個分頁，目前分頁寫在 ?tab=pubs（見 ResearchView.vue）
      { path: 'research', name: 'research', component: ResearchView, meta: { titleKey: 'research.title' } },
      // 詳情頁的分頁標題用計畫名稱、文章標題（itemTitle）；找不到該筆資料時回傳空字串，改用 titleKey
      {
        path: 'research/projects/:id',
        name: 'project-detail',
        component: ProjectDetailView,
        meta: { titleKey: 'research.projects', itemTitle: (to, lang) => pick(getProject(to.params.id), 'title', lang) },
      },
      { path: 'column', name: 'column', component: ColumnView, meta: { titleKey: 'nav.column' } },
      {
        path: 'column/:id',
        name: 'column-detail',
        component: ColumnDetailView,
        meta: { titleKey: 'nav.column', itemTitle: (to, lang) => pick(getColumn(to.params.id), 'title', lang) },
      },
      { path: 'undergrad', name: 'undergrad', component: UndergradView, meta: { titleKey: 'undergrad.title' } },
      { path: 'people', name: 'people', component: PeopleView, meta: { titleKey: 'nav.members' } },
      {
        path: 'people/theses',
        name: 'theses',
        component: ThesesView,
        meta: { titleKey: 'nav.theses' },
        // 從成員頁的「學位論文 →」帶著 #class-115 進來時，清掉篩選條件，
        // 否則該屆可能被篩掉，捲不到
        beforeEnter: (to) => {
          if (to.hash && Object.keys(to.query).length) return { path: to.path, hash: to.hash }
        },
      },
      { path: 'news', name: 'news', component: NewsView, meta: { titleKey: 'news.title' } },

      // 改版 2A 搬家前的舊網址：外面可能還有人存著舊連結（書籤、分享、論文附的網址），轉到新網址
      // 語言、查詢參數（例如 ?area=hci、?year=2023）與 hash 都原樣帶過去
      { path: 'projects', redirect: (to) => ({ name: 'research', params: to.params, query: to.query, hash: to.hash }) },
      { path: 'projects/:id', redirect: (to) => ({ name: 'project-detail', params: to.params, query: to.query, hash: to.hash }) },
      {
        path: 'professor/publications',
        redirect: (to) => ({ name: 'research', params: to.params, query: { ...to.query, tab: 'pubs' }, hash: to.hash }),
      },
      { path: 'professor/column', redirect: (to) => ({ name: 'column', params: to.params, query: to.query, hash: to.hash }) },
      { path: 'professor/column/:id', redirect: (to) => ({ name: 'column-detail', params: to.params, query: to.query, hash: to.hash }) },
      // 改版 2B：教授介紹併入首頁，舊的教授介紹頁轉到首頁
      { path: 'professor', redirect: (to) => ({ name: 'home', params: to.params, query: to.query, hash: to.hash }) },

      // 語言正確但頁面不存在，例如 /zh/abc
      { path: ':pathMatch(.*)*', name: 'not-found-in-lang', component: NotFoundView, meta: { titleKey: 'common.notFound' } },
    ],
  },

  // 其他所有網址，例如 /fr/
  { path: '/:pathMatch(.*)*', name: 'not-found', component: NotFoundView, meta: { titleKey: 'common.notFound' } },
]

// 正式網站用網址列（createWebHistory）；後台預覽的 iframe 用 createMemoryHistory，換頁不改後台自己的網址
// 每次呼叫都建立新的 router，換頁時的捲動、語言、分頁標題規則兩邊相同
export function createSiteRouter(history) {
  const router = createRouter({
    history,
    routes,
    // 換頁時的捲動位置
    async scrollBehavior(to, from, savedPosition) {
      if (to.name === from.name && to.params.lang !== from.params.lang) return false
      // 同一頁只改篩選條件（query）：停在原位
      if (to.path === from.path && to.hash === from.hash) return false
      if (savedPosition) return savedPosition          // 按上一頁：回到原本位置
      if (to.hash) {
        // 直接開啟帶 hash 的網址（書籤、分享連結、/professor#profile 轉址）時，瀏覽器會在頁面 load 時
        // 自己捲到 hash 指的元素，把元素貼在畫面最上緣（被固定導覽列遮住），蓋掉這裡算好的位置；
        // 所以等 load 之後再捲，讓這裡的結果最後生效
        if (document.readyState !== 'complete') {
          await new Promise((resolve) => window.addEventListener('load', resolve, { once: true }))
        }
        // 同一頁內跳到區塊（例如首頁 Hero 的往下箭頭）：平滑捲動；使用者偏好減少動態效果時直接跳轉
        const samePage = to.path === from.path
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        const behavior = samePage && !reduceMotion ? 'smooth' : 'auto'
        const el = document.querySelector(to.hash)
        // 找不到區塊（例如那一屆已經沒有論文）：回到頁面頂端
        if (!el) return { top: 0 }
        // 首頁的完整介紹（#profile）：收合效果啟用時，捲到「收合完成」的位置（完整介紹頂端對齊導覽列下緣、佔滿畫面），
        // 和往下箭頭、捲動停靠點同一個位置（utils/homeCollapse.js 的 collapsedTop）
        // 收合效果沒啟用時（手機、減少動態效果）就照一般區塊處理，捲到區塊頂端
        if (to.hash === '#profile' && window.matchMedia(COLLAPSE_QUERY).matches) {
          return { top: collapsedTop(), behavior }
        }
        return { el: to.hash, top: 80, behavior }       // 網址有 #join、#class-115：捲到該區塊（top 讓出固定導覽列的高度）
      }
      return { top: 0 }                                 // 其他：回到頁面頂端
    },
  })

  // 網址結尾的 /：GitHub Pages 對資料夾網址會加上結尾的 /（/zh/news → /zh/news/，見 scripts/static-pages.js），
  // 但網站內的連結都沒有 /。兩種寫法混用時，「同一頁只改篩選、停在原位」等判斷（比對 to.path === from.path）會失準，
  // 所以一進站就把結尾的 / 拿掉（replace，不增加上一頁紀錄；query 與 hash 原樣保留）。重新整理時 GitHub Pages 會再補上 /，不影響
  router.beforeEach((to) => {
    if (to.path.length > 1 && to.path.endsWith('/')) {
      return { path: to.path.replace(/\/+$/, ''), query: to.query, hash: to.hash, replace: true }
    }
  })

  // 每次換頁前，依網址的語言切換介面文字與 <html lang>
  // 網址沒有語言時（Intro、找不到頁面），改用瀏覽器語言
  router.beforeEach((to) => {
    const lang = to.params.lang || preferredLanguage()
    i18n.global.locale.value = lang
    document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en'
  })

  // 換頁後，更新瀏覽器分頁標題：「頁面名稱｜實驗室簡稱」，首頁只有實驗室全名
  // 詳情頁的頁面名稱是計畫名稱或文章標題；規則和 scripts/static-pages.js 的 pageTitle 相同，改一邊要改另一邊
  router.afterEach((to) => {
    const lang = i18n.global.locale.value
    const fullName = getSetting('lab_name', lang)
    const shortName = getSetting('lab_short_name', lang) || fullName
    const titleKey = to.meta.titleKey
    const name = to.meta.itemTitle?.(to, lang) || (titleKey ? i18n.global.t(titleKey) : '')

    document.title = name ? `${name}｜${shortName}` : fullName
  })

  return router
}

export default createSiteRouter(createWebHistory(import.meta.env.BASE_URL))