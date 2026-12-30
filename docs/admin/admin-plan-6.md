# 階段 6：新增多筆與 DOI 帶入 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 著作貼上 DOI 就能帶入資料；消息、成員、研究計畫、研究著作可以一次新增多筆，一次寫入。

**Architecture:** DOI 由瀏覽器直接查 Crossref，轉換規則是純函式。新增多筆是後台的一整頁（`#/batch/<分頁>`），每筆一張卡片，欄位沿用 `records.js` 與現有的輸入元件。單筆新增與多筆新增共用同一個存檔函式，斷線的處理只寫一份。

**Tech Stack:** 沿用階段 5，加上 Crossref REST API（不需要金鑰）。不新增依賴。

**Spec:** `docs/admin/admin-design.md`「新增多筆」「DOI 帶入」；`docs/admin/spike-results.md` 的 Crossref 比對表；畫面 `docs/admin/admin-preview.html`

## Global Constraints

- 前面各階段計畫的 Global Constraints 全部適用；分支 `feat/admin-batch`，從最新的 main 開
- 不修改公開前台的任何檔案
- 不做從 Excel 或其他格式貼上
- Crossref 的請求不帶 Email 或任何個人資料；多個 DOI 一個一個依序查
- Crossref 查不到或連不上時，都可以手動填完並存檔
- 提醒（複製來的欄位、同名、DOI 重複）一律不擋存檔；只有必填與格式會擋

## Review Focus

1. 多筆存檔時斷線、其實已經存進去，改了其中一筆再存：每一筆都不能重複（Task 6.2）
2. 查詢途中改了 DOI 或移除那一筆：晚到的結果不能填進錯的卡片（Task 6.1、6.3）
3. 使用者已經自己填了標題，再帶入 DOI：不能蓋掉他填的內容（Task 6.1）
4. 同一批裡兩筆產生同樣的 id（同名成員、同一天的消息、同一分鐘的著作）（Task 6.2）
5. DOI 本身含括號（`10.6656/MR.202101_40(1).CNI021`），或貼上時帶著網址、句點、中文標點（Task 6.1）

---

### Task 6.1: DOI 帶入（先用在單筆新增著作）

**Files:**
- Create: `admin/src/lib/doi.js`、`admin/src/crossref.js`、`admin/src/components/fields/DoiField.vue`
- Modify: `admin/src/records.js`、`useRecordForm.js`、`components/RecordPanel.vue`
- Test: `tests/admin/doi.test.js`

**Interfaces:**
- Produces：
  - `doi.js`：`parseDois(text) → string[]`、`fromCrossref(message) → { type, title, authors, venue, year, details }`、`mergeImported({ values, imported, replaceable }) → { values, locked, kept }`
  - `crossref.js`：`lookupDoi(doi, signal) → Promise<{ status: 'found', values } | { status: 'notFound' } | { status: 'network' }>`

- [ ] **Step 1:** 寫 `parseDois` 的測試：
  - `https://doi.org/10.4018/JGIM.318661` → `10.4018/JGIM.318661`（保留原本大小寫）
  - 換行、空格、半形與全形逗號、頓號、分號分隔都能拆成多個
  - `10.6656/MR.202101_40(1).CNI021` 完整保留；`（10.4018/JGIM.318661）。` 去掉外圍標點
  - 重複的只留一個（不分大小寫）；沒有 DOI 是空陣列
- [ ] **Step 2:** 寫 `fromCrossref` 的測試，資料用階段 1 查過的三篇（把 Crossref 回應的必要欄位存成測試資料，測試時不連網路）：

| DOI | 要得到的結果 |
| --- | --- |
| `10.4018/JGIM.318661` | 標題是「主標題: 副標題」；`details` 是 `Vol. 31, No. 1, pp. 1–21` |
| `10.1177/0165551518782824` | 年份 2019（先用 `published-print`，沒有才用 `issued`） |
| `10.1109/InCIT60207.2023.10413100` | 類型 `conference`；`details` 是 `Chiang Rai, Thailand, pp. 86–91` |

  另外測：頁碼的 `-` 換成 `–`；只有文章編號時不加 `pp.`；作者是 `given family` 以 `, ` 相接，只有 `name` 的用 `name`；標題裡的 HTML 標籤去掉、`&amp;` 還原；缺少的欄位是空字串；不認得的類型是空字串
