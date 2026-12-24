// 建置後產生每個正式網址的靜態 HTML（npm run build 會在 vite build 之後執行這支）
//
// 為什麼需要：網站是單頁應用，GitHub Pages 上只有 dist/index.html 一份真的檔案。
// 直接打開 /zh/news 時 GitHub Pages 找不到檔案，會回 404 狀態碼、再拿 404.html 給瀏覽器顯示；
// 人看得到內容，但搜尋引擎與 LINE、Facebook 的分享預覽看到 404 就當成網頁不存在。
// 所以替每個網址放一份 dist/<路徑>/index.html（內容和 index.html 相同，只換 <head>），
// GitHub Pages 就會回 200，而且每頁有自己的標題、描述與分享預覽。畫面仍由 Vue 接手顯示。
//
// 注意：
// - 網址清單寫在下面的 PAGES 與 detailPages()；新增頁面（路由）時要一起加進來，否則那一頁又會回 404
// - GitHub Pages 對資料夾網址會加上結尾的 /（/zh/news → /zh/news/），canonical、og:url、sitemap 都用有 / 的版本
// - 只讀 repo 內的 src/data 與 src/locales，不連 Google，不需要金鑰；不新增套件

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const DIST = join(ROOT, 'dist')

// 網站的完整網址（GitHub Pages 的專案網站，子路徑和 vite.config.js 的 base 相同）
// 換網域或 repo 改名時要改這裡和 vite.config.js
const SITE_URL = 'https://hsuwc-lab.github.io/hsuwc_lab_web/'

const LANGS = ['zh', 'en']
const HTML_LANG = { zh: 'zh-Hant', en: 'en' }
const OG_LOCALE = { zh: 'zh_TW', en: 'en_US' }

const readJson = (path) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'))
// 舊資料可能少了某個檔案（例如還沒同步過的分頁）：當成空清單，不要讓建置失敗
const readData = (name) => (existsSync(join(ROOT, 'src/data', `${name}.json`)) ? readJson(`src/data/${name}.json`) : [])

const locales = { zh: readJson('src/locales/zh.json'), en: readJson('src/locales/en.json') }
const settings = readData('settings')
const professor = readData('professor')
const projects = readData('projects')
const columns = readData('columns')
const meta = existsSync(join(ROOT, 'src/data/meta.json')) ? readJson('src/data/meta.json') : {}

// ===== 讀資料的小工具（規則同前端 src/utils/content.js） =====

// 介面文字：t('research.title', 'zh')
function t(key, lang) {
  return key.split('.').reduce((node, part) => node?.[part], locales[lang]) ?? ''
}
// 某語言欄位空白時用另一語言（同前端的 pick）
function pick(row, field, lang) {
  if (!row) return ''
  const other = lang === 'zh' ? 'en' : 'zh'
  return String(row[`${field}_${lang}`] || row[`${field}_${other}`] || '')
}
const setting = (key, lang) => pick(settings.find((row) => row.key === key), 'value', lang)
const professorRow = (section, key) => professor.find((row) => row.section === section && (key === undefined || row.key === key))

// 描述：去掉換行與多餘空白（試算表儲存格裡常有換行）
const oneLine = (text) => String(text ?? '').replace(/\s+/g, ' ').trim()

// HTML 跳脫：所有寫進 <head> 的值都要經過這裡（標題、描述可能含 & < > " '）
function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

// ===== 每一頁的標題與描述 =====

// 分頁標題：同 src/router/index.js 的 afterEach —「頁面名稱｜實驗室簡稱」，首頁只有實驗室全名
// 詳情頁的頁面名稱是計畫名稱或文章標題（itemTitle）；名稱空白時用 titleKey 的介面文字
function pageTitle(page, lang) {
  const fullName = setting('lab_name', lang)
  const shortName = setting('lab_short_name', lang) || fullName
  const name = page.itemTitle?.(lang) || (page.titleKey ? t(page.titleKey, lang) : '')
  return name ? `${name}｜${shortName}` : fullName
}

