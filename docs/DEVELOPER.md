# 開發者指南：我要改版面

只要更新內容請看 [README](../README.md)。設計決策與規格在 [CLAUDE.md](../CLAUDE.md)。

## 架構

```
Google 試算表／雲端硬碟（內容來源）
        │  GitHub Actions：每天凌晨 3:17（台灣）＋手動 Run workflow
        ▼
scripts/sync：試算表 → src/data/*.json；照片 → public/images/；Google 文件 → HTML
        │  機器人 commit 回 repo
        ▼
Vite build → scripts/static-pages.js（每個網址一份 HTML、sitemap）→ GitHub Pages
```

後台（`/admin/`）是同一個 repo 裡的獨立小網站，用研究室帳號登入後直接讀寫試算表，見下方「後台」。

不能打破的規則：

- **公開頁面執行時不能叫 Google**（`admin/` 除外）。前端只讀 repo 裡的 JSON 與圖片
- **`src/data/` 不要手改**，下次同步就會被蓋掉
- 同步只輸出 `shared/schema.js` 列出的欄位（避免個資外洩）
- 同步不刪照片；介面文字放 `src/locales/`，內容不寫死在程式裡

## 目錄

```
src/components/  可重複使用的元件（NavBar、PageHeader、NewsRow、AcademicLinks、ShareBar、RichText…；home/ 放首頁各區塊，research/ 放研究成果頁的清單、篩選與標籤）
src/layouts/     MainLayout（導覽列＋Footer；Intro 是全螢幕，不用 layout）
src/views/       各頁面（UndergradView 是專題研究頁，ResearchView 是研究成果頁）
src/utils/       資料整理函式（siteData.js：前台資料的唯一來源，後台預覽會換掉；content.js：排序、篩選、分組、首頁統計、研究領域與合作主題的篩選；homeCollapse.js：首頁 Hero 收合的共用設定；homeSnap.js：首頁一區塊一頁的依方向對齊；richText.js：多行說明文字的解析）
src/router/      路由（語言前綴、Intro 規則、改版前舊網址的轉址）
src/data/        同步產生的 JSON（不手改）
src/locales/     zh.json、en.json 介面文字
src/styles/      tokens.css（顏色、字體）、base.css
public/images/   同步下載的照片
scripts/sync/    同步腳本（config.js 放試算表與資料夾 id；讀試算表、照片、專欄文件）
shared/          同步腳本、前台與後台共用的規則：schema.js（欄位白名單）、convert.js（列轉成物件）、validate.js（錯誤與警告）、related.js（專題成員、獲獎關聯、多個網址）、stats.js（首頁成就數字的算法）
tests/           測試（npm test）：shared/ 的共用規則、admin/ 的後台純函式
admin/           後台：index.html（入口）、preview.html（中間的前台畫面）、src/（見下方「後台」）
scripts/static-pages.js  建置後產生每個網址的 HTML、404.html、collaborate.html、intro.html、sitemap.xml（npm run build 會跑）
.github/workflows/deploy.yml  同步＋部署
docs/templates/  試算表範本 CSV
```

## 本機開發

需要 Node 22。

```bash
git clone https://github.com/hsuwc-lab/hsuwc_lab_web.git
cd hsuwc_lab_web
npm ci            # 依 package-lock.json 安裝，版本和大家一樣
npm run dev       # http://localhost:5173/hsuwc_lab_web/
```

只改版面不需要同步，repo 裡已經有最新的 JSON。

### 測試

```bash
npm test          # 跑 tests/ 裡的測試，不需要網路或金鑰
```

測的是 `shared/` 的共用規則（同步會擋下哪些錯誤、印出哪些警告，以及專題成員姓名、獲獎標籤、論文連結怎麼判斷）與 `admin/src/` 的後台規則（找列與欄、存檔比對、清單的整份存檔、照片裁切、草稿、預覽資料、等待上線、表單清單 `forms.js`、DOI 帶入、新增多筆與共用的存檔流程）。用的是 Node 內建的 `node:test`，沒有另外裝測試套件。改了 `shared/` 的任何檔案都要跑一次；新增規則時先在 `tests/shared/` 寫測試。

`shared/` 同時給 Node（同步腳本）和瀏覽器（前台、之後的後台）用，所以裡面不能 import `node:fs` 之類的 Node 專用模組，也不能 import JSON；需要資料時由呼叫的人傳進去（前台由 `src/utils/content.js` 傳入 JSON）。

**每次開始改之前先 `git pull`**：機器人每天會 commit 新資料。

### 本機跑同步（選用）

1. 請管理者給你 Service Account 金鑰 JSON，放在 `secrets/service-account.json`（已在 `.gitignore`，**絕不 commit**）
2. 建 `.env`：`GOOGLE_APPLICATION_CREDENTIALS=secrets/service-account.json`
3. `npm run sync`

## 常見改動

### 加一個資料欄位

