# 階段 3：後台基礎 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 `/admin/` 用研究室帳號登入，看到即時的前台畫面，改一段頁面說明、存進試算表，並在「等待上線」看到它。

**Architecture:** `admin/` 是獨立入口。中間的前台畫面放在同源的 iframe（`admin/preview.html`），裡面跑真正的前台元件，資料由外層用 `postMessage` 傳入。iframe 讓前台的樣式、斷點、固定導覽列都和正式網站一樣，也不會和後台樣式互相影響。讀寫 Google 只在外層。

**Tech Stack:** Vue 3、Vue Router、Vite 8、Google Identity Services（token model）、Sheets API v4、`node:test`。不新增依賴。

**Spec:** `docs/admin/admin-design.md`；實測結果 `docs/admin/spike-results.md`；畫面 `docs/admin/admin-preview.html`（只參考外觀與操作，不搬程式）

## Global Constraints

- `docs/admin/admin-plan.md` 的 Global Constraints 全部適用
- 分支 `feat/admin-base`，從最新的 main 開
- 可以存檔的只有四段頁面說明：settings 的 `collab_intro`、`column_intro`、`undergrad_intro`、`people_intro`。其他內容在階段 4 以後
- 前台的畫面與行為不得改變；公開頁面的程式不可包含 `admin/` 的程式，也不可載入任何 Google 網址
- 登入憑證只放記憶體，不寫進任何儲存空間、不印到主控台
- 除了 `hsuwc-lab.github.io`，任何網址都只能連測試複本
- 後台介面只有中文；用字照本計畫，沒寫到的照架構書

## 階段 1 留下的問題，這裡決定

| 問題 | 決定 |
| --- | --- |
| 日期怎麼寫 | 不用 `values:batchUpdate`，一律用 `spreadsheets.batchUpdate` 的 `updateCells`：文字寫 `stringValue`、數字寫 `numberValue`、勾選寫 `boolValue`、日期寫天數並設定日期格式。文字不會被當成公式，日期和現有資料同型態，之後新增、修改、刪除也能合成同一次寫入 |
| 正式網址能不能登入 | 合併上線後才測得到，見最後的「上線後檢查」 |
| 兩人同時改 | 只寫自己改過的格子。同一格被別人改過才詢問；對方改的是別格就直接合併 |

## Review Focus

1. 寫入時斷線，其實已經存進去：再按一次儲存，要判斷為已存好，不能報錯或誤判成衝突（Task 3.3）
2. 試算表的列被別人插入或刪除、欄位順序調換：仍寫到正確的格子（Task 3.3）
3. 試算表本來就有會讓同步失敗的錯誤：後台要看得到提示，但不能擋住無關的存檔（Task 3.3）
4. 說明的中英文都空白：前台不顯示，後台仍要有入口可以點（Task 3.4）
5. 登入過期時正在打字：內容留著，重新登入後可以接著存（Task 3.5）

## 檔案分工

| 路徑 | 負責什麼 |
| --- | --- |
| `src/utils/siteData.js` | 前台資料的唯一來源；正式網站是 JSON，預覽時可以換掉 |
| `admin/index.html`、`admin/src/main.js`、`admin/src/App.vue` | 後台入口：未登入顯示登入頁，登入後顯示版面 |
| `admin/preview.html`、`admin/src/preview/main.js`、`preview.css` | iframe 裡的前台畫面 |
| `admin/src/config.js` | 用戶端 ID、權限、正式與測試試算表的 id |
| `admin/src/google/auth.js`、`sheets.js` | 登入登出；讀寫試算表。只有這兩個檔案接觸 Google |
| `admin/src/lib/*.js` | 純函式（不碰畫面、不碰網路），可以用 Node 測試 |
| `admin/src/store.js` | 目前的資料、載入、存檔流程 |
| `admin/src/pageTexts.js` | 可以改的頁面文字清單 |
| `admin/src/components/*.vue` | 畫面 |

---

### Task 3.1: 前台資料改成可以替換