// 首頁描述：教授的標語（tagline）；試算表還沒有標語時用簡介第一段，再沒有就用系所＋實驗室名稱
function homeDescription(lang) {
  const tagline = pick(professorRow('基本資料', 'tagline'), 'text', lang)
  if (tagline) return tagline
  const bio = professor
    .filter((row) => row.section === '簡介')
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((row) => pick(row, 'text', lang))
    .find(Boolean)
  return bio || [setting('department', lang), setting('lab_name', lang)].filter(Boolean).join(' ')
}

// 一般頁面：titleKey 對應 router 的 meta.titleKey；description 是 locales 的 meta.<key>
// path 不含語言、以 / 結尾（首頁是空字串）
const PAGES = [
  { path: '', titleKey: '', description: homeDescription },
  { path: 'research/', titleKey: 'research.title', description: (lang) => t('meta.research', lang) },
  { path: 'column/', titleKey: 'nav.column', description: (lang) => t('meta.column', lang) },
  { path: 'undergrad/', titleKey: 'undergrad.title', description: (lang) => t('meta.undergrad', lang) },
  { path: 'people/', titleKey: 'nav.members', description: (lang) => t('meta.people', lang) },
  { path: 'people/theses/', titleKey: 'nav.theses', description: (lang) => t('meta.theses', lang) },
  { path: 'news/', titleKey: 'news.title', description: (lang) => t('meta.news', lang) },
]

// 詳情頁：每個研究計畫、每篇已上架的專欄（columns.json 只有 publish 勾選的）
// 描述用摘要；摘要空白時退回列表頁的說明
function detailPages() {
  const list = []
  for (const project of projects) {
    if (!project.id) continue
    list.push({
      path: `research/projects/${encodeURIComponent(project.id)}/`,
      titleKey: 'research.projects',
      itemTitle: (lang) => oneLine(pick(project, 'title', lang)),
      description: (lang) => pick(project, 'summary', lang) || t('meta.research', lang),
    })
  }
  for (const column of columns) {
    if (!column.id || column.publish === false) continue
    list.push({
      path: `column/${encodeURIComponent(column.id)}/`,
      titleKey: 'nav.column',
      itemTitle: (lang) => oneLine(pick(column, 'title', lang)),
      type: 'article',
      description: (lang) => pick(column, 'summary', lang) || t('meta.column', lang),
    })
  }
  return list
}

// ===== 產生 <head> =====

const hasOgImage = existsSync(join(ROOT, 'public/og-image.png'))
const ogImageTag = `<meta property="og:image" content="${SITE_URL}og-image.png" />`
const urlOf = (lang, path) => `${SITE_URL}${lang}/${path}`

// 要換掉的舊標籤：description、og:*、canonical、hreflang、robots（index.html 原本就有一份通用的 description 與 og）
const OLD_TAGS = [
  /\s*<meta\s+name="description"[^>]*>/gi,
  /\s*<meta\s+property="og:[^"]*"[^>]*>/gi,
  /\s*<link\s+rel="canonical"[^>]*>/gi,
  /\s*<link\s+rel="alternate"\s+hreflang="[^"]*"[^>]*>/gi,
  /\s*<meta\s+name="robots"[^>]*>/gi,
]
function stripTags(html) {
  return OLD_TAGS.reduce((result, pattern) => result.replace(pattern, ''), html)
}

// 把標籤插在 <title> 後面，並換掉 <html lang> 與 <title>
function withHead(base, { lang, title, tags }) {
  return stripTags(base)
    // 用函式當替換值：標題裡若有 $&、$1 這類字，字串替換會把它們當成特殊符號
    .replace(/<html\s+lang="[^"]*"/i, () => `<html lang="${HTML_LANG[lang]}"`)
    .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(title)}</title>\n    ${tags.join('\n    ')}`)
}

function pageHead(page, lang) {
  const title = pageTitle(page, lang)
  const description = oneLine(page.description(lang))
  const url = urlOf(lang, page.path)
  const other = lang === 'zh' ? 'en' : 'zh'
  const tags = [
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    // 中英文版互相對應；x-default（瀏覽器語言不是中英文時）指向中文版
    `<link rel="alternate" hreflang="zh-Hant" href="${escapeHtml(urlOf('zh', page.path))}" />`,
    `<link rel="alternate" hreflang="en" href="${escapeHtml(urlOf('en', page.path))}" />`,
    `<link rel="alternate" hreflang="x-default" href="${escapeHtml(urlOf('zh', page.path))}" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${escapeHtml(url)}" />`,
    `<meta property="og:type" content="${page.type || 'website'}" />`,
    `<meta property="og:site_name" content="${escapeHtml(setting('lab_name', lang))}" />`,
    `<meta property="og:locale" content="${OG_LOCALE[lang]}" />`,
    `<meta property="og:locale:alternate" content="${OG_LOCALE[other]}" />`,
  ]
  if (hasOgImage) tags.push(ogImageTag)
  return { lang, title, tags }
}