1. 試算表加欄（第一列寫欄位名稱）
2. `shared/schema.js` 對應分頁的 `fields` 加上名稱與型別（text／number／bool／date）；要檢查格式就在 `shared/validate.js` 加警告或錯誤，並在 `tests/shared/validate.test.js` 加測試
3. 頁面元件顯示它；有中英文就加 `_zh`、`_en`
4. 更新 `docs/templates/` 的 CSV 與試算表「說明」分頁

### 改導覽列、搬頁面

- 主選單在 `src/components/NavBar.vue` 的 `items`，Footer 的頁面連結在 `SiteFooter.vue` 的 `links`，兩者順序要一致
- 新增頁面時，在 NavBar 的 `SECTION_OF` 寫上它屬於哪個主選單，否則導覽列不會標示目前位置
- 選單項目固定寬 7rem，英文名稱比「Undergraduate」長就放不下；導覽列在 1259px 以下收合（選單本身約需 1100px，但 Logo 圖案掛在左側頁邊，1259px 以下空白不夠），增減項目或改 Logo 大小要重新量 1260px 前後的寬度
- **新增頁面（路由）時，也要加進 `scripts/static-pages.js` 的 `PAGES`**（詳情頁類的加在 `detailPages()`），並在 `src/locales` 的 `meta` 加一句頁面說明；沒加的話，直接打開那個網址 GitHub Pages 會回 404 狀態碼（畫面靠 404.html 照樣顯示，但搜尋引擎與 LINE 預覽會當成不存在）
- 頁面換網址時，在 `src/router/index.js` 留一條舊網址轉址（保留 query 與 hash），不要讓外面的舊連結失效
- 只差在 query 的分頁（例如研究成果頁的 `?tab=pubs`），`PageHeader` 要傳 `current-tab`：Vue Router 判斷目前頁面時不看 query，否則每個分頁都會亮

### 研究成果頁的篩選與分享

規格寫在 CLAUDE.md「研究成果」，改之前先讀。

- 篩選都由 `ResearchView.vue` 做，`ProjectList.vue`、`PublicationList.vue` 只負責顯示傳進來的 `items`
  - 左欄（`CollabFilter.vue`）兩組：本室研究領域（research 分頁，`?area=`）、跨領域合作（collab_fields，`?fields=`、`match=all`）
  - 跨領域合作依總標記數排序（`getCollabOptions`）、只列前 `CROSS_LIMIT`（8）個；其餘在「依學群查看全部」浮動框，分組用 `groupCollabOptions`。浮動框的 Esc／點框外關閉在 `CollabFilter.vue`，只在打開時監聽 document 事件
  - 篩選列（`ResearchFilters.vue`）：研究著作的年份與類型
  - 左欄全部的勾選一起比對（`matchesSide`）：符合任一項＝聯集、同時符合＝交集；選項旁的筆數由 `ResearchView` 的 `optionCount` 計算
  - 清單上方的研究領域介紹橫幅是 `ResearchAreaBanner.vue`（輪播、暫停、減少動態效果時不自動播放），手機也顯示；720px 以下圖示和名稱排同一行（`.slide-body` 用 `display: contents`）。滑鼠移入暫停只在 `(hover: hover)` 且 `pointerType` 為 mouse 時算，焦點暫停只算 `:focus-visible`，所以觸控點圓點不會讓輪播停住；按「暫停」才會一直停
  - 研究著作分頁的代表著作是 `FeaturedPublications.vue`，沒有任何篩選時才顯示（`showFeatured`）
- 領域、合作主題的判斷都寫在 `src/utils/content.js`（`areaKeys`、`parseAreaQuery`、`getAreaSummary`、`collabKeys`、`parseCollabQuery`、`collabQuery`、`matchesSide`…），兩個分頁共用，不要在元件裡各寫一份
- 所有篩選條件都在網址上，改條件一律用 `router.replace`（不增加上一頁紀錄）；網址有不認得的領域或主題 id 時，`ResearchView` 會自動整理掉
- 左欄在 860px 以下收成按鈕（只有這一頁用 860px 斷點）
- Email 與分享列放在內頁標題帶右下角：在頁面的 `<PageHeader … share>` 打開即可，分享網址由 `PageHeader` 依目前網址算（結尾加 /），不要在個別頁面另外放 `ShareBar`。打開 `share` 的標題帶在 721px 以上固定高度（`--page-header-height`），內容增加時要重新量（各頁、各寬度不能被截掉）。計畫詳情、專欄文章另外加 `grow-title`：標題不限行數，標題帶至少同樣高、標題長時往下長
- 分享列是 `ShareBar.vue`；QR code 對話框是 `QrDialog.vue`（不要再各寫一份）；QR code 套件 `qrcode-generator`（版本固定）只在按下按鈕時動態 `import()`，不要改成靜態 import
- **`/collaborate` 短網址不可移除或改名**：已經印成 QR code。路由在 `src/router/index.js`，建置時 `scripts/static-pages.js` 另外產生 `dist/collaborate.html`（加 noindex），讓 GitHub Pages 回 200 而不是 404
- 測試時用暫時資料改 `src/data/`，測完 `git restore src/data` 還原，不要 commit

