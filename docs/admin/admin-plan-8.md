# 階段 8：教授專欄 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 教授在後台新增、修改專欄，按一下就建立並打開 Google 文件寫內文；每日更新讀不到文件時保留上次的內文，並在後台提醒。

**Architecture:** 在 `records.js` 加一種資料 `columns`，表單、草稿、存檔、鎖定沿用現有流程。後台用現有的 `drive.file` 權限在「專欄」資料夾建立 Google 文件，不增加權限。同步腳本把上次的 `columns.json` 當備用，讀不到的文件記在 `meta.json`，後台靠它提醒。

**Tech Stack:** 沿用階段 7，不新增依賴、不新增登入權限。

**Spec:** `docs/admin/admin-design.md`「教授專欄」。使用者已決定（2026-12-30）：內文留在 Google 文件，由後台建立；存檔時不檢查貼上的連結讀不讀得到，改成更新後提醒；讀不到時保留上次的內文

## Global Constraints

- 前面各階段計畫的 Global Constraints 全部適用；分支 `feat/admin-column`，等階段 7 合併後從最新的 main 開
- 登入權限維持 `spreadsheets` 與 `drive.file`，不增加
- 公開前台只能改 `ColumnView.vue`、`ColumnDetailView.vue` 的 `data-edit`，畫面與行為不變
- 不改試算表欄位；`doc_zh`、`doc_en` 不可出現在 `src/data/`
- 後台不刪除、不改寫任何 Google 文件的內容
- 教授的 Google 表單與 Apps Script 不動，兩種方式先並行
- 本機與其他網址建立的文件只能放測試資料夾

## Review Focus

1. 建立文件時斷線、其實已經建好，再按一次：不能多出一份空白文件（Task 8.2）
2. 讀不到文件的那天，已公開文章的內文不能變空白；使用者自己清掉文件連結時，內文要真的消失（Task 8.1）
3. 刪除的文章按還原：上次同步的資料沒有文件連結，不能還原成公開但沒有內文的文章（Task 8.4）
4. 英文文件只建立、沒寫任何字：英文頁要顯示中文版，不能是空白頁（Task 8.1）
5. 作者是未公開的成員：中間畫面不能誤顯示成教授寫的（Task 8.4）

---

### Task 8.1: 每日更新讀不到文件時保留上次的內文

**Files:**
- Modify: `scripts/sync/columns.js`、`scripts/sync/index.js`
- Test: `tests/sync/columns.test.js`

**Interfaces:**
- Produces：`buildColumns(rows, imagesDir, { previous = [], exportDoc = exportDocMarkdown } = {}) → { columns, warnings, docErrors }`；`docErrors` 是 `[{ id, lang: 'zh' | 'en' }]`，寫進 `meta.json` 的 `column_doc_errors`（沒有時是空陣列）

- [ ] **Step 1:** 寫測試，`exportDoc` 換成假的，不連 Google：

| 情況 | 結果 |
| --- | --- |
| 讀得到 | 用新的內文，沒有錯誤 |
| 讀不到，上次有內文 | 用上次的內文，列在 `docErrors`，並警告 |
| 連結看不懂，上次有內文 | 同上 |
| 連結是空白 | 內文空白，不用上次的，不算錯誤 |
| 文件是空的，或去掉標籤後沒有文字也沒有圖片 | 內文是空字串，不算錯誤 |
| 有連結但全部讀不到，也沒有上次的內文 | 這篇先不輸出，列在 `docErrors`，並警告 |
| 其中一篇讀不到 | 其他文章照常更新 |

- [ ] **Step 2:** 跑測試確認失敗，再實作。`index.js` 先讀現有的 `src/data/columns.json` 當 `previous`，檔案不存在或壞掉時當成空陣列
- [ ] **Step 3:** 警告寫清楚是哪一篇、哪個語言，並說明「網站先保留上次的內文」。`meta.json` 只放文章 id 與語言，不放文件連結
- [ ] **Step 4:** `npm test`；Commit：`fix: 更新時讀不到專欄文件，保留上次的內文`

### Task 8.2: 建立 Google 文件

**Files:**
- Create: `admin/src/lib/doc.js`
- Modify: `admin/src/google/drive.js`、`admin/src/config.js`、`scripts/sync/config.js`
- Test: `tests/admin/doc.test.js`

