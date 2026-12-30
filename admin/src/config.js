// 後台的設定：登入用的用戶端 ID、要求的權限、連哪兩份試算表
// 用戶端 ID 是公開資訊（每個訪客的瀏覽器都看得到），可以 commit；後台不使用用戶端密鑰，這裡也不可以放
import { SHEETS, FOLDERS } from '../../scripts/sync/config.js'

// Google Cloud「用戶端 ID」（個人模式，只有研究室帳號能登入；換帳號或換專案時改這裡，見 docs/DEVELOPER.md）
export const CLIENT_ID = '155477195490-9o9kfeua5rlb9bg2qsepb67oe66j7ght.apps.googleusercontent.com'

// 讀寫試算表；上傳照片只需要 drive.file（只看得到後台自己上傳的檔案），不要求整個雲端硬碟
export const SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.file',
]

// 正式網站的主機名；只有在這裡打開後台才連正式試算表
export const LIVE_HOST = 'hsuwc-lab.github.io'

// 兩份試算表的測試複本：本機開發、其他網址一律連這兩份，改壞了也不影響正式網站
export const TEST_SHEETS = {
  student: '1mLroR7zjBN4hQjEqlXkVc4N8MqRCiQKZcvkz5neyWc4', // 網站資料－學生維護（測試複本）
  professor: '1kz_vLL9OPIc5XST7TffURTstAPiAWaGTj2VZW8_m4t0', // 網站資料－教授維護（測試複本）
}

// 依目前的主機名決定連哪兩份試算表。整個主機名比對，hsuwc-lab.github.io.evil.tw 這種不算正式網址
// 正式 id 直接用同步腳本的設定，不另外抄一份（換試算表時只改 scripts/sync/config.js）
export function sheetsFor(hostname) {
  if (hostname === LIVE_HOST) return { student: SHEETS.student, professor: SHEETS.professor, isTest: false }
  return { ...TEST_SHEETS, isTest: true }
}

// 照片資料夾的測試複本：本機與其他網址上傳的照片一律放這裡（成員、教授共用一個）
export const TEST_FOLDER = '1qHqm9vSJ1dqtEvFtSh48EyzwiOQMerus' // 測試照片
export const TEST_DOC_FOLDER = '1-pxfZ-Rdk9db4zZRPslcG51BHGqK__7K' // 後台測試：本機建立的專欄文件放這裡

// 依目前的主機名決定照片上傳到哪個資料夾；規則和 sheetsFor 相同
export function foldersFor(hostname) {
  if (hostname === LIVE_HOST) return { memberPhotos: FOLDERS.memberPhotos, professorPhotos: FOLDERS.professorPhotos, columnDocs: FOLDERS.columnDocs, isTest: false }
  return { memberPhotos: TEST_FOLDER, professorPhotos: TEST_FOLDER, columnDocs: TEST_DOC_FOLDER, isTest: true }
}
