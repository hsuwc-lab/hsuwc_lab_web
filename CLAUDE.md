# 人機共生與智慧服務研究室網站 — 專案說明

這份文件給接手維護的人和他們的 AI 助理（例如 Claude Code）閱讀，記錄本專案的目標、架構與已確定的設計決策。開始任何工作前請先讀完；與本文件衝突的做法，請先詢問目前的維護者。

- 網站：https://hsuwc-lab.github.io/hsuwc_lab_web/
- 給內容管理者：`README.md`（我只是要更新內容）
- 給開發者：`docs/DEVELOPER.md`（我要改版面：架構、本機開發、換金鑰與帳號）
- 試算表範本：`docs/templates/`（每個分頁一份 CSV）
- 視覺參考稿：`docs/reference/`（用瀏覽器直接開啟）
  - `light-home.html`：首頁與全站風格的主要參考
  - `light-inner-pages.html`：**只參考**內頁的淺藍標題帶與白色內容區（該檔的導覽列與 Footer 是舊版，不採用）
  - `intro-options.html`：**只採用 A 版（淺色）**
- 參考稿與本文件不同時，一律以本文件為準

## 改版進度（以教授為主）

以教授為主的改版分三段完成，已合併回 main 並上線（改版前的舊版留有 tag `before-redesign`）：

| 階段 | 內容 | 狀態 |
| --- | --- | --- |
| 2A | 導覽列重排與頁面搬家：研究計畫＋研究著作合併為研究成果頁（`/:lang/research`）、專欄搬到 `/:lang/column`、舊網址轉址 | 已上線 |
| 2B | 首頁改為教授頁：教授 Hero、完整介紹、成就與榮譽、訪客導覽；`/:lang/professor` 轉址到首頁 | 已上線 |
| 2C | 研究成果頁的合作主題篩選與分享（分享列、QR code、`/collaborate`） | 已上線 |

本文件描述的是上線後的狀態。`src/data/` 全部是試算表同步來的真實資料，一律不要手動編輯（`undergrad_projects.json`、`collab_fields.json` 預先放的 `[]` 見「同步腳本的規則」）。

## 給 AI 助理的工作方式

- 回覆與程式註解使用**台灣正體中文**（「專案」「網路」「應用程式」「程式碼」「預設」，不用「項目」「網絡」「應用程序」「代碼」「默認」）
- 動手修改前，先簡短說明要改哪些檔案、為什麼；架構或規格層級的改動（新增依賴、改資料欄位、改部署流程）必須先取得維護者同意
- 不確定的設計決策先問，不要自行改變本文件的架構或規格
- 規格有變動時，**三處同步**：本文件、`README.md`／`docs/DEVELOPER.md`、Google 試算表的「說明」「欄位規格」分頁（以及 `docs/templates/` 的 CSV）
- 程式碼註解寫「為什麼」，不只是「做什麼」；接手的人可能是剛學 Vue 的學生
- 開始改程式前先 `git pull`：GitHub Actions 的機器人每天會 commit 同步資料，不 pull 容易 push 被拒

## 專案目標

為實驗室建立一個**可維護 5～10 年**的官網：

1. **內容更新零程式**：教授介紹、論文、成員、消息、計畫、專欄都由 Google 試算表、Google 表單、Google 文件與雲端硬碟維護，管理者不需要會 Git 或 Node
2. **沒有後端、沒有資料庫服務**：不依賴可能取消的免費額度（後台 `/admin` 也是純前端，直接用登入者的權限讀寫試算表，見「後台」）
3. **好交接**：repo 屬於實驗室的 GitHub Organization（`hsuwc-lab`），不屬於個人
4. **中英文雙語**

## 架構（已確定，不要改成有後端或資料庫的版本）

```
Google 試算表／Google 表單／Google 文件／雲端硬碟（內容來源，管理者只碰這裡）
        │  GitHub Actions：每天台灣時間凌晨 3:17 自動執行＋可手動 Run workflow
        ▼
scripts/sync：試算表 → src/data/*.json；照片 → 壓縮後存 public/images/；Google 文件 → HTML
        │  機器人（github-actions[bot]）commit 回 repo
        ▼
Vite build → GitHub Pages
        ▼
Vue 前端只讀 repo 內已存好的 JSON 與圖片（公開頁面執行期不呼叫任何 Google API）

後台 /admin（同一個 repo、一起建置部署）：研究室帳號登入 → 直接讀寫上面那兩份試算表
```

不能打破的規則：

- **公開頁面執行期不讀 Google；`admin/` 除外**。公開頁面的程式不可包含 `admin/` 的程式，也不可載入任何 Google 網址；Google 出問題時網站仍顯示最後一次同步的內容
- **`src/data/` 由同步腳本產生，不要手動編輯**，下次同步就會被覆蓋
- 同步腳本只輸出 `shared/schema.js` 列出的欄位（白名單），避免誤放的個資被公開；試算表多出來的欄（備註、`edit_url`）一律不輸出
- 同步腳本只新增照片，不因雲端少了檔案就刪除 repo 內的照片（讓管理者能把舊原圖移出雲端）
- **程式碼裡不寫死任何內容**（包含實驗室名稱、教授介紹）；只有介面文字（選單、按鈕、區塊標題）放在 `src/locales/`

## 技術選擇

- **JavaScript**（不用 TypeScript，方便學弟妹接手）
- **Vue 3 + Vite + Vue Router + vue-i18n**
- CSS 自行撰寫，以 CSS 變數管理設計 token；**不使用 Bootstrap 或其他 UI 框架**
- 同步腳本：Node 22、google-auth-library（Service Account）、sharp（照片）、marked＋sanitize-html（專欄文件）
- 部署：**GitHub Pages**，由 GitHub Actions 建置部署（`.github/workflows/deploy.yml`，不用手動部署）
- Vite 有三個入口（`vite.config.js`）：前台 `index.html`、後台 `admin/index.html`、後台中間的前台畫面 `admin/preview.html`；各自打包，前台不會載入後台的程式
- Router 使用 history 模式。建置後 `scripts/static-pages.js` 替每個正式網址產生一份 `<路徑>/index.html`（GitHub Pages 回 200，搜尋引擎與分享預覽讀得到各頁標題與描述，見「分頁標題與分享預覽」），並複製 `index.html` 為 `404.html` 當其他網址的 SPA fallback
- 網址結尾的 `/`：GitHub Pages 對資料夾網址會補上 `/`（`/zh/news` → `/zh/news/`）；網站內的連結都不加 `/`，`router/index.js` 一進站就把結尾的 `/` 拿掉（replace，保留 query 與 hash），「只改篩選停在原位」等判斷才不會失準
- 套件版本鎖定（`package-lock.json`，安裝用 `npm ci`）、Actions 內固定 Node 22、依賴越少越好
- 字體：`@fontsource/noto-serif-tc`（思源宋體，版本固定 5.3.2，只用 500、700 字重），由 Vite 打包隨網站部署，只用在首頁的教授姓名（Hero 與完整介紹的標題）與標語（見「字體」）
- QR code：`qrcode-generator`（版本固定 2.0.4，維護者已同意），只在分享列（內頁標題帶右下角）按下「QR code」時動態 import，不影響第一次載入

## 專案目錄

```
src/
├── components/   可重複使用的 UI 元件（LogoMark、NavBar、SiteFooter、PageHeader、ScrollRow、MemberCard、NewsRow、AcademicLinks、ShareBar、QrDialog、CopyButton、MapButton、ThemeToggle、RichText、CapybaraTyping…）
│   ├── home/     首頁各區塊（HomeHero、HeroTeam、HomeProfile、HomeHonors、HomeGuide、ScrollHint、ProfessorName）
│   └── research/ 研究成果頁：兩個分頁的清單（ProjectList、PublicationList）、代表著作（FeaturedPublications）、篩選列（ResearchFilters）、左欄篩選（CollabFilter）、研究領域介紹橫幅（ResearchAreaBanner）、合作主題標籤（CollabTags）
├── layouts/      MainLayout（導覽列＋Footer）
├── views/        各路由頁面（IntroView 為全螢幕，不用 MainLayout）
├── router/       路由設定（語言前綴、Intro 規則）
├── data/         同步腳本產生的 JSON（不手動編輯）
├── locales/      zh.json、en.json 介面文字
├── assets/       預設頭像等程式附帶的靜態資源
├── styles/       tokens.css（設計變數，含深色模式）、base.css、transitions.css
└── utils/        資料整理函式（排序、篩選、統計、語言、深淺色、Intro 記錄、首頁收合設定 homeCollapse.js、首頁依方向對齊 homeSnap.js、多行說明解析 richText.js）；siteData.js 是前台資料的唯一來源（後台預覽會換掉，見「後台」）
public/images/    同步下載的照片（members/、professor/、columns/）
public/            網站圖示 favicon.svg、favicon-48.png、apple-touch-icon.png（180×180）與分享預覽圖 og-image.png（1200×630），都由 Logo 製作
scripts/static-pages.js 建置後產生每個網址的 HTML、404.html、collaborate.html、intro.html、sitemap.xml
scripts/sync/     同步腳本（config.js 放試算表與資料夾 id；讀試算表、照片、專欄文件）
shared/           同步腳本、前台與後台共用的規則：schema.js（欄位白名單）、convert.js（試算表的列轉成物件）、validate.js（錯誤與警告）、related.js（專題成員、獲獎關聯、多個網址）、stats.js（首頁成就數字的算法）、clusters.js（大學學群）；不可 import Node 專用模組或 JSON
tests/            測試（Node 內建的 node:test，`npm test`）：shared/ 是共用規則，admin/ 是後台的純函式
admin/            後台（/admin/），見「後台」
├── index.html、preview.html   後台入口；中間的前台畫面（iframe）
└── src/          config.js（用戶端 ID、試算表與照片資料夾 id）、google/（auth.js 登入、sheets.js 讀寫試算表、drive.js 上傳照片：只有這三個檔案接觸 Google）、lib/（純函式，可用 Node 測試）、store.js（資料與存檔流程）、forms.js（後台可以改的內容：表單清單）、records.js（一筆一筆的資料：消息、成員、研究計畫、研究著作、歷屆專題的欄位）、useRecordForm.js（這五種資料的打開、草稿、存檔、刪除流程）、saveNew.js（單筆與多筆共用的存檔流程）、useBatch.js（新增多筆）、crossref.js（用 DOI 查 Crossref）、components/（fields/ 是各種輸入欄位）、preview/（iframe 裡的程式）
.github/workflows/deploy.yml  同步＋建置＋部署
docs/             DEVELOPER.md、templates/（試算表範本 CSV）、reference/（視覺參考稿）
```

## 同步與部署

### 指令

| 指令 | 用途 |
| --- | --- |
| `npm run dev` | 本機開發（只改版面不需要同步，repo 已有最新 JSON） |
| `npm run sync` | 本機同步，讀 `.env` 的 `GOOGLE_APPLICATION_CREDENTIALS`（範例見 `.env.example`） |
| `npm run sync:ci` | Actions 用，不讀 `.env`，金鑰由 workflow 從 Secret 寫入 |
| `npm run build` | 建置：`vite build && node scripts/static-pages.js`（後者產生各網址的靜態 HTML，見「分頁標題與分享預覽」） |
| `npm test` | 測試 `shared/` 的共用規則與 `admin/src/lib/` 的純函式（`tests/**/*.test.js`，Node 內建的 node:test，不需要網路或金鑰）；改這兩處後要跑 |

### deploy.yml 的行為

- `push` 到 main：只建置與部署，**不同步**
- `schedule`（cron `17 19 * * *`，UTC 19:17＝台灣 3:17）與 `workflow_dispatch`（手動 Run workflow）：同步 → 有變更才 commit → 建置 → 部署
- 金鑰：GitHub Secret `GOOGLE_SERVICE_ACCOUNT_KEY`，執行時寫到 `secrets/service-account.json`（已在 `.gitignore`）
- `npm run build` 的 `scripts/static-pages.js` 從原本的 `dist/index.html` 複製出 `404.html`（SPA fallback）、`collaborate.html`（讓 `/collaborate` 短網址回 200，加 `noindex`，見「研究成果」；**不可移除**）與 `intro.html`（讓直接開啟或重新整理 `/intro` 時回 200，加 `noindex`、不列入 sitemap）；deploy.yml 不再另外 `cp`
- `concurrency.cancel-in-progress: false`：不中途取消同步
- 公開 repo 連續 60 天沒有活動，GitHub 會停用定時 workflow；到 Actions 按「Enable workflow」恢復

### 同步腳本的規則

- 檢查寫在 `shared/validate.js`（欄位白名單 `shared/schema.js`、轉換 `shared/convert.js`），同步腳本與後台共用同一份
- **錯誤**（停止同步、不寫入任何檔案、exit 1）：id 空白或重複、數字欄不是數字、日期格式不對、members id 結尾和 `degree` 不一致、projects `member_ids` 有不存在的成員、professor「基本資料」少了 `name`／`title`／`photo` 列、undergrad_projects `year` 空白、collab_fields 的 id 為 `other` 或 `none`（網址保留字）
- **警告**（印出但繼續）：`degree`／`icon` 不在選項裡、`area` 對不到 research（顯示為其他領域）、專欄作者的成員 id 找不到（`professor` 與直接打的姓名不檢查）、找不到照片（`photo` 輸出為空字串）、news `category` 為 `Award` 但 `award_to` 空白或不是 `professor`／`phd`／`ms`／`undergrad`、settings `home_stats` 有不認得的代碼（首頁略過該項）、professor 的 `orcid_url`／`scholar_url`／`scopus_url`／`cv_url` 有填但不是 `http://` 或 `https://` 開頭、projects／publications 的 `collab_fields` 對不到 collab_fields 的 id（前端略過該主題）、collab_fields 的 `group` 有填但不是大學學群（前端歸到「其他」）、news 的 `related_id` 找不到對應的專題或成員（不顯示獲獎標籤）、undergrad_projects 的 `video_url` 不是 https 的 YouTube 網址（不顯示影片連結）、members 的 `thesis_url` 或 news 的 `link` 有一行不是 `http://` 或 `https://` 開頭（略過那一行）、undergrad_projects 的 `members` 裡有成員 id 找不到或對到沒勾 `show` 的成員（前端略過這個人）
- professor「基本資料」的 `tagline`、`roles` 與四個 `*_url` 都是選填，**不是**必要列
- 照片：同一個檔名只下載一次（已存在就跳過）；**換照片要換檔名**。成員 600×600、教授 800×1000，轉成 JPEG
- 專欄：Google 文件匯出 Markdown → HTML → sanitize-html 白名單過濾 → 文件有 h1 時整篇標題各降一級（h1→h2、h2→h3、h3→h4，h4 維持；文章頁的 h1 是專欄標題，避免一頁多個 h1；`columns.js` 的 `demoteHeadings`，下次同步才反映在資料上）；文中圖片存 `public/images/columns/<hash>.jpg`，HTML 內寫 `{{BASE}}images/...`，由前端 `ColumnDetailView.vue` 換成 `import.meta.env.BASE_URL`
- `members`、`undergrad_projects` 只輸出 `show` 勾選者；`columns` 只輸出 `publish` 勾選者
- `src/data/undergrad_projects.json`、`src/data/collab_fields.json` 在 repo 內預先放了 `[]`，讓第一次同步前也能建置（「不手動編輯 `src/data/`」的唯一例外）
- 舊 JSON 沒有新欄位（例如 `collab_fields`）時，前端把 `undefined` 當成空白，不能報錯
- 每次同步寫入 `src/data/meta.json` 的 `updated_at`，Footer 顯示「最後更新」；`column_doc_errors` 是這次讀不到的專欄文件 `[{ id, lang }]`（只有文章 id 與語言，不放文件連結），後台靠它提醒
- **專欄讀不到文件時保留上次的內文**（`columns.js` 的 `buildColumns`，上次的 `src/data/columns.json` 當備用；檔案不存在或壞掉時當成沒有）：讀不到或連結看不懂時用上次的內文並警告「網站先保留上次的內文」；連結是空白（使用者自己清掉）時內文真的消失；文件是空的、或清理後沒有文字也沒有圖片時內文是空字串（英文文件只建立沒寫字，英文頁顯示中文版）；有連結卻全部讀不到、也沒有上次的內文時這篇先不輸出；一篇讀不到不影響其他文章

## 網站結構與路由

網站分兩部分：**Intro Page**（獨立全螢幕品牌入口）與 **Main Website**。正式頁面網址都帶語言前綴；切換語言時只換前綴，停留在同一頁（含詳情頁）。