// ===== 寫檔 =====

function writePage(relPath, html) {
  const file = join(DIST, relPath)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, html)
}

// 404.html、collaborate.html、intro.html 也要有分享圖（index.html 不知道網域，og:image 又要完整網址，所以在這裡補上）
const builtHtml = readFileSync(join(DIST, 'index.html'), 'utf8')
const baseHtml = hasOgImage ? builtHtml.replace(/<\/title>/i, () => `</title>\n    ${ogImageTag}`) : builtHtml

// 1. SPA fallback、/collaborate 與 /intro：從原本的 index.html 複製（沒列在清單上的網址仍靠 404.html 由 Vue Router 接手）
//    /collaborate 已經印成 QR code，要有真的檔案才會回 200；它只是轉址到研究成果頁，加 noindex 不讓搜尋引擎收錄
writePage('404.html', baseHtml)
const noindexHtml = baseHtml.replace(/<\/title>/i, () => '</title>\n    <meta name="robots" content="noindex" />')
writePage('collaborate.html', noindexHtml)
//    /intro（品牌入口，導覽列與 Footer 的品牌區都連到這裡）：直接開啟或重新整理時要回 200 而不是 404；
//    它不是內容頁，加 noindex、不列入 sitemap
writePage('intro.html', noindexHtml)

// 2. 每個正式網址一份 <路徑>/index.html
const pages = [...PAGES, ...detailPages()]
const urls = []
for (const page of pages) {
  for (const lang of LANGS) {
    writePage(join(lang, page.path, 'index.html'), withHead(baseHtml, pageHead(page, lang)))
    urls.push({ page, lang })
  }
}

// 3. 根目錄 /：依瀏覽器語言轉到 /zh/ 或 /en/（或第一次造訪到 /intro），本身不是內容頁；
//    換成以中文首頁為準的描述與分享預覽，og:url 指向網站根目錄（不加 canonical 與 hreflang）
{
  const head = pageHead(PAGES[0], 'zh')
  head.tags = head.tags
    .filter((tag) => !/rel="canonical"|hreflang=/.test(tag))
    .map((tag) => (tag.includes('og:url') ? `<meta property="og:url" content="${SITE_URL}" />` : tag))
  writePage('index.html', withHead(baseHtml, head))
}

// 4. sitemap.xml：列出上面所有網址，並標出中英文對應版本
//    不產生 robots.txt：專案網站在子路徑下，搜尋引擎只讀網域根目錄的 robots.txt
const lastmod = meta.updated_at ? String(meta.updated_at).slice(0, 10) : ''
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ...urls.map(({ page, lang }) => [
    '  <url>',
    `    <loc>${escapeHtml(urlOf(lang, page.path))}</loc>`,
    lastmod ? `    <lastmod>${lastmod}</lastmod>` : '',
    `    <xhtml:link rel="alternate" hreflang="zh-Hant" href="${escapeHtml(urlOf('zh', page.path))}" />`,
    `    <xhtml:link rel="alternate" hreflang="en" href="${escapeHtml(urlOf('en', page.path))}" />`,
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeHtml(urlOf('zh', page.path))}" />`,
    '  </url>',
  ].filter(Boolean).join('\n')),
  '</urlset>',
  '',
].join('\n')
writeFileSync(join(DIST, 'sitemap.xml'), sitemap)

console.log(`static-pages：產生 ${urls.length} 個頁面、404.html、collaborate.html、intro.html、sitemap.xml`)