### 首頁（教授頁）的捲動與收合

規格寫在 CLAUDE.md「首頁捲動」，改之前先讀。幾個容易踩到的地方：

- 收合效果的啟用條件寫在 `src/utils/homeCollapse.js` 的 `COLLAPSE_QUERY`，`HomeView`、`HomeHero`、`HomeProfile` 的 `<style>` media query 要和它一致
- 收合動畫的距離固定為「畫面高度扣掉導覽列的 2/3」，CSS（`animation-range`）與 JS 備援（`HomeView.vue`）用同一個距離；動畫結束後 ② 繼續上升蓋住整個 Hero，「收合完成」的位置是 ② 的頂端（`homeCollapse.js` 的 `collapsedTop`，捲到 `#profile`、往下箭頭、停靠點共用）
- ② 完整介紹佔滿一個畫面：內容增加後，在 1280×720 確認是否還放得下（`HomeProfile.vue` 有一組高度 800px 以下的緊湊間距）
- **移除首頁的捲動對齊或往下箭頭前，必須先取得維護者同意**
- 「一區塊一頁」的對齊寫在 `src/utils/homeSnap.js`，**不要改用垂直 CSS scroll-snap**：試過 `scroll-snap-type: y proximity`，Chrome 用滑鼠滾輪在對齊點附近往下滾 3 格會被拉回原位、捲不動。JS 版只在記錄到捲動方向（滾輪、方向鍵、PageUp／PageDown、空白鍵）時才動作，捲動停止 150ms 後捲到下一個或上一個停靠點；沒有方向（拖曳捲軸、hash 連結、上一頁、切換語言）就不動。停靠點與自由捲動區見 CLAUDE.md「首頁捲動」
- 不要改用 `scrollend` 事件：實測連續滑動時會跳過區塊
- ④ 訪客導覽（`HomeGuide.vue`）和 Footer 合為一頁：④ 的最小高度扣掉 `--home-footer-height`（`HomeView.vue` 量 `.footer` 的高度），`homeSnap.js` 把 ④ 的「底部」當成頁面最底部。改 Footer 內容後要確認 1280×720 時 ④＋Footer 仍放得進一個畫面
- 研究團隊在 Hero 右欄（`HeroTeam.vue`，用 `ScrollRow` 的 `compact`）：Hero 黏在畫面上、只有一個畫面高，簡介或團隊變高時要在 1024×640、1280×720 確認右欄還放得下；收合時跟著 `.hero-intro` 淡出
- 首頁 Footer 的上升動畫寫在 `base.css` 第 11 節（`transition` 1.5 秒），何時升起由 `HomeView.vue` 的 `updateFooter` 決定
  - `.home-page .layout` 的 `overflow-y: clip` 是為了裁掉 Footer 往下移的那段距離（`--footer-rise`，目前 30px），否則頁面會變長、捲到底時跳動；不要改成 `hidden`（會變成捲動容器，黏在頂端的導覽列與 Hero 會失效）
  - Footer 的 `::before` 色塊用來填 Footer 下移時露出的空隙；改上升距離時改 `--footer-rise`，色塊高度會跟著變；④ 的下內距要比它大
- 觸控板慣性會在對齊後繼續送出同方向的滾輪事件，`homeSnap.js` 以「同一次滑動」（事件間隔小於 120ms）過濾；調整數值後要重測慣性滑動
- 新增首頁區塊時：
  - 要佔滿一個畫面、內容垂直置中的加 class `full-screen`；高度依內容的不加
  - 在 `homeSnap.js` 的 `layout()` 加上它的停靠點，並在前一個區塊放 `ScrollHint`（`to` 填新區塊的 id）
  - `ScrollHint` 的父層要是定位元素，區塊要有足夠的下內距放箭頭
- 測試對齊：1440×900、1280×720 用滑鼠滾輪 1 格、連續 3 格與觸控板慣性，往下、往上都要能從頭走到尾；② 裡面要能自由停留
- 收合時，Hero 的職稱＋姓名（`.hero-head`）由完整介紹標題那一份（`.profile-name`）接手、移到標題位置，計算在 `HomeView.vue` 的 `measureName`／`updateName`；兩份都用 `ProfessorName.vue`、只差 `--pname-k`，改姓名樣式時改這個元件
- Hero 加減元素時，要確認 `.hero-head` 以外的東西都有 `hero-fade`（收合時淡出）；改 Hero 或完整介紹的版面後，在 1280×720、1440×900 確認收合開始時兩份姓名重疊、收合完成時標題那一份 transform 為 none
- 修改後在 1280×800、1440×900、1920×1080 看收合前、中、完成，並開啟「減少動態效果」確認內容都還在

### 多行說明文字（RichText）

