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