**Files:**
- Create: `src/utils/siteData.js`
- Modify: `src/utils/content.js`、`src/router/index.js`、`src/components/PageHeader.vue`，以及在 setup 只讀一次資料的元件：`HomeHero`、`HomeProfile`、`HomeHonors`、`ProfessorName`、`ResearchAreaBanner`、`PeopleView`、`ThesesView`、`IntroView`、`ResearchView`、`NewsView`、`UndergradView`、`ColumnView`（再搜尋一次，確認沒有漏掉的）

**Interfaces:**
- Produces: `siteData`（`shallowReactive`，key 同 `TABS`）、`setSiteData(partial)`；`src/router/index.js` 具名匯出 `createSiteRouter(history)`，預設匯出維持 `createSiteRouter(createWebHistory(import.meta.env.BASE_URL))`；`PageHeader` 的新 prop `leadEdit: string`，寫成說明文字的 `data-edit` 屬性，沒傳就沒有這個屬性

- [ ] **Step 1:** 改之前先 `npm run build`，把 `dist` 複製到 repo 外面當比較基準
- [ ] **Step 2:** 建立 `siteData.js`，`content.js` 不再直接 import JSON，改成在函式被呼叫時讀 `siteData.xxx`。`COLLAB_*` 這類載入時就算好的常數改成 `computed`
- [ ] **Step 3:** 上列元件的一次性讀取改成 `computed`。只改讀取方式，不改版面與文字
- [ ] **Step 4:** 五個頁面傳 `leadEdit`：研究成果 `settings:collab_intro`、教授專欄 `settings:column_intro`、專題研究 `settings:undergrad_intro`、成員與學位論文 `settings:people_intro`
- [ ] **Step 5:** `npm test`、`npm run build`。用瀏覽器比對新舊版每一頁（中英文、1360px 與 390px），文字與版面一致，主控台沒有錯誤；研究成果頁的篩選、`?tab=pubs`、`/collaborate` 轉址、`#class-115` 都正常
- [ ] **Step 6:** Commit：`refactor: 前台資料集中到 siteData，供後台預覽替換`

### Task 3.2: 入口與登入

**Files:**
- Create: `admin/index.html`、`admin/src/main.js`、`admin/src/App.vue`、`admin/src/config.js`、`admin/src/google/auth.js`、`admin/src/lib/errors.js`、`admin/src/components/LoginView.vue`、`admin/src/styles/admin.css`
- Modify: `vite.config.js`
- Test: `tests/admin/config.test.js`、`tests/admin/errors.test.js`

**Interfaces:**
- Produces:
  - `config.js`：`CLIENT_ID`、`SCOPES`、`sheetsFor(hostname) → { student, professor, isTest }`
  - `auth.js`：`auth`（reactive，`{ status: 'out' | 'in' | 'expired' }`）、`login() → Promise<void>`、`logout() → Promise<void>`、`getToken() → string`、`markExpired()`
  - `errors.js`：`class GoogleError extends Error { kind }`、`kindOf(httpStatus) → 'expired' | 'forbidden' | 'quota' | 'network' | 'other'`、`messageOf(kind) → string`

- [ ] **Step 1:** 寫測試：

```js
test('只有正式網址連正式試算表', () => {
  assert.equal(sheetsFor('hsuwc-lab.github.io').student, SHEETS.student)
  assert.equal(sheetsFor('hsuwc-lab.github.io').isTest, false)
  for (const host of ['localhost', '127.0.0.1', '', 'hsuwc-lab.github.io.evil.tw']) {
    assert.equal(sheetsFor(host).isTest, true)
    assert.notEqual(sheetsFor(host).student, SHEETS.student)
    assert.notEqual(sheetsFor(host).professor, SHEETS.professor)
  }
})
test('Google 的狀態碼對應到錯誤種類', () => {
  assert.equal(kindOf(401), 'expired')
  assert.equal(kindOf(403), 'forbidden')
  assert.equal(kindOf(429), 'quota')
  assert.equal(kindOf(500), 'other')
})
```

