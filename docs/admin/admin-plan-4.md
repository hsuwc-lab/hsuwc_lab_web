# 階段 4：頁面文字與首頁 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在後台修改首頁、教授完整介紹、研究領域、各頁說明、加入專題、想加入實驗室、頁尾共用資訊與教授照片。

**Architecture:** 把階段 3 的「一段說明」擴充成兩種表單：**欄位表單**（一個表單可以有多格，可以跨 settings 與 professor）和**清單表單**（教授的一個區塊、研究領域；可以新增、刪除、排序，整份一次存）。兩種都用一次 `spreadsheets.batchUpdate` 寫入。照片在瀏覽器裁切後上傳到雲端硬碟，再把檔名寫進試算表。

**Tech Stack:** 沿用階段 3，加上 Drive API v3 的上傳。不新增依賴，排序用按鈕，不做拖曳。

**Spec:** `docs/admin/admin-design.md`「首頁與其他設定」；畫面 `docs/admin/admin-preview.html`

## Global Constraints

- `admin-plan.md`、`admin-plan-3.md` 的 Global Constraints 全部適用；分支 `feat/admin-pages`，從最新的 main 開
- 前台的畫面與行為不得改變。允許的前台修改只有：加 `data-edit` 屬性、Task 4.4 的照片網址函式
- 照片只要 `drive.file` 權限。非正式網址一律上傳到測試資料夾
- 內容不寫死在程式裡；試算表少了某一列時不自動新增，提示「試算表少了『○○』這一列，請先補上」
- 介面不出現試算表的欄位名稱、id、`＃`、`｜` 這類代號，一律用中文名稱

## 已知的資料狀況

professor 的「經歷」「開設課程」每一列 `order` 都是 1，前台靠列的先後排序。所以清單不能用 `section|order` 當 key 逐筆存，要整個區塊當成一個單位比對與寫入；存檔時 `order` 重新寫成 1、2、3…

## Review Focus

1. `order` 重複或空白：打開時的順序和前台一致，沒動過就不算有變更（Task 4.2）
2. 清單存檔時斷線、其實已經存進去：再存一次不能重複新增（Task 4.2）
3. 照片已上傳、寫試算表失敗：再存一次沿用已上傳的檔案，不重複上傳（Task 4.4）
4. 刪除還被計畫或著作使用的研究領域：要擋下並列出是哪幾筆（Task 4.2）
5. 內容是空的區塊，前台整塊不顯示：左邊選單一定找得到入口（Task 4.1）

---

### Task 4.1: 欄位表單

**Files:**
- Create: `admin/src/forms.js`（取代 `pageTexts.js`）、`admin/src/lib/check.js`、`admin/src/components/fields/TextField.vue`、`RichTextField.vue`
- Modify: `admin/src/store.js`、`admin/src/App.vue`、`EditPanel.vue`、`ConflictDialog.vue`、`SideMenu.vue`、`admin/src/lib/previewData.js`、`admin/src/preview/main.js`；前台元件加 `data-edit`：`HomeHero`、`HomeProfile`、`HomeHonors`、`HomeGuide`、`SiteFooter`、`AcademicLinks`、`PeopleView`、`ResearchView`、`UndergradView`
- Test: `tests/admin/forms.test.js`、`tests/admin/check.test.js`

**Interfaces:**
- Produces:
  - `forms.js`：`FORMS`（`{ id, page, path?, label, kind: 'fields' | 'list' | 'photo', fields }[]`）、`formOf(id)`、`formOfTarget(target) → { form, field } | null`
  - 欄位：`{ target: 'tab:key', label, input: 'text' | 'long' | 'rich' | 'lines' | 'url' | 'email' | 'stats', languages: 1 | 2, required?, hint?, placeholder? }`
  - `check.js`：`checkFields(fields, values) → { [target.欄位]: 訊息 }`
  - `store.js`：`saveRecord` 改成 `saveRecords({ items: [{ tab, key, opened, values }], force })`，一次寫入；衝突與錯誤標明是哪一格

