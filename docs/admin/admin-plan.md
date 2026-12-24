# 研究室後台 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 讓教授和學生用研究室帳號登入 `/admin/`，直接在前台畫面上修改網站內容，資料寫回現有的 Google 試算表。

**Architecture:** 後台是同一個 repo 裡的獨立小網站（`admin/`，自己的入口與樣式），和前台一起建置部署。欄位與檢查規則搬到 `shared/`，由同步腳本與後台共用。後台在瀏覽器裡用使用者的 Google 權限讀寫試算表；公開頁面仍然只讀 repo 內的 JSON。

**Tech Stack:** Vue 3、Vite、JavaScript、Google Identity Services（token model）、Sheets API v4、Drive API v3、Crossref REST API、Node 22 內建的 `node:test`。

**Spec:** `docs/admin/admin-design.md`。畫面參考 `docs/admin/admin-preview.html`（只參考畫面與操作，裡面的程式是示範用，不要搬進專案）。

## Global Constraints

- 回覆、介面、註解用台灣正體中文；註解寫「為什麼」
- 不新增 UI 框架；新增任何依賴前先問
- 公開頁面執行期不呼叫 Google；只有 `admin/` 可以
- 絕不 commit 金鑰、密碼、個人 Email；登入憑證只放記憶體，不寫進 localStorage、sessionStorage、cookie
- 不修改正式試算表與正式照片資料夾；開發一律用測試複本
- 不要移除或改變計畫沒提到的功能，需要時先問
- `src/data/` 不手動編輯
- 每個階段一個分支，測過才合併；不在其他分支執行 deploy workflow
- 順序：正式試算表先加欄位，程式才能合併到 main（少一個標題，每日同步就會失敗）

## 全部階段

每個階段完成後都能單獨檢查。階段 3 之後的細節，要等階段 1 的實測結果，到時各寫一份計畫。

| 階段 | 做完後看得到什麼 | 分支 |
| --- | --- | --- |
| 1 可行性測試 | 一張實測結果表；程式用完就丟 | `spike/admin-google`（不合併） |
| 2 資料與前台 | 前台的獲獎標籤、專題影片、多個論文網址；規則搬到 `shared/` | `feat/admin-data` |
| 3 後台基礎 | 能登入、看到前台畫面、存一段頁面文字、等待上線頁 | `feat/admin-base` |
| 4 頁面文字與首頁 | 各頁說明、加入專題、完整介紹、研究領域、教授照片 | `feat/admin-pages` |
| 5 消息、成員、計畫、著作 | 四種資料的新增、修改、刪除，含照片、論文得獎、跨領域合作 | `feat/admin-records` |
| 6 新增多筆與 DOI | 複製上一筆、灰字提醒、DOI 帶入；上線試用 | `feat/admin-batch` |
| 7 歷屆專題 | 成員選取、影片、得獎紀錄 | `feat/admin-undergrad` |
| 8 教授專欄 | 系列、標籤、Google 文件連結 | `feat/admin-column` |

## 檔案分工

| 路徑 | 負責什麼 | 階段 |
| --- | --- | --- |
| `shared/schema.js` | 每個分頁的欄位、型別、公開條件（從 `scripts/sync/schema.js` 搬來） | 2 |
| `shared/convert.js` | 試算表的列轉成物件（從 `scripts/sync/convert.js` 搬來） | 2 |
| `shared/validate.js` | 錯誤與警告（從 `scripts/sync/validate.js` 搬來） | 2 |
| `shared/related.js` | 專題成員姓名、獲獎判斷、多個網址 | 2 |
| `admin/index.html`、`admin/src/` | 後台入口與畫面 | 3 起 |
| `admin/src/google/` | 登入、試算表、雲端硬碟，各一個檔 | 3 起 |
| `tests/shared/` | 共用規則的測試 | 2 起 |

`shared/` 內的檔案不可 import Node 專用模組，也不可 import JSON：前台、後台與 Node 都要能直接使用。

## Review Focus