- [ ] **Step 2:** 跑測試確認失敗，再寫 `config.js` 與 `errors.js`。正式 id 從 `scripts/sync/config.js` import，不抄第二份。測試複本：學生 `1mLroR7zjBN4hQjEqlXkVc4N8MqRCiQKZcvkz5neyWc4`、教授 `1kz_vLL9OPIc5XST7TffURTstAPiAWaGTj2VZW8_m4t0`。`CLIENT_ID` 從本機的 `spike/config.js` 取值寫進 `admin/src/config.js`：它是公開資訊，可以 commit；`spike/config.js` 本身不可 commit，用戶端密鑰不需要也不可出現

錯誤文字：

| kind | 文字 |
| --- | --- |
| `expired` | 登入已過期，請重新登入。你填的內容還在 |
| `forbidden` | 這個帳號沒有編輯權限，請改用研究室共用帳號 |
| `quota` | Google 暫時限制讀寫次數，請等一分鐘再試 |
| `network` | 連不上 Google，請檢查網路後再試 |
| `other` | Google 沒有回應，請稍後再試 |

- [ ] **Step 3:** `vite.config.js` 加入多個入口：`index.html`、`admin/index.html`（Task 3.4 再加 `admin/preview.html`），寫法以已安裝的 Vite 8 為準。`admin/index.html` 加 `<meta name="robots" content="noindex">`，標題「研究室後台」
- [ ] **Step 4:** `auth.js`：`https://accounts.google.com/gsi/client` 只在後台動態載入。`initTokenClient` 的權限是 `spreadsheets` 與 `drive.file`，`prompt: ''`；用 `hasGrantedAllScopes` 確認兩個權限都有。`requestAccessToken()` 要在按鈕的點擊裡直接呼叫，前面不能有 `await`，否則視窗會被瀏覽器擋下。登出呼叫 `revoke`，撤銷失敗也要清掉記憶體並回到登入頁
- [ ] **Step 5:** 登入頁：「HWC Lab」、「研究室後台」、按鈕「使用 Google 帳號登入」、「請使用研究室共用帳號登入」。使用者關掉視窗：「登入視窗已關閉，請再按一次登入」。視窗被擋：「瀏覽器擋住了登入視窗，請允許這個網站的彈出式視窗」。少勾權限：「兩個權限都要勾選，後台才能存檔」。Google 程式載入失敗：用 `network` 的文字
- [ ] **Step 6:** 不是正式網址時，登入前後畫面最上方都顯示一條「測試資料：存檔不會影響正式網站」
- [ ] **Step 7:** `npm test`、`npm run build`。請使用者在 `http://localhost:5173/hsuwc_lab_web/admin/`（結尾要有 `/`）登入、關掉視窗、登出各試一次
- [ ] **Step 8:** Commit：`feat: 後台入口與 Google 登入`

### Task 3.3: 讀寫試算表

**Files:**
- Create: `admin/src/google/sheets.js`、`admin/src/lib/rows.js`、`admin/src/lib/save.js`、`admin/src/store.js`
- Modify: `shared/convert.js`（匯出 `isBlankRow`，行為不變）
- Test: `tests/admin/rows.test.js`、`tests/admin/save.test.js`

**Interfaces:**
- Consumes: `getToken`、`markExpired`、`GoogleError`、`sheetsFor`；`TABS`、`toRecords`、`missingFields`、`validate`
- Produces:
  - `sheets.js`：`readTabs(spreadsheetId, tabs) → Promise<{ [tab]: rows }>`（格式同 `scripts/sync/google.js` 的 `readSheets`）、`readSheetIds(spreadsheetId) → Promise<{ [tab]: number }>`、`applyRequests(spreadsheetId, requests) → Promise<void>`
  - `rows.js`：`rowKey(tab, record) → string`（settings 用 `key`；professor 基本資料用 `section|key`，其他區塊用 `section|order`；其餘用 `id`）、`findRow(rows, tab, key) → { rowIndex, record } | null`（`rowIndex` 從 0 起算、含標題列）、`cellData(value, type) → object`、`cellRequests({ sheetId, headers, rowIndex, values, fields }) → requests[]`
  - `save.js`：`planSave({ opened, current, values }) → { changes, conflicts }`、`newErrors(before, after) → string[]`
  - `store.js`：`store`（reactive，`{ status, records, sheetErrors }`）、`loadAll()`、`saveRecord({ tab, key, opened, values, force }) → Promise<{ status, … }>`，`status` 是 `saved`、`invalid`、`conflict`、`failed`