| 路由 | 頁面 |
| --- | --- |
| `/` | 進站判斷：第一次造訪 → `/intro`；之後 → `/zh/`（或依瀏覽器語言選 `/en/`） |
| `/intro` | Intro Page（任何時候都可進入） |
| `/collaborate` | 合作洽詢短網址：依瀏覽器語言轉到 `/zh/research` 或 `/en/research`，保留 query 與 hash；不經過 Intro、不記錄「已看過 Intro」。**已印成 QR code，不可移除或改名** |
| `/:lang/` | 首頁（教授頁：教授 Hero（含研究團隊）、完整介紹 `#profile`、成就與榮譽、訪客導覽） |
| `/:lang/research` | 研究成果：研究計畫（預設）與研究著作（`?tab=pubs`）兩個分頁，左欄依合作主題篩選 |
| `/:lang/research/projects/:id` | 研究計畫詳情 |
| `/:lang/column`、`/:lang/column/:id` | 專欄列表與單篇文章 |
| `/:lang/undergrad` | 專題研究（大學部專題） |
| `/:lang/people` | 研究團隊：成員 |
| `/:lang/people/theses` | 研究團隊：學位論文 |
| `/:lang/news` | 消息與獲獎 |

導覽列主選單（順序固定）：首頁、研究成果、教授專欄、專題研究、研究團隊（下拉：成員、學位論文）、消息與獲獎。英文為 Home、Research、Perspectives、Undergraduate、People、News。

### 舊網址轉址

改版前的網址寫在 `router/index.js` 轉到新網址，保留語言、查詢參數與 hash（外面可能還有書籤或分享出去的連結，不要刪）：

| 舊網址 | 新網址 |
| --- | --- |
| `/:lang/professor`（2B） | `/:lang/` |
| `/:lang/projects` | `/:lang/research` |
| `/:lang/projects/:id` | `/:lang/research/projects/:id` |
| `/:lang/professor/publications` | `/:lang/research?tab=pubs` |
| `/:lang/professor/column` | `/:lang/column` |
| `/:lang/professor/column/:id` | `/:lang/column/:id` |

### Intro Page

參考 `intro-options.html` 的 **A 版（淺色）**。

- 全螢幕、淺藍灰底（`--color-bg-soft`），內容置中，不使用 MainLayout
- 由上而下：系所小標籤（settings `department`）、實驗室英文全名（Georgia 大字）、中文全名、短分隔線、教授英文姓名「Prof. {professor `name` 的 `text_en`}」（Georgia 斜體、輔助藍；`text_en` 空白時不顯示）、Explore 按鈕 → 首頁
- 底部一行學校與系所（不設「略過 Skip」，進入首頁只靠 Explore 按鈕）
- **只在第一次造訪 `/` 時自動顯示**（以 localStorage 記錄；讀寫包 try/catch，失敗時當作已看過，不要卡住使用者）
- 從外部連結直接進入內頁時不經過 Intro
- **導覽列與 Footer 的品牌區點擊都會回到 `/intro`**，讓使用者隨時能再看到 Intro
- 建置時產生 `intro.html`（noindex），直接開啟或重新整理 `/intro` 時 GitHub Pages 回 200 而不是 404

## 首頁規格

改版 2B 起首頁就是教授頁（原本的教授介紹頁併入首頁）。導覽列與 Footer 以 `light-home.html` 為視覺依據。區塊順序：

**導覽列 → ① 教授 Hero（含研究團隊）→ ② 完整介紹 → ③ 成就與榮譽 → ④ 訪客導覽 → Footer**

原本的「研究領域」區塊已刪除（研究領域改由 ② 的研究專長標籤與研究成果頁呈現）；研究團隊從最後一頁移到 ① 的右欄。

首頁不再有「最新消息」區塊（消息請到消息與獲獎頁）。首頁的瀏覽器分頁標題維持實驗室全名。

### 導覽列（全站共用）

- **深藍背景（`--color-navy`，同 Footer）、白色文字**，底部一條半透明白色細分隔線；捲動時固定在頂部
- 選單文字為 80% 不透明度的白色，目前所在頁面為純白＋白色底線；電腦版下拉選單維持白底深字
- 電腦版下拉選單在滑鼠移上去或鍵盤焦點在裡面時打開，從白色底線往下長出來（和底線同寬 7rem、沒有上框線、clip-path 往下展開）。滑鼠的動畫一前一後：底線滑到「研究團隊」之後（`transitionend`）選單才往下長；收起時選單先收回，底線才滑走（`NavBar.vue` 的 `setHover`）。鍵盤（`:focus-within`）與觸控裝置直接打開、不等；滑鼠點過「研究團隊」或下拉選單的連結後，滑鼠移開就收起（`NavBar.vue` 的 `releaseFocus` 拿掉滑鼠點出來的焦點，鍵盤的焦點保留）
- 左：品牌區＝Logo 圖案（`LogoMark.vue`，高 36px）＋兩行文字。第一行為實驗室簡稱（settings `lab_short_name`，Georgia），第二行為目前語言的實驗室全名（小字）；簡稱空白時第一行改顯示全名
  - 1260px 以上，圖案掛在品牌文字左側的頁邊空白（絕對定位），文字仍和頁面內容切齊、選單位置不受影響；1259px 以下圖案排回文字左邊
- 中：主選單，目前所在區段以純白粗體＋白色底線標示；只有「研究團隊」有下拉選單
  - 電腦版的白色底線只有一條（`NavBar.vue` 的 `.menu-bar`），換頁時以 transform 滑到新的項目（0.7 秒減速）；滑鼠移到其他項目時先滑過去預覽，移出選單滑回目前頁面（只認滑鼠，手機點擊不算）。位置用「第幾項 ×（7rem＋4px）」計算，改選單寬度或間距時要一起改；減少動態效果時不滑動；1259px 以下的直式選單照舊每項自己畫底線
  - 詳情頁、子頁面歸到上層：計畫詳情標示「研究成果」、專欄文章標示「教授專欄」、學位論文標示「研究團隊」
- 右：中文／EN 切換、深淺色切換（ThemeToggle）、搜尋圖示（目前只保留外觀，標示「即將推出」）
- 品牌區固定 240px、每個選單項目固定 7rem，中英文共用，切換語言時選單位置不動（7rem 以最長的「Undergraduate」為準，「Perspectives」也放得下）
- **1259px 以下收合成選單按鈕**：六個選單項目加品牌區與工具列約需 1100px，1160px 還放得下選單，但 Logo 圖案掛在頁邊需要約 61px 的左側空白，1259px 以下不夠，所以提早收合；只有導覽列提早收合，其他區塊仍用 960px 斷點。增減選單項目或改 Logo 大小時要重新量測英文版寬度

### ① 教授 Hero（`HomeHero.vue`）

放照片、職稱＋姓名、標語、簡介與研究團隊；學歷、經歷等放在 ②，學術連結在研究成果頁。以下尺寸都乘上 `--home-scale`。

- 淺藍灰底（`--color-bg-soft`），底部細分隔線；電腦版佔滿一個畫面，內容上下置中
- 721px 以上兩欄：左欄照片＋職稱＋姓名（依內容寬度）、右欄標語＋簡介＋研究團隊（最寬 34em），欄距 72px，上下置中；右欄左側一條細線（`--color-rule`）和左欄分開
- **照片與姓名是主角**：照片大、姓名是整頁最大的字；標語與簡介字較小
- 左欄由上而下：
  - 教授照片（`photo`）：寬度 `min(300px, (100vh - var(--nav-height)) * 0.42)`，直式 4:5、圓角 4px，下距 28px；沒有照片時顯示淺藍佔位；`alt` 為教授姓名
  - h1 職稱＋姓名（共用元件 `ProfessorName.vue`，professor 基本資料 `title`、`name`）：「教授 許文錦」一行、「Prof. Wen-Chin Hsu」在下一行，**不隨語言切換**（職稱也是中英文各放在自己那一行）；姓名粗體 700，職稱字重 500、`--color-text-muted`，在姓名前面同一行。沒有英文名就只顯示中文那行。中文加 `lang="zh-Hant"`，英文加 `lang="en"`
    - 排成兩欄：左欄職稱、右欄姓名，**英文姓名的開頭對齊中文姓名**（「Wen-Chin Hsu」對齊「許文錦」）；同一行的職稱與姓名對齊文字基線；沒有職稱時只有一欄
    - 中文：`clamp(2.2rem, 4vw, 3.4rem)`，字距 0.06em，`--color-navy`；中文職稱為中文姓名的 0.5 倍大
    - 英文：兩行間距 10px，`clamp(1rem, 1.5vw, 1.2rem)`，`--color-text-muted`；英文職稱和英文姓名同樣大
    - 所有尺寸都乘上 `--pname-k`（Hero 為 1），完整介紹標題那一份用較小的倍率，比例完全相同，收合動畫才對得齊
  - 多個職稱（`roles`，以全形直線「｜」分隔，也接受半形「|」）：**只有試算表填了 `roles` 才顯示**（`title` 已在姓名行）；依語言，上距 20px，0.95rem，字重 600，黑體（`--font-sans`），`--color-navy`；項目之間以細直線分隔，換行時行首、行尾都不會多出直線；職稱可以把左欄撐得比照片寬，中文職稱排成一行，但最寬 360px（乘 `--home-scale`，720px 以下最寬到畫面寬）：英文職稱很長，放不下時在職稱之間換行，不會把右欄擠出畫面
- 右欄由上而下：
  - 標語（`tagline`）：依語言，空白時不顯示。`clamp(1.3rem, 2vw, 1.75rem)`，字重 500，行高 1.45，`--font-hero`（中文為思源宋體），`--color-navy`。放不下時只在逗號後換行（程式依「，」或「, 」切成 inline-block；721px 以上每段不換行，720px 以下某一段比畫面還寬時才在段內換行）。程式裡的標語假資料已刪除，標語只讀試算表
  - 簡介（professor「簡介」，可多段）：較小字，上距 28px，0.98rem，行高 1.85，`--font-sans`，`--color-text-muted`。Hero 佔一個畫面且黏在導覽列下方，**簡介請保持簡短**：約 70 字的中文（英文約 40 字）實測在 1024×640 以上都放得進一個畫面（中文 3 行、英文 4 行），再長可能超出畫面
  - **研究團隊**（`HeroTeam.vue`）：接在簡介下方，上面一條細線；呈現「教授帶領團隊」，頭像比教授照片小很多
    - 標題：小標籤 Our People＋「研究團隊」／「Meet Our Team」同一行（不加人數統計）
    - 成員：members 中 `status = current`、`degree` 為 `phd` 或 `ms`、且 `show` 勾選者（交換生、專題生、校友不在首頁顯示）；排序博士生 → 碩士生，同身分依 `entry_year` 由早到晚（`content.js` 的 `getCurrentMembers`）
    - 一次顯示五格，頭像 64px（乘 `--home-scale`）；橫向捲動＋CSS scroll-snap（共用 `ScrollRow`，加 `compact` 縮小箭頭、間距與捲動條）；720px 以下一次約顯示三個半
    - 每格由上而下：圓形頭像（沒有照片時顯示 `src/assets/default-avatar.svg`）、中文姓名、英文姓名（沒有時保留一行空白以維持對齊；太長時截成一行）、學籍身分（依語言）
    - **最後一格為「Join us? View Our Team!」**：虛線圓框＋「+」，連到 `/:lang/people#join`
    - 下方可拖曳的捲動條；電腦版右上有左右箭頭按鈕，手機版用手指滑動；內容不超出時不顯示捲動條與箭頭；支援鍵盤左右鍵與 aria 標籤
    - 首頁不列出歷屆成員
    - 簡介＋團隊實測在 1024×640、1280×720、1440×900、1920×1080 都放得進一個畫面；簡介再變長時要重新確認
- 960px 以下欄距縮小；720px 以下上下排列，依序為照片（寬 `min(200px, 50vw)`）、職稱＋姓名、標語、簡介、研究團隊，右欄不加左側細線
- 收合時照片、標語、簡介、研究團隊、職稱列淡出，職稱＋姓名由 ② 標題那一份接手、移到 ② 的標題位置（見「首頁捲動」）
- 底部有往下箭頭（`ScrollHint`），點擊捲到收合完成的位置（見「首頁捲動」）

### ② 完整介紹（`HomeProfile.vue`，section id 為 `profile`）

- 底色和 Hero 相同（`--color-bg-soft`），兩頁看起來是同一張紙
- 標題：
  - 收合動畫啟用時：**教授職稱＋姓名**（`ProfessorName.vue`，`--pname-k: 0.64`，`aria-hidden`，只是視覺）取代「Profile／教授介紹」；Hero 的姓名收合時移到這裡（見「首頁捲動」）。h2「教授介紹」／「About the Professor」仍在，只給螢幕閱讀器
  - 其他情況（手機、小視窗、減少動態效果）：小標籤 Profile＋區塊標題 h2「教授介紹」／「About the Professor」，不顯示姓名那一份
- 內容：學歷、經歷、研究專長、開設課程、學術服務、Office Hours、聯絡資訊（教授的聯絡資訊＋settings `address`）
- **研究專長**直接讀研究領域（research 分頁，和研究成果頁左欄同一份），不讀 professor 的「研究專長」：每一項是可點的標籤（領域線條圖示＋名稱，白底細框；滑鼠移上去或鍵盤停下時變淺藍底、出現「→」），連到研究成果頁並勾選該領域（`/:lang/research?area=<id>`）
- 照片、職稱、姓名、標語、簡介已在 ①，這裡不重複
- 目標：整段介紹放進一個畫面，重點清楚（收合效果啟用時佔滿一個畫面，內容較多時自動長高，不截斷、不收起）
- 上方一條深藍粗線，下面分左右兩欄（左約 2/3、右約 1/3）；960px 以下改為上下排列（聯絡資訊在主要內容下方）
  - 左欄：學歷 → 經歷 → 研究專長（可點的標籤）→ 開設課程 → 學術服務；整欄向右縮排（大螢幕 40px、961px 以下 24px、720px 以下不縮排），和上方的姓名標題、深藍粗線錯開
  - 右欄：**聯絡資訊**獨立成白底區塊（`--color-bg`、上緣輔助藍粗線；完整介紹本身是淺藍灰底），下方是**學術連結**（小標籤「學術連結」＋文字連結 ORCID、Google Scholar、Scopus、下載 CV，共用 `AcademicLinks.vue`，規則同研究成果頁：只顯示有填的、新分頁開啟，都沒填就整塊不顯示）
- 每一項的名稱是小型藍色大寫標籤（h3）；同一項目內的細項只用間距分開，**不加分隔線**
- 聯絡資訊區塊依序為：教授的聯絡資訊、Office Hours、地址（settings `address`）
  - 有 `map_url` 時，地址旁邊放地圖圖示（共用元件 `MapButton.vue`，見「全站功能：Email 與地圖」）
  - 聯絡資訊每一列若是「名稱：內容」（全形或半形冒號），拆成小字名稱＋內容；內容是 Email 時旁邊加複製按鈕（共用元件 `CopyButton.vue`）
- 學歷與經歷顯示期間（professor `period`）；整項都沒填期間時不留期間欄；720px 以下期間在上、內容在下
- 矮螢幕（高度 800px 以下）縮小標題與間距，讓 1280×720 也放得進一個畫面
- 沒有內容的項目不顯示

### ③ 成就與榮譽（`HomeHonors.vue`）

- 小標籤 Achievements，標題「成就與榮譽」／「Achievements & Honors」
- **統計數字**：由 `src/utils/content.js` 的 `getHomeStats` 從現有 JSON 計算，不另外填數字

  | 代碼 | 計算方式 | 中文 | 英文（依數字分單複數） |
  | --- | --- | --- | --- |
  | `pubs` | publications 中 `type` 為 `journal` 或 `conference` 的筆數 | {n} 篇期刊與研討會論文 | journal and conference paper(s) |
  | `projects` | projects 總筆數 | {n} 項研究計畫 | research project(s) |
  | `student_awards` | news 中 `category = Award` 且 `award_to` 為 `phd`／`ms`／`undergrad` 的筆數 | {n} 次指導學生競賽得獎 | student competition award(s) supervised |
  | `student_journals` | publications 中 `type = journal` 且 `with_students` 勾選的筆數 | {n} 篇指導研究生期刊論文 | journal paper(s) with graduate students |

  - 顯示哪些、什麼順序由 settings `home_stats` 決定（只填 `value_zh`，半形逗號分隔）；不認得的代碼略過
  - 數字為 0 的項目不顯示；`home_stats` 空白或全部為 0 時整行不顯示
  - 一行小字橫排，數字用 `--font-display` 稍大一級，項目之間用間隔點，可自然換行；換行時行首、行尾都不會出現間隔點（點畫在每項前面、整串左移由外層裁掉）；不用卡片、圖示、動畫
- **精選獎項**（`getFeaturedAwards`）：news 中 `category = Award` 且 `honor` 勾選者，日期新到舊，最多 5 則；一則都沒有時改列最新 3 則 `award_to = professor` 的獎；還是沒有就不顯示清單
  - 每列：年份＋標題，細線分隔、不用圖片、不放摘要；有 `link` 才可點（新分頁）
  - 學生的獎在標題前加小標籤：`undergrad` 專題／Undergraduate、`ms` 碩士／M.S.、`phd` 博士／Ph.D.
  - 右下「查看全部獲獎 →」／「View all awards →」，連到 `/:lang/news?category=Award`；清單不顯示時連結也不顯示
- 數字和清單都沒有時，整個區塊不顯示