- [ ] **Step 3:** 寫 `mergeImported` 的測試：空白的、之前帶入的、複製來還沒改的（`replaceable`）會換成新的並鎖定；使用者自己填的保留，列在 `kept`；帶入值是空白的欄位不鎖定
- [ ] **Step 4:** 跑測試確認失敗，再實作。查詢 `https://api.crossref.org/works/` 加上 `encodeURIComponent(doi)`，15 秒逾時；404 是 `notFound`，其他錯誤是 `network`
- [ ] **Step 5:** 著作表單的 DOI 移到最上面，旁邊放「帶入」按鈕，貼上時自動查。查詢中顯示「查詢中…」，改了 DOI 就取消上一次的查詢，結果只用在同一個 DOI。DOI 仍然選填
- [ ] **Step 6:** 帶入的欄位反灰、不能改，上面一行「這些欄位由 DOI 帶入」與「資料有錯，我要修改」，按了整批解鎖。`kept` 有內容時提示「已保留你填的：標題」。鎖定狀態存進草稿

| 結果 | 提示 |
| --- | --- |
| `notFound` | 這個 DOI 查不到，請直接填寫 |
| `network` | 連不上 Crossref，可以稍後再按「帶入」，或直接填寫 |
| DOI 和現有著作相同 | 已經有這篇著作：「標題」，附「打開」 |

- [ ] **Step 7:** 編輯已存檔的著作也可以按「帶入」，但不會自動查；規則相同，已有內容的欄位都算使用者填的，不會被蓋掉
- [ ] **Step 8:** `npm test`、`npm run build`；請使用者用上面三個 DOI 與一個中文期刊的 DOI 各試一次。Commit：`feat: 著作可以用 DOI 帶入`

### Task 6.2: 多筆共用的存檔函式

**Files:**
- Create: `admin/src/saveNew.js`
- Modify: `admin/src/useRecordForm.js`
- Test: `tests/admin/saveNew.test.js`；`tests/admin/recordForm.test.js` 不改，必須照樣全部通過

**Interfaces:**
- Produces：`saveNew({ tab, entries, io, onProgress }) → Promise<{ status, entries, savedIds?, … }>`。`entries` 每一項是 `{ key, values, newId, basis, sent, photo, uploaded, uploadedFor }`；回傳的 `entries` 帶著更新後的 id、送出紀錄與已上傳檔名，由呼叫端存進草稿

- [ ] **Step 1:** 把 `useRecordForm.save()` 裡「新增一筆」的流程（產生 id、送出紀錄、換身分時搬移、跨領域合作、論文得獎、照片上傳、`idTaken` 重試）搬到 `saveNew`，單筆新增改成呼叫它，傳一筆。修改已存檔的資料維持原本的流程。先確認 `recordForm.test.js` 全過，再往下做
- [ ] **Step 2:** 寫多筆的測試：
  - 兩位同名、同年、同身分的成員，id 不同；同一天三則消息流水號 1、2、3；同一分鐘三篇著作 id 不同
  - 兩筆計畫都新增「公共衛生」，領域只新增一筆，兩筆都連到它
  - 三筆寫進去但回應失敗，改第二筆再存 → 共三筆，第二筆是新內容
  - 三筆寫進去但回應失敗，移除第二筆再存 → 共兩筆，被移除的那一列在同一次寫入刪掉
  - 著作：新領域先存好、著作失敗，再存 → 領域不重複、著作不重複
  - 其中一筆會讓同步失敗 → 全部不寫，並指出是哪一筆
- [ ] **Step 3:** 跑測試確認失敗，再實作。全部的新增合成一次 `saveOps`。照片依序上傳，每上傳一張就記住檔名，中途失敗再存一次只傳剩下的
- [ ] **Step 4:** `npm test`；Commit：`refactor: 單筆與多筆新增共用同一個存檔流程`

### Task 6.3: 新增多筆的畫面

**Files:**
- Create: `admin/src/lib/batch.js`、`admin/src/useBatch.js`、`admin/src/components/BatchView.vue`、`BatchCard.vue`
- Modify: `App.vue`、`SideMenu.vue`、`lib/drafts.js`、`forms.js`（`knownDrafts`）、`records.js`
- Test: `tests/admin/batch.test.js`

**Interfaces:**
- Produces（`batch.js`）：`blankEntry(tab, records, now) → entry`、`copyEntry(tab, entry, records, now) → entry`、`touch(entry, key) → entry`、`confirmSame(entry, key?) → entry`、`copiedFields(tab, entry) → { key, label }[]`、`isEmptyEntry(tab, entry, records, now) → boolean`