- [ ] **Step 1:** 寫測試：每個 `target` 只屬於一個表單；四段說明的表單 `id` 沿用階段 3 的 `settings:collab_intro` 等（草稿才接得上）；不認得的草稿 key 不列入未儲存數量。`checkFields`：必填的中文空白 →「必填」；網址不是 `http://` 或 `https://` 開頭 →「請貼上完整網址，開頭是 https://」；Email 沒有 `@` →「Email 格式不對」；選填的空白不算錯。`lines` 轉換：`教授｜系主任` ↔ 兩行，空白行去掉，半形 `|` 也認得
- [ ] **Step 2:** 跑測試確認失敗，再實作。一次存多格時，沿用 `planSave` 逐筆比對，全部的 `requests` 合成一次 `applyRequests`
- [ ] **Step 3:** 表單內容：

| 頁面 | 表單 | 欄位 |
| --- | --- | --- |
| 首頁 | 姓名、職稱與標語 | professor 基本資料 `name`（中文必填）、`title`（中文必填）、`roles`（一行一個）、`tagline` |
| 首頁 | 學術連結 | `orcid_url`、`scholar_url`、`scopus_url`（只有一種語言，寫 `text_zh`）、`cv_url`（中英文） |
| 首頁 | 訪客導覽 | `guide_collab_text`、`guide_admissions_text`、`guide_undergrad_text` |
| 研究成果 | 研究成果頁說明 | `collab_intro`（已有） |
| 研究成果 | 「我的領域不在這裡」的說明 | `collab_open_text`；中間畫面開到 `?fields=none` |
| 教授專欄 | 教授專欄頁說明 | `column_intro`（已有） |
| 專題研究 | 專題研究頁說明 | `undergrad_intro`（已有） |
| 專題研究 | 加入專題 | `undergrad_text`（`rich`） |
| 研究團隊 | 研究團隊頁說明 | `people_intro`（已有） |
| 研究團隊 | 想加入實驗室？ | `join_text` |
| 每一頁共用 | 網站名稱與頁尾 | `lab_name`（中文必填）、`lab_short_name`、`department`、`email`（一種語言）、`address`、`map_url`（一種語言）、`copyright` |

- [ ] **Step 4:** 左邊選單每頁列出自己的表單；最下面多一組「每一頁共用」，點了不換頁，中間畫面捲到頁尾。沒有內容的項目在選單標「還沒填」
- [ ] **Step 5:** 前台元件加 `data-edit`，值是欄位的 `target`；點到哪一格就打開所屬表單並把游標放進那一格。頁尾只標品牌、聯絡資訊、版權三塊，不標導覽連結。文字空白時沿用階段 3 的提示文字（「＋ 填寫…」）；網址類不補提示，從選單進入
- [ ] **Step 6:** 儲存前跑 `checkFields`：不合格的格子變紅框並附說明，捲到第一格並放入游標，有問題的是另一種語言時自動切過去；改好後紅框立刻消失。必填的欄位名稱旁標紅字「必填」
- [ ] **Step 7:** `rich`：多行輸入框，上面兩個按鈕「小標題」「列點」，套用在游標所在或選取的每一行，再按一次取消。下方提示「選一行再按按鈕。結果看中間的畫面」
- [ ] **Step 8:** `npm test`、`npm run build`；用測試複本每個表單各存一次。首頁的捲動停靠與 Hero 收合不可被「捲到編輯位置」弄壞：從選單打開首頁各表單，對應的區塊都看得到。Commit：`feat: 後台可以修改各頁文字與頁尾`

### Task 4.2: 清單表單

**Files:**
- Create: `admin/src/lib/list.js`、`admin/src/components/fields/ListField.vue`
- Modify: `admin/src/forms.js`、`store.js`、`google/sheets.js`、`lib/previewData.js`、`EditPanel.vue`
- Test: `tests/admin/list.test.js`

**Interfaces:**
- Produces:
  - `list.js`：`listItems(records, { tab, section }) → { origin, values }[]`（依 `order` 穩定排序，和前台 `getProfessorSection`、`getResearchAreas` 相同；`origin` 是在這份清單中的位置）、`sameList(a, b) → boolean`（比內容與順序，不比 `order` 數字）、`planList({ rows, tab, section, opened, items }) → { status: 'same' | 'conflict' | 'write', current, updates, appends, deletes }`、`applyPlan(rows, plan) → rows`、`planRequests({ sheetId, rowCount, headers, plan, fields }) → requests[]`、`newAreaId(titleEn, usedIds) → string`、`usedBy(areaId, records) → { tab, id, title }[]`
  - `store.js`：`saveList({ tab, section, opened, items, force })`
  - `sheets.js`：`readSheetIds` 多回傳每個分頁的 `rowCount`