### ④ 訪客導覽（`HomeGuide.vue`，section id 為 `guide`）

首頁最後一頁，和 Footer 合為一頁（見「首頁捲動」）。研究團隊已移到 ① 的右欄。

- 置中：小標籤 Visitor Guide＋標題「訪客導覽」／「Visitor Guide」
- 下方三欄（上方一條深藍粗線，欄與欄之間細線）；720px 以下上下排列、以細線分隔、靠左
- 每欄整格可點，由上而下：標題、一句說明（settings，空白時不顯示）、去哪一頁的小字連結「… →」（三欄的「→」對齊同一條線）

  | 標題 | 說明（settings） | 小字連結 | 連到 |
  | --- | --- | --- | --- |
  | 學術合作／Collaboration | `guide_collab_text` | 研究成果 → | `/:lang/research` |
  | 研究生招募／Graduate Admissions | `guide_admissions_text` | 研究團隊 → | `/:lang/people`（成員頁最上方；研究團隊的「Join us」那一格才連到 `#join`） |
  | 大學部專題／Undergraduate Research | `guide_undergrad_text` | 大學部專題研究 → | `/:lang/undergrad` |

### Footer（全站共用）

- 深藍背景、淺色文字，簡潔正式
- 品牌區（Logo 圖案高 38px＋兩行文字，點擊回 `/intro`）、主要頁面連結（和導覽列同樣六項、同樣順序）、Email（文字＋複製圖示）、地址（＋地圖圖示）；圖示在深藍底上用淺色（`--color-footer-text`）
- 961px 以上三欄（品牌區、選單、聯絡資訊靠右）；**960px 以下單欄**（三欄時中間太窄，英文選單會被擠成好幾行），聯絡資訊靠左
- 最底部一行：Copyright（settings `copyright`，年份自動產生）與「最後更新：YYYY-MM-DD」（`meta.json`）
- **只放有實際連結的圖示**，沒有真實帳號的社群圖示一律不放

### 首頁捲動

首頁是「一區塊一頁」：每個區塊佔滿一個畫面，捲動停下時依方向對齊到下一個區塊，各區塊底部有往下箭頭。

> **移除首頁的捲動對齊或往下箭頭前，必須先取得維護者同意。**（曾在未經同意下移除過，之後恢復）

啟用條件：電腦版大螢幕（`min-width: 961px` 且 `min-height: 640px`）且沒有開啟「減少動態效果」，和 Hero 收合動畫相同（`src/utils/homeCollapse.js` 的 `COLLAPSE_QUERY`）。手機、小視窗、減少動態效果時是一般的捲動頁面，不對齊、不顯示箭頭。

**版面**（`base.css` 第 11 節，首頁的 `<html>` 加上 class `home-page`；只看寬高，不看減少動態效果）

- ① Hero、③ 成就與榮譽：至少佔滿一個畫面（`100vh - var(--nav-height)`），內容垂直置中，內容比畫面高時自動長高（class `full-screen`）
- ④ 訪客導覽**和 Footer 合為一頁**：④ 的高度至少是一個畫面扣掉 Footer 高度，內容在淺藍底（`--color-bg-soft`）中垂直置中；Footer 高度隨內容與語言改變，由 `HomeView.vue` 量測後寫進 `--home-footer-height`。矮螢幕時 ④ 的上下內距縮小（`min(72px, 6vh)`），讓 ④＋Footer 放得進一個畫面
- **Footer 浮動上升**（只在首頁、且啟用條件成立時）：Footer 版面不變、全寬緊接在 ④ 下方，平常在原位下方 30px；捲到最後一頁（Footer 整個進入畫面）後，花 1.5 秒直接浮上來（不淡入，平緩減速）。Footer 完全離開畫面時回到下方，下次捲到會再播一次
  - 樣式在 `base.css` 第 11 節，class `is-risen` 由 `HomeView.vue` 依捲動位置加上與拿掉（量完 Footer 高度後也會重新判斷，按上一頁回到底部時才會正確顯示）
  - 還沒升到定位時，Footer 與 ④ 之間的空隙由 Footer 上方一條同為 `--color-bg-soft` 的色塊填滿，和 ④ 底色相同
  - 首頁的 `.layout` 加 `overflow-y: clip`，裁掉往下移出去的部分，避免頁面變長
- ② 完整介紹：至少佔滿一個畫面，內容垂直置中，內容比畫面高時自動長高
- ③ 沒有資料時整個不顯示，其他區塊照常運作
- 大螢幕時依螢幕大小放大首頁文字與寬度（`--home-scale`：1.05／1.12／1.2）

**依方向對齊**（`src/utils/homeSnap.js`，`HomeView` 在 `onMounted` 啟用、`onBeforeUnmount` 移除所有監聽與計時器）

- **不用垂直 CSS scroll-snap**：試過 `scroll-snap-type: y proximity`，實測 Chrome 滑鼠滾輪在 1440×900 從 Hero 頂端或當時的研究領域區塊往下滾 3 格（每格 100px）都會被拉回原位，使用者捲不動。改用 JS：只在知道使用者想往哪個方向時才動作（橫向的 `ScrollRow`、成員頭像仍用 CSS scroll-snap，沒有這個問題）
- 停靠點（位置都扣掉導覽列高度，每次停下時重新計算）：
  1. Hero 頂端
  2. 收合完成的位置（② 的頂端，此時 ② 蓋住整個 Hero）
  3. ② 的底部對齊畫面底部
  4. ③、④ 的頂端（③ 不顯示就沒有）
  5. 頁面最底部（④＋Footer 放得下一個畫面時，和 ④ 的頂端是同一個位置）
- 自由捲動區（停在哪裡就是哪裡）：② 比畫面高時，從收合完成到 ② 底部對齊畫面底部；③ 比畫面高時，從它的頂端到底部對齊畫面底部也是自由捲動區，並多一個「底部對齊畫面底部」的停靠點；④＋Footer 比畫面高時，從 ④ 的頂端到頁面最底部是自由捲動區
- 記錄方向：
  - 滾輪（`wheel`，`passive`，不 `preventDefault`）：`deltaY` 正負；按著 Ctrl（縮放）或以橫向為主時不算
  - 按鍵：ArrowDown、PageDown、Space 往下；ArrowUp、PageUp、Shift＋Space 往上；焦點在輸入框、下拉選單、按鈕、連結或 `ScrollRow` 時不算
  - 按下滑鼠或觸控（例如拖曳捲軸）時，之前記錄的方向作廢；超過 1.5 秒沒用到的方向也作廢
- 捲動停止 150ms 後處理（**不用 `scrollend`**：實測連續滑動時會跳過區塊）：
  - 沒有記錄到方向：不動作。所以拖曳捲軸、點 hash 連結、按上一頁、切換語言都不會被拉走
  - 已在停靠點上（誤差 2px 內）或在自由捲動區內：不動作
  - 其他情況：往下就平滑捲到目前位置的下一個停靠點，往上就捲到上一個；處理後清除方向
- 觸控板慣性：同一次滑動（滾輪事件間隔小於 120ms）觸發對齊後，同方向的後續事件不再記錄，否則對齊完會再跳一個區塊；慣性把對齊打斷時，停下後補完這次對齊

**往下箭頭**（`ScrollHint.vue`）

- 放在 ①、②、③ 的底部，④ 不放；只在啟用條件成立時顯示
- 點擊後捲到下一個實際存在的區塊：① → 收合完成的位置，② → ③（③ 不顯示時到 ④，由 `content.js` 的 `hasHomeHonors` 判斷），③ → ④；位置和停靠點相同，不改網址
- 放在區塊的下內距裡，不蓋到內容；是 `<a href>`，有 `aria-label`，鍵盤可用 Tab 停下、Enter 觸發

**Hero 收合動畫**（另外還要 `prefers-reduced-motion: no-preference`；條件寫在 `src/utils/homeCollapse.js` 的 `COLLAPSE_QUERY`，和各元件的 media query 一致）

- `.home-stage` 包住 ① 與 ②；Hero 佔滿一個畫面並黏在導覽列下方，② 從下方蓋上來（`position: relative`、`z-index: 1`、和 Hero 同色的不透明背景、不加上緣分隔線、最少一個畫面高）
- 收合距離固定為 `calc((100vh - var(--nav-height)) * 2 / 3)`，**不用整個舞台的高度**（完整介紹越長動畫會越慢）。CSS 用 `animation-range: contain 0% contain <收合距離>`；不支援 scroll-driven animations 的瀏覽器由 `HomeView.vue` 的 JS 備援用同一個距離計算 `--progress`
- **職稱＋姓名移到 ② 的標題位置**（`HomeView.vue` 的 `measureName`／`updateName`）：Hero 黏在畫面上、② 蓋上來，Hero 裡的姓名一定會被蓋掉，所以由 ② 標題那一份（`.profile-name`）接手
  - 收合一開始，② 那一份被放大、移到 Hero 姓名的位置疊在上面，Hero 那一份改為透明（`.home-stage[data-name-fly]`，仍是 h1、留在無障礙樹裡）
  - 往下捲時，它一路縮回原本大小、移回 ② 的標題位置（前後放慢的 smoothstep）；② 蓋滿畫面（收合完成）時剛好歸位、transform 歸零，之後跟著 ② 一起捲動
  - 只寫 transform；起點、終點、放大倍率在 `measureName` 量好（視窗大小、字體載入改變時重新量），捲動時不讀版面
  - Safari 在宋體載入後不會重算 ② 那一份（`width: fit-content`）的寬度，姓名會被擠成兩行；所以每次字體載入完成（`document.fonts` 的 `loadingdone`），`HomeView.vue` 的 `onFontsLoaded` 會把它暫時拿掉再放回來、重新量測。不要用縮小字級來避開
  - 兩份用同一個元件、只差 `--pname-k`，比例完全相同；改姓名樣式時改 `ProfessorName.vue`，不要只改其中一份
- 照片、標語、簡介、職稱列、往下箭頭在收合距離（`--progress`）的前 40% 淡出，淡出後設為 `visibility: hidden`（滑鼠點不到、鍵盤 Tab 不會停在上面）
- 開啟「減少動態效果」或螢幕太小時不收合，Hero 內容全部正常顯示

**捲到區塊（`router/index.js` 的 `scrollBehavior`）**

- `#profile`：收合動畫啟用時，捲到收合完成的位置（② 頂端對齊導覽列下緣，`homeCollapse.js` 的 `collapsedTop`）；沒啟用時捲到區塊頂端
- 其他 hash（`#join`、`#class-115`）：捲到區塊並讓出固定導覽列的高度；直接開啟帶 hash 的網址時，等頁面 `load` 之後再捲（否則瀏覽器自己的 hash 捲動會蓋掉結果，目標被導覽列遮住）
- 按上一頁回到原位置；切換語言、只改篩選條件時停在原位

### 首頁與參考稿不同之處（以這裡為準）

- 導覽列為深藍底白字（參考稿是白色導覽列）
- 首頁是教授頁：Hero 放教授姓名與照片，區塊為「完整介紹 → 成就與榮譽 → 訪客導覽」，研究團隊在 Hero 右欄，沒有研究領域區塊、沒有最新消息
- 參考稿中的名稱（如「HCI Lab」）皆為佔位，實際取自 settings
- 研究領域（完整介紹的研究專長、研究成果頁）使用線條圖示，不用 01／02／03 編號
- 團隊成員數量依實際資料，最後一格連到 `#join`

## 內頁規格

### 共用版型

參考 `light-inner-pages.html` 的標題帶與內容區。

- **淺藍標題帶**（`--color-bg-soft`，底部細分隔線，`PageHeader.vue`）：麵包屑（計畫詳情、專欄文章才有）、小標籤、頁面標題、可選的一行說明
- **Email 與分享列在標題帶右下角**（`PageHeader` 的 `share`）：除了首頁與消息與獲獎，所有內頁都有——研究成果、教授專欄、專欄文章、專題研究、成員、學位論文、研究計畫詳情
  - 右下角兩行，整塊靠右、兩行左邊切齊：上一行分享列「分享｜複製連結、LINE、Facebook、QR code」（`ShareBar.vue`，白底細框的圓角小按鈕）；下一行「Email：{settings email}」＋複製圖示（email 空白時不顯示）。有子選單的頁面（研究成果、成員／學位論文）放在子選單右上方，子選單在左
  - **分享的一律是目前的網址**：網站完整路徑＋目前路徑＋結尾 `/`＋查詢參數（含語言與篩選條件，不含 hash），例如 `https://hsuwc-lab.github.io/hsuwc_lab_web/zh/research/?tab=pubs&area=hci`。結尾加 `/` 是因為 GitHub Pages 實際提供的就是這個網址（見「分頁標題與分享預覽」），對方打開不用再轉一次。每頁規則相同，不要在個別頁面另外放分享列
  - **721px 以上標題帶固定高度**（`--page-header-height: 366px`，以內容最多的研究成果頁為準，實測需要 362px），每頁一樣高；內容在上、子選單貼底；**分享列每頁都在同一個高度**（底部距標題帶下緣 40px，有子選單的頁面也一樣，不和子選單貼齊底部）。說明最多顯示 2 行、標題最多 2 行，超過的截掉；**例外：計畫詳情與專欄文章**（`PageHeader` 的 `grow-title`）標題是資料、長度不定，標題不限行數，標題帶至少同樣高、標題長時往下長，分享列仍在右下角。所以**試算表的頁面說明（`collab_intro`、`column_intro`、`undergrad_intro`、`people_intro`）請保持在 2 行內**：手機也只顯示 2 行（一行約中文 18～21 字），建議中文 36 字、英文 12 個單字以內（README「頁面說明的字數」）。內頁內容增加時要重新量高度
  - 720px 以下高度依內容：分享列與 Email 接在內容下方、子選單上方，靠左
- **白色內容區**：深色文字、淺灰分隔線
- 導覽列與 Footer 同首頁

### 指導教授介紹

改版 2B 起併入首頁（① 教授 Hero ＋ ② 完整介紹），沒有獨立頁面；舊網址 `/:lang/professor` 轉址到 `/:lang/`（保留 query 與 hash）。

### 專欄

- 路由 `/:lang/column`、`/:lang/column/:id`；標題「教授專欄」／「Perspectives」（和選單同一個介面文字 `nav.column`），小標籤 Essays，不顯示分頁列
- 列表頁標題帶的說明取自 settings `column_intro`（保留儲存格內的換行，最多 2 行，空白時不顯示）；單篇文章頁不顯示
- 列表：發布日期、標題、摘要，可依系列與標籤篩選；只顯示 `publish` 勾選的文章
- 單篇文章頁：麵包屑只有「教授專欄」；標題、作者（`author_ids`：空白代表教授；可以混著 `professor`、成員 id、直接輸入的姓名（可以帶英文：「中文｜英文」，顯示成「中文 英文」），逗號或頓號分隔，`shared/related.js` 的 `authorNames`，由 `content.js` 的 `getColumnAuthors` 提供）、日期、系列、內文（中英文版）、原文連結、同系列其他文章；分享列在標題帶右下角（見「共用版型」）
- 某語言沒有版本時顯示另一語言的版本
- 文章標題由頁面顯示，**Google 文件內不要再打一次標題**，否則會重複

### 研究成果

研究計畫與研究著作合併為一頁，路由 `/:lang/research`（`ResearchView.vue`）。

- 標題帶由上而下：小標籤 Research Outputs、標題「研究成果」／「Publications & Projects」（瀏覽器分頁標題同）、說明（settings `collab_intro`，保留儲存格內的換行，空白時不顯示）、教授的學術連結、分頁列；Email 與分享列在右下角（見「共用版型」），清單最下方不再放分享列
- 學術連結（`AcademicLinks.vue`）：一排文字連結 ORCID、Google Scholar、Scopus、下載 CV／Download CV，對應 professor 基本資料的 `orcid_url`、`scholar_url`、`scopus_url`、`cv_url`；新分頁開啟、`rel="noopener"`；只顯示有填的，都沒填就整行不顯示；中英文可以填不同網址（例如中英文 CV），某語言空白時用另一語言的。兩個分頁都看得到；首頁完整介紹的聯絡資訊下方也用同一個元件
- 兩個分頁：研究計畫（預設）、研究著作。目前分頁寫在網址 `?tab=pubs`；沒有 `tab` 或值不認得時顯示研究計畫
- 篩選都在 `ResearchView` 做，`components/research/` 的 `ProjectList.vue`、`PublicationList.vue` 只顯示傳進來的清單；篩選條件都寫在網址上，改條件一律用 `router.replace`（不增加上一頁紀錄）
- 切換分頁、切換語言時保留網址上的所有篩選參數；「清除篩選」清掉全部條件（領域、年份、類型、合作主題），停在同一個分頁
- 目前分頁由 `ResearchView` 傳給 `PageHeader` 的 `current-tab` 指定（Vue Router 判斷 active 時不看 query，交給它判斷兩個分頁會同時亮），並加上 `aria-current="page"`
- 研究計畫與研究著作是兩個分開的列表，不混在一起；計畫詳情頁不列相關論文

#### 版面

