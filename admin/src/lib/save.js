// 存檔前的比對：打開表單時看到的內容（opened）、試算表現在的內容（current）、使用者要存的內容（values）
// 只寫自己改過的格子；別人改的是別格就直接合併，同一格被別人改過才詢問
// 純函式（tests/admin/save.test.js）

// 比較時不管換行符號（\r\n 與 \n）與前後空白：同步也會去掉前後空白，這些差異上不了網站
export function normalize(value) {
  if (value == null) return ''
  if (typeof value === 'string') return value.replace(/\r\n?/g, '\n').trim()
  return String(value)
}

// 回傳 { changes: { 欄位: 要寫的值 }, conflicts: [{ field, mine, theirs }] }
export function planSave({ opened, current, values }) {
  const changes = {}
  const conflicts = []
  for (const [field, value] of Object.entries(values)) {
    const mine = normalize(value)
    const now = normalize(current[field])
    const was = normalize(opened[field])
    if (mine === now) continue              // 試算表已經是這個內容（例如上次存到一半斷線，其實已經存進去）
    if (now === was) changes[field] = value // 只有我改了
    else if (mine !== was) conflicts.push({ field, mine: value, theirs: current[field] }) // 兩邊都改了同一格
    // 其餘：只有對方改了這一格、我沒動，保留對方的
  }
  return { changes, conflicts }
}

// 這次存檔新造成的錯誤：試算表原本就有的錯誤不擋（那是別人的問題，擋了會讓無關的存檔都存不了）
export function newErrors(before, after) {
  const old = new Set(before)
  return after.filter((error) => !old.has(error))
}
