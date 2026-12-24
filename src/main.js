import { createApp } from 'vue'
import './styles/tokens.css'
import './styles/base.css'
import './styles/transitions.css'
import './utils/theme.js'  // 掛載前先套用深淺色，避免閃一下淺色
import App from './App.vue'
import router from './router/index.js'
import i18n from './locales/index.js'

createApp(App).use(router).use(i18n).mount('#app')

// 首頁 Hero 姓名（700）與標語（500）用的思源宋體，字體檔由 Vite 打包、隨網站部署，不連外部字體網站
// 用動態 import：兩份 CSS 壓縮後約 116 KB，靜態 import 會擋住第一次顯示；
// 載入前標題先用系統字體，載入後再換（font-display: swap）
// 每份 CSS 依 unicode-range 拆成約百個子集，瀏覽器只下載頁面上實際用到的字
import('@fontsource/noto-serif-tc/500.css')
import('@fontsource/noto-serif-tc/700.css')