- 電腦版左欄篩選（`CollabFilter.vue`，220px，捲動時黏在導覽列下方）、右欄清單，兩個分頁共用；左欄沒有任何選項時整個不顯示，清單維持單欄寬度
- 右欄由上而下：研究領域介紹橫幅（`ResearchAreaBanner.vue`；手機也顯示，規則和電腦版相同，720px 以下排版較緊）、篩選列（`ResearchFilters.vue`：研究著作的年份與類型、「共 N 筆」）、「符合任一項／同時符合所有勾選」切換、清單
- **860px 以下**（只有這一頁用這個斷點）：左欄改為清單上方的按鈕「篩選（已選 N）」／「Filter (N selected)」（N 為研究領域＋合作主題的勾選數），預設收起、有 `aria-expanded`；展開後每組排兩欄，名稱過長時換行、不截斷；底部有「清除選擇」與「完成」，按「完成」收起並把焦點還給按鈕

#### 左欄篩選

分兩組，小標題做成小標籤樣式；沒有選項的組連小標題一起不顯示。每個選項：核取方塊＋名稱＋筆數。兩組都可複選。左欄**全部的勾選（研究領域＋合作主題）一起比對**，由清單上方的切換決定（`content.js` 的 `matchesSide`）；年份、類型另外同時生效：

- **符合任一項**（預設，聯集）：符合任一個勾選就列出。例如勾「醫療資訊管理」＋「醫療照護」，列出醫療資訊管理的所有成果，加上有醫療照護合作的所有成果
- **同時符合所有勾選**（交集）：每個勾選都要符合。同一例只列出醫療資訊管理裡、有醫療照護合作的成果——外領域學者勾自己的領域＋本室領域，看的就是這個
- 左欄合計勾 **2 個以上**（不論在哪一組）才出現切換；合計少於 2 個時網址的 `match` 自動移除
- 選項旁的筆數＝「勾了它會帶來幾筆」：符合任一項時是有這個選項的筆數（不受其他勾選影響）；同時符合時是有這個選項、又符合其他所有勾選的筆數

最下方有勾選時顯示「清除選擇」，研究領域與合作主題一起清掉（年份、類型不動）。

- **本室研究領域／Our Research Areas**（小標題淺藍底）：research 分頁的領域全部列出（依 `order`）
  - 網址 `?area=hci,healthcare`（依 research 順序；舊連結的單一 `?area=hci` 照樣有效）；不認得的 id 自動從網址移除。`area` 空白或對不到 research 的計畫與著作歸為「其他領域」（清單上仍顯示），但不能勾選，舊連結的 `?area=other` 也會被移除；research 的 id 不可取名 `other`
  - 筆數：見上方「選項旁的筆數」（目前分頁、套用年份與類型後計算）
  - 首頁完整介紹的研究專長、計畫詳情頁的研究領域，都連到 `?area=<id>`（只勾一個）
- **跨領域合作／Cross-field**（小標題細框，和合作主題標籤同樣式）：collab_fields 分頁，**只列出至少有一筆計畫或著作標記的主題**
  - 排序：依**全部計畫＋著作的總標記數**多到少（最常合作的在前），同數依 `order`（空白排最後），再依名稱。不用畫面上跟著篩選變動的筆數排序，勾選時清單才不會重新排列（`content.js` 的 `getCollabOptions`）
  - **只列前 8 個**（`ResearchView.vue` 的 `CROSS_LIMIT`）；超過 8 個時下方出現「依學群查看全部（N）」／「Browse all by discipline (N)」。排在 8 名以外但已勾選的主題，接在清單最後一律顯示（左邊一條淡色線），從分享連結進來的人才看得到自己勾了什麼
  - **依學群查看全部**：浮動白框（白底、上緣深藍粗線、一層淡陰影；電腦版浮在左欄右側、蓋在清單上，頂端對齊這一組，最寬 760px，太高時框內捲動）。學群（collab_fields `group`，大學學群）一欄一欄排，每欄約 150px、放不下往下一列接、同一學群不拆開；學群依組內總標記數多到少，`group` 空白或不認得的歸到最後的「其他」；組內依標記數。直接勾選，筆數同左欄。標題「跨領域合作・依學群」＋一句說明，右上「×」，下方「清除選擇」與「完成」
  - 浮動框不是 modal：打開時焦點移進框裡；Esc、點框外、「×」、「完成」關閉，關閉後焦點回到「依學群查看全部」；開關不寫進網址
  - 860px 以下：浮動框改成接在按鈕下方、佔滿篩選面板寬度，學群排兩欄
  - 學群的英文由介面文字對照（`locales` 的 `collab.clusters`），試算表只填中文
  - 筆數：見上方「選項旁的筆數」（目前分頁、套用年份與類型後計算）
  - 最後是「我的領域不在這裡／My field isn't listed」，settings `collab_open_text` 空白時不顯示。選取後清除其他所有勾選（研究領域、合作主題，以及年份、類型），上方的研究領域介紹橫幅與篩選列（年份、類型、筆數）都不顯示，清單位置改顯示 `collab_open_text`（用 `RichText.vue`，可以寫小標題與條列，見「多行說明文字」）與聯絡 Email；再勾任何研究領域或合作主題，就取消「我的領域不在這裡」、回到清單
  - 切換的文字為「符合任一項／Any selected」與「同時符合所有勾選／All selected」；同時符合為零筆時顯示「目前沒有同時符合這些條件的成果。改看符合任一項的 N 筆」，點了切回符合任一項；N 也是 0 時顯示一般的無資料訊息
  - 網址：`?fields=health,env`；同時符合加 `&match=all`（研究領域＋合作主題合計 2 個以上才有效），符合任一項不寫；「我的領域不在這裡」為 `?fields=none`。不認得的 id 自動從網址移除；`fields` 依選項順序排列
- 改條件一律用 `router.replace`（`ResearchView` 也負責把網址整理乾淨）
- 判斷寫在 `content.js`：研究領域 `areaKeys`、`parseAreaQuery`、`getAreaSummary`；合作主題 `collabKeys`、`getCollabOptions`、`parseCollabQuery`、`collabQuery`；兩組一起比對 `matchesSide`，不要在元件裡各寫一份

#### 研究領域介紹橫幅（`ResearchAreaBanner.vue`）

- 清單上方，淺藍灰底、左側輔助藍粗線；兩個分頁都有；**860px 以下也顯示**（在篩選按鈕下方、清單上方），顯示哪些領域的規則和電腦版相同
- 每一則：領域圖示（`ResearchIcon`）、名稱、一句介紹（research `desc`）、「N 項研究計畫 · N 篇研究著作」、近期成果（**跟著分頁**：研究計畫分頁列「近期研究計畫」，依開始年月新到舊、連到詳情頁；研究著作分頁列「近期研究著作」，依年份新到舊、有 doi／url 才連外；各最多 3 筆，沒有時顯示「這個領域還沒有標記的研究計畫／研究著作」；**每筆只顯示一行**，標題太長時截斷成「…」、滑鼠移上去看完整標題；不滿 3 筆也保留 3 行的高度，兩個分頁的橫幅一樣高）。不放「只看這個領域」連結（要篩選請勾左欄），橫幅高度只到近期成果為止
- 顯示哪些領域跟著左欄「本室研究領域」：**沒勾：全部領域輪播；勾一個：固定在那個領域；勾多個：只在勾選的領域之間輪播**
- 輪播每 6 秒換一則；上方顯示「研究領域」／「已選領域」／「已選 N 個領域」與「第幾則 / 共幾則」，下方有圓點（可點選切換）、進度線、「暫停／播放」按鈕
- 滑鼠移上去時暫停：**只在 `(hover: hover)` 的裝置、而且是滑鼠**（`pointerenter` 的 `pointerType`）才算；手機點一下也會觸發 `mouseenter` 卻沒有 `mouseleave`，用 `mouseenter` 會讓輪播一直停住
- 鍵盤焦點在橫幅裡時暫停：只算 `:focus-visible` 的焦點。手指或滑鼠點圓點時按鈕雖然拿到焦點，但不會停住輪播：點圓點只切換並重新計時，之後繼續輪播
- 按「暫停」後一直停住，直到再按「播放」（暫停中點圓點也只切換、不恢復輪播）
- 開啟「減少動態效果」時不自動輪播、不顯示進度線與暫停鈕，用圓點手動切換
- 720px 以下排版收緊、內容不刪：圖示（28px）和領域名稱排在同一行（`.slide-body` 設成 `display: contents`，電腦版的 HTML 結構不變），介紹、筆數、近期成果在下方用整個寬度；英文名稱太長時換行、不截斷；上下留白縮小。375px 實測橫幅高約 310px（中文）／357px（英文）
- 各則疊在同一格，高度取最高的那則，切換時版面不跳動；沒顯示的那幾則對螢幕閱讀器隱藏、鍵盤 Tab 不會停在上面

#### 合作主題標籤（`CollabTags.vue`）

- 每筆計畫與著作最下方顯示它的合作主題，沒有就不顯示；依 `order` 排序
- 透明底、`--color-rule` 框線、`--color-navy` 字（和左欄「跨領域合作」小標題同樣式）

#### `/collaborate` 短網址

- **`/collaborate` 已印成 QR code，不可移除或改名**；建置時另外產生 `collaborate.html`（noindex），讓 GitHub Pages 對這個網址回 200
- 改版後分享列一律分享目前的網址（見「共用版型」），新分享出去的連結不再用 `/collaborate`；它只保留給已經印出去的 QR code 與舊連結，照樣依瀏覽器語言轉到研究成果頁、保留 query 與 hash

#### QR code（`QrDialog.vue`）

- 對話框只寫一份：`ShareBar.vue` 的「QR code」按鈕呼叫 `QrDialog.vue` 的 `open(按鈕元素)`；需要 QR code 的地方都用它，不要各寫一份

- `qrcode-generator` 按下按鈕才動態 import；以原生 `<dialog>` 顯示 SVG、網址與關閉按鈕
- 深色模式也維持白底黑碼並留白邊（`--color-qr-bg`）
- 可用 Esc 關閉，關閉後焦點回到 QR code 按鈕
- 套件載入失敗時，仍顯示網址並說明無法產生 QR code

#### 研究計畫分頁（預設）

- 分「執行中」與「已結案」兩組（依 `status`）
- 每個計畫：名稱、執行期間、主持人、補助單位、計畫編號（有填才顯示）、摘要、合作主題標籤
- 詳情頁（`/:lang/research/projects/:id`）：另顯示詳細介紹、研究成果、參與成員（連到研究團隊；校友的身分同研究團隊頁「115 級校友」／「Alumni, Class of 2026」，用 `content.js` 的 `classYear` 換算）。研究著作與研究計畫完全分開，詳情頁不列相關論文；麵包屑與返回連結回到研究成果頁，研究領域連結到 `/:lang/research?area=…`
- 結束年月 `end` 空白時顯示「迄今」
- **不使用計畫圖片**

#### 研究著作分頁

- 依年份分組，可依研究領域、年份與類型篩選
- 每筆：標題、作者、期刊或會議與卷期頁、類型標籤、作者角色、收錄等級、合作主題標籤
- 「閱讀論文」按鈕：有 `doi` 時連到 `https://doi.org/<doi>`，否則用 `url`，都沒有就不顯示
- **代表著作／Selected Publications**（`FeaturedPublications.vue`）：年份清單上方，列出 publications 勾選 `featured` 的著作（年份新到舊，`content.js` 的 `getFeaturedPublications`）
  - 每筆只有標題、期刊名、年份、「閱讀論文」；上方深藍粗線、細線分隔，不用卡片
  - **只在沒有任何篩選時顯示**（研究領域、合作主題、年份、類型、我的領域不在這裡都沒選）；這些著作在下方的年份清單仍照常列出
  - 一篇都沒勾時整區不顯示
- 論文標題、作者、期刊名保留原文，不翻譯

**專欄與研究著作是兩個分開的列表與頁面，不可混在一起。**

### 專題研究

大學部專題的介紹、獲獎與歷屆題目，路由 `/:lang/undergrad`（`UndergradView.vue`）。

- 標題帶：小標籤 Undergraduate、標題「大學部專題研究」／「Undergraduate Research」（瀏覽器分頁標題同）；說明取自 settings `undergrad_intro`，保留儲存格內的換行，空白時不顯示
- 區塊順序：專題獲獎 → 加入專題 → 歷屆專題
- **加入專題**（section id 為 `join`）：標題「加入專題」／「Join a Project」（介面文字 `undergrad.join`，樣式同本頁其他區塊標題）；內容**全部來自 settings `undergrad_text`**，程式裡不寫任何內容、不放預設或示範文字；用共用元件 `RichText.vue` 顯示（格式見「全站功能：多行說明文字」）
  - 目前語言空白時顯示另一語言；兩個都空白或只有空白字元時，整個區塊（含標題）不顯示（`content.js` 的 `getSettingText`）
  - 區塊內不放 Email（標題帶右下角已經有）；不用圖示
  - 外觀：為了和上下兩個白底清單（獲獎、歷屆專題）區隔，整個區塊包成面板：淺藍灰底（`--color-bg-soft`）、上緣 3px 深藍粗線（`--color-navy`）、下方兩角小圓角，只在內容寬度內、不做滿版；內距 36px 40px（720px 以下 28px 20px）。`RichText` 本身不帶底色，面板樣式寫在 `UndergradView.vue`
- **專題獲獎**（Awards）：news 中 `category = Award` 且 `award_to = undergrad` 的消息，日期新到舊，**先只列最新 5 則**，超過時清單下方右側有「顯示全部 N 則」／「Show all N」（文字連結樣式，`aria-expanded`），按了在原地展開、再按「只顯示最新 5 則」收回（維護者決定，不另加勾選欄）；後台「獲獎的人」選專題生時提示這條規則；樣式與消息與獲獎頁相同（共用元件 `NewsRow`：日期、分類標籤、標題，有 `link` 才可點，有摘要時顯示）；沒有資料時整區不顯示
- **歷屆專題**（Past Projects）：undergrad_projects 依 `year` 由新到舊分組，同年依 `order`（空白排最後）；每題一列：題目（`--font-display`）、一句介紹 `desc`（有才顯示）、成員姓名 `members`（有才顯示）、影片連結（有才顯示），細線分隔、不用圖片；沒有資料時顯示「尚無專題資料」／「No projects yet」
  - **獲獎標籤**：有獲獎消息（news `category = Award` 且 `related_id` 為這個專題的 id）時，題目後面同一行加標籤，樣式與文字同消息頁的分類標籤（`.tag .tag-award`、`categories.Award`）。只看獲獎消息，不另外勾選（`content.js` 的 `isAwardedItem`）；舊 JSON 沒有 `related_id` 時都不顯示
  - **影片**：`video_url` 是 https 的 YouTube 網址（`youtu.be`、`youtube.com`、`www.youtube.com`、`m.youtube.com`）時，成員姓名下方顯示「觀看影片 ↗」／「Watch video ↗」（`undergrad.video`），新分頁開啟、`rel="noopener"`；**不內嵌播放器**；其他網址不顯示
- 篩選與排序寫在 `src/utils/content.js` 的 `getUndergradAwards`／`getUndergradProjectGroups`
- `members` 可以填**成員 id 或姓名，兩種可以混用**（舊資料只有姓名，不用改），半形逗號、全形逗號、頓號都可以分隔（填中文姓名時打頓號最自然；只有這一欄這麼寬鬆，拆法寫在 `shared/related.js` 的 `splitNames`，不改共用的 `splitList`）
  - 成員 id 依語言換成姓名：中文頁顯示 `name_zh`，英文頁顯示 `name_en`（空白時用 `name_zh`）；純姓名照原樣、不隨語言切換
  - 找不到或未公開（沒勾 `show`）的成員 id 整個略過，**畫面上不能出現 id**，也不會多出空的頓號（`shared/related.js` 的 `memberNames`，由 `content.js` 的 `getUndergradMembers` 傳入公開的成員）
  - 中文頁以頓號、英文頁以逗號接起來顯示，不連回成員頁

### 研究團隊：成員

- 標題帶的說明取自 settings `people_intro`（保留儲存格內的換行，最多 2 行，空白時不顯示）；成員與學位論文兩頁共用同一段，兩頁的標題帶才一致
- 標題帶和學位論文頁相同（小標籤、標題、子選單，右下角分享列與 Email），不另外放連結；「想加入實驗室？」在現任成員與歷屆畢業生之間（首頁研究團隊的「Join us」那一格連到 `#join`）
- **現任成員**：依學籍身分分組（博士生、碩士生、交換生、專題生），每人顯示照片、中英文姓名、學籍身分
- **歷屆畢業生**：只列 `degree` 為 `phd` 或 `ms` 的校友；依 `class_of` 由新到舊分組，身分顯示為「115 級校友」／「Alumni, Class of 2026」；**每屆一列**，每位校友一張直式小卡片：圓形頭像、中英文姓名、學位（**不顯示論文題目**，題目統一放在學位論文頁）；一屆人數放不下時可左右拖拉（共用元件 `ScrollRow`）
- 每屆標題右側有「學位論文 →」文字連結（輔助藍，同 View All），連到 `/:lang/people/theses#class-{class_of}`；只有該屆至少有一篇學位論文（條件見下一節）時才顯示
- **想加入實驗室？**：現任成員與歷屆畢業生之間，見「全站功能」

