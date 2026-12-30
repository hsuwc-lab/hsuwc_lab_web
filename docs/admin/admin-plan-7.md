# 階段 7：歷屆專題 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 歷屆專題可以在後台新增、修改、刪除，成員從名單選或直接打名字，並能從專題直接新增獲獎消息。

**Architecture:** 在 `records.js` 加一種資料 `undergrad_projects`，表單、草稿、存檔、鎖定、等待上線、新增多筆全部沿用現有流程。只有成員欄需要新的輸入元件，因為一格裡會混著成員 id 與純姓名。

**Tech Stack:** 沿用階段 6，不新增依賴。

**Spec:** `docs/admin/admin-design.md`「專題研究」；資料規則見 `CLAUDE.md`「專題研究」與 `shared/related.js`

## Global Constraints

- 前面各階段計畫的 Global Constraints 全部適用；分支 `feat/admin-undergrad`，從最新的 main 開
- 公開前台只能改 `src/views/UndergradView.vue` 的 `data-edit` 屬性，畫面與行為不變
- 不改試算表的欄位，不改 `shared/schema.js` 與 `shared/validate.js`
- 介面不出現成員 id、欄位代號
- 只在使用者真的改了成員時才寫 `members` 那一格；只改題目時，原本用頓號分隔的姓名不能被改寫

## Review Focus

1. 現有專題的成員是純姓名、用頓號分隔：打開、不改、關閉，不能顯示「未儲存」；只改題目不能動到成員（Task 7.1）
2. 成員打了名字、忘了按「加入」就存檔：不能默默不見（Task 7.2）
3. 專題列了未公開或已刪除的成員：表單要看得到並說明，存檔時不能自動拿掉；中間畫面不能顯示他的名字（Task 7.2、7.3）
4. 新增獲獎消息時，已經有一則沒存的新消息草稿：不能蓋掉（Task 7.4）
5. 新增專題斷線後改了年份再存：只能有一筆（Task 7.1）

---

### Task 7.1: 專題的資料定義

**Files:**
- Modify: `admin/src/records.js`、`lib/convert.js`、`lib/ids.js`、`lib/batch.js`
- Test: `tests/admin/undergrad.test.js`

**Interfaces:**
- Consumes：`splitNames`、`isMemberId`、`isYoutubeUrl`（`shared/related.js`）
- Produces：`RECORDS.undergrad_projects`；欄位型別 `input: 'names'`，表單的值是 `{ list: string[], pending: string }`，`list` 每一項是成員 id 或姓名，`pending` 是輸入框裡還沒加入的字

- [ ] **Step 1:** 寫測試：
  - `陳品豪、伊東和毅，m-2025-chen-pohan-ms` 讀成三項，順序不變；沒有修改時 `changedFields` 是空的
  - 只改題目時，`changedFields` 沒有 `members`；改了成員時寫成半形逗號分隔
  - `pending` 有字時 `checkRecord` 擋下：「還有名字沒加入，請按「加入」或清掉」；`pending` 本身不寫進試算表
  - 年份必填、西元四位數；`114` 要擋下：「請填西元四位數，例如 2025」
  - 影片空白可以；`https://youtu.be/abc` 可以；`https://youtube.com.evil.tw/x` 與 `http://youtu.be/abc` 要擋下：「請貼上 YouTube 網址，開頭是 https://」
  - id：2026 年第一筆 `u-2026-1`，已有就往後加；存好之前改年份要重新產生 id，但上次其實寫進去時沿用原本的 id 修改那一列（和消息相同）
- [ ] **Step 2:** 跑測試確認失敗，再實作。`undergrad_projects`：`label` 是「專題」、`page` 是 `undergrad`，清單依年份新到舊，每列顯示年份與「未公開」。欄位依序：

| 欄位 | 表單名稱 | 填法 |
| --- | --- | --- |
| `year` | 年份 | 必填，西元；新增時預設今年 |
| `title_zh/en` | 題目 | 中文必填 |
| `desc_zh/en` | 一句介紹 | 選填 |
| `members` | 成員 | `names`，選填 |
| `video_url` | YouTube 影片連結 | 選填 |
| 獲獎消息（不是試算表的欄） | 獲獎消息 | Task 7.4 |
| `show` | 顯示在網站上 | 新增時預設勾選 |

- [ ] **Step 3:** `order` 不放進表單，修改時不動它，新增時留空白
- [ ] **Step 4:** 新增多筆也能用在專題。複製上一筆時不複製題目、介紹、成員、影片，只複製年份與「顯示在網站上」；成員欄收在「更多欄位」；不顯示「獲獎消息」
- [ ] **Step 5:** `npm test`；Commit：`feat: 後台的歷屆專題資料定義`

### Task 7.2: 成員欄

**Files:**
- Create: `admin/src/components/fields/NamesField.vue`、`admin/src/lib/names.js`
- Modify: `RecordPanel.vue`、`BatchCard.vue`、`useRecordForm.js`、`useBatch.js`（只在需要時）
- Test: `tests/admin/names.test.js`

**Interfaces:**
- Produces（`names.js`）：`describeNames(list, members) → { token, name, state: 'member' | 'text' | 'hidden' | 'missing', extra }[]`、`addNames(value, text) → value`