- [ ] **Step 1:** 寫測試：

```js
test('每種型別寫成試算表的值，空白就清空', () => {
  assert.deepEqual(cellData('=1+1', 'text'), { userEnteredValue: { stringValue: '=1+1' } })
  assert.deepEqual(cellData(115, 'number'), { userEnteredValue: { numberValue: 115 } })
  assert.deepEqual(cellData(false, 'bool'), { userEnteredValue: { boolValue: false } })
  assert.deepEqual(cellData('2026-12-24', 'date'), {
    userEnteredValue: { numberValue: 46380 },
    userEnteredFormat: { numberFormat: { type: 'DATE', pattern: 'yyyy-mm-dd' } },
  })
  assert.deepEqual(cellData('', 'text'), {})
})
test('列與欄都照試算表當下的位置找', () => {
  const rows = [['備註', 'value_en', 'key', 'value_zh'], ['', '', 'email', 'a'], ['', 'Hi', 'people_intro', '哈囉']]
  const found = findRow(rows, 'settings', 'people_intro')
  assert.equal(found.rowIndex, 2)
  const [request] = cellRequests({
    sheetId: 7, headers: rows[0], rowIndex: 2, values: { value_zh: '新的' }, fields: TABS.settings.fields,
  })
  assert.deepEqual(request.updateCells.start, { sheetId: 7, rowIndex: 2, columnIndex: 3 })
  assert.equal(findRow(rows, 'settings', 'none'), null)
})

const opened = { value_zh: '舊', value_en: 'old' }
test('只寫改過的格子；對方改別格不算衝突', () => {
  assert.deepEqual(planSave({ opened, current: { value_zh: '舊', value_en: 'theirs' }, values: { value_zh: '新', value_en: 'old' } }),
    { changes: { value_zh: '新' }, conflicts: [] })
})
test('同一格被別人改過才是衝突', () => {
  assert.deepEqual(planSave({ opened, current: { value_zh: '對方', value_en: 'old' }, values: { value_zh: '新', value_en: 'old' } }).conflicts,
    [{ field: 'value_zh', mine: '新', theirs: '對方' }])
})
test('試算表已經是我要存的內容，就沒有要寫的，也不是衝突', () => {
  const values = { value_zh: '新', value_en: 'old' }
  assert.deepEqual(planSave({ opened, current: values, values }), { changes: {}, conflicts: [] })
})
test('只擋這次存檔新造成的錯誤', () => {
  assert.deepEqual(newErrors(['A'], ['A']), [])
  assert.deepEqual(newErrors(['A'], ['A', 'B']), ['B'])
})
```

- [ ] **Step 2:** 跑測試確認失敗，再實作。比較文字前把 `\r\n` 換成 `\n` 並去掉前後空白。`updateCells` 的 `fields` 只寫 `userEnteredValue`；日期再加 `userEnteredFormat.numberFormat`，不要動到其他格式
- [ ] **Step 3:** `sheets.js`：`UNFORMATTED_VALUE`＋`SERIAL_NUMBER`，每份試算表一次 `values:batchGet`；請求 20 秒逾時算 `network`；401 呼叫 `markExpired()`
- [ ] **Step 4:** `loadAll()` 讀兩份試算表的全部分頁，轉成物件；少了欄位或 `validate` 有錯誤時放進 `sheetErrors`
- [ ] **Step 5:** `saveRecord()` 的順序：重新讀這個分頁 → 找列（找不到：「這一筆在試算表裡已經被刪除」）→ `planSave` → 有衝突且沒有 `force` 就回傳 `conflict` → 用改過的整份資料跑 `validate`，有 `newErrors` 就回傳 `invalid` → `applyRequests` 一次寫入 → 再讀一次比對，相同才回傳 `saved` 並更新 `store`。沒有要寫的內容直接回傳 `saved`。同一時間只允許一個存檔，按鈕在存檔中停用
- [ ] **Step 6:** 用測試複本確認：在 news 用 `cellRequests` 改一格日期，試算表仍顯示日期格式，資料驗證沒有警告，再改回原值
- [ ] **Step 7:** `npm test` 通過；Commit：`feat: 後台讀寫試算表`