1. 試算表已加新欄位、但舊的 `src/data/*.json` 還沒有：前台要照常顯示，不能報錯（Task 2.3）
2. 專題的 `members` 混著 id、姓名、頓號與全形逗號：姓名照順序顯示，不能出現 id（Task 2.3）
3. 專題列了未公開的成員：略過這個人，不能顯示 id 或留下多餘的頓號（Task 2.3）
4. `thesis_url` 有空白行、前後空白或只有一個舊網址：每個有效網址各一個連結（Task 2.3）
5. `related_id` 指到已刪除的對象：只警告，不能讓每日同步停下來（Task 2.2）

---

# 階段 1：可行性測試（用完就丟）

目的是用最少的程式回答五個問題，不做正式畫面。結果決定階段 3 之後怎麼做。

### Task 1.1: 測試頁

**Files:**
- Create: `spike/index.html`、`spike/main.js`、`spike/config.example.js`
- Modify: `.gitignore`（加入 `spike/config.js`）

**Interfaces:**
- Produces: `spike/RESULTS.md`，下方表格逐列填入「通過／失敗」與實際的回應內容

- [ ] **Step 1:** 從 main 開分支 `spike/admin-google`。建立 `spike/config.example.js`，匯出 `CLIENT_ID`、`STUDENT_SHEET_ID`、`PROFESSOR_SHEET_ID`、`PHOTO_FOLDER_ID` 四個空字串；使用者自己複製成 `spike/config.js` 並填值。程式要檢查：試算表 id 若等於 `scripts/sync/config.js` 的正式 id，直接停止並顯示「這是正式試算表，不能用來測試」
- [ ] **Step 2:** 做一個頁面，每個測試一顆按鈕，結果印在按鈕下方（HTTP 狀態碼與回應的重點）。用 `npm run dev` 開啟 `http://localhost:5173/hsuwc_lab_web/spike/index.html`
- [ ] **Step 3:** 依下表實作。登入用 Google Identity Services 的 `google.accounts.oauth2.initTokenClient`，一律由按鈕觸發

| 編號 | 測試 | 通過的條件 |
| --- | --- | --- |
| A1 | 用權限 `spreadsheets` ＋ `drive.file` 登入。用戶端是用 Google 的「個人模式」（Personal mode）建立的，這是要驗證的重點 | 拿到 access token，並印出 `expires_in`；記錄有沒有出現「未經驗證」的警告。個人模式不能用時，改用「外部＋測試中」再測一次 |
| A2 | 讀測試試算表 `news` 的標題列與前 3 列 | 讀到標題，日期與核取方塊的原始值印出來 |
| A3 | 用 `RAW` 在第一個空白列寫一筆消息：日期 `2026-12-24`、`honor` 為 `true`；空白列的定義同 `convert.js` 的 `isBlankRow` | 讀回來的值相同，核取方塊仍是勾選狀態，沒有寫到最底下 |
| A4 | 一次 `values:batchUpdate` 同時改 `news` 與 `members` 各一格；再送一次其中一個範圍寫錯的 | 第一次兩格都改；第二次兩格都沒改（要嘛全成功、要嘛全不寫） |
| A5 | 依 id 找到 A3 那一列並刪除整列 | 只少那一列，下方資料與下拉選單、核取方塊都還在 |
| A6 | 用 `drive.file` 權限，把一張小圖上傳到使用者手動建立的測試資料夾 | 檔案出現在資料夾；失敗時印出錯誤，再做 A7 |
| A7 | 只有 A6 失敗才做：改用完整 `drive` 權限重新登入，再上傳一次 | 檔案出現在資料夾 |
| A8 | 用錯誤的 token 呼叫一次，再重新登入後重送 | 401 有被接住；重新登入後，同一筆資料送得出去 |
| A9 | 登出：呼叫 `google.accounts.oauth2.revoke` | 舊 token 再呼叫會得到 401 |
| B1 | 從瀏覽器查 Crossref `https://api.crossref.org/works/{doi}`，依序查 `10.4018/JGIM.318661`、`10.1177/0165551518782824`、`10.1109/InCIT60207.2023.10413100` | 沒有被 CORS 擋下；印出標題、作者、期刊、卷期頁、年份、類型 |
| B2 | 查中文期刊 `10.6656/MR.202101_40(1).CNI021`；Crossref 查不到時，再試 `https://doi.org/{doi}`，標頭 `Accept: application/vnd.citationstyles.csl+json` | 記錄兩邊各拿到什麼；查不到也算有結果 |

