// 後台外層與中間 iframe（前台畫面）之間的訊息
// 外層送：{ type: 'data', data, emptyTargets }、{ type: 'go', path }、{ type: 'focus', target }
// iframe 送：{ type: 'ready' }、{ type: 'edit', target }、{ type: 'moved', path }
// 都帶 source: 'hwc-admin'；收到時檢查來源網址與 source，別的網站或擴充功能送來的訊息一律不理
export const SOURCE = 'hwc-admin'

export function isOurMessage(event, origin) {
  return event.origin === origin && event.data?.source === SOURCE
}

// postMessage 不能送 Vue 的 Proxy（reactive 物件），先轉成純物件
export function toPlain(value) {
  return JSON.parse(JSON.stringify(value))
}
