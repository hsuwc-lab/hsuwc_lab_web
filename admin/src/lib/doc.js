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

// 文件連結和試算表現在的內容不同（剛建立、貼上或換掉，還沒存）：文件欄一直提醒，存好後消失（不自動存檔）
// lang 是目前的分頁：自己這份寫「這份文件」，另一個語言的寫明「中文文件」「英文文件」，在哪個分頁都看得到
// opened 是打開時試算表的那一列（新增時是 null，當成空白）；草稿找回時 opened 也從草稿來，照樣比得出來
export function unsavedDocNotes(values, opened, lang) {
  const changed = (l) => String(values?.[`doc_${l}`] ?? '').trim() !== String(opened?.[`doc_${l}`] ?? '').trim()
  const other = lang === 'zh' ? 'en' : 'zh'
  return [
    changed(lang) && '這份文件的連結還沒儲存，請記得按「儲存」',
    changed(other) && `${other === 'zh' ? '中文' : '英文'}文件的連結還沒儲存，請記得按「儲存」`,
  ].filter(Boolean)
}
