// 把試算表儲存格裡的純文字說明，逐行轉成結構，交給 RichText.vue 顯示
//
// 格式（每一行看行首）：
//   「# 」  小標題，開始一個新的小節
//   「- 」  條列項目，連續的項目合成同一個清單
//   其他    段落；空白行略過
// 全形「＃」「－」後面有空白（半形或全形）時也接受。
// 第一個小標題之前的段落、清單是引言。
//
// 為什麼自己解析、不用 Markdown 套件＋v-html：
// 試算表是學生填的，只要支援這三種寫法；結果全部當純文字交給 Vue 顯示，
// 內容裡就算有 <b>、<script> 也只會原樣顯示成文字，不會被當成 HTML 執行。
// 不符合格式的寫法（例如「#標題」沒有空白）一律當成段落，不報錯、不漏字。

const HEADING = /^[#＃][ \t　]+(.+)$/
const ITEM = /^[-－][ \t　]+(.+)$/

// 回傳 { intro: [區塊…], sections: [{ heading, blocks: [區塊…] }…] }
// 區塊是 { type: 'p', text } 或 { type: 'list', items: [文字…] }
export function parseRichText(text) {
  const intro = []
  const sections = []
  let blocks = intro // 目前要把區塊放進哪裡：還沒遇到小標題時是引言

  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue

    const heading = line.match(HEADING)
    if (heading) {
      blocks = []
      sections.push({ heading: heading[1].trim(), blocks })
      continue
    }

    const item = line.match(ITEM)
    if (item) {
      // 上一個區塊是清單就合在一起（空白行已略過，所以隔一行空白也算連續）；隔了段落才另開清單
      const last = blocks[blocks.length - 1]
      if (last?.type === 'list') last.items.push(item[1].trim())
      else blocks.push({ type: 'list', items: [item[1].trim()] })
      continue
    }

    blocks.push({ type: 'p', text: line })
  }

  return { intro, sections }
}

// 解析後沒有任何內容（空白或只有空白字元）
export function isRichTextEmpty(parsed) {
  return !parsed.intro.length && !parsed.sections.length
}