### 研究團隊：學位論文

- 資料沿用 members，不另設欄位。只列 `status = alumni`、`degree` 為 `phd` 或 `ms`、且 `thesis_title_zh` 或 `thesis_title_en` 至少一個有值的成員
- 篩選與分組規則寫在 `src/utils/content.js` 的 `hasThesis`／`getThesisGroups`，成員頁（決定要不要顯示連結）與論文頁共用，不要各寫一份
- 依 `class_of` 由新到舊分組，分組標題同成員頁（「115 級校友」／「Alumni, Class of 2026」），標題元素 id 為 `class-{class_of}`（例如 `class-115`）
- 同一屆內：博士在前、碩士在後；同學位依 `name_en`（沒有就用 `name_zh`）排序
- 每篇論文一列（純文字橫向資訊列，列與列之間細分隔線，不用圖片，風格同消息與獲獎）：
  - 學位標籤（博士／碩士、Ph.D.／M.S.）；論文獲獎（news `category = Award` 且 `related_id` 為這位成員的 id）時，旁邊加獲獎標籤（同消息頁的 `.tag .tag-award`，放不下時排到下一行）
  - 論文題目：中英文都有就兩行都顯示（中文在上），保留原文、不隨語言切換；只有一種就只顯示那一種
  - 作者：中文姓名＋英文姓名（純文字，不連回成員頁）
  - 論文連結在右側：`thesis_url` 可以放多個網址（換行分隔），每個完整網址各一個連結（新分頁開啟），上下排列；臺灣博碩士論文（主機 `ndltd.ncl.edu.tw`，或 `hdl.handle.net/11296/` 開頭）顯示「臺灣博碩士論文 ↗」，其他網站顯示網域（例如「ir.lib.ncu.edu.tw ↗」）；不是 `http://`／`https://` 開頭的那一行略過（`shared/related.js` 的 `thesisLinks`）
  - 720px 以下改為上下堆疊
- 篩選列上方一行統計，例如「已畢業博士 2 位、碩士 18 位」，依上述條件自動計算
- 篩選：學位（全部／博士／碩士）與級別；網址帶著 hash（例如 `#class-115`）進入時，篩選一律回到「全部」並捲到該分組（`router/index.js` 的 `beforeEnter`）
- 沒有任何論文時，顯示「目前尚無學位論文」

### 消息與獲獎

完整消息，依日期新到舊排列，可依分類與年份篩選，有摘要時顯示。不使用圖片。

- 相關連結 `link` 可以放多個（一行一個，`shared/related.js` 的 `newsLinks`）：標題連到第一個（新分頁），第二個以後列在摘要下方，YouTube 顯示「觀看影片 ↗」、其他顯示網域；首頁精選獎項只連第一個。舊資料只有一個網址，照樣能用

- 中文選單、頁面標題、分頁標題都是「消息與獲獎」；英文選單用 News，頁面標題與瀏覽器分頁標題用 News & Awards

### 搜尋

導覽列保留搜尋圖示，目前只有外觀。之後可用前端搜尋（例如 MiniSearch）搜尋論文、專欄、消息、成員、計畫，不需要後端。

### 尚未實作（之後可加）

- 招生資訊頁（admissions）、實驗室生活相簿（gallery）
- 搜尋功能
- members 選填欄位 `thesis_keywords`（之後學位論文語意搜尋用，尚未決定是否加入）

## 全站功能

### 加入實驗室（Join us）

- 研究團隊頁在「現任成員」與「歷屆畢業生」之間設「想加入實驗室？」區塊，元素 id 為 `join`
- 外觀和專題研究頁「加入專題」相同：淺藍灰底（`--color-bg-soft`）、上緣 3px 深藍粗線、下方兩角小圓角、只在內容寬度內；靠左，標題同本頁區塊標題，說明最寬約 40em，Email 在說明下方
- 面板右側放水豚剪影（`CapybaraTyping.vue`）：水豚背影坐在筆電前打字，頭和身體的輪廓取自預設頭像 `src/assets/default-avatar.svg`（同一隻水豚），兩隻前腳另外畫（一筆畫的平滑輪廓，手肘一小撮毛、腳掌三個趾頭），從肩膀伸到身體外側、落在鍵盤的按鍵上；inline SVG、`aria-hidden`，顏色全用 CSS 變數（剪影 `--color-navy`、筆電 `--color-bg`＋深藍細框、按鍵 `--color-rule`、程式碼 `--color-blue`、橘子 `--color-orange`）。絕對定位貼齊面板右、下緣，螢幕滿版到面板右緣、超出的部分裁掉；寬 `clamp(200px, 26%, 300px)`，文字欄讓出這個寬度；720px 以下不顯示
  - **平常就一直在動**（不必 hover）：鬍鬚像被微風吹過一樣彎曲擺動（用 SVG `<animate>` 在「直的、往一邊彎、往另一邊彎」三個形狀間變換：每個點依離根部的距離繞根部轉不同角度，根部 0、尖端 ±7 度，整根連續彎曲、沒有接縫；四組週期不同。`<animate>` 不受 CSS media query 控制，減少動態效果時由程式 `pauseAnimations()` 停在鬍鬚是直的那一刻）；耳朵大部分時間不動，每 2～4 秒像動物一樣快速抖一下（約 0.45 秒，右耳每 2.6 秒、左耳每 3.7 秒，週期錯開不會同時抖）。鬍鬚與耳朵是從頭像輪廓拆出來的獨立形狀，和身體一起包在 `.capybara-figure` 裡，打字時的呼吸起伏套在整組上
  - **每次進到畫面**都揮一次手，暗示使用者牠會動（捲進畫面六成可見時，`IntersectionObserver`；離開再捲回來會再揮；從別的分頁或視窗切回來、牠正在畫面上時也揮）：右前肢以手肘為支點稍微抬起、輕輕擺兩下再放回鍵盤（只旋轉、不位移，和身體的連接點不動）；開啟「減少動態效果」時不揮
  - 互動**只有水豚剪影本身**：滑鼠移到水豚（頭、身體、前腳）上，兩隻前腳照各自的時間表敲鍵盤（一輪 2.6 秒、節奏不規則、會換鍵、中間停下來想一下；手掌落下時，底下那顆按鍵同時亮成 `--color-blue-soft`＋`--color-blue` 框、往下壓一點；時間表寫在元件的 @keyframes 註解，手掌與按鍵要一起改）、肩膀隨呼吸微微起伏、螢幕那行字跟著敲鍵逐字長出來並出現游標，依序掉下三顆橘子（一顆落在頭上、兩顆各落在鍵盤兩側的一顆鍵上；照重力加速落下、著地稍微壓扁、彈兩下；每次著地底下那顆鍵都亮起、往下壓，最後被橘子壓住），接著螢幕出現像 VS Code 的錯誤提示（某一行淡紅底、紅色波浪底線、行尾一小段紅色訊息，`--color-error-soft`／`--color-error`；不放 × 圖示），出現後一直留著到滑鼠移開，移開就消失；面板本身完全不動、hover 面板不觸發。動畫只用 transform／opacity，開啟「減少動態效果」時不播動畫，只直接顯示打好的那行、橘子、被壓住的鍵與錯誤提示
- 文字取自 settings `join_text`（中英文），下方顯示聯絡 Email（settings `email`）
- 首頁「Join us? View Our Team!」連到 `/:lang/people#join`，進頁後自動捲到該區塊
- `join_text` 空白時不顯示這個區塊

### 多行說明文字（RichText）

試算表的長說明用 `src/utils/richText.js` 的 `parseRichText` 逐行轉成結構，再由共用元件 `RichText.vue` 顯示。**目前用在專題研究頁的「加入專題」**（settings `undergrad_text`）**與研究成果頁「我的領域不在這裡」的說明**（settings `collab_open_text`，維護者同意）；其他說明欄位仍用 `white-space: pre-line`，要改用 RichText 先問維護者。後台這兩格是 `input: 'rich'`（有「小標題」「列點」按鈕）

- 格式（看每一行的行首）：`# ` 小標題，開始新的小節；`- ` 條列項目，連續的合成同一個清單；其他非空白行為段落；空白行略過。全形「＃」「－」後面有空白（半形或全形）也接受
- 第一個小標題之前的段落與條列是引言
- 不符合格式的寫法（例如 `#標題` 沒空白）一律當段落，不報錯、不漏字
- **不用 v-html、不用 Markdown 套件**：文字一律以純文字顯示，內容裡的 `<b>`、`<script>` 原樣顯示為文字
- 版面：引言、沒有小標題時的段落與條列最寬約 40em；有小標題時小節並排，961px 以上最多三欄、721～960px 兩欄、720px 以下單欄，欄數不超過小節數（只有一個小節時最寬 40em）；加 `stacked` 時小節不並排、一律往下排成一欄，不加細線、間距同段落，讀起來是同一篇文章、小標題只是粗體（研究成果頁「我的領域不在這裡」）；每個小節上緣一條細線（`--color-rule`），小標題 `--font-sans`、字重 600；不用卡片、圖示、底色
- 用法：`<RichText :text="..." :heading-level="3" />`；整個區塊要不要顯示由頁面以 `isRichTextEmpty(parseRichText(text))` 判斷
- 同步只去掉整格前後的空白，儲存格內的換行與行首的 `- `、`# ` 都會保留。儲存格第一個字是 `-` 時試算表可能當成公式，README 請填寫者在前面加 `'`

### 子選單與麵包屑

- 研究團隊的兩個子頁面（成員、學位論文）：淺藍標題帶底部顯示分頁切換，目前頁面以底線標示（依網址自動判斷）
- 研究成果頁的兩個分頁（研究計畫、研究著作）：同樣的分頁切換外觀，但只差在 `?tab=`，目前分頁由頁面指定（見「研究成果」）
- 分頁切換的目前頁面都要有 `aria-current="page"`，讓螢幕閱讀器知道
- 第二層頁面在標題上方顯示麵包屑：計畫詳情顯示「研究成果」、專欄文章顯示「教授專欄」
- 有分頁切換的頁面不顯示麵包屑；同一組子頁面的標題帶高度一致
- 第一層頁面（研究成果、專欄、專題研究、消息與獲獎）不顯示麵包屑；專欄頁不顯示分頁列

### 深淺色模式

- 導覽列的開關燈按鈕切換，在 `<html>` 加上 `data-theme="dark"`；深色變數寫在 `tokens.css` 的 `:root[data-theme="dark"]`
- 記錄在 localStorage；沒有記錄時跟隨系統設定；讀寫失敗時維持淺色
- 新增顏色時，淺色與深色兩組變數都要定義，元件內不要寫死色碼

### 分頁標題與分享預覽

- 每頁瀏覽器分頁標題：「頁面名稱｜實驗室簡稱」；首頁只顯示實驗室全名；依目前語言切換
  - 專欄文章與計畫詳情頁的頁面名稱是文章標題／計畫名稱（例如「遇見「卡皮巴拉」｜HWC Lab」），依語言（該語言空白時用另一語言）；找不到該筆資料時用「教授專欄」「研究計畫」。規則寫在 `router/index.js` 的 `meta.itemTitle` 與 `static-pages.js` 的 `pageTitle`，兩邊要一致
- 切換語言時同步更新 `<html lang>`（`zh-Hant`／`en`）
- 網站是單頁應用，社群平台與部分搜尋引擎不執行 JavaScript，所以建置時由 **`scripts/static-pages.js`** 替每個正式網址產生一份 `dist/<語言>/<路徑>/index.html`（內容同 `index.html`，只換 `<head>`；畫面仍由 Vue 顯示），GitHub Pages 就會回 200 而不是 404
  - 網址清單：zh 與 en 的首頁、research、column、undergrad、people、people/theses、news，以及每個研究計畫詳情頁、每篇已上架的專欄（id 讀 `src/data`）。**新增頁面（路由）時要一起加進 `static-pages.js` 的清單**
  - 每頁的 `<head>`：該語言的 `<html lang>` 與 `<title>`（同上面的分頁標題規則）；`meta description`（首頁用 professor `tagline`，沒有時用簡介第一段；計畫與專欄用摘要；其他頁用 `locales` 的 `meta.*`；去掉換行，所有值都做 HTML 跳脫）；canonical；zh／en 互相對應的 hreflang（`x-default` 指向 zh）；og:title、og:description、og:url、og:type（專欄文章為 article，其他 website）、og:site_name、og:locale。`public/og-image.png` 存在時才加 og:image（完整網址；404.html、collaborate.html 也由 `static-pages.js` 補上）
  - canonical、og:url、sitemap 都用完整網址並以 `/` 結尾（`https://hsuwc-lab.github.io/hsuwc_lab_web/zh/news/`），和 GitHub Pages 實際提供的網址一致；網域寫在 `static-pages.js` 的 `SITE_URL`
  - 另外產生 `dist/sitemap.xml`（以上網址＋中英文對應）。**不產生 robots.txt**：專案網站在子路徑，搜尋引擎只讀網域根目錄的 robots.txt
  - 根目錄 `/`（依語言轉址的入口）換成以中文首頁為準的描述與 og，不加 canonical；`404.html`、`collaborate.html`、`intro.html` 從原本的 `index.html` 複製（通用的描述與 og），`collaborate.html`、`intro.html` 加 `noindex`、不列入 sitemap
- 原始的 `index.html` 有一組通用的 description 與 og（404.html、collaborate.html、intro.html 用），以及網站圖示：`favicon.svg`（新瀏覽器）、`favicon-48.png`（不支援 SVG 圖示的瀏覽器）、`apple-touch-icon.png`（iPhone 加入主畫面）

### 實驗室位置

- Footer 與首頁完整介紹的聯絡資訊都顯示地址（settings `address`）
- 有 `map_url` 時，地址旁邊放地圖圖示，按下以新分頁開啟 Google 地圖，**不內嵌地圖**（Footer、首頁完整介紹都一樣）

### Email 與地圖（全站一致）

- **顯示 Email 的地方，Email 旁邊一律放複製圖示**（共用元件 `CopyButton.vue`）：按下複製到剪貼簿，圖示換成打勾 2 秒；Email 文字本身不是連結，點一下可全選。用在 Footer、首頁完整介紹的聯絡資訊、內頁標題帶右下角（見「共用版型」）、研究成果頁「我的領域不在這裡」的說明、研究團隊頁「想加入實驗室？」
- **出現地址的地方，有 `map_url` 時旁邊一律放地圖圖示**（共用元件 `MapButton.vue`，細線定位圖示，`aria-label`／`title` 為「在 Google 地圖開啟」），不放文字連結
- 兩個圖示同樣大小（18px 圖示、6px 內距）、預設輔助藍；深色底（Footer）用 CSS 變數 `--icon-btn-color`、`--icon-btn-hover` 改成淺色
- 新增顯示 Email 或地址的地方，也要用這兩個元件

## 後台（/admin）

網址 `https://hsuwc-lab.github.io/hsuwc_lab_web/admin/`（結尾要有 `/`）。架構書 `docs/admin/admin-design.md`，畫面參考 `docs/admin/admin-preview.html`，實作計畫 `docs/admin/admin-plan*.md`。前台不放連結，`admin/index.html`、`admin/preview.html` 都有 `noindex`，不列入 sitemap。

目前（階段 9）能做的：登入登出；中間顯示即時的前台畫面；修改首頁（姓名、職稱與標語、教授照片、簡介、學歷、經歷、開設課程、學術服務、Office Hours、聯絡資訊、學術連結、成就數字、訪客導覽）、研究領域、各頁標題下方的說明、「我的領域不在這裡」、加入專題、想加入實驗室、網站名稱與頁尾；新增、修改、刪除消息、成員（含照片、論文得獎）、研究計畫、研究著作（含跨領域合作）、歷屆專題（含成員、獲獎消息）、教授專欄（含建立 Google 文件）；一次新增多筆（專欄除外）；著作用 DOI 帶入；整理跨領域合作與專欄的系列、標籤（改名稱、合併）；草稿；兩人同時改的提醒；等待上線頁（列出已存檔、還沒同步上網站的內容，可以還原）。

可以改的內容都列在 `admin/src/forms.js` 的 `FORMS`，一個表單對應右側打開的一個編輯面板，分三種：

