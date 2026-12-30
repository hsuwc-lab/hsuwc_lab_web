// 上傳照片、建立專欄的 Google 文件（Drive API v3）
// 權限只有 drive.file：看不到資料夾裡原有的檔案，但可以上傳到指定的資料夾（階段 1 實測 A6）
// 一律用新檔名上傳、不覆蓋也不刪除舊照片：同步只下載新檔名，舊照片留在雲端
import { request } from './sheets.js'
import { findOrCreateDoc } from '../lib/doc.js'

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

// 專欄：在「專欄」資料夾建立空白的 Google 文件（drive.file 權限建得出來、之後也打得開）
// key 寫在 appProperties：先找同一個 key、沒丟進垃圾桶的文件，有就直接用（lib/doc.js 的 findOrCreateDoc）
// 回傳 { id, url }。只建立，不改寫、不刪除任何文件
const FILES = 'https://www.googleapis.com/drive/v3/files'
export function createDoc({ name, folderId, key }) {
  return findOrCreateDoc({
    name, folderId, key,
    async list(docKey) {
      const q = `appProperties has { key='hwcKey' and value='${docKey.replace(/'/g, '')}' } and trashed=false`
      const { files } = await request(`${FILES}?${new URLSearchParams({ q, fields: 'files(id)', pageSize: '1' })}`)
      return files?.[0] ?? null
    },
    create: ({ name: docName, folderId: parent, key: docKey }) => request(`${FILES}?fields=id`, {
      method: 'POST',
      body: JSON.stringify({ name: docName, mimeType: 'application/vnd.google-apps.document', parents: [parent], appProperties: { hwcKey: docKey } }),
    }),
  })
}
