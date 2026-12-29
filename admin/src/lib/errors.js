// 讀寫 Google 失敗時的錯誤種類與中文說明：畫面只顯示這裡的文字，不顯示 Google 的英文訊息
// 純函式，不碰畫面、不碰網路，可以用 Node 測試（tests/admin/errors.test.js）

const MESSAGES = {
  expired: '登入已過期，請重新登入。你填的內容還在',
  forbidden: '這個帳號沒有編輯權限，請改用研究室共用帳號',
  quota: 'Google 暫時限制讀寫次數，請等一分鐘再試',
  network: '連不上 Google，請檢查網路後再試',
  other: 'Google 沒有回應，請稍後再試',
}

// HTTP 狀態碼 → 錯誤種類。沒有狀態碼（斷線、逾時，fetch 直接丟錯）是 network
export function kindOf(httpStatus) {
  if (!httpStatus) return 'network'
  if (httpStatus === 401) return 'expired'
  if (httpStatus === 403) return 'forbidden'
  if (httpStatus === 429) return 'quota'
  return 'other'
}

export function messageOf(kind) {
  return MESSAGES[kind] ?? MESSAGES.other
}

// 帶著錯誤種類的 Error：message 就是要顯示的中文
export class GoogleError extends Error {
  constructor(kind, detail) {
    super(messageOf(kind))
    this.name = 'GoogleError'
    this.kind = MESSAGES[kind] ? kind : 'other'
    this.detail = detail   // Google 原本的回應，除錯用，不顯示在畫面上
  }
}

// 登入失敗的說明（auth.js 的 LoginError 的 kind）：登入頁與「登入已過期」的視窗共用
const LOGIN_MESSAGES = {
  closed: '登入視窗已關閉，請再按一次登入',
  blocked: '瀏覽器擋住了登入視窗，請允許這個網站的彈出式視窗',
  scopes: '兩個權限都要勾選，後台才能存檔',
  network: MESSAGES.network,
}
export function loginMessageOf(kind) {
  return LOGIN_MESSAGES[kind] ?? LOGIN_MESSAGES.network
}

// 畫面中間淡入淡出的錯誤（CenterAlert）的標題：刪除被引用擋下時是「不能刪除」，其他是「儲存失敗」
export const alertTitle = ({ refs } = {}) => (refs?.length ? '不能刪除' : '儲存失敗')