- [ ] **Step 1:** 寫測試：
  - 複製後每個有內容的欄位列在 `copied`；改過或確認過的就移除；雙語欄位中英文分開算
  - 不複製：id、送出紀錄、照片、論文得獎、得獎對象、論文題目與網址、DOI，以及由 DOI 帶入的欄位
  - 沒填過任何東西的卡片算空白（預設值不算填過），存檔時略過；全部空白時不能存
- [ ] **Step 2:** 選單在「＋ 新增消息」下面加「＋ 新增多筆消息」，其他三種相同。打開後是一整頁，蓋住中間畫面與右側表單；左邊選單照常。離開前有未儲存內容時照樣詢問
- [ ] **Step 3:** 卡片：標題是「第 1 筆」加上名稱或標題，右邊「複製這筆」「移除」。欄位由 `records.js` 產生，依寬度排成多欄，中文與英文並排（不用切換分頁）；長欄位（摘要、詳細介紹、研究成果、照片、跨領域合作、參與成員、論文得獎）收在「更多欄位」裡，有內容或有錯誤時自動展開。沿用現有的輸入元件，不另外寫一套
- [ ] **Step 4:** 最下方固定一列：「＋ 複製上一筆再改」「＋ 新增空白一筆」、筆數、「全部存進試算表」。移除後可以「復原」，放回原本的位置；存檔、清空、換成別種資料之後「復原」要消失。最多 30 筆，到了就停用新增並說明
- [ ] **Step 5:** 複製來的欄位：灰字、虛線框，改過就恢復正常。卡片下方列出「和上一筆相同，還沒改：分類、日期」，每一項與整張卡片都有「確認相同」。按鈕類欄位也要看得出是複製來的
- [ ] **Step 6:** 著作的頁面最上方有一格「貼上 DOI (可以一次貼多個)」：每個 DOI 一張卡片，依序查，顯示「正在查第 2 個，共 5 個」。第一張卡片是空白的就先用掉。已經有的著作不加入，列在下面並附「打開」。查不到的照樣留一張只有 DOI 的卡片。查詢中可以「停止」。每張卡片的 DOI 也能單獨帶入，規則同 Task 6.1
- [ ] **Step 7:** 存檔前檢查全部卡片：有問題的格子變紅框，捲到第一個；上方寫「第 2 筆、第 5 筆還有必填沒填」，點了捲過去。同一批裡同名的成員、相同標題或 DOI 的著作也要提醒
- [ ] **Step 8:** 存好後清空，顯示「已存進試算表，共 5 筆，明天凌晨 3 點更新後會出現在網站上」與「看等待上線」。失敗時卡片內容不動
- [ ] **Step 9:** 整批存草稿，key 是 `batch:<分頁>`，含送出紀錄；照片不存，找回時寫「照片要重新選」。選單標「未儲存」。曾經送出但沒收到結果時按「全部不要」，沿用階段 5 的提示
- [ ] **Step 10:** 登入過期、斷線、id 被用掉的提示和單筆相同。390px 寬時欄位排成一欄，底部那列不能蓋住輸入框
- [ ] **Step 11:** `npm test`、`npm run build`；Commit：`feat: 後台可以一次新增多筆`

### Task 6.4: 文件與總檢查

- [ ] **Step 1:** 更新 `CLAUDE.md`、`README.md`、`docs/DEVELOPER.md`：新增多筆、DOI 帶入的規則與限制（華藝登記的中文期刊查不到）。id 格式表的「產生方式」改成後台自動產生，並補上沒有英文姓名與撞名的格式
- [ ] **Step 2:** `README.md` 改成以後台操作為主：開頭先寫後台能做什麼、怎麼登入，試算表的寫法移到後面，標明用在歷屆專題、專欄與後台不能用的時候。內容不刪
- [ ] **Step 3:** 總檢查同前幾個階段：公開頁面和 main 逐頁比對完全相同；公開頁面的程式搜尋不到 `crossref`、Google 網址與用戶端 ID；用測試複本操作後跑不寫檔的同步檢查，零錯誤
- [ ] **Step 4:** 請使用者用測試複本試：貼 5 個 DOI 一次存進去；複製上一筆新增 3 位成員；填到一半重新整理再找回來。Commit：`docs: 後台階段 6`。**不合併到 main**，列出改了什麼、測了什麼、和計畫不同的地方
