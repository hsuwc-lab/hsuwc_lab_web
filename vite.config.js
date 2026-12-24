import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

// 多個入口：前台（index.html）與後台（admin/index.html、admin/preview.html）各自打包
// 前台的程式不會包含後台的程式；建置後後台在 dist/admin/，網址是 /hsuwc_lab_web/admin/
const entry = (path) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  base: '/hsuwc_lab_web/',
  plugins: [vue()],
  build: {
    rolldownOptions: {
      input: {
        main: entry('./index.html'),
        admin: entry('./admin/index.html'),
        preview: entry('./admin/preview.html'),   // 後台中間的前台畫面（iframe）
      },
    },
  },
})