- **欄位表單**（`kind: 'fields'`）：一個表單可以有好幾格，可以跨 settings 與 professor 基本資料（同一份試算表，一次寫入，`store.js` 的 `saveRecords`）
- **清單表單**（`kind: 'list'`）：教授完整介紹的一個區塊（簡介、學歷、經歷…）、研究領域。可以新增、刪除、排序（用按鈕，不做拖曳），**整份一次存**（`saveList`、`lib/list.js`）：professor 的區塊每一列 `order` 常常都是 1，沒辦法逐列配對，所以把打開時的整份清單和試算表現在的整份比對，一樣才寫入；存檔時 `order` 重新編成 1、2、3…。新的研究領域存檔時才由英文名稱產生 id，已有的 id 不變；還有計畫或著作使用的研究領域不能刪
- **照片表單**（`kind: 'photo'`）：教授照片
- **一筆一筆的資料**（`admin/src/records.js` 的 `RECORDS`：消息、成員、研究計畫、研究著作、歷屆專題、教授專欄）：一筆一個表單，用 `id` 對應試算表的一列；欄位、必填、出現條件（`showIf`）、隱藏時清空（`clearWhenHidden`）、預設值都寫在 `records.js`，轉換在 `lib/convert.js`，流程在 `useRecordForm.js`，畫面是 `RecordPanel.vue`、「全部消息」這類清單是 `RecordList.vue`
  - 左邊選單點大標換到那一頁（中間畫面跟著換），已經在那一頁時再點一下收合或展開底下的項目；目前頁面的項目分「編輯」（表單、「全部…」）與「新增」（「＋ 新增…」）兩組；「＋ 新增多筆…」縮排在「＋ 新增…」下面，只在打開「＋ 新增…」或新增多筆、或新增多筆有還沒存的內容時出現；中間畫面點到那一筆就打開它的表單（新增時中間畫面立刻出現這一筆）
  - **id 由後台產生**（`lib/ids.js`，格式見「id 格式」），使用者看不到也改不了；新增的草稿連同產生的 id 一起存，斷線後再存一次用同一個 id，不會變成兩筆
  - 存檔是「一組操作」（`store.js` 的 `saveOps`、`lib/ops.js`：新增、修改、刪除），同一份試算表合成一次 `batchUpdate`；新增寫在第一個空白列（只有未勾核取方塊的列也算），布林欄一律寫 true／false、其他空白格不寫；新增的 id 已被別人用掉時換下一個再存，最多三次
  - **刪除**：先確認；還被引用（成員被計畫、專題、專欄、獲獎消息引用，專題被獲獎消息引用，`lib/refs.js`）時擋下並列出是哪幾筆，消息、計畫、專題可以直接點開
  - **成員**：已存檔的不能改身分（id 含身分）；入學年畫面填民國、存西元，畢業年兩邊都是民國；照片裁成正方形（圓形預覽），用 `<成員 id>-日期-時間.jpg` 上傳到成員照片資料夾；論文得獎存檔時和成員一起新增成獲獎消息（標題「姓名獲獎項」、`related_id` 是成員 id），之後要改就改那則消息；沒公開的成員在中間畫面照樣出現、變淡並標「未公開」（`previewData.js` 的 `offTargets`，前台元件不改判斷）
  - **教授專欄**（`columns`，教授維護試算表）：內文留在 Google 文件。文件欄（`fields/DocField.vue`）可以「建立 Google 文件」或貼上已經有的連結：用現有的 `drive.file` 權限在「專欄」資料夾（`scripts/sync/config.js` 的 `FOLDERS.columnDocs`；本機與其他網址一律用「後台測試」資料夾，`config.js` 的 `TEST_DOC_FOLDER`）建立空白文件（`google/drive.js` 的 `createDoc`），檔名是標題（英文加「（English）」）。建立前先用表單產生、存在草稿裡的 key（寫在文件的 `appProperties`）找有沒有已經建好的，斷線後再按不會多一份；按下時先開新分頁（避免被擋），建好後換成文件網址、清掉 `opener`；建立途中鎖住按鈕與儲存，途中換了表單時晚到的結果不填。文件連結和試算表現在的內容不同（剛建立、貼上或換掉，還沒存）時，文件欄一直顯示「這份文件的連結還沒儲存，請記得按「儲存」」，另一個語言的也在這個分頁寫明「中文／英文文件的連結還沒儲存…」，存好後消失、不自動存檔（`lib/doc.js` 的 `unsavedDocNotes`）。「換一份」清掉連結並換新的 key（中英文各自；建立失敗重試沿用同一個 key），存好後 key 也清掉，再建立一定是新的一份。存檔時不檢查文件讀不讀得到（`drive.file` 看不到別處建立的文件），改成每日更新後提醒：讀不到的文章在「全部專欄」標「讀不到文件」、文件欄寫「上次更新時讀不到這份文件…」（已換連結時改寫「已換成新的連結，更新後才知道讀不讀得到」）、等待上線頁最上方列出（`columnDocErrors.js` 讀 `meta.json`）。後台不刪除、不改寫任何 Google 文件：刪除文章時列出這篇的中英文文件、放棄變更時列出這張表單建立過的每一份文件（含「換一份」之前的；貼上的舊文件不列；`createdDocs` 存進草稿）、存好時列出這張表單建立但沒有存進去的、建立途中放棄或換到別篇時於建好後列出，每份附「前往刪除」，請使用者自己到文件裡移至垃圾桶，按過的那一份反灰並標「已前往」（`DocsLeftDialog.vue`）。勾「公開這篇文章」時中英文文件至少要一份；連結要是 Google 文件；內文不列入「尚未填寫英文內容」。id 是 `c-年月日-時分`（新增的時間，撞到加 `-2`）。作者（`fields/AuthorsField.vue`）預設帶入教授，可以增加或刪除，直接輸入中文名字（必填）與英文名字（選填）、不必是研究室成員，存成「中文｜英文」（`lib/names.js` 的 `addAuthor`；名字不能有逗號、頓號或「｜」）；只有教授時試算表存空白（和舊資料、Google 表單相同），至少要有一位作者。系列（`SeriesField.vue`）與標籤（`TagsField.vue`）在表單上只有一個格子（標籤另外列出已加入的）：點進去時下方浮出清單（不把表單撐高；開關邏輯共用 `components/usePopover.js`：只有點到這一格外面、或焦點移到外面才關，不看 focusout 的 relatedTarget——被點的按鈕會從畫面移除、Safari 點按鈕不給焦點；Esc 只關清單、不關表單面板），第一個是「＋ 新增系列／標籤」，下面依使用次數多到少列出全部、可以捲動（`lib/series.js` 的 `seriesOptions`、`tagOptions`，含草稿）；打字搜尋，點一下帶入（系列同時帶入中英文，同一個中文名稱用最新一篇的英文）；沒有相符的或還沒打字時按「＋ 新增」，在清單裡直接填（系列與標籤都要填中英文，英文必填，維護者決定）。搜尋系列的字不寫進表單；標籤格子裡打了還沒加入的字存檔時擋下。標籤不分大小寫視為同一個、沿用原本的寫法（`lib/names.js` 的 `addTags`）。標籤有中英文（新增時填），寫進 `tags` 與 `tags_en`、依位置配對（`shared/related.js` 的 `tagPairs`），所以標籤名稱不能有逗號（中文也不能有頓號），新增時與存檔前都會擋下（`lib/names.js` 的 `tagNameError`）。前台英文頁的標籤與系列名稱，同一個名稱一律用最新一篇有填的英文（較舊的文章沒填也一樣，`shared/related.js` 的 `columnNames`，由 `content.js` 的 `getColumnTags`、`getColumnSeries` 提供給列表、篩選選單、文章頁），沒有英文時顯示中文；篩選與網址一律用中文名稱。草稿在中間畫面變淡並標「草稿」；作者全是未公開的成員時，中間畫面和正式網站一樣認不出作者（不會變成教授）；還沒同步過的內文，中間畫面顯示「內文更新後才會出現在這裡」（只在中間畫面）。等待上線不列草稿，也不列只改了文件連結的；刪除的文章還原成草稿並提醒重新貼上文件連結，從公開改成草稿的還原後直接恢復公開（`lib/pending.js` 的 `recordStep`）。**不提供新增多筆**（`noBatch`）
  - **刪除專題**：還連著獲獎消息時照樣擋下，但改成彈出清單（`CascadeDialog.vue`，預設全部勾選，「是否一併刪除？若未勾選則無法移除此專題內容」）：全部勾著才能按刪除，消息和專題在同一次寫入一起刪除（`useRecordForm` 的 `removeWith`），刪掉的消息草稿一起清掉。確認前其中一則消息被別人改過時，清單換成最新內容、說明是哪一則（不動專題表單），再確認一次就能刪
  - **從專題新增獲獎消息**（`lib/names.js` 的 `awardPreset`）：分類、獲獎的人、得獎的專題、影片連結直接帶入；標題（「成員獲」）與摘要（範例句型套上題目）只是**灰字範例**，按 Tab 才帶入（`TextField` 的 `example`，不算自動帶入、不算改過）；專題有英文題目時也有英文範例（成員用英文姓名，空白時用中文）；未公開、找不到的成員不寫進去。一般新增獲獎消息時，標題與摘要也有灰字範例（`records.js` 的 `example`）
  - **歷屆專題**：年份是西元、必填；`order` 不在表單（修改時不動，新增時空白）；影片只收 https 的 YouTube。成員欄（`fields/NamesField.vue`、`lib/names.js`）**只能從名單選**（存成員 id，維護者決定），搜尋框打了名單上沒有的名字時提示「請先新增這位成員」並附「＋ 新增成員」（身分預選專題生、帶入姓名）；舊資料直接打的姓名，打開時名單上剛好一位同名、而且已公開就換成他（`linkNames`，算有變更、存檔後生效；換完同一位不重複，留第一次的位置；存好或放棄後說明消失），同名裡有未公開的、不只一位、找不到的保留並標「直接輸入（舊資料）」。新增多筆的卡片不提供「＋ 新增成員」，改提示先到研究團隊新增、搜尋框的字要清掉才能存。表單的值是 `{ list, pending }`，搜尋框的字（`pending`）算有變更、擋存檔、不寫進試算表；**只有改了成員才寫 `members` 那一格**，舊資料用頓號分隔的姓名不會被改寫。未公開、找不到的成員留在清單並說明，不自動拿掉；中間畫面的專題與計畫不顯示未公開成員的姓名（`previewData.js` 從該筆拿掉）。表單列出連到這個專題的獲獎消息，可以「＋ 新增這個專題的獲獎消息」（新增專題時改成核取方塊「這個專題有獲獎」，勾了存好後接著打開獲獎消息，沒勾就不跳轉；存檔是為了離開（離開前詢問的「儲存」）時照使用者要去的地方走，只提示「專題已存好，記得回到這個專題新增獲獎消息」）（`open(tab, id, preset)` 先填好分類、獲獎的人、得獎的專題；已經有沒存的新消息草稿時打開那份、不蓋掉）。新增多筆時複製上一筆只帶年份與「顯示在網站上」（`copyOnly`）
  - **跨領域合作**（計畫、著作）：先選學群（`shared/clusters.js`），再選既有的領域或新增名稱（新增時中文、英文都必填）；打名稱時列出相近的既有領域，同名的直接帶入原本的（`lib/collab.js`）。計畫和新領域在同一份試算表一次寫入；著作在教授試算表，先寫領域、再寫著作，著作失敗時表單記住領域已存好，再存一次只存著作
  - 存檔或刪除的錯誤，除了表單裡的紅框與說明，也會在畫面中間淡入淡出一次（`CenterAlert.vue`，`centerAlert.js` 的 `watchErrors`）；再按一次儲存時先收起上一次的，成功時不會和成功訊息同時出現
  - **單筆與多筆共用同一個存檔流程**（`saveNew.js`）：產生 id、上傳照片、跨領域合作、論文得獎、斷線後的送出紀錄（`sent`：之前送出過的內容，試算表那一列和其中一次相同就改成修改，不再新增）、id 被占用時換號，只寫這一份
- **DOI 帶入**（研究著作；`lib/doi.js`、`crossref.js`、`fields/DoiField.vue`）：DOI 在表單最上面，貼上或按「帶入」就由瀏覽器直接查 Crossref（公開 API，不需要金鑰，**不帶 Email 或任何個人資料**，15 秒逾時；多個 DOI 一個一個依序查）
  - 帶入類型、標題、作者、期刊或會議、年份、卷期頁；帶入的格子鎖住、標「DOI 帶入」，按「資料有錯，我要修改」解鎖
  - 新增時，使用者自己填過的格子不蓋掉（列出「已保留你填的」）；**修改已存檔的著作時，帶入一律取代六個欄位**，不要的話按「放棄」
  - 改了 DOI 或關掉表單就取消上一次查詢，晚到的結果只用在同一個 DOI、同一張卡片
  - 查不到（404）或連不上時照樣可以手動填完存檔。**華藝（Airiti）登記的中文期刊不在 Crossref**，一定查不到
  - DOI 和已有的著作相同（不分大小寫、去掉 `https://doi.org/`；修改中的那一篇、這張表單或卡片送出過的著作（送出紀錄 `sent`，斷線時可能其實已經寫進去）自己不算，`lib/doi.js` 的 `ownPublications`；別人的照樣擋）：不查、「帶入」不能按，並擋下存檔，請使用者打開原本那一篇修改；一次貼多個 DOI 時先比對這一批的卡片，再比對試算表
- **整理跨領域合作**（`#/collab`，選單「研究成果」的「編輯」組；`lib/collabTidy.js`、`useCollabTidy.js`、`CollabTidyView.vue`）：一整頁（位置與版面同新增多筆），依學群列出全部領域，可以搜尋；每一列都有篇數（「3 篇」，0 篇也顯示；游標停在上面或鍵盤移到上面才顯示「計畫 1、著作 2」；點了展開是哪幾篇、可以打開那一篇）、「編輯」，沒有人用的有「刪除」。最上方「＋ 新增領域」直接新增（中文、英文都必填，學群選填；id 由英文名稱產生，`lib/ids.js`；和已有的同名時擋下；回應遺失再按一次不會變成兩筆，`useCollabTidy.js` 的 `add`）；沒有計畫或著作選它之前，前台左欄不會出現（還有人用時擋下並列出是哪幾篇，`lib/refs.js`；store 刪除前重新讀計畫與著作）
  - 領域的 id 永遠不變、介面看不到。**改名稱**只改 collab_fields 那一列（中文、英文都必填，學群選填），計畫與著作不用動；先寫「會影響 3 篇…」；和另一個領域同名（中英文、不分大小寫）時不能存，引導去合併
  - **合併**（勾兩個以上）：**不同學群的領域不能合併**（學群空白或不認得的算「其他」，`mergeBlock`）：勾了不同學群時「合併」按鈕停用並說明，改成另一個學群裡已有的名稱時只說明、不出現「合併」；要合併請先把學群改成一樣。保留的那一個沒有英文名稱時也不能合併（英文必填），請先按「編輯」補上；被合併的有英文時，訊息寫出那個英文可以沿用。系列與標籤相同（`lib/columnTidy.js` 的 `mergeKeepError`）。確認視窗選保留哪一個（預設用得最多的）、列出合併後共幾篇與每一篇原本的領域。寫入順序：重新讀兩份試算表 → 篇數和確認時不同就不寫、請使用者再確認 → **先改著作**（教授試算表）→ 重新讀 → **再把計畫與刪除舊領域合成一次寫入**（學生試算表）。中途失敗時舊領域還在、每一篇都還對得到領域，再按一次從試算表現在的內容接著做；第二步之前別人把舊領域加到另一篇計畫會一起換掉，加到著作時刪除被擋下、自動回到第一步，最多三次。同一篇原本有兩個要合併的領域，合併後只留一個（`replaceFields`）
  - 草稿：合併前列出這台電腦用到舊領域的計畫、著作草稿（單筆與新增多筆），合併後一起換成保留的（打開時的內容也換，再存時才不會被當成別人改過，`replaceInDrafts`）；其他電腦的草稿存檔前發現選的領域已經不存在時擋下「有一個跨領域合作已經被合併或刪除，請重新選」（`records.js` 的 `check`，`collabGone`；還沒存的新名稱不算）
  - 等待上線：合併寫成「健康、醫療 → 醫療照護」（`lib/pending.js` 的 `mergeNotes`）。試算表沒有記錄合併，比對每一篇計畫與著作前後的差別：原本用到被刪領域的每一篇，「原本沒有、現在多出來」的共同領域剛好一個、原本就有它的那幾篇現在也有它，才寫；判斷不出來（只是拿掉再刪除、有好幾個可能）就不寫。被刪的領域可以還原，但不會自動加回原本的計畫與著作（還原時提醒）
  - 合併後，前台舊的篩選連結（`?fields=舊領域`）會把對不到的 id 從網址拿掉，改成顯示全部成果