- [ ] **Step 1:** 寫測試：

```js
const H = ['section', 'key', 'order', 'period', 'text_zh', 'text_en']
const exp = (order, zh) => ['經歷', '', order, '', zh, '']
const rows = [H, ['學歷', '', 1, '', '博士', ''], exp(1, 'A'), exp(1, 'B'), exp(1, 'C'), ['', '', '', '', '', '']]
const at = { tab: 'professor', section: '經歷' }
const open = () => listItems(toRecords(rows, TABS.professor.fields), at)

test('order 重複時照列的先後', () => {
  assert.deepEqual(open().map((i) => i.values.text_zh), ['A', 'B', 'C'])
})
test('調換順序、刪除、新增合成一份計畫，order 重新編號', () => {
  const [a, b, c] = open()
  const added = { origin: null, values: { period: '', text_zh: 'D', text_en: '' } }
  const plan = planList({ rows, ...at, opened: open(), items: [c, a, added] })
  assert.equal(plan.status, 'write')
  assert.deepEqual(plan.deletes, [3])
  const after = applyPlan(rows, plan)
  assert.deepEqual(listItems(toRecords(after, TABS.professor.fields), at).map((i) => i.values.text_zh), ['C', 'A', 'D'])
  assert.deepEqual(toRecords(after, TABS.professor.fields).filter((r) => r.section === '經歷').map((r) => r.order).sort(), [1, 2, 3])
  assert.equal(toRecords(after, TABS.professor.fields).filter((r) => r.section === '學歷').length, 1)
})
test('別人改過這一區是衝突；已經是我要存的內容就不再寫', () => {
  const theirs = rows.map((r) => (r[4] === 'B' ? exp(1, 'B2') : r))
  const mine = [...open(), { origin: null, values: { period: '', text_zh: 'D', text_en: '' } }]
  assert.equal(planList({ rows: theirs, ...at, opened: open(), items: mine }).status, 'conflict')
  const saved = applyPlan(rows, planList({ rows, ...at, opened: open(), items: mine }))
  assert.equal(planList({ rows: saved, ...at, opened: open(), items: mine }).status, 'same')
})
test('請求先改格子、再補列、最後由下往上刪', () => {
  const [a] = open()
  const plan = planList({ rows, ...at, opened: open(), items: [a] })
  const requests = planRequests({ sheetId: 7, rowCount: 6, headers: H, plan, fields: TABS.professor.fields })
  const deletes = requests.filter((r) => r.deleteDimension).map((r) => r.deleteDimension.range.startIndex)
  assert.deepEqual(deletes, [4, 3])
  assert.ok(requests.slice(-2).every((r) => r.deleteDimension))
})
test('新的研究領域 id 由英文名稱產生，避開重複與保留字', () => {
  assert.equal(newAreaId('Digital Health', ['hci']), 'digital-health')
  assert.equal(newAreaId('HCI', ['hci']), 'hci-2')
  assert.equal(newAreaId('Other', []), 'area-1')
  assert.equal(newAreaId('', ['area-1']), 'area-2')
})
```

- [ ] **Step 2:** 跑測試確認失敗，再實作。已有的項目寫回自己原本的列（保住後台不認得的欄位），只寫有變的格子；新增的寫在空白列，空白列不夠時先用 `appendDimension` 加列。寫入前用 `applyPlan` 的結果跑 `validate`，寫入後再讀一次用 `sameList` 確認
- [ ] **Step 3:** 清單表單：

| 頁面 | 清單 | 每一項的欄位 |
| --- | --- | --- |
| 首頁 | 簡介 | 內容（中文必填、英文） |
| 首頁 | 學歷、經歷（各一個表單） | 期間（選填，例如 2015–2020）、內容（中文必填、英文） |
| 首頁 | 開設課程、學術服務、Office Hours、聯絡資訊（各一個表單） | 內容（中文必填、英文）。聯絡資訊提示「寫成『名稱：內容』，例如『電話：03-1234567』。Email 也要修改時，頁尾的 Email 請到『網站名稱與頁尾』改」 |
| 研究成果 | 研究領域 | 名稱（中文必填、英文）、一句介紹（中英文）、圖示（六個圖示的按鈕，選中有框線與中文名稱：人、晶片、醫療、圖表、書本、購物車；必選） |

