# 階段 9：整理跨領域合作、專欄系列與標籤 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 後台有一頁整理「跨領域合作」的領域：看得到每個領域用在哪些計畫與著作、改名稱前知道影響幾篇、把重複的領域合併成一個。教授專欄的系列與標籤也有同樣的整理頁。

**Architecture:** 領域在學生試算表的 `collab_fields`，計畫也在學生試算表，著作在教授試算表。改名稱只改一列，不用動計畫與著作。合併要跨兩份試算表，無法一次寫入，所以先改著作、再把計畫與刪除舊領域合成一次寫入；中途失敗時資料仍然正確，再按一次會接著做完。專欄的系列與標籤沒有自己的分頁，名稱直接寫在每一篇文章裡，所以改名稱與合併都是修改用到它的每一篇；全部在教授試算表的 `columns`，一次寫入。

**Tech Stack:** 沿用階段 8，不新增依賴。

**Spec:** 使用者需求（2026-12-30）：「可以編輯名稱（需顯示影響幾篇）、合併原本屬於不同標籤的計劃或著作」；「教授專欄的系列和標籤也需要和 task 9 相同的編輯欄位」

## Global Constraints

- 前面各階段計畫的 Global Constraints 全部適用；分支 `feat/admin-collab`，等階段 8 合併後從最新的 main 開
- 不修改公開前台的任何檔案，不改試算表欄位
- 領域的代號（id）永遠不變、介面看不到
- 影響的篇數一律從試算表現在的內容算，含還沒上線的修改
- 本機與其他網址只能用測試複本

## Review Focus

1. 合併到一半斷線（著作改了、計畫還沒）：不能有計畫或著作失去領域，再按一次要能做完（Task 9.2）
2. 確認合併的當下，別人剛好把舊領域加到另一篇計畫：那一篇也要換到，不能留下對不到的領域（Task 9.2）
3. 同一篇原本就同時有要合併的兩個領域：合併後只留一個（Task 9.1）
4. 有沒存的計畫或著作草稿還選著已經被合併的領域：再存時不能把舊領域寫回去（Task 9.3）
5. 改成和另一個領域一樣的名稱：要引導去合併，不能出現兩個同名的（Task 9.1）
6. 專欄改系列名稱的途中，別人剛好新增一篇同系列的文章：那一篇也要改到，不能留下舊名稱（Task 9.4）

---

### Task 9.1: 計算與合併規則

**Files:**
- Create: `admin/src/lib/collabTidy.js`
- Modify: `admin/src/lib/refs.js`、`admin/src/store.js`
- Test: `tests/admin/collabTidy.test.js`、`tests/admin/refs.test.js`

**Interfaces:**
- Produces：
  - `collabUsage(records) → [{ field, projects: Row[], publications: Row[], total }]`，用得多的在前，同數依名稱
  - `replaceFields(text, fromIds, toId) → string`
  - `mergeSteps({ fromIds, toId, records }) → { publications: op[], student: op[], total }`；`op` 是 `saveOps` 的操作
  - `nameTaken(name, id, records) → field | undefined`

- [ ] **Step 1:** 寫測試：
  - 同一篇同時有兩個要合併的領域，`total` 只算一篇；計畫與著作分開計數
  - `replaceFields('health,env,ai', ['health', 'ai'], 'medical')` 是 `medical,env`；原本已有 `medical` 時不重複；順序是第一次出現的位置；逗號後有空白也認得；只比對整個 id
  - 不能把領域合併到自己；`toId` 或 `fromIds` 已經不存在時回報是哪一個
  - 名稱比對不分大小寫與前後空白，中文與英文名稱都比；自己不算
- [ ] **Step 2:** `refs.js` 加上 `collab_fields` 被計畫與著作引用，`store.js` 刪除領域時重新讀兩份試算表。還有人用就擋下並列出是哪幾篇
- [ ] **Step 3:** 跑測試確認失敗，再實作。`npm test`；Commit：`feat: 跨領域合作的使用篇數與合併規則`

### Task 9.2: 存檔流程

**Files:**
- Create: `admin/src/useCollabTidy.js`
- Test: `tests/admin/collabTidyFlow.test.js`（用 `helpers/fakeSheet.js`）