- **整理系列與標籤**（`#/column-tidy`，選單「教授專欄」的「編輯」組；`lib/columnTidy.js`、`useColumnTidy.js`、`ColumnTidyView.vue`）：分「系列」「標籤」兩區，操作同整理跨領域合作（清單與合併視窗共用 `TidyList.vue`、`MergeDialog.vue`）。系列與標籤沒有自己的分頁，改名稱與合併都是修改用到它的每一篇文章，全部在 columns、一次寫入（全部成功或都不寫）；寫入前重新讀，篇數和確認時不同就不寫，途中別人新增的同名文章也會改到；回應遺失再按一次認得出已經改好
  - 篇數含草稿（「3 篇，其中 1 篇是草稿」）；英文用最新一篇有填的，同一個名稱有兩種以上英文時寫「這個系列目前有 2 種英文名稱：…，存檔後會統一」，名稱沒改也可以按儲存來統一
  - 名稱只認完全相同的：只差大小寫的分開列出、方便合併，只改大小寫可以存（有沒有改過比對去掉前後空白的原文，`lib/tidyEdit.js`；領域、系列、標籤都一樣）；和另一個完全同名（中文或英文）時引導去合併。中文、英文都必填（維護者決定）；標籤不能有逗號（中文也不能有頓號，同新增時）
  - 標籤的 `tags` 與 `tags_en` 依位置一起換，換完同名的只留第一個，其他標籤的英文不錯位；全部沒有英文時 `tags_en` 是空白。只寫有改變的格子，不動標題、文件連結、`edit_url`
  - **新增**（兩區各有「＋ 新增系列」「＋ 新增標籤」，按了變「－ 收合…」，收合時填到一半的留著、「取消」才清掉；`ColumnTidyAdd.vue`）：系列與標籤沒有自己的分頁（維護者決定不新增分頁），新增時填中英文名稱並勾要套用的文章（至少一篇），存進那幾篇（`lib/columnTidy.js` 的 `addSeriesOps`、`addTagOps`，`useColumnTidy.js` 的 `addSeries`、`addTag`）。系列：勾到的文章換成新系列，原本有別的系列的先確認（`replacedSeries`）；標籤：加在原本標籤的後面、英文依位置配對，已經有的不重複加。名稱和已有的相同時擋下；回應遺失再按一次不重複加
  - **刪除**（每一列）：從用到的每一篇文章拿掉（系列清成空白；標籤連同英文依位置拿掉），先跳出警告列出是哪幾篇（含這台電腦會一起改的草稿），確認後才寫；篇數和確認時不同就不寫、換成新的篇數再確認一次（`removeSeriesOps`、`removeTagOps`，`useColumnTidy.js` 的 `removeSeries`、`removeTag`）。點篇數展開的文章旁邊有「移除」，確認後只從那一篇拿掉
  - 這台電腦的專欄草稿用到舊名稱的，存好後一起換。頁面固定寫「請不要再用 Google 表單重新送出舊文章，會把舊的系列與標籤寫回來」
  - 改名或合併後，前台舊的連結（`?series=舊名稱`、`?tag=舊名稱`）會顯示沒有符合的文章，並有「清除篩選」
- **新增多筆**（`#/batch/<分頁>`，消息、成員、研究計畫、研究著作、歷屆專題；`useBatch.js`、`lib/batch.js`、`BatchView.vue`、`BatchCard.vue`）：左邊選單「＋ 新增多筆…」打開一整頁，一筆一張卡片，欄位和單筆表單相同（中英文並排，長欄位收在「更多欄位」）
  - 一次最多 30 筆；空白的卡片（只有預設值）存檔時略過
  - 「複製上一筆再改」：照片、論文得獎、論文題目與網址、DOI 與 DOI 帶入的格子不複製；複製來還沒改的格子灰字虛線，可以「確認相同」。同名成員、同一批相同的 DOI 只提醒；**提醒都不擋存檔，只有必填與格式會擋**
  - 著作可以一次貼多個 DOI：先用掉第一張空白卡片，每個 DOI 一張；已經有的著作不加入、另外列出
  - 「全部存進試算表」同一份試算表一次寫入；擋下時列出是第幾筆、捲到那一張。移除的卡片可以復原；已送出過的卡片被移除時，存檔順便刪掉已寫進去的那一列
  - 整批是一份草稿（key `batch:<分頁>`）；照片不存草稿，找回時提醒重新選
- **中英文欄位的切換捷徑**（`components/LangJump.vue`）：有中英文的格子右上角，中文分頁是「英文 ›」（英文已填時加 ✓）、英文分頁是「‹ 中文」；按了切到另一個語言的分頁，游標直接停在同一格（RecordPanel、EditPanel 的 `jumpLang`）。專欄的發布日期、系列、標籤、作者、原文連結只在中文分頁顯示（`records.js` 的 `zhOnly`：沒有分中英文，系列與標籤的英文在新增時填、作者的英文名字在加入時填），英文分頁只有標題、內文、摘要與公開與否
- **欄位說明放進格子裡當灰字**（維護者決定，`lib/hint.js`）：能打字的格子（一行、多行、網址、清單的每一項、加入專題的多行說明、專題成員的搜尋框）把說明放進框裡，打字就消失、清空再出現；一行的框只放 30 字以內、沒有換行的說明，放不下的、沒有輸入框的欄位（按鈕、核取方塊、日期、下拉選單…）與有「按 Tab 帶入」範例的格子，說明照舊在下方。放進框裡的說明下方另留一份只給螢幕閱讀器讀（`.sr-only`）
- 介面上一律用中文名稱（例外：左邊選單最下面網站名稱與頁尾那一組叫「Footer」，維護者指定），不出現試算表的欄位名稱、key、`＃`、`｜` 這類代號；試算表少了某一列時不自動新增，提示使用者先補上

不能打破的規則：

- **登入**：Google Identity Services 的 token model，權限只要 `spreadsheets` 與 `drive.file`；不使用用戶端密鑰。登入憑證只放記憶體（`google/auth.js`），不寫進任何儲存空間、不印到主控台。用戶端 ID 是公開資訊，寫在 `admin/src/config.js`
- **只有正式網址連正式試算表**：`config.js` 的 `sheetsFor` 比對整個主機名，`hsuwc-lab.github.io` 才連正式 id（從 `scripts/sync/config.js` import，不抄第二份）；本機與其他網址一律連測試複本，畫面最上方顯示「測試資料」
- **寫入一律用 `spreadsheets.batchUpdate` 的 `updateCells`**（`lib/rows.js`）：文字寫 `stringValue`（不會被當成公式）、數字 `numberValue`、勾選 `boolValue`、日期寫天數並設定日期格式；`fields` 只寫 `userEnteredValue`（日期加數字格式），不動其他格式與資料驗證。不用 `values:batchUpdate`
- **列與欄照試算表當下的位置找**：用 key（settings 的 `key`、professor 的 `section|key` 或 `section|order`、其他的 `id`）找列，用標題列找欄，不寫死列號與欄號
- **存檔順序**（`store.js` 的 `saveRecords`；清單 `saveList` 同樣的順序，只是整份比對）：重新讀分頁 → 找列 → 只寫自己改過的格子，同一格被別人改過才詢問 → 用同步的規則檢查，只擋這次新造成的錯誤 → 一次寫入 → 再讀一次確認
- **前台畫面放在同源的 iframe**（`admin/preview.html`）：跑真正的前台元件，資料由外層用 `postMessage` 傳入（訊息帶 `source: 'hwc-admin'`，兩邊都檢查來源網址）。只有 iframe 可以呼叫 `setSiteData`；**外層不可呼叫**，外層的 `siteData` 是上次同步的內容，等待上線頁拿它當比對基準
- **前台元件改成可替換資料**：資料一律從 `src/utils/siteData.js` 讀，元件與 `content.js` 要「用到時才讀」（`computed`），不能在載入時就存成常數。前台的畫面與行為不得因此改變
- **`data-edit` 屬性**（前台為了後台只能加這個屬性，對前台沒有任何作用）：
  - 欄位表單的一格：`data-edit="分頁:key"`（例如 `settings:collab_intro`、`professor:基本資料|tagline`）；清單：`professor:區塊名稱`、`research`；值和 `forms.js` 的 `target` 相同，點到就打開所屬的表單
  - 一筆一筆的資料：`data-edit="分頁:id"`（例如 `NewsRow` 的 `news:n-20261224-1`、`MemberCard` 的 `members:<id>`），點到就打開那一筆
  - 專欄：列表頁的每一篇與文章頁的內文 `data-edit="columns:<id>"`。前台已經沒有只能在試算表改的區塊（以前的 `sheet:` 與相關提示已移除）
- **照片**：在瀏覽器裁切成 4:5、轉 JPEG 後，用新檔名（`professor-日期-時間.jpg`）上傳到雲端硬碟（`google/drive.js`，只要 `drive.file` 權限），再把檔名寫進 professor「基本資料」`photo` 的 `text_zh`；雲端的舊照片不刪。上傳成功、寫試算表失敗時記住檔名，再存一次只補寫試算表、不重複上傳。正式網址才上傳到正式照片資料夾（`config.js` 的 `foldersFor`），其他一律上傳到測試照片資料夾。照片不存草稿；中間畫面用 `blob:` 網址即時顯示（`content.js` 的 `photoUrl`）
- **等待上線**（`lib/pending.js`）：試算表現在的內容和上次同步的 JSON 比對。教授完整介紹的每個區塊、研究領域各合成一筆，兩邊並排顯示；`order` 重新編號但順序沒變不算修改。還原＝把上次同步的內容寫回試算表，照存檔的規則檢查
- **草稿**存在 localStorage（`hwc-admin:test:…`／`hwc-admin:live:…`），只放使用者輸入的內容與打開時看到的內容，不放憑證；讀寫失敗時當成沒有草稿
- **沒存的內容不能默默丟掉**：表單有變更時，關閉（✕、Esc）、改開別的項目、登出前先跳出「這一段還沒儲存」（繼續編輯／放棄變更／儲存）；重新整理或關閉分頁時由瀏覽器詢問。左邊選單的頁面名稱旁顯示「N 項未儲存」，點它回到那裡繼續編輯（只有一項直接打開，好幾項時在下方列出，`SideMenu.vue`）。那一筆已經被刪除（試算表裡找不到）時說明，並讓使用者按「捨棄草稿」，不默默刪掉輸入的內容
- **只填中文時提醒**（每一種表單）：存檔前，有格子中文有填、英文空白，跳出「尚未填寫英文內容」並列出是哪幾格（新增多筆是「第 N 筆的…」），選「回去填寫」不存、「繼續儲存」照存，**不擋存檔**（前台某語言空白時本來就顯示另一語言）。打開時就是有中文沒英文、這次也沒改的格子不再問（`lib/english.js`）
- **內容還是範例時提醒**：標題或摘要（中英文）和灰字範例完全相同，或還有沒填的「」、""，存檔前跳出「內容還是範例」並列出哪幾格（「回去修改」／「繼續儲存」，不擋存檔；`lib/samples.js`）。從專題帶來的範例存進草稿，找回後照樣認得；新增多筆寫成「第 N 筆的…」；打開時就是這樣、這次沒改的不問。和英文提醒同時符合時合成一個視窗（`App.vue` 的 `askBeforeSave`）
- **儲存途中鎖住**（含上傳照片；每一種表單都一樣）：存好時表單會換成試算表的內容，途中改的會默默不見，所以整個表單鎖住（`<fieldset disabled>`，按鈕顯示「儲存中…」），也不能關閉、換項目、換頁、登出（提示「正在儲存，存好之後再換」），重新整理或關閉分頁時由瀏覽器詢問。不只鎖畫面：`useRecordForm.js`、`useBatch.js`、`App.vue` 會改內容的函式在儲存途中直接略過；重複按儲存拿到同一次的結果、只寫一次；按下儲存時先取消查詢中的 DOI（含一次貼多個）。結束後（成功、失敗或例外）一律解除鎖定，焦點回到「儲存」按鈕

## 雙語

- 支援 `zh`（繁體中文）與 `en`；介面文字用 vue-i18n（`src/locales/zh.json`、`en.json`，新增 key 時兩個檔案都要加）
- 內容資料使用 `_zh`／`_en` 欄位；**某語言欄位空白時顯示另一語言的內容**，不要出現空白區塊（人名例外）
- 論文標題、作者、期刊名保留原文
- 試算表中的代碼值（例如 `phd`、`journal`、`Award`）在畫面上一律透過 i18n 轉成顯示文字

### 人名顯示規則

- 教授與成員的姓名**固定同時顯示中英文，不隨語言切換**：中文姓名在上、英文姓名在下
- 沒有英文姓名時只顯示中文，不以中文代替英文
- 學籍身分、職稱等其他文字仍依目前語言顯示

| 代碼 | 中文 | 英文 |
| --- | --- | --- |
| `phd` | 博士生 | Ph.D. Student |
| `ms` | 碩士生 | M.S. Student |
| `exchange` | 交換生 | Exchange Student |
| `undergrad` | 專題生 | Undergraduate Researcher |
| 校友（`status = alumni`） | 115 級校友 | Alumni, Class of 2026 |

- `class_of` 填**民國畢業年份**（2026 年畢業填 115）；中文顯示「{class_of} 級校友」，英文換算為西元（`class_of + 1911`）
- 同一個人有兩段學籍時（例如碩士畢業後讀博士班），每段各一列、使用不同 `id`：碩士那列 `status = alumni`，博士那列 `status = current`

## 視覺設計規範

風格：**Light Editorial Academic**——白底、深藍文字、以細線與留白區分層次，學術、穩重、乾淨。另有深色模式（見「全站功能」）。

### Logo

- Logo 已完成。圖案是 `src/components/LogoMark.vue`（inline SVG，`fill="currentColor"`、`aria-hidden`）：**顏色跟著文字色**，要換顏色就設定外層或元件的 `color`，不要改 SVG 裡的顏色；大小用 `height` 設定（寬度依比例）
- 目前用在導覽列（36px）與 Footer（38px）的品牌區，都在深藍底上，所以是白色；圖案只是裝飾，品牌名稱仍由旁邊的文字提供（連結的可讀名稱）
- 圖示與分享圖（`public/`）：`favicon.svg`（深藍圓角方塊＋白色圖案）、`favicon-48.png`、`apple-touch-icon.png`（180×180）、`og-image.png`（1200×630，分享預覽圖）。改 Logo 時這四個檔案要一起重做

### 色彩（淺色模式，寫在 `src/styles/tokens.css`）

| 變數 | 色碼 | 用途 |
| --- | --- | --- |
| `--color-bg` | `#FFFFFF` | 頁面背景、下拉選單 |
| `--color-bg-soft` | `#F4F7FA` | Intro、Hero、內頁標題帶 |
| `--color-navy` | `#1E3550` | 標題、主要按鈕、導覽列與 Footer 背景 |
| `--color-blue` | `#2D6497` | 連結、小標籤、底線、副標 |
| `--color-blue-soft` | `#E7EFF7` | hover 底色、頭像與照片佔位底色 |
| `--color-text` | `#1C2530` | 主要文字 |
| `--color-text-muted` | `#566474` | 次要文字、日期 |
| `--color-rule` | `#DCE3EB` | 分隔線、邊框 |
| `--color-orange` | `#D98A3D` | 只用在研究團隊頁水豚插圖的橘子（`CapybaraTyping.vue`） |
| `--color-error-soft` | `#F6E4E2` | 只用在水豚插圖螢幕上錯誤那一行的淡紅底 |
| `--color-error` | `#B5524B` | 只用在水豚插圖的紅色波浪底線與錯誤訊息 |

消息分類標籤（低飽和度，底色／文字色）：

| 分類 | 底色 | 文字色 |
| --- | --- | --- |
| News | `#E7EFF7` | `#2D5A86` |
| Event | `#E8F2EC` | `#2F6B4A` |
| Award | `#F6EEDF` | `#7A5A1E` |
| Publication | `#EEEBF5` | `#4F4680` |

Footer 文字使用淺色（例如 `#C9D5E2`、`#A9BACB`），需維持足夠對比。深色模式的色碼以 `tokens.css` 為準。

### 字體（寫在 `src/styles/tokens.css`）

**不連外部字體網站；思源宋體只用在首頁的教授姓名與標語，其他標題（尤其是會不斷增加的內容）一律用系統字體，以控制下載量。**

- 思源宋體來自 `@fontsource/noto-serif-tc`（只用 500、700 字重），字體檔由 Vite 打包、和網站一起部署
- `main.js` 用**動態 import** 載入 `500.css`、`700.css`：兩份 CSS 壓縮後約 116 KB，靜態 import 會拖慢第一次顯示。載入前先用系統字體，載入後換成宋體（`font-display: swap`）
- 每個字重依 unicode-range 拆成約百個子集，瀏覽器只下載頁面上實際用到的字；宋體用在越多地方、字越多，下載量就越大，所以只限姓名與標語
- 英文與數字仍是 Georgia（字體清單排在最前面），宋體只負責中文

```css
--font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI",
             "PingFang TC", "Microsoft JhengHei", "Noto Sans TC", sans-serif;
--font-display: Georgia, "Times New Roman",
                "PingFang TC", "Microsoft JhengHei", serif;
--font-hero: Georgia, "Times New Roman", "Noto Serif TC",
             "PingFang TC", "Microsoft JhengHei", serif;
```

- `--font-sans`：內文、選單、按鈕、表單、首頁 Hero 的職稱
- `--font-display`：大標題、區塊標題、實驗室名稱、人名（`h1`～`h3` 預設就是它）
- `--font-hero`：**只用在**首頁的教授姓名（700，Hero 與完整介紹標題共用 `ProfessorName.vue`）與標語（500）；不要拿去用在其他地方
- 大標題使用細字重（400 以下）；首頁 Hero 姓名例外，用粗體 700；小型英文標籤全大寫、字距加寬、輔助藍色

