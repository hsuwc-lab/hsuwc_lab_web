// 上傳照片到雲端硬碟（Drive API v3）
// 權限只有 drive.file：看不到資料夾裡原有的檔案，但可以上傳到指定的資料夾（階段 1 實測 A6）
// 一律用新檔名上傳、不覆蓋也不刪除舊照片：同步只下載新檔名，舊照片留在雲端
import { request } from './sheets.js'

const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name'

// multipart/related：第一段是檔案資訊（檔名、資料夾），第二段是照片本身
export async function uploadPhoto({ blob, name, folderId }) {
  const boundary = `hwc-${Math.random().toString(36).slice(2)}`
  const meta = JSON.stringify({ name, parents: [folderId], mimeType: 'image/jpeg' })
  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n`,
    `--${boundary}\r\nContent-Type: image/jpeg\r\n\r\n`,
    blob,
    `\r\n--${boundary}--`,
  ])
  await request(UPLOAD, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
    timeout: 60000,   // 照片約 1 MB，慢的網路要比較久
  })
}
