# 階段 5：消息、成員、研究計畫、研究著作 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在後台新增、修改、刪除消息、成員、研究計畫、研究著作，含成員照片、論文得獎與跨領域合作。

**Architecture:** 新增第四種表單 `record`：一筆資料一個表單，用 `id` 對應試算表的一列。存檔層改成「一組操作」（新增、修改、刪除），同一份試算表合成一次 `batchUpdate`。中間畫面沿用階段 3 的 iframe，前台元件只把 `data-edit="sheet:…"` 換成 `data-edit="分頁:id"`。

**Tech Stack:** 沿用階段 4，不新增依賴。

**Spec:** `docs/admin/admin-design.md`「各種資料的欄位」「讀寫試算表的規則」；畫面 `docs/admin/admin-preview.html`

## Global Constraints

- `admin-plan.md`、`admin-plan-3.md`、`admin-plan-4.md` 的 Global Constraints 全部適用；分支 `feat/admin-records`，從最新的 main 開
- 前台的畫面與行為不得改變。允許的前台修改只有 `data-edit` 的值，以及照片改用 `photoUrl`
- 介面不出現 id、分頁名稱、英文代碼。選項文字讀 `src/locales/zh.json`，不另寫一份
- id 一產生就不變；使用者看不到也改不了
- 後台不認得的欄位（`edit_url`、備註）不可動到
- 不做「新增多筆」與 DOI 帶入（階段 6）；歷屆專題與專欄仍在試算表修改（階段 7、8）
- `App.vue` 已經很長：這個階段的表單邏輯放新檔案，不再往 `App.vue` 加

## Review Focus

1. 新增時斷線、其實已經存進去：再按一次不能變成兩筆（Task 5.1）
2. 刪除還被引用的成員：要擋下並列出是哪幾筆（Task 5.1、5.4）
3. 著作在教授試算表、新的合作領域在學生試算表：第二步失敗時，再存一次不能重複新增領域（Task 5.3）
4. 試算表既有的寫法，例如 `hci,healthcare, consumer-behavior`（逗號後有空格）：打開沒動過不能算有變更，也不能擋存檔（Task 5.3）
5. 消息從「獲獎」改成別的分類：獲獎的人、得獎對象、首頁精選要一起清空（Task 5.2）

## 檔案分工

| 路徑 | 負責什麼 |
| --- | --- |
| `admin/src/records.js` | 四種資料的欄位、必填、出現條件、預設值、清單上的名稱 |
| `admin/src/lib/ids.js` | 產生 id |
| `admin/src/lib/refs.js` | 誰引用了誰 |
| `admin/src/lib/ops.js` | 一組操作 → 要寫的內容、衝突、`batchUpdate` 請求 |
| `admin/src/lib/convert.js` | 試算表的值 ↔ 表單的值（民國年、多選、多個網址…） |
| `admin/src/useRecordForm.js` | 打開、草稿、存檔、刪除的流程 |
| `admin/src/components/RecordPanel.vue`、`RecordList.vue`、`fields/*.vue` | 畫面 |

---

### Task 5.1: 新增、修改、刪除的存檔層

**Files:**
- Create: `admin/src/lib/ids.js`、`refs.js`、`ops.js`
- Modify: `admin/src/store.js`
- Test: `tests/admin/ids.test.js`、`refs.test.js`、`ops.test.js`

**Interfaces:**
- Produces:
  - `ids.js`：`makeId(tab, values, usedIds, now) → string`
  - `refs.js`：`references(tab, id, records) → { tab, id, title }[]`
  - `ops.js`：`planOps({ rowsByTab, ops, force }) → { status: 'write' | 'same' | 'conflict' | 'missing', writes, conflicts }`、`applyOps(rowsByTab, writes) → rowsByTab`、`opRequests({ info, rowsByTab, writes }) → requests[]`
  - 操作：`{ type: 'insert', tab, id, values }`、`{ type: 'update', tab, id, opened, values }`、`{ type: 'delete', tab, id, opened }`
  - `store.js`：`saveOps({ ops, force }) → { status, … }`（格式同 `saveRecords`）。`saveRecords` 改成呼叫它，行為不變

- [ ] **Step 1:** 寫 `makeId` 的測試（`now` 是 2026-12-29 14:05）：