- [ ] **Step 1:** 寫 `names.js` 的測試：
  - 已公開的成員是 `member`；沒公開是 `hidden`；id 找不到是 `missing`，名稱寫「找不到的成員」，不能顯示 id；純姓名是 `text`
  - `addNames` 可以一次加入「王小明、李小華」，去掉前後空白，已經有的不重複加
  - 輸入的字長得像成員 id 時不加入
  - 同名的成員（碩士、博士各一筆）在 `extra` 註明身分與入學年，規則同 `PeopleField`
- [ ] **Step 2:** 畫面：上面依順序列出已加入的人，每個人可以上移、下移、移除；下面一個輸入框，打字時列出名單上符合的成員，最後一項是「直接加入「王小明」」。按 Enter 時，名單上剛好一位同名就選那一位，否則加入打的名字；用中文輸入法選字時按 Enter 不能觸發
- [ ] **Step 3:** 說明文字：「從名單選的人，英文頁會自動顯示英文姓名；直接打的名字，中英文頁都一樣」。狀態提示：`hidden` 寫「未公開，網站上不會顯示」，`missing` 寫「找不到這位成員，網站上不會顯示」。兩種都保留在清單裡，要使用者自己移除
- [ ] **Step 4:** `pending` 要進草稿，也算有變更。儲存途中鎖住，規則同其他欄位
- [ ] **Step 5:** 鍵盤可以完成全部操作，移除後焦點留在這一欄；390px 寬時按鈕不換行擠壓。`npm test`、`npm run build`；Commit：`feat: 專題成員可以從名單選或直接輸入`

### Task 7.3: 中間畫面與等待上線

**Files:**
- Modify: `src/views/UndergradView.vue`（只改 `data-edit`）、`admin/src/lib/previewData.js`、`lib/pending.js`
- Test: `tests/admin/previewData.test.js`、`tests/admin/pending.test.js`

- [ ] **Step 1:** 寫測試：
  - 未公開的專題出現在中間畫面，並列在 `offTargets`；公開資料與等待上線的判斷不受影響
  - 專題列了未公開的成員，中間畫面的專題研究頁不顯示他的名字；研究計畫詳情頁的參與成員也一樣。做法是在 `toPreviewData` 把這些 id 從該筆資料拿掉，不改前台元件，也不能影響表單的值
  - 研究團隊頁照舊顯示未公開的成員（變淡）
  - 等待上線的成員欄顯示姓名，不顯示 id；找不到的寫「找不到的成員」
- [ ] **Step 2:** 跑測試確認失敗，再實作。專題那一列的 `data-edit` 從 `sheet:undergrad_projects` 改成 `undergrad_projects:<id>`，點了打開表單；新增時立刻出現在該年份
- [ ] **Step 3:** 確認等待上線的還原與復原可以用在專題的新增、修改、刪除、改成不公開
- [ ] **Step 4:** `npm test`、`npm run build`；公開頁面和 main 逐頁比對，除了 `data-edit` 的值以外完全相同。Commit：`feat: 中間畫面可以直接編輯專題`

### Task 7.4: 從專題新增獲獎消息

**Files:**
- Create: `admin/src/components/fields/ProjectAwardsField.vue`
- Modify: `RecordPanel.vue`、`useRecordForm.js`、`App.vue`
- Test: `tests/admin/undergrad.test.js`

**Interfaces:**
- Produces：`useRecordForm().open(tab, id, preset?)`，`preset` 是新增時要先填好的表單值

- [ ] **Step 1:** 表單列出連到這個專題的獲獎消息（日期、標題、「打開」），下面一個按鈕「＋ 新增這個專題的獲獎消息」。還沒存過的專題不顯示按鈕，改寫「先儲存這個專題，才能新增獲獎消息」
- [ ] **Step 2:** 寫測試：`open('news', null, preset)` 會先填好分類（獲獎）、獲獎的人（專題生）、得獎的專題；標題空白讓使用者自己寫；先填好的內容不算使用者改過，直接關閉不會問
- [ ] **Step 3:** 按下按鈕時，專題有沒存的變更照樣先詢問。如果「新增消息」已經有沒存的草稿，不能蓋掉：打開那份草稿，並提示「你有一則還沒存的消息，先處理完再新增這個專題的獲獎消息」
- [ ] **Step 4:** 存好消息後，專題研究頁的題目旁立刻出現「獲獎」
- [ ] **Step 5:** 刪除專題時，還連著獲獎消息就擋下，並列出可以點開的消息；刪除成員被專題擋下時，專題也可以點開
- [ ] **Step 6:** `npm test`、`npm run build`；Commit：`feat: 可以從專題新增獲獎消息`

### Task 7.5: 文件與總檢查

- [ ] **Step 1:** 更新 `CLAUDE.md`、`README.md`、`docs/DEVELOPER.md`：專題可以在後台修改；id 由後台產生；`sheet:` 只剩專欄；README 的試算表寫法保留，標明用在後台不能用的時候
- [ ] **Step 2:** 總檢查同前幾個階段：公開頁面的程式搜尋不到 Google 網址與用戶端 ID；用測試複本操作後跑不寫檔的同步檢查，零錯誤
- [ ] **Step 3:** 請使用者用測試複本試：新增一個專題（一位從名單選、一位直接打名字）；新增它的獲獎消息；改成不公開再到等待上線還原。Commit：`docs: 後台階段 7`。**不合併到 main**，列出改了什麼、測了什麼、和計畫不同的地方
