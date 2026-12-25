// 後台入口（admin/index.html）：只載入後台自己的樣式與程式，不載入前台的 main.js
import { createApp } from 'vue'
import App from './App.vue'
import './styles/admin.css'

createApp(App).mount('#admin')