| 分頁 | 輸入 | 結果 |
| --- | --- | --- |
| news | `date: '2026-12-24'`，已有 `n-20261224-1` | `n-20261224-2` |
| projects | `start: '2026-08'`，已有 `p-202608-pt` | `p-202608-1` |
| members | `entry_year: 2026, name_en: 'Yi-Pei Lu', degree: 'ms'` | `m-2026-lu-yipei-ms` |
| members | 同上，但這個 id 已存在 | `m-2026-lu-yipei-2-ms` |
| members | `entry_year: 2026, name_en: '', degree: 'ms'`，已有 `m-2026-1-ms` | `m-2026-2-ms` |
| members | `name_en: 'Orianna', entry_year: 2024, degree: 'ms'` | `m-2024-orianna-ms` |
| publications | 無 | `pub-20261229-1405-1` |
| collab_fields | `name_en: 'Public Health'` | `public-health` |
| collab_fields | `name_en: 'Other'` 或空白 | `field-1` |

成員英文名的規則：最後一個字是姓，放前面；其餘去掉連字號接在一起。產生的成員 id 都要以 `-身分` 結尾，並通過 `shared/validate.js`

- [ ] **Step 2:** 寫 `references` 的測試：成員被 `projects.member_ids`、`undergrad_projects.members`（可能混著姓名）、`columns.author_ids`、`news.related_id` 引用都要找到；沒有人引用是空陣列；`m-2025-chen-ms` 不可誤中 `m-2025-chen-ms-2` 這種只有開頭相同的
- [ ] **Step 3:** 寫 `planOps` 的測試：
  - 新增寫在第一個空白列（只有未勾核取方塊的列也算空白），兩筆新增用不同的列，空白列不夠時接在最後
  - 新增的 id 已在試算表且內容相同 → 不再寫；id 相同但內容不同 → `status: 'conflict'`，標明 `idTaken: true`
  - 修改沿用 `planSave`：只寫自己改過的格子，同一格被別人改過才是衝突
  - 刪除：打開後被別人改過 → 衝突；已經不在了 → 視為已刪除
  - 一次新增一位成員、新增一則消息、刪除另一則消息：請求順序是改格子與新增在前、刪除在後且由下往上；`applyOps` 套用後其他列的內容與順序不變
- [ ] **Step 4:** 跑測試確認失敗，再實作。新增時布林欄位一律寫 `true` 或 `false`；其他空白的格子不寫。日期寫天數並設定日期格式
- [ ] **Step 5:** `saveOps`：重新讀 → `planOps` → 刪除前用剛讀到的資料檢查 `references`，有人引用就回傳 `invalid` 並列出 → `validate` 只擋新造成的錯誤 → 一次寫入 → 再讀一次確認。`references` 需要的分頁在另一份試算表時也要重新讀
- [ ] **Step 6:** `idTaken` 時由呼叫端產生下一個 id 再存一次，最多三次
- [ ] **Step 7:** `npm test` 通過，階段 3、4 的測試都不能壞。用測試複本對 news 新增、修改、刪除各一次，確認日期顯示為日期、`honor` 仍是核取方塊、下拉選單還在。id 欄在試算表出現格式警告時記下來回報。Commit：`feat: 後台可以新增、修改、刪除一列`

### Task 5.2: 表單框架與消息

**Files:**
- Create: `admin/src/records.js`、`admin/src/lib/convert.js`、`admin/src/useRecordForm.js`、`admin/src/components/RecordPanel.vue`、`RecordList.vue`、`ConfirmDialog.vue`、`fields/ChoiceField.vue`、`DateField.vue`、`CheckField.vue`、`SelectField.vue`
- Modify: `App.vue`、`SideMenu.vue`、`SitePreview.vue`、`lib/previewData.js`、`preview/main.js`、`preview.css`；前台 `NewsRow.vue`、`HomeHonors.vue`
- Test: `tests/admin/records.test.js`、`convert.test.js`、`previewData.test.js`

**Interfaces:**
- Produces:
  - `records.js`：`RECORDS[tab] = { label, page, path(values), titleOf(record), fields, defaults(records, now) }`；欄位 `{ key, label, input, languages, required?, showIf?(values), clearWhenHidden?, hint? }`，`required` 可以是函式
  - `convert.js`：`recordToForm(tab, record)`、`formToRecord(tab, values)`、`changedFields(tab, values, opened) → string[]`
  - `previewData.js`：多接受 `drafts: { tab, id, values, isNew }[]`，多回傳 `offTargets`（未公開的項目）

