// 專欄的內文放在 Google 文件：網址 ↔ id、新文件的檔名、建立前先找同一個 key（斷線後再按一次不多建一份）
// 純函式（tests/admin/doc.test.js）；真的呼叫 Drive API 在 google/drive.js
const DOC_URL = /^https:\/\/docs\.google\.com\/document\/(?:u\/\d+\/)?d\/([\w-]+)/

// Google 文件的網址 → id；表單、試算表、雲端硬碟資料夾或其他網址回傳 ''
export function docIdOf(url) {
  return String(url ?? '').trim().match(DOC_URL)?.[1] ?? ''
}
export const docUrl = (id) => `https://docs.google.com/document/d/${id}/edit`
// 新文件的檔名：標題；英文版加「（English）」，資料夾裡才分得出來
export const docName = ({ title, lang }) => `${String(title ?? '').trim()}${lang === 'en' ? '（English）' : ''}`

// key：表單產生、存在草稿裡（中英文各一個），建立時寫進文件的 appProperties
// 先找同一個 key、沒丟進垃圾桶的文件，有就直接用：建好了但回應遺失時，再按一次不會多一份空白文件
// list(key) → { id } | null；create({ name, folderId, key }) → { id }
export async function findOrCreateDoc({ name, folderId, key, list, create }) {
  const found = (await list(key)) ?? (await create({ name, folderId, key }))
  return { id: found.id, url: docUrl(found.id) }
}

// 上次更新讀不到的文件（meta.json 的 column_doc_errors：[{ id, lang }]）→ 文件欄下方的說明
// 使用者已經換了連結：改說更新後才知道；舊的 meta.json 沒有這個欄位時當成沒有錯誤
export function docErrorNote(errors, id, lang, value, opened) {
  if (!(errors ?? []).some((e) => e.id === id && e.lang === lang)) return ''
  return String(value ?? '') !== String(opened?.[`doc_${lang}`] ?? '')
    ? '已換成新的連結，更新後才知道讀不讀得到'
    : '上次更新時讀不到這份文件。請確認文件在「專欄」資料夾裡'
}