- [ ] **Step 4:** 操作：一項一張小卡，有「上移」「下移」「刪除」，最下面「＋ 新增一項」。刪除立刻從清單拿掉，顯示「已刪除，按儲存才會生效」與「復原」。按鈕要有完整的無障礙名稱（例如「把 許文錦教授 上移」），移動後焦點跟著那一項
- [ ] **Step 5:** 研究領域：還沒存的新項目用暫時 id，存檔時才產生正式的；已有的 id 不變、也不顯示。被計畫或著作使用時「刪除」停用，並寫「有 3 項計畫、12 篇著作使用這個領域，不能刪除」。編輯某一項時，中間畫面開到 `?area=<id>`，讓介紹停在那一個。首頁「研究專長」點了也開這個表單，並註明「首頁的研究專長和研究成果頁的研究領域是同一份」
- [ ] **Step 6:** 衝突時並排列出兩邊的整份清單，選「用我的」或「用對方的」。選「用我的」時以對方目前的清單為新的 `opened`，把我的清單整份寫入
- [ ] **Step 7:** 空的清單在中間畫面顯示「＋ 新增學歷」這類提示
- [ ] **Step 8:** `npm test`、`npm run build`；用測試複本把「經歷」調換順序、新增、刪除各做一次，再從測試試算表確認其他區塊沒有被動到。Commit：`feat: 後台可以修改教授介紹與研究領域`

### Task 4.3: 成就數字

**Files:**
- Create: `admin/src/components/fields/StatsField.vue`
- Modify: `admin/src/forms.js`、`src/components/home/HomeHonors.vue`（只加 `data-edit`）
- Test: `tests/admin/forms.test.js`

- [ ] **Step 1:** 表單「成就與榮譽的數字」（首頁，`home_stats`，只寫 `value_zh`）：四個核取方塊，文字讀 `zh.json` 的 `home.stats`，旁邊顯示目前自動算出的數字。勾選的可以上移、下移，存成半形逗號分隔、不加空格
- [ ] **Step 2:** 寫測試：`pubs, projects` 讀成兩項；不認得的代碼略過，但沒有動到表單時不能因此變成「有變更」
- [ ] **Step 3:** 數字是 0 的旁邊註明「目前是 0，不會顯示」。全部沒勾時註明「首頁不顯示數字」。另註明「精選獎項要在消息裡設定，目前請在試算表修改」
- [ ] **Step 4:** 數字用 `content.js` 同一套算法。`content.js` 讀的是外層 `siteData`（上次同步的內容），所以把計算抽成吃資料的純函式放進 `shared/`，前台與後台共用，前台結果不變
- [ ] **Step 5:** `npm test`、`npm run build`；Commit：`feat: 後台可以設定首頁的成就數字`

### Task 4.4: 教授照片

**Files:**
- Create: `admin/src/google/drive.js`、`admin/src/lib/photo.js`、`admin/src/components/fields/PhotoField.vue`
- Modify: `admin/src/config.js`、`admin/src/forms.js`、`lib/previewData.js`、`src/utils/content.js`、`src/components/home/HomeHero.vue`
- Test: `tests/admin/photo.test.js`、`tests/admin/config.test.js`

**Interfaces:**
- Produces：`config.js` 的 `foldersFor(hostname) → { memberPhotos, professorPhotos, isTest }`；`drive.js` 的 `uploadPhoto({ blob, name, folderId }) → Promise<void>`；`photo.js` 的 `cropRect({ width, height, ratio, zoom, x, y }) → { sx, sy, sw, sh }`（`x`、`y` 是 0～1，結果不超出原圖）、`outputSize({ sw, sh, min, max }) → { width, height }`（不放大）、`photoName(prefix, date) → string`；`content.js` 的 `photoUrl(folder, name) → string`