- [ ] **Step 1:** 寫測試：每種資料來回轉換一次內容不變；`changedFields` 對沒動過的資料是空陣列；`showIf` 為假的必填欄位不檢查；`clearWhenHidden` 的欄位在隱藏時存成空白
- [ ] **Step 2:** 消息的欄位：

| 欄位 | 填法 | 必填 |
| --- | --- | --- |
| 分類 | 按鈕，文字讀 `categories` | 是 |
| 日期 | 日期選擇，預設今天 | 是 |
| 標題（中英） | 一行 | 中文 |
| 獲獎的人 | 教授、博士生、碩士生、專題生；分類是獲獎時出現 | 出現時 |
| 得獎的專題 | 選單「年份　題目」；獲獎的人是專題生時出現 | 否 |
| 得獎的學位論文 | 選單「姓名　論文題目」，列出該身分的畢業生；獲獎的人是博士生或碩士生時出現 | 否 |
| 放到首頁「成就與榮譽」 | 勾選；分類是獲獎時出現。提示「首頁最多顯示 5 則，目前已勾 N 則」 | 否 |
| 摘要（中英）、相關連結 | 多行、網址 | 否 |

獲獎的人改變時，已選的得獎對象若不適用就清空。兩個得獎對象寫同一欄 `related_id`

- [ ] **Step 3:** 左邊選單：消息與獲獎頁有「＋ 新增消息」與「全部消息」。「全部消息」在右側列出每一筆（日期、分類、標題），可以搜尋，點了打開表單；未儲存的標「未儲存」。其他三種資料之後沿用同一個 `RecordList`
- [ ] **Step 4:** 前台 `NewsRow`、首頁精選獎項的 `data-edit` 改成 `news:<id>`，點了打開那一則。新增時中間畫面立刻出現這一筆並捲過去。連結本身在後台不換頁
- [ ] **Step 5:** 表單底部：「刪除」（新增時不顯示）、「放棄」「儲存」。刪除先跳出確認：「刪除『標題』？明天凌晨 3 點更新後會從網站消失」。刪除後顯示「已刪除」，並寫「可以到『等待上線』還原」
- [ ] **Step 6:** 草稿的 key 是 `news:<id>` 或 `news:new`，新增的草稿連同產生的 id 一起存：斷線後再存一次用同一個 id。離開前詢問、登入過期、衝突的處理都和階段 4 相同
- [ ] **Step 7:** `npm test`、`npm run build`；用測試複本新增一則獲獎消息連到現有專題，中間的專題研究頁要出現「獲獎」標籤；再改分類、刪除。Commit：`feat: 後台可以管理消息與獲獎`

### Task 5.3: 研究計畫與研究著作

**Files:**
- Create: `fields/MonthField.vue`、`PillsField.vue`、`PeopleField.vue`、`CollabField.vue`、`admin/src/lib/collab.js`
- Modify: `records.js`、`lib/convert.js`、`useRecordForm.js`；前台 `ProjectList.vue`、`ProjectDetailView.vue`、`PublicationList.vue`、`FeaturedPublications.vue`
- Test: `tests/admin/collab.test.js`、`records.test.js`、`convert.test.js`

**Interfaces:**
- Produces（`collab.js`）：`collabGroups(records) → { group, fields: { id, name }[] }[]`、`resolveCollab({ chosen, added, records, now }) → { ids, inserts }`（同名就用現有的，不分大小寫與前後空白）

- [ ] **Step 1:** 寫測試：`hci,healthcare, consumer-behavior` 讀成三項，沒動過時 `changedFields` 是空的；存檔時寫成半形逗號、不加空格；不認得的 id 保留，不會因為打開表單而消失。`resolveCollab`：新名稱和現有的相同時不新增；新增的 `inserts` 有 `id`、`name_zh`、`name_en`、`group`；同一次新增兩個同名只算一個
- [ ] **Step 2:** 研究計畫的欄位：

