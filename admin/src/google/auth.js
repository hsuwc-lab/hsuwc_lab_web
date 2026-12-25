// 登入與登出（Google Identity Services 的 token model）
// 登入憑證（access token）只放在這個模組的變數裡：不寫進 localStorage、sessionStorage、cookie，也不印到主控台
// 重新整理頁面就會消失，要再登入一次，這是刻意的（別人用同一台電腦打不開你的登入）
import { reactive } from 'vue'
import { CLIENT_ID, SCOPES } from '../config.js'

const GIS_URL = 'https://accounts.google.com/gsi/client'

// out：還沒登入；in：已登入；expired：登入過期（畫面上的內容保留，重新登入後接著存）
export const auth = reactive({ status: 'out' })

let token = ''
let expiresAt = 0
let client = null
let pending = null      // 這次登入的 { resolve, reject }
let loading = null

// 登入失敗的原因（登入頁依這個顯示說明）：
//   closed 使用者關掉視窗；blocked 瀏覽器擋住彈出式視窗；scopes 少勾權限；network Google 的程式載不進來
export class LoginError extends Error {
  constructor(kind) {
    super(kind)
    this.name = 'LoginError'
    this.kind = kind
  }
}

// 只在後台動態載入 Google 的登入程式；公開頁面完全不載入任何 Google 網址
// 登入頁一打開就先載入：按下按鈕時必須「立刻」叫出登入視窗，不能等下載，否則瀏覽器會把視窗當成廣告擋掉
export function loadGoogle() {
  if (loading) return loading
  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = GIS_URL
    script.async = true
    script.onload = () => {
      client = window.google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: SCOPES.join(' '),
        prompt: '',             // 已經同意過就不再問；第一次登入時 Google 仍會顯示同意畫面
        callback: onToken,
        error_callback: onPopupError,
      })
      resolve()
    }
    script.onerror = () => {
      loading = null          // 下次按登入時可以重試
      script.remove()
      reject(new LoginError('network'))
    }
    document.head.appendChild(script)
  })
  return loading
}

function finish(error) {
  const current = pending
  pending = null
  if (!current) return
  if (error) current.reject(error)
  else current.resolve()
}

function onToken(response) {
  if (response.error) return finish(new LoginError(response.error === 'access_denied' ? 'closed' : 'network'))
  // 同意畫面上兩個權限可以分開勾；少一個就不能存檔（或不能上傳照片），撤銷這次的授權並請使用者重來
  if (!window.google.accounts.oauth2.hasGrantedAllScopes(response, ...SCOPES)) {
    window.google.accounts.oauth2.revoke(response.access_token, () => {})
    return finish(new LoginError('scopes'))
  }
  token = response.access_token
  // 提早一分鐘當成過期，避免送出請求的途中剛好過期
  expiresAt = Date.now() + (Number(response.expires_in) - 60) * 1000
  auth.status = 'in'
  finish()
}

function onPopupError(error) {
  finish(new LoginError(error?.type === 'popup_failed_to_open' ? 'blocked' : 'closed'))
}

// 必須在按鈕的點擊事件裡直接呼叫，前面不能有 await：
// 瀏覽器只允許「使用者剛點下去」時開新視窗，中間隔了非同步等待就會被擋下
export function login() {
  if (!client) return Promise.reject(new LoginError('network'))
  if (pending) pending.reject(new LoginError('closed'))
  const result = new Promise((resolve, reject) => { pending = { resolve, reject } })
  client.requestAccessToken()
  return result
}

// 撤銷授權並清掉記憶體裡的憑證；撤銷失敗（斷線）也一樣回到登入頁，不能卡在已登入的畫面
export async function logout() {
  const old = token
  token = ''
  expiresAt = 0
  auth.status = 'out'
  if (!old || !window.google?.accounts?.oauth2) return
  await new Promise((resolve) => {
    const timer = setTimeout(resolve, 5000)
    try {
      window.google.accounts.oauth2.revoke(old, () => { clearTimeout(timer); resolve() })
    } catch {
      clearTimeout(timer)
      resolve()
    }
  })
}

// 讀寫試算表時取用；已經過期就標成 expired 並回傳空字串（呼叫端會得到 expired 的錯誤）
export function getToken() {
  if (token && Date.now() >= expiresAt) markExpired()
  return token
}

// Google 回 401、或時間到了：清掉憑證，畫面顯示「登入已過期」，表單內容保留
export function markExpired() {
  token = ''
  expiresAt = 0
  if (auth.status === 'in') auth.status = 'expired'
}