DOI 放進網址前要用 `encodeURIComponent`；多個 DOI 一個一個依序查，不要同時送。請求不帶 Email。

- [ ] **Step 4:** 使用者在瀏覽器逐項按過，把結果貼回來；整理成 `spike/RESULTS.md`，另外寫一段「和 `src/data/publications.json` 現有資料比對，Crossref 的卷期頁與作者格式差在哪裡」
- [ ] **Step 5:** 只 commit 到 `spike/admin-google`，**不合併、不 push 到 main**。確認 `git status` 沒有 `spike/config.js`

**看結果怎麼決定**

- A1～A5 有任何一項失敗：停下來，重新討論設計
- A6 失敗、A7 通過：正式版用完整 `drive` 權限，先跟使用者確認可以接受
- B1 失敗：DOI 帶入取消，著作全部手動填
- B2 兩邊都查不到：中文期刊維持手動填，畫面提示「這個 DOI 查不到，請直接填寫」

---

# 階段 2：資料與前台

開始前，使用者已在**正式與測試**試算表加好兩個欄位：`news` 的 `related_id`、`undergrad_projects` 的 `video_url`。先確認，沒有就停下來。

### Task 2.1: 規則搬到 shared/

**Files:**
- Create: `shared/schema.js`、`shared/convert.js`、`shared/validate.js`（用 `git mv` 從 `scripts/sync/` 搬）
- Modify: `scripts/sync/index.js`、`package.json`
- Test: `tests/shared/validate.test.js`

**Interfaces:**
- Produces: `TABS`；`toRecords(rows, fields)`、`missingFields(rows, fields)`；`validate(data) → { errors: string[], warnings: string[] }`，名稱與行為都不變

- [ ] **Step 1:** `package.json` 加 `"test": "node --test \"tests/**/*.test.js\""`。先對搬家前的 `scripts/sync/validate.js` 寫現況測試，測試檔提供 `emptyData()`（每個分頁空陣列，professor 含 `name`、`title`、`photo` 三列）：

```js
test('基本資料齊全時沒有錯誤', () => {
  assert.deepEqual(validate(emptyData()).errors, [])
})
test('成員 id 結尾和身分不一致是錯誤', () => {
  const data = emptyData()
  data.members = [{ id: 'm-2025-chen-pohan-ms', degree: 'phd', name_zh: '陳柏翰' }]
  assert.equal(validate(data).errors.length, 1)
})
test('計畫列了不存在的成員是錯誤', () => {
  const data = emptyData()
  data.projects = [{ id: 'p-202608-1', member_ids: 'm-none' }]
  assert.match(validate(data).errors[0], /m-none/)
})
```

- [ ] **Step 2:** `npm test`，預期全部通過（這是現況）
- [ ] **Step 3:** 搬檔案、改 import，測試也改成 import `shared/validate.js`
- [ ] **Step 4:** `npm test` 通過；`npm run sync` 成功，且 `git diff --stat src/data` 除了 `meta.json` 與試算表真的有改的內容外沒有差異；`npm run build` 成功
- [ ] **Step 5:** Commit：`refactor: 欄位與檢查規則搬到 shared，供後台共用`

### Task 2.2: 新欄位與警告

**Files:**
- Modify: `shared/schema.js`、`shared/validate.js`、`docs/templates/student/news.csv`、`docs/templates/student/undergrad_projects.csv`
- Create: `shared/related.js`
- Test: `tests/shared/validate.test.js`、`tests/shared/related.test.js`