| 欄位 | 填法 | 必填 |
| --- | --- | --- |
| 狀態 | 按鈕：執行中、已結案 | 是 |
| 計畫名稱（中英） | 一行 | 中文 |
| 開始年月、結束年月 | 年、月兩個選單（不用瀏覽器的月份元件，Safari 不支援）；結束可清空，提示「空白顯示『迄今』」；早於開始時擋下 | 開始 |
| 主持人（中英） | 新增時預設帶入教授姓名 | 否 |
| 補助單位（中英）、計畫編號 | 一行；補助單位可從用過的選 | 否 |
| 本室研究領域 | 按鈕複選 | 否 |
| 跨領域合作 | 見 Step 4 | 否 |
| 摘要、詳細介紹、研究成果（中英） | 多行；詳細介紹與研究成果旁有「看詳情頁」，中間畫面開到該計畫的詳情頁 | 否 |
| 參與成員 | 搜尋姓名、勾選；同一人有兩段學籍時註明身分與入學年 | 否 |

- [ ] **Step 3:** 研究著作的欄位（教授試算表）：類型（按鈕）、標題、作者、期刊或會議、年份（西元四位數）必填；卷期頁、DOI、論文網址、作者角色、收錄等級、本室研究領域、跨領域合作、標籤選填；「有研究生共同作者」「列為代表著作」勾選。
  - 作者提示「英文用半形逗號加空格分隔，中文用頓號」
  - DOI 貼上完整網址時自動去掉 `https://doi.org/`；和現有著作的 DOI 或標題相同時提醒，不擋
  - 作者角色可選「不填」
  - 收錄等級用按鈕複選：SSCI、SCI、TSSCI、EI、Scopus、Q1～Q4，加上現有資料用過的；存成半形逗號分隔
- [ ] **Step 4:** 跨領域合作：先選學群（18 個，和前台同一份清單），再選這個學群已有的領域名稱，或「＋ 新增領域名稱」（中文必填、英文選填）。可以加好幾個，選好的列在上面，可以移除。學群清單目前在 `content.js` 與 `validate.js` 各一份，搬到 `shared/` 共用，前台結果不變
- [ ] **Step 5:** 存檔：計畫與新領域在同一份試算表，合成一次。著作先存新領域、再存著作；著作失敗時保留表單並記住領域已存好，再存一次只存著作
- [ ] **Step 6:** 前台元件 `data-edit` 改成 `projects:<id>`、`publications:<id>`。在清單點計畫標題是打開表單，不進詳情頁
- [ ] **Step 7:** `npm test`、`npm run build`；用測試複本新增計畫（含新的合作領域與成員）、新增著作（含另一個新領域），在寫著作那一步把網路切斷再重存，確認領域只有一筆、`edit_url` 沒有變。Commit：`feat: 後台可以管理研究計畫與著作`

### Task 5.4: 成員

**Files:**
- Create: `fields/YearField.vue`、`UrlsField.vue`、`AwardsField.vue`
- Modify: `records.js`、`useRecordForm.js`、`fields/PhotoField.vue`、`lib/previewData.js`、`preview/main.js`；前台 `MemberCard.vue`、`HeroTeam.vue`、`PeopleView.vue`、`ThesesView.vue`（照片改用 `photoUrl`、`data-edit` 改成 `members:<id>`）
- Test: `tests/admin/records.test.js`、`convert.test.js`、`photo.test.js`

- [ ] **Step 1:** 寫測試：入學年試算表 `2025` ↔ 表單 `114`，畢業年 `115` 兩邊相同；民國年只接受 1～3 位數字，輸入 `2025` 時提示「請填民國年，例如 114」；論文網址多行 ↔ 多格，空白的去掉；論文得獎產生的消息：`title_zh` 是「鄭惠文獲最佳論文獎」，`award_to` 等於身分、`related_id` 是成員 id、`category` 是 `Award`；有英文姓名與英文獎名時 `title_en` 是 `Hui-Wen Cheng Received Best Paper Award`，缺一個就空白
- [ ] **Step 2:** 欄位：

| 欄位 | 填法 | 必填 |
| --- | --- | --- |
| 照片 | 沿用 `PhotoField`：正方形、以圓形預覽，建議 600×600 以上，最大 1200×1200；可以「移除照片」 | 否 |
| 中文姓名、英文姓名 | 英文提示「例如 Yi-Pei Lu。空白時網站只顯示中文」 | 中文 |
| 身分 | 按鈕：博士生、碩士生、交換生、專題生。已存檔的不能改，寫「身分存檔後不能改。碩士畢業後讀博士，請另外新增一筆」 | 是 |
| 狀態 | 按鈕：現任、已畢業 | 是 |
| 入學年 | 民國 | 是 |
| 畢業年 | 民國；已畢業時出現，狀態改回現任時清空；早於入學年時擋下 | 出現時 |
| 論文題目（中英）、論文網址 | 已畢業的博士生、碩士生才出現；網址可以加多個。改回現任時保留內容 | 否 |
| 論文得獎 | 同上才出現，見 Step 4 | 否 |
| 顯示在網站上 | 勾選，新增時預設勾。提示「姓名與照片會公開，請先取得本人同意」 | 否 |

