import i18n from '../locales/index.js'
import { createRouter, createWebHistory } from 'vue-router'
import MainLayout from '../layouts/MainLayout.vue'
import IntroView from '../views/IntroView.vue'
import HomeView from '../views/HomeView.vue'
import ProfessorView from '../views/ProfessorView.vue'
import ColumnView from '../views/ColumnView.vue'
import ColumnDetailView from '../views/ColumnDetailView.vue'
import PublicationsView from '../views/PublicationsView.vue'
import PeopleView from '../views/PeopleView.vue'
import ThesesView from '../views/ThesesView.vue'
import UndergradView from '../views/UndergradView.vue'
import ProjectsView from '../views/ProjectsView.vue'
import ProjectDetailView from '../views/ProjectDetailView.vue'
import NewsView from '../views/NewsView.vue'
import NotFoundView from '../views/NotFoundView.vue'
import { hasSeenIntro } from '../utils/introSeen.js'
import { preferredLanguage } from '../utils/language.js'
import { getSetting } from '../utils/content.js' 

const routes = [
  // 進站判斷：第一次到 Intro，之後直接到首頁
  {
    path: '/',
    redirect: () => (hasSeenIntro() ? `/${preferredLanguage()}/` : '/intro'),
  },
  { path: '/intro', name: 'intro', component: IntroView },

  // 正式頁面：網址第一層是語言，共用 MainLayout
  {
    path: '/:lang(zh|en)',
    component: MainLayout,
    children: [
      { path: '', name: 'home', component: HomeView },
      { path: 'professor', name: 'professor', component: ProfessorView, meta: { titleKey: 'nav.profile' } },
      { path: 'professor/column', name: 'column', component: ColumnView, meta: { titleKey: 'nav.column' } },
      { path: 'professor/column/:id', name: 'column-detail', component: ColumnDetailView, meta: { titleKey: 'nav.column' } },
      { path: 'professor/publications', name: 'publications', component: PublicationsView, meta: { titleKey: 'nav.publications' } },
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
      { path: 'projects', name: 'projects', component: ProjectsView, meta: { titleKey: 'nav.projects' } },
      { path: 'projects/:id', name: 'project-detail', component: ProjectDetailView, meta: { titleKey: 'nav.projects' } },
      { path: 'news', name: 'news', component: NewsView, meta: { titleKey: 'nav.news' } },
      // 語言正確但頁面不存在，例如 /zh/abc
      { path: ':pathMatch(.*)*', name: 'not-found-in-lang', component: NotFoundView, meta: { titleKey: 'common.notFound' } },
    ],
  },

  // 其他所有網址，例如 /fr/
  { path: '/:pathMatch(.*)*', name: 'not-found', component: NotFoundView, meta: { titleKey: 'common.notFound' } },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  // 換頁時的捲動位置
  scrollBehavior(to, from, savedPosition) {
    if (to.name === from.name && to.params.lang !== from.params.lang) return false
    // 同一頁只改篩選條件（query）：停在原位
    if (to.path === from.path && to.hash === from.hash) return false
    if (savedPosition) return savedPosition          // 按上一頁：回到原本位置
    if (to.hash) {
      // 同一頁內跳到區塊（例如首頁「探索研究領域」）：平滑捲動；使用者偏好減少動態效果時直接跳轉
      const samePage = to.path === from.path
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const behavior = samePage && !reduceMotion ? 'smooth' : 'auto'
      // 以底部對齊為停靠點的區塊（首頁收合效果中的研究領域）：捲到底部貼齊畫面底部
      const el = document.querySelector(to.hash)
      // 找不到區塊（例如那一屆已經沒有論文）：回到頁面頂端
      if (!el) return { top: 0 }
      if (getComputedStyle(el).scrollSnapAlign.includes('end')) {
        el.scrollIntoView({ block: 'end', behavior })
        return false
      }
      return { el: to.hash, top: 80, behavior }       // 網址有 #join、#class-115：捲到該區塊（top 讓出固定導覽列的高度）
    }
    return { top: 0 }                                 // 其他：回到頁面頂端
  },
})

// 每次換頁前，依網址的語言切換介面文字與 <html lang>
// 網址沒有語言時（Intro、找不到頁面），改用瀏覽器語言
router.beforeEach((to) => {
  const lang = to.params.lang || preferredLanguage()
  i18n.global.locale.value = lang
  document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en'
})

// 換頁後，更新瀏覽器分頁標題
router.afterEach((to) => {
  const lang = i18n.global.locale.value
  const fullName = getSetting('lab_name', lang)
  const shortName = getSetting('lab_short_name', lang) || fullName
  const titleKey = to.meta.titleKey

  document.title = titleKey ? `${i18n.global.t(titleKey)}｜${shortName}` : fullName
})

export default router