<script setup>
// 登入頁：還沒登入時只看得到這一頁
import { onMounted, ref } from 'vue'
import { loadGoogle, login } from '../google/auth.js'
import { messageOf } from '../lib/errors.js'

// 登入失敗時的說明（LoginError 的 kind → 文字）；Google 的程式載不進來用一般的連線錯誤
const MESSAGES = {
  closed: '登入視窗已關閉，請再按一次登入',
  blocked: '瀏覽器擋住了登入視窗，請允許這個網站的彈出式視窗',
  scopes: '兩個權限都要勾選，後台才能存檔',
  network: messageOf('network'),
}

const ready = ref(false)      // Google 的登入程式載入好了才能按（按下時要立刻開視窗）
const busy = ref(false)
const message = ref('')

function prepare() {
  message.value = ''
  loadGoogle()
    .then(() => { ready.value = true })
    .catch(() => { message.value = MESSAGES.network })
}

onMounted(prepare)

function onClick() {
  // 載入失敗後再按：重新載入，載好後請使用者再按一次（這一下已經不能開視窗了）
  if (!ready.value) return prepare()
  message.value = ''
  busy.value = true
  // login() 必須在點擊裡同步呼叫，前面不能有 await
  login()
    .catch((error) => { message.value = MESSAGES[error.kind] ?? MESSAGES.network })
    .finally(() => { busy.value = false })
}
</script>

<template>
  <main class="login">
    <div class="login-box">
      <p class="login-brand">HWC Lab</p>
      <h1 class="login-title">研究室後台</h1>
      <button type="button" class="btn main login-btn" :disabled="busy" @click="onClick">使用 Google 帳號登入</button>
      <p class="login-hint">請使用研究室共用帳號登入</p>
      <p v-if="message" class="login-error" role="alert">{{ message }}</p>
    </div>
  </main>
</template>

<style scoped>
.login { min-height: 100%; display: grid; place-items: center; padding: 48px 16px; background: var(--soft); }
.login-box { width: min(100%, 380px); text-align: center; }
.login-brand { font: 20px var(--disp); color: var(--blue); letter-spacing: 0.04em; }
.login-title { margin-top: 4px; font: 32px/1.25 var(--disp); }
.login-btn { margin-top: 32px; width: 100%; }
.login-hint { margin-top: 12px; font-size: 14px; color: var(--mute); }
.login-error { margin-top: 16px; color: var(--bad); font-size: 15px; }
</style>