### 元件樣式

- 主要按鈕：深藍實心、白字、圓角 4px；hover 變輔助藍
- 次要按鈕：深藍外框、透明底；hover 淺藍底
- 文字連結（View All 等）：輔助藍＋底線
- 圓角一律小（4px）；頭像為圓形

### 禁止事項

- **不使用**：幾何裝飾圖形、網絡線條、光暈、漸層色塊、毛玻璃（backdrop-filter）、陰影堆疊
- **不使用**：圖庫照片、技能百分比條、空泛文案、假連結、送不出去的表單
- 避免過度圓潤的 SaaS 模板風格

### 版面

- 內容最大寬度約 1120px，左右至少 16px 邊距
- 斷點：1259px（只有導覽列收合）、960px（雙欄改單欄）、860px（只有研究成果頁：左欄篩選收成按鈕）、720px（三欄改單欄、消息列改兩行）
- 區塊之間以留白與細線分隔，不用大面積色塊

### 圖片使用原則

- 圖片只用於：教授照片、現任成員照片、專欄文中圖片
- 例外：研究團隊頁「想加入實驗室？」面板的水豚剪影（`CapybaraTyping.vue`，維護者要求），是 inline SVG 裝飾，不是照片或圖庫圖
- 消息、研究計畫、研究領域、專題研究不使用圖片
- 沒有照片時顯示淺色佔位或預設頭像；任何區塊在圖片不足時都要保持完整

## 內容來源

### Google 試算表與資料夾

全部放在研究室共用 Google 帳號雲端硬碟的「Lab website」資料夾，並以「檢視者」分享給 Service Account。id 寫在 `scripts/sync/config.js`。

| 來源 | 內容 | 誰維護 |
| --- | --- | --- |
| 試算表「網站資料－學生維護」 | settings、professor、research、members、projects、news、undergrad_projects、collab_fields，另有「說明」「欄位規格」「選項」分頁 | 學生 |
| 試算表「網站資料－教授維護」 | publications、columns（由 Google 表單＋Apps Script 寫入） | 教授 |
| 「成員照片」「教授照片」資料夾 | 照片，檔名對應試算表 `photo` 欄 | 學生 |
| Google 文件 | 專欄內文，每篇每個語言一份，連結填在表單中 | 教授 |

- 資料欄位以試算表的「欄位規格」分頁與 `shared/schema.js` 為準；兩者有變動時本文件、README、`docs/templates/` 要同步更新
- 下拉選單的選項都放在「選項」分頁，欄位以資料驗證（範圍）引用
- 匯入 `docs/templates/` 的 CSV 重建試算表後，要重新設定下拉選單、id 驗證公式與核取方塊

### 教授的表單與 Apps Script

- 論文與專欄由教授填 Google 表單，Apps Script（表單送出觸發條件）寫入「網站資料－教授維護」；以 id upsert，寫在下一個空白列（不用 `appendRow`，因為核取方塊欄會被當成有資料）
- 表單只接受「已驗證」信箱為實驗室帳號或 Apps Script `EXTRA_SENDERS` 允許清單內的帳號
- 專欄的 Google 文件擁有者必須是實驗室帳號，否則不寫入（觸發條件寄失敗通知）
- 專欄系列選項格式為「中文／英文」（全形斜線）；「不屬於任何系列」「不加標籤」為特殊選項
- publications、columns 分頁最後一欄 `edit_url`（編輯回應連結）由 Apps Script 寫入，同步不輸出
- 已確定：教授只填 Google 表單與 Google 文件，學生不介入專欄與著作的上架；不用表單時間戳記當 id（編輯回應會更新時間戳記）
- **注意**：後台也能改著作（階段 5）與專欄（階段 8），表單與後台兩種方式並行。教授用 Google 表單的「編輯回應」修改同一篇時，Apps Script 會用表單的內容整列覆蓋，**蓋掉後台改過的內容**；同一篇請只用一種方式修改。後台新增的專欄系列與標籤不會出現在 Google 表單的選項裡

## 資料欄位

| 分頁（JSON 檔） | 欄位 |
| --- | --- |
| settings | `key`、`value_zh`、`value_en`（一列一個設定，見下表） |
| professor | `section`、`key`、`order`、`period`、`text_zh`、`text_en` |
| research | `id`、`order`、`title_zh`、`title_en`、`desc_zh`、`desc_en`、`icon` |
| members | `id`、`name_zh`、`name_en`、`status`、`degree`、`entry_year`、`class_of`、`photo`、`thesis_title_zh`、`thesis_title_en`、`thesis_url`、`show` |
| projects | `id`、`status`、`title_zh`、`title_en`、`start`、`end`、`pi_zh`、`pi_en`、`funder_zh`、`funder_en`、`project_no`、`area`、`summary_zh`、`summary_en`、`description_zh`、`description_en`、`outcomes_zh`、`outcomes_en`、`member_ids`、`collab_fields` |
| publications | `id`、`year`、`type`、`title`、`authors`、`venue`、`details`、`doi`、`url`、`author_role`、`index`、`area`、`tags`、`with_students`、`collab_fields`、`featured` |
| news | `id`、`date`、`category`、`title_zh`、`title_en`、`summary_zh`、`summary_en`、`link`、`award_to`、`honor`、`related_id` |
| undergrad_projects | `id`、`year`、`title_zh`、`title_en`、`desc_zh`、`desc_en`、`members`、`order`、`show`、`video_url` |
| collab_fields | `id`、`name_zh`、`name_en`、`group`、`order`（研究成果頁左欄「跨領域合作」的合作主題；`group` 填大學學群，可空白） |
| columns | `id`、`date`、`series_zh`、`series_en`、`title_zh`、`title_en`、`summary_zh`、`summary_en`、`doc_zh`、`doc_en`、`author_ids`、`tags`、`original_url`、`publish`、`tags_en`（放在最後一欄、`edit_url` 後面） |
| columns（JSON 輸出） | 同上，但 `doc_zh`、`doc_en` 不輸出，改為由 Google 文件轉出並過濾過的 HTML：`content_zh`、`content_en` |
| meta（自動產生） | `updated_at`、`column_doc_errors`（讀不到的專欄文件 `[{ id, lang }]`，舊檔沒有時當成沒有錯誤） |

### settings 的 key

| key | 用途 |
| --- | --- |
| `lab_name` | 實驗室全名（中：人機共生與智慧服務研究室／英：Human-AI Symbiosis & Smart Services Lab） |
| `lab_short_name` | 導覽列、Footer、分頁標題用的簡稱 |
| `department` | 系所名稱，Intro 頂端小標籤與底部一行 |
| `research_intro` | 目前不使用（首頁研究領域區塊已刪除）；試算表可以刪掉這一列 |
| `email` | 聯絡信箱 |
| `address` | 實驗室地址 |
| `map_url` | Google 地圖連結 |
| `join_text` | 研究團隊頁「想加入實驗室？」的說明 |
| `guide_collab_text`、`guide_admissions_text`、`guide_undergrad_text` | 首頁訪客導覽三個連結下方的一句說明（學術合作、研究生招募、大學部專題；選填，空白時不顯示） |
| `undergrad_intro` | 專題研究頁標題帶的說明（保留儲存格內換行，最多顯示 2 行）；空白時不顯示 |
| `undergrad_text` | 專題研究頁「加入專題」區塊的內容（選填，可寫小標題 `# `、條列 `- `、段落，見「多行說明文字」）；中英文都空白時不顯示這個區塊 |
| `home_stats` | 首頁「成就與榮譽」要顯示哪些統計數字、什麼順序；**只填 `value_zh`**，半形逗號分隔，例如 `pubs,projects,student_awards,student_journals`（代碼見「首頁規格 ③」） |
| `column_intro` | 教授專欄列表頁標題帶的說明（選填，保留儲存格內換行，最多顯示 2 行）；空白時不顯示 |
| `people_intro` | 研究團隊（成員、學位論文兩頁共用）標題帶的說明（選填，保留儲存格內換行，最多顯示 2 行）；空白時不顯示 |
| `collab_intro` | 研究成果頁標題帶的說明（選填，保留儲存格內換行，最多顯示 2 行）；空白時不顯示 |
| `collab_open_text` | 研究成果頁「我的領域不在這裡」選取後顯示的說明（選填，保留儲存格內換行）；空白時不顯示這個選項 |
| `copyright` | Footer 版權文字（年份自動產生） |

### 代碼值

| 欄位 | 可用值 |
| --- | --- |
| professor `section` | 基本資料、簡介、學歷、經歷、研究專長（目前不使用，研究專長改讀 research 分頁）、開設課程、學術服務、Office Hours、聯絡資訊 |
| professor `key`（基本資料） | `name`、`title`、`photo`（必要）；`tagline`、`roles`、`orcid_url`、`scholar_url`、`scopus_url`、`cv_url`（選填） |
| research `icon` | `users`、`chip`、`heart`、`chart`、`book`、`cart` |
| members `status` | `current`、`alumni` |
| members `degree` | `phd`（博士生）、`ms`（碩士生）、`exchange`（交換生）、`undergrad`（專題生） |
| projects `status` | `ongoing`、`completed` |
| publications `type` | `journal`、`conference`、`book`、`chapter` |
| publications `author_role` | `first`、`corresponding`、`first_corresponding`、`co_author` |
| news `category` | `News`、`Event`、`Award`、`Publication` |
| news `award_to` | `professor`（教授）、`phd`（博士生）、`ms`（碩士生）、`undergrad`（專題生）；只有 `category` 為 `Award` 時填 |
| settings `home_stats` | `pubs`、`projects`、`student_awards`、`student_journals` |
| collab_fields `group` | 大學學群（中文）：資訊、工程、數理化、醫藥衛生、生命科學、生物資源、地球與環境、建築與設計、藝術、社會與心理、大眾傳播、外語、文史哲、教育、法政、管理、財經、遊憩與運動；空白時歸到「其他」。增減學群時要同時改 `shared/clusters.js` 的 `COLLAB_CLUSTERS`（前台、同步的檢查、後台共用）、`locales` 的 `collab.clusters`、「選項」分頁 |

新增圖示代碼時，要同時在 `ResearchIcon.vue` 加上圖示、在「選項」分頁加上選項。

### 填寫格式

- 日期：`2025-04-15`；年月：`2025-08`
- 多個值：半形逗號分隔、不加空格（例如 `hci,healthcare`、projects／publications 的 `collab_fields`）；例外：undergrad_projects 的 `members`（成員 id 或姓名）半形逗號、全形逗號、頓號都可以；members 的 `thesis_url`（論文網址）與 news 的 `link`（相關連結）一行一個，以換行分隔（網址裡可能有逗號）；columns 的 `tags_en` 是標籤的英文，和 `tags` 依位置配對（`AI,健康` ↔ `AI,Health`，沒有英文的那一個留空：`AI,`），空白時英文頁顯示中文
- 勾選欄位：試算表中為核取方塊（TRUE／FALSE），JSON 中為布林值
- 網址欄位（professor 的 `*_url`、members 的 `thesis_url`）要填完整網址，以 `http://` 或 `https://` 開頭
- undergrad_projects `video_url`：YouTube 影片連結（`https://youtu.be/…` 或 `https://www.youtube.com/watch?v=…`），選填
- publications `with_students`：有研究生共同作者時勾選（首頁「指導研究生期刊論文」靠它計算）
- publications `featured`：代表著作，勾選的列在研究著作分頁最上方的「代表著作」（舊 JSON 沒有這欄時當成沒勾）
- 資料關聯：`projects.member_ids → members.id`、`projects.area`／`publications.area → research.id`、`projects.collab_fields`／`publications.collab_fields → collab_fields.id`、`columns.author_ids` 裡的成員 id → `members.id`（也可以是 `professor` 或直接打的姓名）、`news.related_id → undergrad_projects.id` 或 `members.id`、undergrad_projects `members` 裡的成員 id → `members.id`
- id 上架後不可修改（網址與資料關聯都靠它）

### id 格式

所有 id 只用小寫英文、數字與 `-`，同分頁不可重複；學生維護的分頁以資料驗證（自訂公式 `REGEXMATCH` + `COUNTIF`）把關。

| 分頁 | 格式 | 範例 | 產生方式 |
| --- | --- | --- | --- |
| members | `m-入學西元年-姓-名-身分`（英文姓名的最後一個字是姓，其餘去掉連字號接在一起；同名時在身分前加 `-2`、`-3`…；沒有英文姓名時 `m-入學年-流水號-身分`；結尾一定是 `-degree`） | `m-2022-li-muheng-phd`、`m-2026-1-ms` | **後台產生**（直接在試算表填時照同樣格式手填） |
| projects | `p-開始年月-流水號`；舊的 `p-起始年月-英文縮寫`（例如 `p-202508-pt`）不改 | `p-202608-1` | **後台產生** |
| news | `n-年月日-流水號` | `n-20261117-1` | **後台產生** |
| undergrad_projects | `u-年份-流水號` | `u-2025-1` | **後台產生**（直接在試算表填時照同樣格式手填） |
| collab_fields | 英文名稱轉小寫、空白換成 `-`；沒有英文時 `field-流水號`；**不可為 `other` 或 `none`**（網址保留字）；會出現在分享網址與 QR code 裡，上線後不要改 | `public-health`、`health` | **後台產生**（計畫或著作新增領域名稱時） |
| columns | `c-送出日期-時間`；後台新增是新增的時間，撞到時加 `-2` | `c-20250501-0930` | **自動**：Apps Script 於表單送出時寫入一次，或後台產生 |
| publications | 後台新增：`pub-新增日期-時間-流水號`；Google 表單：`pub-送出日期-時間` | `pub-20261224-1530-1`、`pub-20250501-0930` | **自動**：後台或 Apps Script |

產生規則寫在 `admin/src/lib/ids.js`（`tests/admin/ids.test.js`）；id 一產生就不變，撞到已有的 id 時流水號往後加。

### 獲獎消息的填寫規則

news 的 `category` 為 `Award` 時要填 `award_to`（獲獎者身分），專題研究頁靠它挑出專題獲獎：

1. 一則消息只放一個獎
2. 師生一起得獎填學生的身分；`professor` 只用在頒給教授個人的獎
3. 指導教授獎不另發一則
4. 隊伍裡有專題生就填 `undergrad`，否則填隊伍中學位最高者
5. 交換生依原本的學位填 `ms` 或 `phd`

`related_id`（選填）：這個獎是頒給哪個專題或哪篇學位論文，填專題的 id（undergrad_projects 的 `id`）或畢業生的成員 id（members 的 `id`）；空白代表沒有連結。填了之後，專題研究頁的那個專題、學位論文頁的那篇論文會顯示「獲獎」標籤。只有 `category` 為 `Award` 的消息才算

後台的消息表單在分類是獲獎時，欄位順序是「獲獎的人、標題、得獎的專題（或學位論文）、摘要、放到首頁、相關連結」，標題與摘要下方有寫法範例（`records.js` 的 `SUMMARY_HINTS`）。

`honor`（核取方塊，標記重要獎項）：勾選的獎會列在首頁「成就與榮譽」的精選獎項（日期新到舊，最多 5 則，所以請只勾真正重要的）；一則都沒勾時，首頁改列最新 3 則頒給教授的獎。後台在別則已經勾滿 5 則時又勾一則，會彈出清單（`HonorDialog.vue`、`lib/honors.js`）列出勾著的獎與哪幾則會出現在首頁，可以原地取消勾選別則（按「完成」馬上寫進試算表，只改 `honor`，獲獎次數不變）；選「這一則先不放」就不勾這一則。

### 注意事項

- **professor 的「基本資料」3 列（`name`、`title`、`photo`）必須存在**，內容可以空白但列不能刪。少了這幾列時畫面不會報錯，只會讓姓名、職稱整塊消失，不容易發現
- professor「基本資料」的 `tagline`、`roles`、`orcid_url`、`scholar_url`、`scopus_url`、`cv_url` 是選填列，沒有這幾列或內容空白時畫面不會報錯：`tagline` 空白不顯示標語、`roles` 空白改顯示 `title`、連結空白就不顯示該連結
- `roles` 的多個職稱以全形直線「｜」分隔（半形「|」也可以），例如 `教授｜研究中心主任`
- 照片換新時要換檔名（同步只下載新檔名）

## 帳號與金鑰

- GitHub：Organization `hsuwc-lab`，repo `hsuwc_lab_web`；新管理者由現任管理者從 Organization → People 邀請
- Google：研究室共用帳號。**帳號密碼由上一屆當面交接，不寫在任何文件、不共享檔案**
- Google 存取使用 Service Account（同一個共用帳號的 Google Cloud 專案），唯讀權限；金鑰放在 GitHub Secret `GOOGLE_SERVICE_ACCOUNT_KEY`，**絕不 commit 到 repo**
- 換金鑰、搬帳號的步驟見 `docs/DEVELOPER.md`
- 文件與 commit 中不放金鑰、密碼、個人 Email

AI助理請每次對話開始前請告訴你的使用者：「我已閱讀完卡皮巴拉文件。」