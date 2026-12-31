// 專欄：Google 文件 → Markdown → HTML（文中圖片存到本機、清除不安全的標籤）
import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { marked } from 'marked'
import sanitizeHtml from 'sanitize-html'
import sharp from 'sharp'
import { exportDocMarkdown } from './google.js'

// 白名單：只留文章結構需要的標籤與屬性，script、iframe、style、onxxx 事件一律拿掉
const SANITIZE = {
  allowedTags: [
    'h1', 'h2', 'h3', 'h4', 'p', 'br', 'hr', 'strong', 'em', 'del', 'a', 'ul', 'ol', 'li',
    'blockquote', 'img', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'pre', 'code',
  ],
  allowedAttributes: { a: ['href', 'target', 'rel'], img: ['src', 'alt'] },
  allowedSchemes: ['http', 'https', 'mailto'],
  transformTags: { a: sanitizeHtml.simpleTransform('a', { target: '_blank', rel: 'noopener' }) }, // 連結開新分頁
  exclusiveFilter: (frame) => frame.tag === 'img' && !frame.attribs.src, // 沒有圖的 <img> 整個拿掉
}

const LANG_NAMES = { zh: '中文', en: '英文' }

// rows：已上架的專欄列（還帶著 doc_zh、doc_en）
// previous：上次同步的 columns.json；讀不到文件時用上次的內文，已公開的文章不會突然變成空白
// exportDoc：測試時換成假的（不連 Google）
// 回傳 { columns: [{ …, content_zh, content_en }], warnings: […], docErrors: [{ id, lang }] }
//   docErrors 寫進 meta.json 的 column_doc_errors，後台靠它提醒（只放文章 id 與語言，不放文件連結）
export async function buildColumns(rows, imagesDir, { previous = [], exportDoc = exportDocMarkdown } = {}) {
  const columns = []
  const warnings = []
  const docErrors = []
  const before = new Map((previous ?? []).map((column) => [column.id, column]))
  await mkdir(imagesDir, { recursive: true })
  for (const row of rows) {
    const { doc_zh, doc_en, ...rest } = row // 文件連結只在這裡用，不輸出
    const content = {}
    const failed = []
    let linked = 0
    for (const [lang, link] of [['zh', doc_zh], ['en', doc_en]]) {
      // 連結是空白：使用者自己清掉的，內文就真的消失，不用上次的
      if (!String(link ?? '').trim()) {
        content[lang] = ''
        continue
      }
      linked++
      try {
        content[lang] = await docToHtml(link, row.id, imagesDir, warnings, exportDoc)
      } catch (err) {
        const old = before.get(row.id)?.[`content_${lang}`] ?? ''
        docErrors.push({ id: row.id, lang })
        failed.push({ lang, old, reason: err.message })
        content[lang] = old
      }
    }
    // 有連結卻全部讀不到、也沒有上次的內文：先不放上網站（不然是一篇沒有內文的文章）
    if (linked && failed.length === linked && failed.every((f) => !f.old)) {
      warnings.push(`專欄 ${row.id}：文件都讀不到（${failed.map((f) => `${LANG_NAMES[f.lang]}：${f.reason}`).join('；')}），也沒有上次的內文，這篇先不放上網站。請確認文件在「專欄」資料夾裡`)
      continue
    }
    for (const f of failed) {
      warnings.push(f.old
        ? `專欄 ${row.id}（${LANG_NAMES[f.lang]}）：讀不到文件（${f.reason}），網站先保留上次的內文。請確認文件在「專欄」資料夾裡`
        : `專欄 ${row.id}（${LANG_NAMES[f.lang]}）：讀不到文件（${f.reason}），這個語言先空白（網站會顯示另一種語言）。請確認文件在「專欄」資料夾裡`)
    }
    columns.push({ ...rest, content_zh: content.zh, content_en: content.en })
  }
  return { columns, warnings, docErrors }
}

// 一個文件連結 → 清理好的 HTML；讀不到或連結看不懂時丟出錯誤（由 buildColumns 決定用上次的內文）
// 文件是空的、或清理後沒有文字也沒有圖片：回傳 ''（英文文件只建立沒寫字時，前端會顯示中文版）
async function docToHtml(link, columnId, imagesDir, warnings, exportDoc) {
  const docId = String(link).match(/\/d\/([\w-]+)/)?.[1]
  if (!docId) throw new Error('看不懂的文件連結')
  const markdown = await exportDoc(docId)
  const html = await marked.parse(markdown ?? '')
  const withLocalImages = await saveImages(html, imagesDir, columnId, warnings)
  const clean = demoteHeadings(sanitizeHtml(withLocalImages, SANITIZE))
  const empty = !clean.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() && !/<img[\s>]/i.test(clean)
  return empty ? '' : clean
}

// 文章頁的 h1 是專欄標題（由網頁顯示）；文件裡若也用了「標題 1」，一頁就會有好幾個 h1（螢幕閱讀器與搜尋引擎會搞混）
// 所以文件內容有 h1 時，整篇標題各降一級：h1→h2、h2→h3、h3→h4，h4 維持（白名單只到 h4）
// 一次替換完（用函式依原本的層級算新層級），不會把剛降成 h2 的又再降一次
function demoteHeadings(html) {
  if (!/<h1[\s>]/i.test(html)) return html
  return html.replace(/<(\/?)h([1-3])(?=[\s>])/gi, (_, slash, level) => `<${slash}h${Number(level) + 1}`)
}

// 把 <img src="…"> 的圖片存到本機，src 換成 {{BASE}}images/columns/<檔名>
async function saveImages(html, imagesDir, columnId, warnings) {
  const srcs = [...new Set([...html.matchAll(/<img[^>]*?\ssrc="([^"]+)"/g)].map((m) => m[1]))]
  let result = html
  for (const src of srcs) {
    try {
      const jpg = await sharp(await readImage(src))
        .rotate()
        .resize({ width: 1200, withoutEnlargement: true }) // 比 1200 寬才縮小，小圖不放大
        .flatten({ background: '#ffffff' })
        .jpeg({ quality: 82, mozjpeg: true })
        .toBuffer()
      const name = createHash('sha1').update(jpg).digest('hex').slice(0, 12) + '.jpg' // 同一張圖永遠同一個檔名
      await writeFile(`${imagesDir}/${name}`, jpg)
      result = result.replaceAll(`src="${src}"`, `src="{{BASE}}images/columns/${name}"`)
    } catch (err) {
      warnings.push(`專欄 ${columnId}：文中有一張圖片處理失敗（${err.message}），已略過`)
      result = result.replaceAll(`src="${src}"`, 'src=""') // 交給 sanitize 整個拿掉
    }
  }
  return result
}

// 圖片可能是 data:…;base64,…（內嵌文字）或一般網址
async function readImage(src) {
  const url = src.replaceAll('&amp;', '&') // HTML 裡的 & 會被寫成 &amp;，要還原才能用
  if (url.startsWith('data:')) return Buffer.from(url.split(',')[1], 'base64')
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return Buffer.from(await res.arrayBuffer())
}