**Interfaces:**
- Produces（`shared/related.js`）：`splitUrls(text) → string[]`、`isHttpUrl(url) → boolean`、`isYoutubeUrl(url) → boolean`、`splitNames(text) → string[]`、`isMemberId(token) → boolean`

- [ ] **Step 1:** 寫測試：

```js
test('論文網址用換行分隔，去掉空白行與前後空白', () => {
  assert.deepEqual(splitUrls(' https://a.tw/1 \n\nhttps://b.tw/2'), ['https://a.tw/1', 'https://b.tw/2'])
  assert.deepEqual(splitUrls(undefined), [])
})
test('只接受 YouTube 網址', () => {
  for (const url of ['https://youtu.be/abc', 'https://www.youtube.com/watch?v=abc', 'https://m.youtube.com/watch?v=abc'])
    assert.equal(isYoutubeUrl(url), true)
  for (const url of ['http://youtu.be/abc', 'https://youtube.com.evil.tw/x', 'abc', ''])
    assert.equal(isYoutubeUrl(url), false)
})
test('成員可以用半形逗號、全形逗號、頓號分隔', () => {
  assert.deepEqual(splitNames('m-2025-chen-pohan-ms、王小明，李小華, 林采穎'), ['m-2025-chen-pohan-ms', '王小明', '李小華', '林采穎'])
})
test('分得出成員 id 和姓名', () => {
  assert.equal(isMemberId('m-2025-chen-pohan-ms'), true)
  assert.equal(isMemberId('王小明'), false)
})
```

- [ ] **Step 2:** 在 `validate.test.js` 加測試：下列情況 `errors` 為空、`warnings` 各一條且含該筆 id
  - news 的 `related_id: 'u-9999-1'` 找不到對象（對象是 members 或 undergrad_projects 的 id）
  - undergrad_projects 的 `video_url: 'https://vimeo.com/1'`
  - members 的 `thesis_url: 'https://a.tw/1\nabc'`
  - undergrad_projects 的 `members: 'm-2099-none-ms'` 找不到；以及對到 `show: false` 的成員
- [ ] **Step 3:** `npm test`，預期新測試失敗
- [ ] **Step 4:** `schema.js` 的 news 加 `related_id: 'text'`、undergrad_projects 加 `video_url: 'text'`；實作 `related.js` 與四種警告；兩份 CSV 範本補上標題
- [ ] **Step 5:** `npm test` 通過；`npm run sync` 成功，`src/data/news.json` 有 `related_id`、`undergrad_projects.json` 有 `video_url`
- [ ] **Step 6:** Commit：`feat: 新增獲獎關聯與專題影片欄位`

### Task 2.3: 前台顯示

**Files:**
- Modify: `shared/related.js`、`src/utils/content.js`、`src/views/UndergradView.vue`、`src/views/ThesesView.vue`、`src/views/ProjectDetailView.vue`、`src/locales/zh.json`、`src/locales/en.json`
- Test: `tests/shared/related.test.js`

**Interfaces:**
- Consumes: Task 2.2 的 `splitNames`、`isMemberId`、`splitUrls`、`isHttpUrl`、`isYoutubeUrl`
- Produces（`shared/related.js`）：`memberNames(text, members, lang) → string[]`、`isAwarded(id, news) → boolean`、`thesisLinks(text) → { url: string, host: string, isNdltd: boolean }[]`
- `src/utils/content.js` 用 JSON 資料包一層供元件使用，元件不直接讀 JSON

- [ ] **Step 1:** 寫測試：

