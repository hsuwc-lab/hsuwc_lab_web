// 還沒存的內容（草稿）：存在瀏覽器的 localStorage，關掉分頁、登出、登入過期都還在，下次打開同一項可以找回
// 只放使用者打的字，不放登入憑證。草稿連同打開時看到的內容（opened）一起存，找回來存檔時才偵測得到別人後來的修改
// env 分開測試複本（test）與正式（live）：在本機測試打的字不會跑到正式網址
// 瀏覽器不讓存時（無痕模式、空間滿了）一律當成沒有草稿，不能讓後台壞掉（tests/admin/drafts.test.js）

export function createDrafts(storage, env) {
  const prefix = `hwc-admin:${env}:`
  return {
    get(target) {
      try {
        const text = storage.getItem(prefix + target)
        return text ? JSON.parse(text) : null
      } catch {
        return null
      }
    },
    // id：新增的一筆第一次存檔時產生的 id（斷線後再存一次要用同一個，才不會變成兩筆）
    // sent：上次送出的內容；basis：產生 id 時 id 會用到的欄位；locked：由 DOI 帶入而鎖定的欄位（見 useRecordForm.js）
    // examples：灰字範例（從專題帶來的），找回草稿後才認得出「內容還是範例」
    set(target, { opened, values, id, sent, basis, locked, examples, docKeys, createdDocs }) {
      try {
        storage.setItem(prefix + target, JSON.stringify({ opened, values, ...(id && { id }), ...(sent && { sent }), ...(basis && { basis }), ...(locked?.length && { locked }), ...(examples && Object.keys(examples).length && { examples }), ...(docKeys && Object.keys(docKeys).length && { docKeys }), ...(createdDocs && Object.keys(createdDocs).length && { createdDocs }) }))
      } catch {
        // 存不進去就算了：畫面上的內容還在，只是關掉後找不回來
      }
    },
    remove(target) {
      try {
        storage.removeItem(prefix + target)
      } catch {
        // 同上
      }
    },
    // 有草稿的項目（左邊選單標示「未儲存」）
    keys() {
      try {
        const keys = []
        for (let i = 0; i < storage.length; i++) {
          const key = storage.key(i)
          if (key?.startsWith(prefix)) keys.push(key.slice(prefix.length))
        }
        return keys
      } catch {
        return []
      }
    },
  }
}