### Task 3.4: 版面與前台畫面

**Files:**
- Create: `admin/preview.html`、`admin/src/preview/main.js`、`admin/src/preview/preview.css`、`admin/src/pageTexts.js`、`admin/src/lib/previewData.js`、`admin/src/components/TopBar.vue`、`SideMenu.vue`、`SitePreview.vue`
- Modify: `admin/src/App.vue`、`vite.config.js`
- Test: `tests/admin/previewData.test.js`

**Interfaces:**
- Consumes: `siteData`、`setSiteData`、`createSiteRouter`、`store`
- Produces:
  - `pageTexts.js`：`PAGES`（`{ id, label, path, sections }[]`，順序與名稱同前台導覽列）、`PAGE_TEXTS`（`{ target, page, tab, key, label, hint, placeholder }[]`）
  - `previewData.js`：`toPreviewData({ records, baseline, edits, placeholders }) → { data, emptyTargets }`
  - 訊息（都帶 `source: 'hwc-admin'`）：外層送 `{ type: 'data', data, emptyTargets }`、`{ type: 'go', path }`、`{ type: 'focus', target }`；iframe 送 `{ type: 'ready' }`、`{ type: 'edit', target }`、`{ type: 'moved', path }`

- [ ] **Step 1:** 寫測試：
  - 沒勾 `show` 的成員、沒勾 `publish` 的專欄不在 `data` 裡
  - `edits`（還沒存的內容）蓋過 `records`
  - 專欄的 `content_zh`、`content_en` 與照片檔名，依 id 從 `baseline` 補上；`baseline` 沒有就是空字串
  - `people_intro` 中英文都空白時，`value_zh` 變成 `placeholder`，`emptyTargets` 有 `settings:people_intro`；只空白一種語言時不補
- [ ] **Step 2:** 跑測試確認失敗，再實作。`baseline` 是外層的 `siteData`（建置時的 JSON，等於上次同步的內容）；**外層不可呼叫 `setSiteData`**，只有 iframe 可以
- [ ] **Step 3:** `preview/main.js`：載入前台的樣式、字體、i18n、`App.vue`，router 用 `createSiteRouter(createMemoryHistory())`。收到第一份 `data` 才掛載。兩邊收訊息都要檢查 `event.origin === location.origin` 與 `source`；資料先轉成純物件再送（`postMessage` 不能送 Proxy）
- [ ] **Step 4:** iframe 內的點擊：點到 `[data-edit]` 就送 `edit`，不換頁；站外連結不開啟；站內連結照常換頁並送 `moved`，外層選單跟著換。`preview.css` 給 `[data-edit]` 虛線框與「編輯」標籤，正在編輯的加實線框；`emptyTargets` 的文字用較淡的顏色。也要能用鍵盤選到（`tabindex`、Enter）
- [ ] **Step 5:** 版面照架構書與預覽：上方列（HWC Lab 後台、中文｜EN、等待上線筆數、登出）、左邊選單（六頁，目前頁面下方列出 `PAGE_TEXTS` 的項目，點了開表單並捲到該處）、中間畫面。後台網址用 hash（`#/undergrad`、`#/pending`），重新整理後留在同一頁
- [ ] **Step 6:** 中間寬度不到 1280px 時，iframe 用 1280px 寬再等比縮小，讓前台保持電腦版（前台導覽列 1259px 以下會收合）；視窗 720px 以下不縮小，直接顯示手機版。視窗 1100px 以下選單移到上方
- [ ] **Step 7:** 中間畫面上方固定一行：「目前可以修改各頁標題下方的說明。其他內容請先在試算表修改」，附兩份試算表的連結；`sheetErrors` 有內容時改成警告：「試算表有錯誤，今晚的更新會失敗」並列出錯誤
- [ ] **Step 8:** `npm test`、`npm run build`；六頁中英文都看過，樣子和前台相同。Commit：`feat: 後台版面與前台預覽`