```js
const members = [
  { id: 'm-2025-chen-pohan-ms', name_zh: '陳柏翰', name_en: 'Po-Han Chen' },
  { id: 'm-2026-1-ms', name_zh: '黃子軒', name_en: '' },
]
test('成員 id 依語言換成姓名，純姓名照原樣', () => {
  const text = 'm-2025-chen-pohan-ms、許家瑜、m-2026-1-ms'
  assert.deepEqual(memberNames(text, members, 'zh'), ['陳柏翰', '許家瑜', '黃子軒'])
  assert.deepEqual(memberNames(text, members, 'en'), ['Po-Han Chen', '許家瑜', '黃子軒'])
})
test('找不到的 id 略過，不顯示 id', () => {
  assert.deepEqual(memberNames('m-2099-none-ms、許家瑜', members, 'zh'), ['許家瑜'])
})
test('只有 Award 而且連到這個對象才算獲獎；舊資料沒有欄位也不報錯', () => {
  assert.equal(isAwarded('u-2026-1', [{ category: 'Award', related_id: 'u-2026-1' }]), true)
  assert.equal(isAwarded('u-2026-1', [{ category: 'News', related_id: 'u-2026-1' }]), false)
  assert.equal(isAwarded('u-2026-1', [{ category: 'Award' }]), false)
  assert.equal(isAwarded('', [{ category: 'Award', related_id: '' }]), false)
})
test('論文連結分出臺灣博碩士論文與其他網站，不完整的網址略過', () => {
  assert.deepEqual(thesisLinks('https://hdl.handle.net/11296/abc\nhttps://ir.lib.ncu.edu.tw/x\nabc'), [
    { url: 'https://hdl.handle.net/11296/abc', host: 'hdl.handle.net', isNdltd: true },
    { url: 'https://ir.lib.ncu.edu.tw/x', host: 'ir.lib.ncu.edu.tw', isNdltd: false },
  ])
})
```

`isNdltd`：主機是 `ndltd.ncl.edu.tw`，或網址是 `hdl.handle.net/11296/` 開頭。

- [ ] **Step 2:** `npm test`，預期失敗；實作後通過
- [ ] **Step 3:** 專題研究頁：題目旁在獲獎時顯示標籤，沿用消息頁 `.tag .tag-award` 的樣式與 `categories.Award` 的文字；`isYoutubeUrl(video_url)` 時顯示「觀看影片 ↗」／「Watch video ↗」，新分頁開啟、`rel="noopener"`；成員姓名改用 `memberNames`，中文以頓號、英文以逗號加空格接起來
- [ ] **Step 4:** 學位論文頁：獲獎標籤放在學位標籤旁；每個論文連結各一個，`isNdltd` 用現有的 `theses.link` 文字，其他顯示 `host`
- [ ] **Step 5:** `ProjectDetailView.vue` 的 `memberLabel` 改用 `content.js` 的 `classYear`（+1911），移除 +1912
- [ ] **Step 6:** 用本機暫時改 JSON 的方式檢查有獲獎、有影片、兩個論文網址的樣子，中英文、深淺色、390px 與 1360px 都看過；檢查完 `git checkout src/data` 還原
- [ ] **Step 7:** 把 `src/data/news.json` 與 `undergrad_projects.json` 暫時換成沒有新欄位的舊版（`git show origin/main:src/data/news.json`），確認頁面正常、主控台沒有錯誤，再還原
- [ ] **Step 8:** `npm test`、`npm run build` 成功；Commit：`feat: 專題與學位論文顯示獲獎標籤、影片與多個論文網址`

### Task 2.4: 文件

**Files:** Modify `CLAUDE.md`、`README.md`、`docs/DEVELOPER.md`

- [ ] **Step 1:** `CLAUDE.md`：目錄加入 `shared/`、`tests/`；欄位表加 `related_id`、`video_url`；`thesis_url` 可放多個（換行分隔）；undergrad_projects `members` 可用成員 id 或姓名；新增的四種警告；專題研究、學位論文、計畫詳情的顯示規則
- [ ] **Step 2:** `README.md`、`docs/DEVELOPER.md`：同樣的填寫規則，以及 `npm test` 的用途。後台的內容等階段 3 再寫
- [ ] **Step 3:** Commit：`docs: 同步獲獎關聯、專題影片與多個論文網址的規則`

合併到 main 前，列出改了什麼、測了什麼，等使用者同意。