試算表的長說明（目前只有 settings `undergrad_text`，專題研究頁的「加入專題」）用 `src/utils/richText.js` 的 `parseRichText` 逐行解析，再由 `src/components/RichText.vue` 顯示：

- 格式：行首 `# ` 小標題（開新小節）、`- ` 條列（連續的合成一個清單）、其他非空白行是段落、空白行略過；全形「＃」「－」後面有空白也接受；第一個小標題前的內容是引言。寫錯的一律當段落，不報錯、不漏字
- 回傳 `{ intro: [區塊], sections: [{ heading, blocks }] }`，區塊是 `{ type: 'p', text }` 或 `{ type: 'list', items }`
- **不用 v-html、不用 Markdown 套件**：文字一律用 `{{ }}` 顯示，內容裡的 `<script>` 只會原樣顯示成文字
- 版面：引言與沒有小標題的內容最寬 40em；小節並排，961px 以上最多三欄、721～960px 兩欄、720px 以下單欄，欄數不超過小節數（一個小節時最寬 40em）；小節上緣細線、小標題 `--font-sans` 600
- 用法：`<RichText :text="..." :heading-level="3" />`（`heading-level` 是小標題的 h 級數，放在 h2 區塊標題下就是 3）。整個區塊（含區塊標題）要不要顯示由頁面判斷：`isRichTextEmpty(parseRichText(text))`；讀 settings 用 `content.js` 的 `getSettingText`（只有空白字元也當成沒填、改用另一語言）
- 其他說明欄位要改用 RichText 時，先和維護者確認（目前其他頁仍用 `white-space: pre-line` 保留換行）

### 每個網址的靜態 HTML（static-pages.js）

GitHub Pages 只認得真的檔案：沒有 `dist/zh/news/index.html` 時，直接打開 `/zh/news` 會回 404 狀態碼（畫面靠 404.html 照樣顯示），搜尋引擎與 LINE、Facebook 的分享預覽就當成網頁不存在。

- `npm run build` 在 `vite build` 之後跑 `node scripts/static-pages.js`：以 `dist/index.html` 為底，替每個正式網址寫一份 `<語言>/<路徑>/index.html`，只換 `<head>`（標題、描述、canonical、hreflang、og），另外產生 `404.html`、`collaborate.html`、`intro.html`（後兩個加 noindex、不列入 sitemap）、`sitemap.xml`
- 只讀 `src/data` 與 `src/locales`，不連 Google、不需要金鑰、不用額外套件
- 規則（標題格式、描述來源、網址結尾的 `/`）見 CLAUDE.md「分頁標題與分享預覽」；網域寫在 `SITE_URL`
- 詳情頁的標題是「文章標題／計畫名稱｜簡稱」：`static-pages.js` 的 `pageTitle`（`itemTitle`）和 `src/router/index.js` 路由的 `meta.itemTitle` 是同一條規則，改一邊要改另一邊
- `og:image` 要完整網址，由這支程式補上（`public/og-image.png` 存在時），404.html、collaborate.html、intro.html 也有
- **新增頁面時要加進清單**（見「改導覽列、搬頁面」）
- 本機檢查：`npm run build` 後看 `dist/` 的檔案數量與 `<head>`；`npm run preview` 不會模擬 GitHub Pages 的「資料夾補 /」，要測直接開網址回 200，用會把資料夾網址轉成結尾 `/` 的靜態伺服器，掛在 `/hsuwc_lab_web/` 子路徑下

### Logo 與網站圖示

- 圖案是 `src/components/LogoMark.vue`（inline SVG，`fill="currentColor"`）：顏色跟著文字色，換顏色設 `color`，大小設 `height`；不要在 SVG 裡寫死顏色
- 導覽列（`NavBar.vue`）1260px 以上把圖案絕對定位在品牌文字左邊的頁邊，選單位置不動；1259px 以下排回文字左邊。Footer（`SiteFooter.vue`）960px 以下改單欄
- `public/` 的 `favicon.svg`、`favicon-48.png`、`apple-touch-icon.png`、`og-image.png` 都由 Logo 製作，換 Logo 時一起重做；`index.html` 的圖示路徑寫 `/…`，Vite 建置時會自動加上 `/hsuwc_lab_web/`

### 改顏色、字體

只改 `src/styles/tokens.css`，不要在元件裡寫色碼。

字體規則（詳見 CLAUDE.md「字體」）：

- 思源宋體（`@fontsource/noto-serif-tc`，版本固定、只用 500 與 700）**只用在首頁的教授姓名與標語**（`--font-hero`；姓名在 Hero 與完整介紹的標題，共用 `ProfessorName.vue`），字體檔由 Vite 打包隨網站部署，**不連 Google Fonts 等外部字體網站**
- 其他標題一律用 `--font-display`（系統字體）。宋體依用到的字下載子集，用在會不斷增加的內容（成員姓名、計畫名稱、專欄標題…）上，每多一筆資料就可能多下載一些檔案
- `src/main.js` 用動態 `import()` 載入兩份字體 CSS，不要改成檔案開頭的靜態 import（約 116 KB，會拖慢第一次顯示）
- 要加別的字重時，先確認真的需要：每個字重都會多出約百個子集檔案