- [ ] **Step 3:** 提醒但不擋：和現有成員同名；論文網址和另一位成員相同（列出是誰）
- [ ] **Step 4:** 論文得獎：列出已經連到這位成員的獲獎消息，每筆有「打開」，點了去改那一則。「＋ 新增得獎」填獎項名稱（必填）、英文名稱、日期（必填，預設今天）、要不要放首頁。存檔時和成員同一次寫入，自動新增消息；改獎項內容一律到那則消息改
- [ ] **Step 5:** 照片先上傳，檔名 `<成員 id>-日期-時間.jpg`，放「成員照片」資料夾，再和其他欄位一起寫。新成員先產生 id 再上傳。上傳成功、寫入失敗時，再存一次沿用已上傳的檔案
- [ ] **Step 6:** 沒公開的成員在中間畫面照樣出現，變淡並標「未公開」（`offTargets`），只在後台預覽有，前台元件不改判斷。前台不會列出的人（例如已結束的交換生、專題生）從「全部成員」打開
- [ ] **Step 7:** 刪除：被計畫、專題、專欄或獲獎消息引用時不能刪，列出「要先從這些地方移除」；消息、計畫的項目可以點開
- [ ] **Step 8:** `npm test`、`npm run build`；用測試複本：新增現任碩士生加照片、改成已畢業並填論文與得獎、把他加進計畫後試刪（要被擋下）、移除後刪除。Commit：`feat: 後台可以管理成員`

### Task 5.5: 等待上線

**Files:** Modify `lib/pending.js`、`PendingView.vue`；Test `tests/admin/pending.test.js`

- [ ] **Step 1:** 寫測試：`displayValue(tab, field, value, records)` 把代碼換成中文（身分、狀態、分類、作者角色）、入學年換成民國、id 換成姓名或名稱、勾選換成「是／否」；欄位名稱用 `records.js` 的中文
- [ ] **Step 2:** 四種資料都有「修改」與「還原」：新增的還原＝刪除（被引用時擋下並說明）；修改的還原＝寫回舊內容；刪除的還原＝用原本的 id 重新新增；改成未公開的還原＝改回公開。還原後可以「復原」，多筆還原照舊
- [ ] **Step 3:** 還原多筆時先還原「被引用的」再還原「引用別人的」，刪除則相反，避免因為順序被擋下
- [ ] **Step 4:** 跨領域合作只列出，不放按鈕，寫「跟著計畫或著作一起新增」
- [ ] **Step 5:** 中間畫面上方的提示改成「歷屆專題、專欄請先在試算表修改」。`npm test`；Commit：`feat: 等待上線支援四種資料的還原`

### Task 5.6: 文件與總檢查

- [ ] **Step 1:** 更新 `CLAUDE.md`（id 規則改為架構書的格式、四種資料的後台規則、新增檔案）、`README.md`（後台可以管理的內容）、`docs/DEVELOPER.md`（怎麼替 `records.js` 加欄位）。寫明：教授用 Google 表單修改同一篇著作時，會蓋掉後台改過的內容
- [ ] **Step 2:** `npm test`、`npm run build`。公開頁面的程式不含後台與 Google（做法同 `admin-plan-3.md` Task 3.7 Step 3）
- [ ] **Step 3:** 公開頁面和 main 逐頁比對（中英文、1360px 與 390px，含計畫詳情、`?tab=pubs`、學位論文），畫面完全相同
- [ ] **Step 4:** 用測試複本做完各種操作後，跑不寫檔的同步檢查，零錯誤
- [ ] **Step 5:** 請使用者照這份清單各試一次：新增獲獎消息、新增成員含照片、新增計畫、新增著作、刪除、還原。Commit：`docs: 後台階段 5`。**不合併到 main**，列出改了什麼、測了什麼、和計畫不同的地方