- [ ] **Step 1:** 寫測試：
  - 改名稱、英文名稱、學群：只寫 `collab_fields` 那一列改過的格子；別人同時改過就顯示兩邊的內容讓使用者選，和其他表單相同
  - 合併前重新讀兩份試算表，用最新的內容產生操作；確認視窗顯示的篇數和最新的不同時不寫入，換成新的篇數請使用者再確認一次
  - 合併順序：先改著作；再把計畫、刪除舊領域合成一次寫入。沒有著作要改時跳過第一步
  - 第一步成功、第二步失敗：說明「著作已經換好，計畫還沒，請再按一次」，舊領域仍在；再按一次後全部換完、舊領域刪除
  - 任何一步寫進去但回應遺失：再按一次結果正確，不重複、不報錯
  - 第二步寫入前，別人把舊領域加到另一篇計畫：重新讀取後一起換掉。加到另一篇著作時，刪除會被擋下，自動回到第一步再做一次，最多三次
  - 只改 `collab_fields` 那一格，其他欄位不動
- [ ] **Step 2:** 跑測試確認失敗，再實作。儲存途中鎖住整頁，規則同其他表單
- [ ] **Step 3:** `npm test`；Commit：`feat: 跨領域合作可以改名稱與合併`

### Task 9.3: 畫面

**Files:**
- Create: `admin/src/components/CollabTidyView.vue`、`CollabMergeDialog.vue`
- Modify: `App.vue`、`SideMenu.vue`、`useRecordForm.js`、`useBatch.js`、`lib/pending.js`、`components/PendingView.vue`
- Test: `tests/admin/collabTidyFlow.test.js`、`pending.test.js`

- [ ] **Step 1:** 選單「研究成果」的「編輯」組加「整理跨領域合作」，打開後是一整頁（`#/collab`），位置與版面同新增多筆。沒有任何領域時寫「還沒有跨領域合作的領域。新增計畫或著作時就可以加」
- [ ] **Step 2:** 依學群分組列出全部領域，可以搜尋。每一列：核取方塊、名稱（中英文）、「3 篇：計畫 1、著作 2」、「編輯」。點篇數展開是哪幾篇，可以打開那一篇的表單。沒有人用的寫「沒有使用」，並有「刪除」
- [ ] **Step 3:** 編輯在原地展開：中文名稱（必填）、英文名稱、學群。改名稱時寫「會影響 3 篇：計畫 1、著作 2，網站上的標籤會一起換成新名稱」。和另一個領域同名時不能存，寫「已經有「醫療照護」，要合併嗎？」並附「合併」。英文空白時沿用現有的提醒
- [ ] **Step 4:** 勾兩個以上時，下方出現「合併選取的 2 個」。確認視窗：
  - 選擇保留哪一個，預設用得最多的
  - 顯示「合併後共 5 篇：計畫 2、著作 3」，並列出每一篇的標題與原本的領域
  - 說明「其他名稱會刪除，合併後不能自動復原」
  - 按鈕是「取消」「合併」
- [ ] **Step 5:** 還沒存的草稿：
  - 合併前，這台電腦有計畫或著作草稿選著要刪除的領域時列出來，合併後一起換成保留的領域
  - 其他電腦的草稿：存檔前發現選的領域已經不存在時擋下，寫「有一個跨領域合作已經被合併或刪除，請重新選」。單筆與新增多筆都要，還沒存的新名稱不算
- [ ] **Step 6:** 等待上線：合併寫成「醫療、健康 → 醫療照護」這樣看得懂的內容，計畫與著作的修改照常列出。刪除的領域還原後，不會自動加回原本的計畫與著作，要說明這件事
- [ ] **Step 7:** 編輯到一半關閉、換頁、登出前照樣先詢問。390px 寬與只用鍵盤都能完成。`npm test`、`npm run build`；Commit：`feat: 整理跨領域合作的頁面`

### Task 9.4: 整理專欄的系列與標籤

**Files:**
- Create: `admin/src/lib/columnTidy.js`、`admin/src/useColumnTidy.js`、`admin/src/components/ColumnTidyView.vue`
- Modify: `App.vue`、`SideMenu.vue`；Task 9.3 的列表與合併視窗改成可以共用，不要另外複製一份
- Test: `tests/admin/columnTidy.test.js`

**Interfaces:**
- Produces：
  - `seriesUsage(columns) → [{ key, zh, en, enVariants, rows, published, drafts }]`；`key` 是 `series_zh`，空白時用 `series_en`，和前台的篩選相同
  - `tagUsage(columns) → [{ zh, en, enVariants, rows, published, drafts }]`；用 `shared/related.js` 的 `tagPairs` 讀 `tags` 與 `tags_en`
  - `renameSeriesOps(columns, fromKeys, { zh, en }) → op[]`、`renameTagOps(columns, fromTags, { zh, en }) → op[]`；改名稱與合併是同一種操作，`from` 可以有好幾個