### 研究團隊頁的水豚插圖（CapybaraTyping.vue）

「想加入實驗室？」面板右側的水豚背影打字插圖，規格見 CLAUDE.md「研究團隊：成員」與「全站功能：加入實驗室」。改它之前先知道：

- 頭和身體的輪廓取自預設頭像 `src/assets/default-avatar.svg`；鬍鬚與耳朵是從輪廓拆出來的獨立形狀。三種鬍鬚形狀（直的、往兩邊彎）由同一條輪廓算出來，改鬍鬚要一起重算
- 只用 tokens 的顏色；`--color-orange`、`--color-error-soft`、`--color-error` 只給這張插圖用
- 打字的時間表寫在元件 `@keyframes` 前面的註解，手掌與按鍵的時間點要一起改；耳朵改週期時要一起改百分比
- 動畫都要尊重「減少動態效果」：CSS 動畫寫在 `prefers-reduced-motion: no-preference` 裡；鬍鬚的 SVG `<animate>` 不受 CSS 控制，由程式 `pauseAnimations()` 暫停
- 面板本身不能動，只有水豚會動；720px 以下不顯示

### 加介面文字

`src/locales/zh.json` 與 `en.json` 要**同時**加同一個 key。

## 後台

網址：`https://hsuwc-lab.github.io/hsuwc_lab_web/admin/`（結尾要有 `/`）。本機：`npm run dev` 後打開 `http://localhost:5173/hsuwc_lab_web/admin/`。

- 本機和正式網址以外的地方，**一律連兩份試算表的測試複本**（id 在 `admin/src/config.js` 的 `TEST_SHEETS`），畫面最上方會有「測試資料：存檔不會影響正式網站」。只有 `hsuwc-lab.github.io` 連正式試算表
- 照片也一樣：本機上傳的照片一律放進雲端硬碟的**「測試照片」資料夾**（`config.js` 的 `TEST_FOLDER`，成員與教授共用），只有正式網址上傳到正式的照片資料夾。測試時要把測試複本 professor 的 `photo` 改回原本的檔名，不然等待上線頁會一直列著
- 研究室帳號要有兩份測試複本與測試照片資料夾的編輯權限
- 規則與檔案分工見 CLAUDE.md「後台」；改了 `admin/src/` 要跑 `npm test`

### 新增一個可以在後台改的內容

後台可以改什麼，全部列在 `admin/src/forms.js` 的 `FORMS`。以「新增一段 settings 的說明」為例：

1. 試算表先要有這一列（settings 的 `key`，或 professor「基本資料」的 `key`）。後台不會自動新增列，少了會提示使用者先補上。新的欄位或 key 照上面「加一個資料欄位」做（`shared/schema.js`、試算表的「欄位規格」分頁、`docs/templates/`）
2. 前台顯示這段文字的元素加上 `data-edit="settings:<key>"`（教授基本資料是 `professor:基本資料|<key>`）。這是前台唯一可以為後台加的東西，畫面與行為不能因此改變
3. 在 `FORMS` 裡加一格：放進原有的表單（同一個面板一起改的），或新增一個表單（`id`、所在頁面 `page`、中文名稱 `label`、`kind: 'fields'`）。每一格要寫：
   - `target`：和 `data-edit` 一樣的值
   - `label`、`hint`：中文；不要出現欄位名稱、key 這類代號
   - `input`：`text` 一行、`long` 多行、`rich` 多行＋小標題與條列、`lines` 一行一個、`url`、`email`
   - `languages`：2 是中英文各一格，1 是只有一格（網址、Email）
   - `placeholder`：前台在中英文都空白時會整塊不顯示的，才要加，中間畫面會用它當作入口
4. `npm test`（`tests/admin/forms.test.js` 會檢查每個 `target` 只屬於一個表單、表單 id 不重複），再用 `npm run dev` 打開後台確認：點中間畫面那段字會打開表單、打字時中間畫面跟著變、存檔後測試複本的那一格改了

清單（教授的一個區塊這種可以新增、刪除、排序的）和照片的寫法，照 `FORMS` 裡現有的「經歷」「研究領域」「教授照片」。

### 替消息、成員、計畫、著作加一個欄位（records.js）

這四種資料是一筆一個表單，欄位寫在 `admin/src/records.js` 的 `RECORDS[分頁].fields`。以「消息加一個『地點』」為例：