- [ ] **Step 1:** 寫測試：非正式網址的兩個資料夾都不是正式 id；`cropRect` 在 zoom 1 時是置中的最大 4:5 範圍，任何 `x`、`y`、`zoom` 都不超出原圖；`photoName('professor', new Date(2026, 11, 25, 22, 5, 9))` 是 `professor-20261225-220509.jpg`
- [ ] **Step 2:** 正式資料夾 id 從 `scripts/sync/config.js` import。測試資料夾兩個都用 `1qHqm9vSJ1dqtEvFtSh48EyzwiOQMerus`
- [ ] **Step 3:** 表單「教授照片」：拖進來或選檔案，4:5 的預覽框，縮放滑桿與左右、上下位置滑桿。讀檔時依拍攝方向轉正。讀不到（例如部分電腦的 HEIC）時寫「這個格式讀不到，請改用 JPG 或 PNG」；裁切後不到 800×1000 時提醒「照片解析度偏低，網站上可能模糊」，不擋。輸出 JPEG、品質 0.9、最大 1600×2000
- [ ] **Step 4:** 中間畫面即時顯示新照片：`previewData` 可以帶入 `blob:` 網址。`photoUrl` 遇到 `blob:` 直接回傳，其他維持 `${BASE_URL}images/<folder>/<name>`；`HomeHero` 改用它，正式網站的網址不變
- [ ] **Step 5:** 儲存：先上傳，再把新檔名寫進 `photo` 的 `text_zh`。上傳成功、寫入失敗時記住檔名，再存一次只補寫試算表。雲端的舊照片不刪。照片不存草稿；選了照片沒存就離開，照樣先詢問
- [ ] **Step 6:** 存好後註明「新照片明天凌晨 3 點更新後才會出現在網站上」。重新整理後中間畫面仍是舊照片，表單寫「已有新照片等待上線」
- [ ] **Step 7:** `npm test`、`npm run build`；請使用者用一張手機直拍的照片測試一次，確認測試資料夾裡的方向與範圍正確。Commit：`feat: 後台可以更換教授照片`

### Task 4.5: 等待上線與提示

**Files:**
- Modify: `admin/src/lib/pending.js`、`admin/src/components/PendingView.vue`、`SitePreview.vue`
- Test: `tests/admin/pending.test.js`

- [ ] **Step 1:** 寫測試：professor 除了基本資料，每個區塊合成一筆（`key` 是區塊名稱，`before`、`after` 是整份清單）；`order` 從 1、1、1 變成 1、2、3 而內容順序相同時不算修改；research 合成一筆，只調換順序也算修改
- [ ] **Step 2:** 跑測試確認失敗，再實作。清單的顯示：兩邊並排，每項一行，標出新增與刪除的項目
- [ ] **Step 3:** 欄位表單、清單、照片都有「修改」與「還原」，名稱用表單的中文名稱。清單還原用 `saveList` 寫回整份；還原會刪掉仍被使用的研究領域時擋下並說明。還原後的「復原」與多筆還原照舊
- [ ] **Step 4:** 中間畫面上方那一行改成「消息、成員、研究計畫、研究著作、歷屆專題、專欄請先在試算表修改」。點到這些區塊時提示「這一塊目前請在試算表修改」並附連結
- [ ] **Step 5:** `npm test`；Commit：`feat: 等待上線支援清單與照片`

### Task 4.6: 文件與總檢查

- [ ] **Step 1:** 更新 `CLAUDE.md`（表單種類、清單整份存檔、照片流程、`data-edit` 規則）、`README.md`（後台現在可以改的內容）、`docs/DEVELOPER.md`（測試照片資料夾、怎麼新增一個可以改的欄位）
- [ ] **Step 2:** `npm test`、`npm run build`。重做 `admin-plan-3.md` Task 3.7 Step 3 的檢查：公開頁面的程式不含後台與 Google
- [ ] **Step 3:** 公開頁面和 main 的版本逐頁比對（中英文、1360px 與 390px），除了 `data-edit` 屬性，畫面完全相同；首頁的收合動畫與捲動停靠也要實際操作
- [ ] **Step 4:** 用測試複本存過各種內容後，跑一次**不寫檔的**同步檢查：讀測試複本、跑 `shared/validate.js`，確認零錯誤。不要讓測試資料寫進 `src/data/`
- [ ] **Step 5:** Commit：`docs: 後台階段 4`。**不合併、不 push 到 main**，列出改了什麼、測了什麼、和計畫不同的地方