### Task 3.5: 編輯與存檔

**Files:**
- Create: `admin/src/components/EditPanel.vue`、`ConflictDialog.vue`、`ToastMessage.vue`、`admin/src/lib/drafts.js`
- Modify: `admin/src/App.vue`
- Test: `tests/admin/drafts.test.js`

**Interfaces:**
- Produces: `drafts.js`：`createDrafts(storage, env)` → `{ get(target), set(target, { opened, values }), remove(target) }`；key 是 `hwc-admin:${env}:${target}`，`env` 是 `test` 或 `live`

- [ ] **Step 1:** 寫測試：存進去讀得回來；`test` 的草稿不會出現在 `live`；`storage` 每個方法都丟錯時 `get` 回傳 `null`、`set` 與 `remove` 不丟錯；存到壞掉的 JSON 時 `get` 回傳 `null`
- [ ] **Step 2:** 跑測試確認失敗，再實作
- [ ] **Step 3:** 右側表單：標題、中文／English 分頁（和上方列的語言連動，中間畫面跟著換）、多行輸入框、提示「最多顯示 2 行，建議中文 36 字、英文 12 個單字以內」。英文空白時提示「英文版會顯示中文」；兩種都空白時提示「空白時網站不顯示這段說明」。這四段都是選填
- [ ] **Step 4:** 打字時立刻更新中間畫面並存草稿；改回原本的內容就刪掉草稿。底部固定顯示「有還沒儲存的變更」或「沒有變更」，按鈕「放棄」「儲存」。開啟有草稿的項目時顯示「已找回上次沒存的內容」與「不要，改回原本的」；草稿連同當時的 `opened` 一起還原，這樣才偵測得到別人後來的修改
- [ ] **Step 5:** 沒存就點別的項目或關閉表單：直接切換，草稿留著，左邊選單在該項目標示「未儲存」。登出不刪草稿
- [ ] **Step 6:** 存檔結果：

| 結果 | 畫面 |
| --- | --- |
| `saved` | 「已存進試算表，明天凌晨 3 點更新後會出現在網站上」，刪草稿、更新等待上線筆數 |
| `conflict` | 「有人在你編輯的時候改了這一段」，並排顯示「你的內容」「對方的內容」，按鈕「用我的」「用對方的」。選「用我的」時以剛才看到的對方內容為新的 `opened` 再存一次；對方又改了就再問一次 |
| `invalid` | 列出原因，不寫入 |
| `failed` | `messageOf(kind)`，表單內容不動 |

- [ ] **Step 7:** `auth.status` 是 `expired` 時，畫面中央顯示「登入已過期，請重新登入」與登入按鈕，後面的表單保留；登入後按「儲存」就能接著存，不用重新載入
- [ ] **Step 8:** `npm test`。請使用者用測試複本操作：存一段、清空一段、關掉再打開找回草稿、兩個分頁同時改同一段與改不同語言、斷網後存檔再連線重存。Commit：`feat: 後台編輯與存檔`

### Task 3.6: 等待上線

**Files:**
- Create: `admin/src/lib/pending.js`、`admin/src/components/PendingView.vue`
- Modify: `admin/src/components/TopBar.vue`、`admin/src/App.vue`
- Test: `tests/admin/pending.test.js`

**Interfaces:**
- Consumes: `rowKey`、`TABS`、`saveRecord`、`store`、`siteData`
- Produces: `pendingChanges(records, baseline) → { tab, key, kind: 'added' | 'changed' | 'removed', title, fields: { field, before, after }[] }[]`