1. 先照上面「加一個資料欄位」把欄位加進試算表、`shared/schema.js`、「欄位規格」分頁與 `docs/templates/`（**先加試算表的欄，再合併程式**，反過來每日同步會找不到欄位而失敗）
2. 在 `RECORDS.news.fields` 加一格，例如 `{ key: 'place', label: '地點', input: 'text', languages: 2 }`：
   - `key`：雙語（`languages: 2`）時是欄位名稱去掉 `_zh`／`_en`，只有一格時就是欄位名稱
   - `input`：`text`、`long`、`url`、`choice`（按鈕單選，`options` 給選項）、`select`（下拉選單）、`date`、`month`（年月）、`year`（民國年；試算表存西元時加 `offset: 1911`）、`check`、`pills`（按鈕複選）、`people`（成員複選）、`collab`（跨領域合作）、`urls`（多個網址）、`photo`、`doi`（DOI＋「帶入」按鈕，只用在著作）、`names`（專題成員：成員 id 與姓名混用，值是 `{ list, pending }`）、`doc`（專欄內文的 Google 文件）、`series`（專欄系列，中英文一起改）、`tags`（專欄標籤，值是 `{ list, pending }`）、`projectAwards`（專題的獲獎消息，不是試算表的欄）
   - 選填的設定：`required`（可以是函式）、`hint`（可以是函式）、`showIf(values)` 什麼時候出現、`clearWhenHidden` 隱藏時存成空白、`check(values, records, own)` 會擋存檔的檢查（`records` 是後台讀到的全部資料，`own` 是自己的 id：修改中的那一筆，以及這張表單或卡片送出過的，見 `lib/doi.js` 的 `ownPublications`）、`warn(values, records, id)` 只提醒不擋、`suggest` 用過的值、`tidy` 打字時整理
   - 選項的文字讀 `src/locales/zh.json`，不要另寫一份；介面上不要出現欄位名稱或代碼
3. 前台顯示的地方不用改（`data-edit="news:<id>"` 已經在整列上）
4. `npm test`（`tests/admin/records.test.js` 會檢查每一格都對得到 `shared/schema.js` 的欄位），再用 `npm run dev` 打開後台：新增一筆、改一筆，確認測試複本那一欄寫對了，而且打開一筆舊資料、什麼都不改時顯示「沒有變更」

轉換有特別規則（例如複選存成半形逗號、民國年）時寫在 `admin/src/lib/convert.js`，並在 `tests/admin/convert.test.js` 加一個「來回轉換一次內容不變」的測試。

新增的欄位會自動出現在「新增多筆」的卡片上（`BatchCard.vue` 也是讀 `records.js`）：`long`、`photo`、`collab`、`people`、`awards` 收在「更多欄位」。這一欄每一筆都不同、不該被「複製上一筆再改」帶過去時（像照片、論文題目），加進 `admin/src/lib/batch.js` 的 `NO_COPY`；整種資料只想複製少數幾格時，在 `RECORDS[分頁]` 寫 `copyOnly`（歷屆專題只複製年份與「顯示在網站上」）。

### 存檔流程：單筆與多筆共用（saveNew.js）

單筆表單（`useRecordForm.js`）和新增多筆（`useBatch.js`）都呼叫 `admin/src/saveNew.js` 的 `saveNew`：產生 id、上傳照片、新增跨領域合作、論文得獎消息、斷線後再存一次不重複、id 被占用時換號，都只寫在這裡。改這些規則時只改這一份，並跑 `tests/admin/saveNew.test.js`、`recordForm.test.js`、`batchFlow.test.js`（用 `tests/admin/helpers/fakeSheet.js` 的假試算表跑完整流程，包含「寫進去了但回應失敗」）。

儲存途中整個表單鎖住（CLAUDE.md「儲存途中鎖住」）。新增一個會改表單內容的函式（打字、新增、移除、選照片…）時，開頭要加 `if (state.saving) return`（`App.vue` 是 `busy`），只停用按鈕不夠：鍵盤、拖曳、程式呼叫照樣進得來。畫面上的鎖是面板外層的 `<fieldset class="lock" :disabled="…">`，新的輸入框或按鈕放在裡面就會一起停用；`tests/admin/savingLock.test.js` 測途中呼叫不會改變內容、連按兩次只寫一次。

### 專欄的 Google 文件

- 後台用登入者的 `drive.file` 權限在「專欄」資料夾建立文件（`admin/src/google/drive.js` 的 `createDoc`，規則在 `admin/src/lib/doc.js`）。不增加權限：`drive.file` 看不到別處建立的文件，所以**存檔時不檢查貼上的連結讀不讀得到**，改由每日更新後提醒
- 資料夾 id：正式的寫在 `scripts/sync/config.js` 的 `FOLDERS.columnDocs`；本機與其他網址一律用 `admin/src/config.js` 的 `TEST_DOC_FOLDER`（「後台測試」資料夾），由 `foldersFor(hostname)` 決定
- 每日更新（`scripts/sync/columns.js`）讀不到文件時用上次 `src/data/columns.json` 的內文，讀不到的寫進 `meta.json` 的 `column_doc_errors`；測試在 `tests/sync/columns.test.js`（`exportDoc` 換成假的，不連 Google）
- 後台不刪除、不改寫任何 Google 文件的內容

### 整理跨領域合作、專欄的系列與標籤

