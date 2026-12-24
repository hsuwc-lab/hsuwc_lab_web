<script setup>
// 後台的最外層：未登入顯示登入頁，登入後顯示後台版面
import { auth, logout } from './google/auth.js'
import { sheetsFor } from './config.js'
import LoginView from './components/LoginView.vue'

// 不是正式網址時連的是測試複本；登入前後都提醒，避免以為改到了正式網站
const { isTest } = sheetsFor(location.hostname)
</script>

<template>
  <div class="app">
    <p v-if="isTest" class="test-note">測試資料：存檔不會影響正式網站</p>
    <LoginView v-if="auth.status === 'out'" />
    <template v-else>
      <header class="top">
        <span class="brand">HWC Lab<small>後台</small></span>
        <span class="spacer"></span>
        <button type="button" class="top-btn" @click="logout">登出</button>
      </header>
      <main class="shell"><p>已登入。</p></main>
    </template>
  </div>
</template>

<style scoped>
.app { min-height: 100%; display: flex; flex-direction: column; }
.app > :last-child { flex: 1; }
.top { display: flex; align-items: center; gap: 14px; min-height: 56px; padding: 0 20px; background: var(--chrome); color: #fff; }
.brand { font: 20px var(--disp); white-space: nowrap; }
.brand small { font: 13px sans-serif; margin-left: 8px; padding: 2px 8px; border: 1px solid #ffffff66; border-radius: 4px; }
.spacer { flex: 1; }
.top-btn { background: none; border: 0; color: #fff; min-height: 44px; padding: 0 8px; white-space: nowrap; }
.shell { padding: 24px 20px; }
</style>