- [ ] **Step 1:** 寫測試：
  - 新增、修改、刪除各一筆，得到對應的 `kind`；完全相同時是空陣列
  - 未公開的新成員不列出；把已上線的成員改成未公開是 `removed`
  - 只有順序不同（列搬動位置）不算修改
  - professor 同一區塊有兩列 `order` 相同時，兩列都要比對到，不能互相蓋掉
  - 專欄的 `doc_zh`、`doc_en` 不比對（JSON 沒有這兩欄）
  - 照片只比檔名主檔名（`a.png` 與 `a.jpg` 相同）；`baseline` 是空字串而試算表有檔名時不算修改（同步時找不到檔案）
  - `baseline` 少了新欄位（`undefined`）與試算表的空白視為相同
- [ ] **Step 2:** 跑測試確認失敗，再實作
- [ ] **Step 3:** 整頁顯示，依資料種類分組，用中文名稱（消息、成員、研究計畫、研究著作、專題、專欄、教授資料、研究領域、跨領域合作、網站文字），標示「新增」「修改」「刪除」。修改的列出「原本 → 現在」；超過 80 字的只寫「內容有修改」。沒有內容時顯示「沒有等待上線的內容」
- [ ] **Step 4:** 四段頁面說明有「修改」（開啟表單）與「還原」，可以勾選多筆一次還原。還原＝用 `saveRecord` 把 `baseline` 的內容寫回，完成後顯示「已還原」與「復原」。多筆還原時逐筆執行，列出沒有成功的。其他資料這個階段只顯示，不放按鈕，註明「請在試算表修改」
- [ ] **Step 5:** 進入這一頁時重新讀一次試算表。頁面最下方寫「專欄的 Google 文件內文有沒有修改，這裡看不出來」
- [ ] **Step 6:** `npm test`；Commit：`feat: 後台等待上線頁`

### Task 3.7: 文件與總檢查

**Files:** Modify `CLAUDE.md`、`README.md`、`docs/DEVELOPER.md`

- [ ] **Step 1:** `CLAUDE.md`：「網站執行期不即時讀 Google」改為「公開頁面不讀；`admin/` 除外」；目錄加入 `admin/`、`siteData.js`；寫明外層不可呼叫 `setSiteData`、寫入一律用 `updateCells`、非正式網址只連測試複本
- [ ] **Step 2:** `docs/DEVELOPER.md`：後台網址、本機開啟方式、Google 登入的設定（個人模式、兩個已授權的 JavaScript 來源、兩個權限）、兩步驟驗證的換手步驟。只寫步驟，不寫密碼、備用碼、個人 Email。`README.md`：加一小段後台目前能做什麼，試算表仍是主要方式
- [ ] **Step 3:** `npm test`、`npm run build` 後確認：
  - `dist/admin/index.html`、`dist/admin/preview.html` 都有 `noindex`；`sitemap.xml` 沒有 `admin`
  - 從 `dist/index.html` 與各公開頁面能載入到的程式，都搜尋不到 `accounts.google.com`、`sheets.googleapis.com` 與用戶端 ID
  - `git grep` 搜尋不到用戶端密鑰，`git status` 沒有 `spike/config.js`
- [ ] **Step 4:** 用瀏覽器檢查後台 1360px、1000px、390px；公開頁面和 Task 3.1 的基準再比對一次
- [ ] **Step 5:** Commit：`docs: 後台的使用與維護方式`。**不合併、不 push**，列出改了什麼、測了什麼、和計畫不同的地方，等使用者確認

## 上線後檢查（合併並部署之後）

1. 使用者先確認 Google 用戶端的「已授權的 JavaScript 來源」有 `https://hsuwc-lab.github.io`
2. 打開 `https://hsuwc-lab.github.io/hsuwc_lab_web/admin/`，沒有「測試資料」那一條，能登入；記錄有沒有出現「未經驗證的應用程式」警告
3. 改一段說明並儲存，在正式試算表看到新內容；到「等待上線」還原，試算表變回原本的內容
4. 隔天確認每日同步成功