- 規則是純函式：`admin/src/lib/collabTidy.js`、`lib/columnTidy.js`（`tests/admin/collabTidy.test.js`、`columnTidy.test.js`）；存檔流程 `useCollabTidy.js`、`useColumnTidy.js`（`tests/admin/collabTidyFlow.test.js`、`columnTidy.test.js`，用 `helpers/fakeSheet.js` 的假試算表測斷線、回應遺失、途中別人新增）；畫面 `CollabTidyView.vue`、`ColumnTidyView.vue`，清單與合併視窗共用 `TidyList.vue`、`MergeDialog.vue`；選單項目寫在 `forms.js` 的 `TIDY`
- 跨領域合作的合併要跨兩份試算表，不能一次寫入：先改著作（教授試算表），再把計畫與刪除舊領域合成一次寫入（學生試算表）。順序不能反過來：先刪領域會讓著作對不到領域。每一步都從試算表現在的內容重新產生操作，所以中途失敗再按一次就能做完
- 專欄的系列與標籤寫在每一篇文章裡，改名稱與合併是同一種操作（`from` 可以有好幾個），全部在 columns、一次寫入

### DOI 帶入（Crossref）

- `admin/src/crossref.js` 由瀏覽器直接查 `https://api.crossref.org/works/<DOI>`：不需要金鑰，**不要加 Email 或任何個人資料**到網址或標頭；15 秒逾時，404 是查不到，其他錯誤是連不上。後台除了 Google 只連這個網址；前台不可以用到
- Crossref 的回應轉成著作欄位寫在 `admin/src/lib/doi.js` 的 `fromCrossref`（類型、標題＋副標題、作者、期刊或會議、年份、卷期頁）；測試用 `tests/admin/fixtures/crossref.json` 存好的回應，不連網路。要支援新的著作類型或格式時，先把那篇的回應加進 fixture，再改 `fromCrossref`
- 華藝（Airiti）登記的中文期刊 DOI 不在 Crossref，一定查不到；畫面會請使用者自己填

### Google 登入的設定

後台用 Google 的「用戶端 ID」登入，**不使用用戶端密鑰**（不需要、也不可以放進 repo）。登入用的專案和每日同步用的 Service Account 專案分開。

1. 用研究室帳號打開 Google Cloud Console，建立（或選擇）後台專用的專案
2. 「API 和服務」→ 啟用 Google Sheets API 與 Google Drive API
3. 「Google Auth Platform」→ 目標對象選「個人模式」（只有研究室帳號能登入，不用送審）
4. 資料存取（範圍）：`.../auth/spreadsheets`、`.../auth/drive.file`（只看得到後台自己上傳的檔案，不要求整個雲端硬碟）
5. 用戶端 → 建立用戶端 → 類型「網頁應用程式」→ 已授權的 JavaScript 來源加兩個：`http://localhost:5173`、`https://hsuwc-lab.github.io`（只填網域，不含路徑；不需要重新導向 URI）
6. 把用戶端 ID（結尾是 `.apps.googleusercontent.com`）填進 `admin/src/config.js` 的 `CLIENT_ID`，commit。用戶端 ID 是公開資訊；畫面上若出現用戶端密鑰，不要複製到任何地方

換專案或換帳號時，照上面重做一次並換掉 `CLIENT_ID`。第一次登入時 Google 會問兩個權限，兩個都要勾。

### 研究室帳號的兩步驟驗證：換手步驟

研究室帳號開了兩步驟驗證時，登入需要第二道驗證。換屆時當面進行，**密碼、備用碼都不寫進任何文件或聊天訊息**：

1. 上一屆與新管理者一起，用研究室帳號登入 Google 帳戶 →「安全性」→「兩步驟驗證」
2. 新增新管理者的驗證方式（手機或驗證器 App），試登入一次確認可用
3. 移除上一屆的手機與驗證器
4. 產生新的備用碼（舊的會失效），由新管理者自己保管
5. 變更帳號密碼，並確認「第三方應用程式和服務」裡只有需要的應用程式

## 儲存空間

網站只存壓縮過的照片，但 Google 共用帳號的雲端空間（免費帳號 15 GB，Gmail、雲端硬碟、相簿共用）會被原圖慢慢吃掉。

- **每年檢查一次**：用共用帳號登入 https://one.google.com/storage 看用量
- **影片不要放雲端**：上傳到 YouTube，專欄文章裡只放連結
- **照片原圖可以移出雲端**：已經同步到網站的照片，原圖可以從「成員照片」「教授照片」資料夾移走（同步不會因為雲端少了檔案就刪網站上的照片）。建議先另存一份備份；試算表的 `photo` 檔名不要改，否則會被當成新照片而找不到
- **專欄的 Google 文件要保留**：每次同步都會重新讀文件內容，刪掉的話下次同步後那篇文章的內文會變成空白（只印警告，不會停止同步）

## 帳號與金鑰

