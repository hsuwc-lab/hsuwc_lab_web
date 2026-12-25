// 多行說明的「小標題」「列點」按鈕：套用在游標所在或選取的每一行，再按一次取消
// 格式和前台 src/utils/richText.js 相同：行首「# 」是小標題、「- 」是列點（全形「＃」「－」也認得）
// 純函式（tests/admin/richEdit.test.js）

const MARK = /^(#|＃|-|－)[ 　]/
const SAME = { '# ': /^(#|＃)[ 　]/, '- ': /^(-|－)[ 　]/ }

// start、end 是輸入框的選取範圍；回傳新的文字與要選取的範圍
export function toggleLines(text, start, end, prefix) {
  const lineStart = text.lastIndexOf('\n', start - 1) + 1
  // 選取到下一行的開頭（常見的整行選取）時不算下一行
  const last = end > start && text[end - 1] === '\n' ? end - 1 : end
  const found = text.indexOf('\n', last)
  const lineEnd = found === -1 ? text.length : found
  const lines = text.slice(lineStart, lineEnd).split('\n')

  let next
  if (lines.every((line) => !line.trim())) {
    next = [prefix]   // 空白的一行：先放上符號，接著打字
  } else {
    const filled = lines.filter((line) => line.trim())
    const remove = filled.every((line) => SAME[prefix].test(line))
    next = lines.map((line) => {
      if (!line.trim()) return line
      const plain = line.replace(MARK, '')
      return remove ? plain : prefix + plain
    })
  }
  const block = next.join('\n')
  const result = text.slice(0, lineStart) + block + text.slice(lineEnd)
  const single = next.length === 1 && next[0] === prefix
  return { text: result, start: single ? lineStart + prefix.length : lineStart, end: lineStart + block.length }
}
