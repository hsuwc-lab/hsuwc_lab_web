// 讀寫試算表（Sheets API v4）。後台只有 google/ 底下的檔案（auth.js、sheets.js、drive.js）會連到 Google
// 讀的格式和同步腳本（scripts/sync/google.js 的 readSheets）相同：同一套轉換與檢查可以直接用
// 寫入一律用 spreadsheets.batchUpdate 的 updateCells（見 lib/rows.js）：一次送出，全部成功或全部不寫
import { getToken, markExpired } from './auth.js'
import { GoogleError, kindOf } from '../lib/errors.js'

const API = 'https://sheets.googleapis.com/v4/spreadsheets'
const TIMEOUT = 20000   // 20 秒沒有回應就當成連不上

// 共用的請求：帶上登入憑證、逾時當成斷線、401 顯示「登入已過期」（drive.js 也用這個）
// options.headers 可以蓋掉預設的 Content-Type；options.timeout 是毫秒（上傳照片比較久）
export async function request(url, options = {}) {
  const token = getToken()
  if (!token) {
    markExpired()   // 畫面顯示「登入已過期」與登入按鈕
    throw new GoogleError('expired')
  }
  const controller = new AbortController()
  const { timeout = TIMEOUT, headers = {}, ...rest } = options
  const timer = setTimeout(() => controller.abort(), timeout)
  let response
  try {
    response = await fetch(url, {
      ...rest,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...headers },
      signal: controller.signal,
    })
  } catch {
    throw new GoogleError('network')   // 斷線或逾時
  } finally {
    clearTimeout(timer)
  }
  if (!response.ok) {
    if (response.status === 401) markExpired()
    const detail = await response.text().catch(() => '')
    throw new GoogleError(kindOf(response.status), detail)
  }
  return response.json()
}

// 一份試算表的多個分頁，一次讀回：{ 分頁名稱: [[標題列], [第 2 列], …] }
export async function readTabs(spreadsheetId, tabs) {
  const params = new URLSearchParams({
    valueRenderOption: 'UNFORMATTED_VALUE', // 數字是數字、核取方塊是 true／false
    dateTimeRenderOption: 'SERIAL_NUMBER',  // 日期是天數，不受儲存格格式影響
  })
  tabs.forEach((name) => params.append('ranges', name))
  const data = await request(`${API}/${spreadsheetId}/values:batchGet?${params}`)
  const result = {}
  data.valueRanges.forEach((range, i) => {
    result[tabs[i]] = range.values ?? []
  })
  return result
}

// 每個分頁的 sheetId（updateCells 要用數字 id，不是分頁名稱）與總列數（新增的列超過時要先加列）
// { 分頁名稱: { sheetId, rowCount } }
export async function readSheetIds(spreadsheetId) {
  const data = await request(`${API}/${spreadsheetId}?fields=sheets.properties(sheetId,title,gridProperties.rowCount)`)
  return Object.fromEntries(data.sheets.map(({ properties }) => [
    properties.title,
    { sheetId: properties.sheetId, rowCount: properties.gridProperties?.rowCount ?? 0 },
  ]))
}

export async function applyRequests(spreadsheetId, requests) {
  await request(`${API}/${spreadsheetId}:batchUpdate`, { method: 'POST', body: JSON.stringify({ requests }) })
}
