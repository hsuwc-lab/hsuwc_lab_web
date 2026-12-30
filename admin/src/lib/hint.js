// 欄位的說明放進格子裡當灰字（placeholder，打字就消失、清空再出現；維護者決定）：
// 多行的框一律放得下；一行的框只放得下約 30 字、不能換行，放不下的照舊顯示在格子下方。純函式（tests/admin/hint.test.js）
const ONE_LINE = 30

export function hintInside(hint, multiline) {
  const text = String(hint ?? '')
  if (!text) return ''
  return multiline || (text.length <= ONE_LINE && !text.includes('\n')) ? text : ''
}