| 東西 | 在哪裡 |
| --- | --- |
| 內容 | 研究室共用 Google 帳號的「Lab website」資料夾 |
| Service Account | 同一個 Google 帳號的 Google Cloud 專案 |
| 金鑰 | GitHub repo → Settings → Secrets → `GOOGLE_SERVICE_ACCOUNT_KEY` |
| 表單與 Apps Script | 「網站資料－教授維護」→ 擴充功能 → Apps Script |

共用帳號密碼由上一屆當面交接，不寫在文件裡。

- **換金鑰**：Google Cloud → IAM → 服務帳戶 → 金鑰，刪舊建新 → GitHub Secret 按 Update 貼上新 JSON
- **搬帳號**：複製試算表與資料夾 → 分享給 Service Account（檢視者）→ 改 `scripts/sync/config.js` 的 id → Apps Script 重新授權並重設表單觸發器
- **重建試算表**：
1. 檔案 → 匯入 → 上傳 docs/templates/ 的 CSV →『插入新工作表』→ 分頁名稱改成和檔名一樣。匯入後要依『選項』分頁重新設定下拉選單、id 驗證公式與核取方塊（show、publish）。
2. 匯入 CSV 後要補回的設定：

先建「選項」分頁（下拉選單都從這裡讀），第一列是欄名，欄位順序不限：
professor_section：基本資料、簡介、學歷、經歷、開設課程、學術服務、Office Hours、聯絡資訊（研究專長改讀 research 分頁，不用再列）
member_status：current、alumni
degree：phd、ms、exchange、undergrad
project_status：ongoing、completed
news_category：News、Event、Award、Publication
icon：users、chip、heart、chart、book、cart
award_to：professor、phd、ms、undergrad
collab_cluster：資訊、工程、數理化、醫藥衛生、生命科學、生物資源、地球與環境、建築與設計、藝術、社會與心理、大眾傳播、外語、文史哲、教育、法政、管理、財經、遊憩與運動（大學學群；和 shared/clusters.js 的 COLLAB_CLUSTERS 一致）

同步程式靠第一列的欄名找資料，不看欄位位置，所以各分頁（包括「選項」）的欄位順序都可以依直覺調整。
只有下面的資料驗證是試算表自己的功能，要用欄位字母設定：設定時先找到該欄名目前在哪一欄，再把範圍或公式裡的字母換成那一欄。設定好之後如果調整欄位順序，請打開資料驗證確認範圍仍指向正確的欄。

各分頁（選取該欄第 2 列以下 → 資料 → 資料驗證，勾「拒絕輸入」）：
research.icon：下拉選單（範圍）→ 選項分頁 icon 欄第 2 列以下
members.id：自訂公式（範例假設 id 在 A 欄）=AND(REGEXMATCH(A2, "^m-\d{4}-[a-z]+-[a-z]+[0-9]?-(phd|ms|exchange|undergrad)$"), COUNTIF($A$2:$A$1000, A2) = 1)
members.status：下拉選單（範圍）→ 選項分頁 member_status 欄第 2 列以下
members.degree：下拉選單（範圍）→ 選項分頁 degree 欄第 2 列以下
members.show：插入 → 核取方塊
projects.id：自訂公式（範例假設 id 在 A 欄）=AND(REGEXMATCH(A2, "^p-\d{6}-[a-z0-9]+$"), COUNTIF($A$2:$A$1000, A2) = 1)
projects.status：下拉選單（範圍）→ 選項分頁 project_status 欄第 2 列以下
news.id：自訂公式（範例假設 id 在 A 欄）=AND(REGEXMATCH(A2, "^n-\d{8}-\d+$"), COUNTIF($A$2:$A$1000, A2) = 1)
news.date：日期 → 有效日期
news.category：下拉選單（範圍）→ 選項分頁 news_category 欄第 2 列以下
news.award_to：下拉選單（範圍）→ 選項分頁 award_to 欄第 2 列以下（非獲獎消息留空）
collab_fields.group：下拉選單（範圍）→ 選項分頁 collab_cluster 欄第 2 列以下（可留空，歸到「其他」）
news.honor：插入 → 核取方塊（勾選的獎列在首頁「成就與榮譽」）
undergrad_projects.id：自訂公式（範例假設 id 在 A 欄）=AND(REGEXMATCH(A2, "^u-\d{4}-[a-z0-9]+$"), COUNTIF($A$2:$A$1000, A2) = 1)
undergrad_projects.show：插入 → 核取方塊
collab_fields.id：自訂公式（範例假設 id 在 A 欄）=AND(REGEXMATCH(A2, "^[a-z0-9-]+$"), A2 <> "other", A2 <> "none", COUNTIF($A$2:$A$1000, A2) = 1)
columns.date（教授試算表）：日期 → 有效日期
columns.publish（教授試算表）：插入 → 核取方塊
publications.with_students（教授試算表）：插入 → 核取方塊

教授試算表的 publications、columns 第一列最後要保留 edit_url 欄

- **定時被停用**：60 天沒有活動會被停用，Actions → Enable workflow