**Interfaces:**
- Produces：
  - `drive.js`：`createDoc({ name, folderId, key }) → Promise<{ id, url }>`
  - `doc.js`：`docIdOf(url) → string`、`docUrl(id) → string`、`docName({ title, lang }) → string`
  - `config.js`：`foldersFor(hostname)` 多回傳 `columnDocs`

- [ ] **Step 1:** 資料夾：正式的「專欄」寫在 `scripts/sync/config.js` 的 `FOLDERS.columnDocs`，值是 `1ApWXad_cqkpumvdtE2j1yZ52MI9vyqjo`；測試用「後台測試」資料夾 `1-pxfZ-Rdk9db4zZRPslcG51BHGqK__7K`。測試：只有 `hsuwc-lab.github.io` 會拿到正式資料夾
- [ ] **Step 2:** 寫 `doc.js` 的測試：Google 文件的各種網址（`/edit`、`/edit?usp=sharing`、`/u/0/d/…`）都能取出 id；Google 表單、試算表、雲端硬碟資料夾的網址不接受；英文文件的檔名是標題加「（English）」
- [ ] **Step 3:** `createDoc` 用 Drive API `files.create` 建立空白文件，並在 `appProperties` 存一個 `key`。建立前先用 `files.list` 找有沒有同一個 `key`、沒有丟進垃圾桶的文件，有就直接用。`key` 由表單產生並存進草稿，中英文各一個
- [ ] **Step 4:** 寫測試：建立後回應遺失再按一次，仍然只有一份文件；連按兩次只送一次；斷線、登入過期、沒有權限的提示和其他 Google 錯誤相同
- [ ] **Step 5:** `npm test`；Commit：`feat: 後台可以在專欄資料夾建立 Google 文件`

### Task 8.3: 專欄表單

**Files:**
- Create: `admin/src/components/fields/DocField.vue`、`SeriesField.vue`、`TagsField.vue`
- Modify: `admin/src/records.js`、`lib/convert.js`、`lib/ids.js`、`useRecordForm.js`、`RecordPanel.vue`、`SideMenu.vue`、`App.vue`
- Test: `tests/admin/columns.test.js`

- [ ] **Step 1:** 寫測試：
  - id 是 `c-年月日-時分`，撞到時加 `-2`、`-3`；存好之前改日期不影響 id
  - 勾了公開，中英文文件都空白時擋下：「公開前至少要有一份 Google 文件」；草稿不擋
  - 文件連結不是 Google 文件時擋下：「請貼上 Google 文件的連結」
  - 標籤存成半形逗號分隔；打「AI，健康」會拆成兩個；已經有的不分大小寫視為同一個，沿用原本的寫法
  - 現有的文章打開後不改，不會變成「未儲存」；只改標題時不動其他格，包含 `edit_url`
- [ ] **Step 2:** 欄位依序：

| 欄位 | 表單名稱 | 填法 |
| --- | --- | --- |
| `title_zh/en` | 標題 | 中文必填 |
| `date` | 發布日期 | 必填，預設今天 |
| `doc_zh/en` | 內文（Google 文件） | Step 3 |
| `summary_zh/en` | 摘要 | 選填 |
| `series_zh/en` | 系列 | Step 4 |
| `tags` | 標籤 | Step 5 |
| `author_ids` | 作者 | 沿用成員複選；說明「不選就是教授」 |
| `original_url` | 原文連結 | 選填 |
| `publish` | 公開這篇文章 | 預設不勾；說明「沒勾就是草稿，不會出現在網站上」 |

- [ ] **Step 3:** `DocField`：還沒有文件時顯示「建立 Google 文件」與「貼上已經有的連結」；有文件時顯示「打開文件」「換一份」
  - 標題空白時不能建立，並說明「先填標題」
  - 按下時立刻開新分頁，建好後換成文件網址，避免被瀏覽器擋下；分頁被擋時，畫面上仍有「打開文件」。失敗時關掉空白分頁
  - 新分頁不能反過來控制後台頁面（`opener`）
  - 建好後連結立刻存進草稿，並提示「文件建好了，寫完回來按儲存」
  - 建立途中鎖住這個按鈕與儲存，途中換了表單時，晚到的結果不能填進別篇文章
  - 貼上連結時說明：「文件請放在研究室雲端的「專欄」資料夾，不然網站讀不到」
  - 英文分頁的說明：「選填，沒有英文文件時，英文頁會顯示中文版」。內文不列入「尚未填寫英文內容」的提醒
  - 固定寫一行：「內文的修改明天凌晨 3 點更新後會出現在網站上。標題由網頁顯示，文件裡不用再打一次」