- [ ] **Step 1:** 寫測試：
  - 篇數含草稿，並分開計數（「3 篇，其中 1 篇是草稿」）
  - 改系列名稱時，用到它的每一篇中英文一起換；只寫有改變的格子，不動標題、文件連結、`edit_url`
  - 同一個系列在不同文章有不同英文名稱時列在 `enVariants`，存檔後統一成同一個
  - 合併系列後，每一篇都是保留的中英文名稱
  - 標籤 `AI, 健康,ai` 合併成 `AI` 後是 `AI,健康`；只比對整個標籤，改 `AI` 不能動到 `AI 倫理`
  - 標籤的中文與英文依位置配對：改名或合併時 `tags` 與 `tags_en` 在同一次寫入，其他標籤的英文不能錯位；`tags` 是 `AI,健康,ai`、`tags_en` 是 `AI,Health,` 時，合併成 `AI` 後是 `AI,健康` 與 `AI,Health`；全部沒有英文時 `tags_en` 是空白
  - 同一個標籤在不同文章有不同英文時列在 `enVariants`，存檔後統一
  - 只差大小寫的標籤分開列出，方便合併；只改大小寫（`ai` 改成 `AI`）可以存，不能被當成同名擋下
  - 標籤中文必填、英文選填，都不能有半形或全形逗號；系列中文名稱必填
  - 名稱和另一個系列或標籤相同時，引導去合併
- [ ] **Step 2:** 寫存檔流程的測試：
  - 寫入前重新讀 `columns`，用最新的內容產生操作；篇數和確認時不同就不寫入，請使用者看過新的篇數再確認
  - 別人只改了同一篇的其他格子時不算衝突；全部文章一次寫入，要嘛全部成功、要嘛都不寫
  - 寫進去但回應遺失，再按一次：認得出已經改好，不報錯
- [ ] **Step 3:** 跑測試確認失敗，再實作
- [ ] **Step 4:** 選單「教授專欄」的「編輯」組加「整理系列與標籤」（`#/column-tidy`）。頁面分「系列」「標籤」兩區，操作方式和「整理跨領域合作」相同：搜尋、篇數、點篇數展開文章、編輯名稱、勾選合併。系列與標籤都有中文與英文名稱，中文必填。沒有資料的區塊寫「還沒有系列」「還沒有標籤」
- [ ] **Step 5:** 改名稱前寫「會影響 3 篇文章，其中 1 篇是草稿」。有不同英文名稱時寫「這個系列目前有 2 種英文名稱：…，存檔後會統一」，標籤相同。不提供「刪除」，系列與標籤沒有文章使用時就會自己消失
- [ ] **Step 6:** 這台電腦有專欄草稿用到舊名稱時，存好後一起換成新名稱，草稿裡的其他內容不動
- [ ] **Step 7:** 頁面固定寫一行：「請不要再用 Google 表單重新送出舊文章，會把舊的系列與標籤寫回來」
- [ ] **Step 8:** 等待上線照常列出每一篇的修改，可以還原。`npm test`、`npm run build`；Commit：`feat: 整理專欄的系列與標籤`

### Task 9.5: 文件與總檢查

- [ ] **Step 1:** 更新 `CLAUDE.md`、`README.md`、`docs/DEVELOPER.md`、`docs/admin/admin-design.md`：怎麼改名稱與合併、合併的寫入順序。寫清楚合併後，舊的篩選連結（`?fields=舊領域`）會改成顯示全部成果；專欄的系列與標籤改名或合併後，舊連結（`?series=舊名稱`、`?tag=舊名稱`）會顯示沒有符合的文章，並有「清除篩選」
- [ ] **Step 2:** 總檢查同前幾個階段：公開頁面和 main 逐頁比對完全相同；用測試複本操作後跑不寫檔的同步檢查，零錯誤、沒有「不在 collab_fields 分頁裡」的警告
- [ ] **Step 3:** 請使用者用測試複本試：建三個領域分給兩個計畫與兩篇著作；改一個名稱；把兩個合併；專欄也改一個系列名稱、合併兩個標籤；到等待上線看結果。Commit：`docs: 後台階段 9`。**不合併到 main**，列出改了什麼、測了什麼、和計畫不同的地方