- [ ] **Step 4:** `SeriesField`：下拉選單由現有文章整理（含草稿），選了就同時填好中英文；有「不屬於任何系列」與「＋ 新增系列」（中文必填、英文選填）。同一個中文名稱有不同英文時，用最新一篇的英文。打開舊文章時不能自動改寫它的英文名稱
- [ ] **Step 5:** `TagsField`：現有標籤可以複選，也可以打字新增；打了還沒加入就存檔時，提示方式和專題成員相同
- [ ] **Step 6:** 選單有「全部專欄」「＋ 新增專欄」。清單顯示日期、標題、「草稿」。**專欄不提供新增多筆**，選單與網址 `#/batch/columns` 都不能進入
- [ ] **Step 7:** 放棄或刪除文章時，已經建立的 Google 文件會留在雲端，提示要說明這件事
- [ ] **Step 8:** 390px 寬與只用鍵盤都能完成。`npm test`、`npm run build`；Commit：`feat: 教授專欄可以在後台新增與修改`

### Task 8.4: 中間畫面、等待上線與讀不到文件的提醒

**Files:**
- Modify: `src/views/ColumnView.vue`、`ColumnDetailView.vue`（只改 `data-edit`）、`admin/src/lib/previewData.js`、`lib/pending.js`、`components/PendingView.vue`、`RecordPanel.vue`、`RecordList.vue`、`App.vue`
- Test: `tests/admin/previewData.test.js`、`pending.test.js`

- [ ] **Step 1:** 寫測試：
  - 草稿出現在中間畫面，變淡並標「草稿」；等待上線不列草稿
  - 作者全部是未公開或找不到的成員時，中間畫面的作者和正式網站一樣，不能變成教授
  - 刪除的文章還原後是草稿，並提示「文件連結要重新貼上」；從公開改成草稿的，還原後直接恢復公開
  - 只改了文件連結時，等待上線不列出，但存檔的提示照常
- [ ] **Step 2:** 跑測試確認失敗，再實作。`data-edit` 改成 `columns:<id>`；列表頁點了打開表單，並有「看文章頁」。文章還沒有同步過的內文時，中間畫面顯示「內文更新後才會出現在這裡」，這段文字不能寫進試算表或公開網站
- [ ] **Step 3:** 後台讀 `meta.json` 的 `column_doc_errors`。有的話，「全部專欄」那一篇標「讀不到文件」，表單的文件欄寫「上次更新時讀不到這份文件。請確認文件在「專欄」資料夾裡」，等待上線頁最上方也列出來並可以點開。舊的 `meta.json` 沒有這個欄位時當成沒有錯誤。使用者已經換了文件連結時，改寫成「已換成新的連結，更新後才知道讀不讀得到」
- [ ] **Step 4:** 前台沒有 `sheet:` 的區塊了，移除只提示去試算表的程式與說明
- [ ] **Step 5:** `npm test`、`npm run build`；公開頁面和 main 逐頁比對，除了 `data-edit` 的值以外完全相同。Commit：`feat: 中間畫面可以編輯專欄，並提醒讀不到的文件`

### Task 8.5: 文件與總檢查

- [ ] **Step 1:** 更新 `CLAUDE.md`、`README.md`、`docs/DEVELOPER.md`：專欄在後台的操作、建立文件的資料夾、讀不到時保留上次內文、`meta.json` 的新欄位。也寫清楚表單並行期間的限制：同一篇只用一種方式改，從表單重新送出會蓋掉後台的修改；後台新增的系列與標籤不會出現在表單的選項裡
- [ ] **Step 2:** 更新 `docs/admin/admin-design.md`：文件改由後台建立、存檔時不檢查讀不讀得到，以及原因（`drive.file` 看不到別處建立的文件）
- [ ] **Step 3:** 總檢查同前幾個階段；另外搜尋 `src/data/` 與 `dist/`，確認沒有 `docs.google.com`
- [ ] **Step 4:** 請使用者在本機用測試複本實際試一次：建立文件會不會打開、在不在「後台測試」資料夾；中英文各建一份；存成草稿再公開；貼一份舊文件的連結。Safari 與 Chrome 都要試。Commit：`docs: 後台階段 8`。**不合併到 main**，列出改了什麼、測了什麼、和計畫不同的地方
