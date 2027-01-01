# 階段 10：FAQ 水豚小幫手 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 訪客從右下角的浮動水豚問問題、搜尋網站資料，或請水豚帶路逛網站；問答由管理者在後台維護。

**Architecture:** 全部在瀏覽器裡比對，不連 AI 服務、不用後端。問答放學生試算表的新分頁 `faq`，每天同步成 JSON；搜尋的內容是現有的 `siteData`。比對規則是純函式，放在 `shared/`，前台與後台「試問看看」共用。

**Tech Stack:** 沿用現有技術，不新增依賴。

**Spec:** 本文件「規格」一節（維護者 2026-12-31 同意）

**參考檔案（`docs/admin/ask/`）：** `capybara.svg` 按鈕的水豚、`capybara-panel.svg` 與 `capybara-panel.css` 面板的水豚與動畫、`capybara-animation.html` 完成樣子的預覽（用瀏覽器開啟）、`match.js` 已測過的比對規則、`questions.json` 356 題測試、`faq-draft.json` 問答內容（維護者改過語氣，不要改寫）、`docs.json` 測試用的搜尋資料、`check.mjs` 檢查程式

## 進行方式

**分五段，每段做完 push 後停下來，等維護者說繼續才做下一段。** 維護者會先請人檢查，並讀過這一段的程式。

| 段 | Task | 完成後看得到什麼 |
| --- | --- | --- |
| 一 | 10.1～10.3 | 浮動水豚、面板，可以問問題 |
| 二 | 10.4～10.5 | 可以搜尋資料、帶路逛網站 |
| 二之二 | 10.5b | 答案附上網站資料、打招呼與閒聊 |
| 二之三 | 10.5c | 閒聊和問答放在同一份資料，之後都可以在後台修改 |
| 三 | 10.6～10.8 | 接上試算表、後台維護、文件 |

維護者要從程式碼學習，所以：

- 一個檔案只做一件事，函式短、名稱看得懂；不用少見的寫法省幾行
- 註解寫「為什麼」，寫給剛學 Vue 的人看
- 每個 Task 一個以上的 commit，訊息寫清楚做了什麼

## 規格

### 入口

- 右下角一個小按鈕：圓框裡的水豚頭像（48px）＋「FAQ」，中英文、電腦與手機都一樣。除了 Intro 與後台的中間畫面，每一頁都有。**導覽列不加任何東西**
- 水豚用維護者設計的 `docs/admin/ask/capybara.svg`，放進 `AskCapybara.vue`（inline SVG，不要重畫）。圓框底色用 `--color-blue-soft`、水豚用 `--color-navy`、`--eye` 和圓框底色相同，深色模式也要清楚
- 平常每 6～8 秒抖一下耳朵（旋轉角度與中心點見 SVG 註解，只動 `ear-left`、`ear-right`）；滑鼠移上去兩耳一起抖一下；減少動態效果時完全不動
- 面板打開時耳朵停止，眼睛從 `eye-serious` 換成 `eye-smile`；關閉時換回來
- 不自動彈出、不顯示紅點、不發光、不跳動

### 面板

- 電腦版固定在右下角（寬約 380px、最高 70vh）；720px 以下從下方滑上來，最高 85vh，鍵盤打開時仍看得到輸入框
- 不是 modal，頁面照常可以捲動與點選。Esc 或「×」關閉，焦點回到水豚按鈕
- 打開時由上而下：水豚動畫（128px，`aria-hidden`）與招呼語（說明可以問問題，也可以找論文、計畫和成員）、「帶我逛網站」、`featured` 的問題按鈕（最多 5 個）、輸入框。按鈕文字放不下時換行，不截斷
- 水豚動畫用 `capybara-panel.svg` 與 `capybara-panel.css`，放進 `AskPanelCapybara.vue`，不要重畫、不要改 matrix 的數值。每次打開面板播一次（2.6 秒），停在喝咖啡，不重播；換頁不重播；減少動態效果時直接顯示喝咖啡的圖。`--paper` 用面板的底色，樣式要 scoped（class 名稱很短，不能影響其他頁面）。和面板一起動態載入
- 換頁後對話還在；切換語言或重新整理後重新開始
- 風格同全站：細框、小圓角、不用毛玻璃與漸層；深色模式也要清楚

### 回答

| 結果 | 顯示 |
| --- | --- |
| `answer` | 「你想問的是：〈問題〉」＋答案＋連結；下方「不是這個？」，點了改列其他可能。另有相關資料時加一行「另外找到 N 筆相關內容」，點了才展開 |
| `choose` | 「你想問的是哪一個？」＋最多 3 題＋「都不是」；另有相關資料時接著列出 |
| `found` | 「網站上找到 N 筆相關內容」，依種類分組，先列 5 筆，其餘按「再看 N 筆」 |
| `none` | 「我找不到這個問題的答案」＋下面的找不到說明 |

- 只打「論文」「最新消息」這類詞時，給那一頁的連結，不要回「找不到」
- 回答立刻出現，不假裝在打字

**找不到，或按了「都不是」**，依序顯示：

1. 可以換個說法再問一次
2. 「或許可以參考這些頁面」：和首頁「訪客導覽」（`HomeGuide.vue`）相同的三個，兩邊共用同一份設定
3. 歡迎寄 Email 給老師，附 Email 與複製圖示
4. 「把這個問題告訴我們 ↗」：以新分頁開啟 Google 表單的預填連結，把訪客的問題帶進去。連結來自 settings `ask_report_url`，空白或格式不對時不顯示

### 網站導覽

按「帶我逛網站」→ 選身分 → 一站一站換頁，每站一兩句說明，有「上一站」「結束」「下一站」與「第 N 站，共 M 站」。

| 身分 | 路線 |
| --- | --- |
| 想合作的學者 | 研究成果 → 教授介紹 → 聯絡方式 |
| 想讀研究所 | 教授介紹 → 研究成果 → 學位論文 → 想加入實驗室？ |
| 想做專題 | 專題獲獎 → 加入專題 → 歷屆專題 → 聯絡方式 |
| 隨便看看 | 首頁 → 研究成果 → 教授專欄 → 研究團隊 → 消息與獲獎 |

- 水豚帶路，外觀與動作照 `docs/admin/ask/capybara-tour.html`（用瀏覽器開啟），圖用 `capybara-panel.*`（`away`、`back`）與 `capybara-walk.*`，不要重畫：
  - 選好身分後，水豚放下咖啡離開座位，從圓圈後面走出來，圓圈裡只剩筆電與咖啡
  - 圓圈右邊是一條站點路線。頁面內容在面板左邊，所以**第 1 站在最右邊**，往左走，到站時面向左邊、手指左邊；按「上一站」往右走，到了再轉回左邊。已到過的點塗滿
  - 走到一半再按，從現在的位置改走到新的那一站，不能跳。走路時按鈕照樣能按，文字與頁面立刻換，不等水豚走到
  - 「結束」或最後一站的「完成」：走回圓圈後面，坐下端起咖啡；走完才顯示招呼語
  - 從圓圈走出來 150px/秒，其他 92px/秒。減少動態效果時不走路，直接站在那一站
  - 水豚只是裝飾（`aria-hidden`），第幾站與說明一律用文字表達。按鈕文字不加箭頭
  - 站數不固定（3～5 站），位置平均分配；最小寬度 320px 也不能重疊到圓圈
- 不會自動開始。途中可以打字問問題，問完按「繼續導覽」回到原本那一站
- 訪客自己點到別頁時，導覽停在原本那一站，不把人拉回去
- 720px 以下換站時，面板縮成下方一小條，看得到頁面
- 沒有內容的站跳過（例如目前沒有專題獲獎），總站數跟著減少
- 「聯絡方式」不換頁，在面板裡顯示 Email 與地址
- 最後一站之後回到開頭的按鈕

### 語言

- 顯示的語言跟著目前頁面。兩種語言的問法在任何一頁都聽得懂
- 某一題沒填目前語言時顯示另一語言
- 計畫、專題、專欄用目前語言的標題；論文標題保留原文；成員中英文姓名都顯示

### 資料：`faq` 分頁（學生試算表）

| 欄位 | 內容 |
| --- | --- |
| `id`、`order` | 問題 `faq-` 開頭、閒聊 `chat-` 開頭；顯示順序 |
| `type` | `faq`＝問題、`chat`＝閒聊；空白當成 `faq`（見 Task 10.5c） |
| `question_zh`、`question_en` | 問題；閒聊填訪客說的話 |
| `answer_zh`、`answer_en` | 答案，純文字，保留換行 |
| `phrases_zh`、`phrases_en` | 其他問法，一行一個 |
| `links` | 連結代碼，半形逗號分隔 |
| `data` | 答案下方附上的網站資料，填一個代碼（見 Task 10.5b），可空白 |
| `featured`、`show` | 核取方塊：放在開頭按鈕、公開 |

連結代碼：`profile`（`/#profile`）、`research`、`publications`（`/research?tab=pubs`）、`column`、`undergrad`、`undergrad-join`（`/undergrad#join`）、`people`、`people-join`（`/people#join`）、`theses`、`news`、`email`、`map`。`email` 與 `map` 顯示 settings 的 Email 與地址，旁邊用現有的 `CopyButton`、`MapButton`。

## Global Constraints

- 回覆與註解用台灣正體中文；分支 `feat/ask`，從最新的 main 開；不要 push 到 main、不要合併
- 公開頁面不呼叫任何外部服務。回報表單只是一個連結，網站本身不送資料
- 問答內容不寫死在程式裡；招呼語、按鈕、導覽說明是介面文字，放 `src/locales/`，中英文都要有
- 不新增依賴；面板與比對規則用動態 import，第一次載入只多按鈕本身
- 只搜尋 `siteData` 裡已公開的資料
- 訪客輸入與問答一律以純文字顯示，不用 `v-html`
- 不影響首頁的捲動對齊與往下箭頭；Intro 不改
- 只能用測試複本，不要動正式試算表

## Review Focus

1. 問 A 答 B：`questions.json` 任何一題都不能直接回答錯的那一題（Task 10.2）
2. 用注音或拼音選字時按 Enter：不能把打到一半的字送出（Task 10.3）
3. 導覽途中按瀏覽器的上一頁：頁面回去，導覽停在原本那一站，不會來回跳（Task 10.5）
4. 只填中文的問答在英文頁：顯示中文，不是空白（Task 10.3）
5. 面板裡捲動到底時，首頁不能跟著換到下一個區塊（Task 10.3）

---

## 第一段

### Task 10.1: 浮動水豚與面板

**Files:**
- Create: `src/components/ask/AskButton.vue`、`AskCapybara.vue`、`AskPanelCapybara.vue`、`AskPanel.vue`、`src/utils/askState.js`、`src/data/faq.json`（內容是 `faq-draft.json` 裡 `show` 為 true 的題目，同步後會被試算表的內容取代）
- Modify: `src/layouts/MainLayout.vue`、`src/utils/siteData.js`、`src/locales/zh.json`、`en.json`

**Interfaces:**
- Produces：`askState`（reactive）：`{ open, messages: [{ id, from: 'me' | 'faq', text?, result? }], tour: null | { who, index } }`；`openAsk()`、`closeAsk()`、`resetAsk()`

- [ ] **Step 1:** 按鈕與水豚的兩段動畫，照「入口」與「面板」，和 `capybara-animation.html` 比對是否相同；Safari 也要看過
- [ ] **Step 2:** 面板的開關、招呼語、問題按鈕；點按鈕先顯示對應的問題與答案。面板動態載入，載入失敗時顯示一句說明與 Email
- [ ] **Step 3:** 鍵盤與螢幕閱讀器：`aria-expanded`、打開時焦點到輸入框、對話區 `aria-live="polite"`、Esc 關閉並把焦點還給按鈕
- [ ] **Step 4:** 切換語言時 `resetAsk()`；列印時不顯示。`npm run build`；Commit：`feat: 浮動水豚與 FAQ 面板`

### Task 10.2: 比對規則

**Files:**
- Create: `shared/ask.js`、`shared/askVocabulary.js`（同義詞、種類詞、雜訊詞）
- Test: `tests/shared/ask.test.js`、`tests/shared/fixtures/`（複製 `questions.json`、`faq-draft.json`、`docs.json`）

**Interfaces:**
- Produces：`buildIndex({ faqs: [{ id, phrases: string[] }], docs: [{ id, kind, title, body }] })`、`ask(text, index) → { type: 'answer' | 'choose' | 'found' | 'none', faq?, faqs?, docs?, kinds }`、`analyze(text) → { terms, kinds }`

- [ ] **Step 1:** 寫測試：320 題逐題比對，預期結果的寫法見 `check.mjs` 開頭的註解；另外測空白、只有標點、500 字、`<b>`、正規表示式符號都不報錯，四種結果都有 `kinds`
- [ ] **Step 2:** 從 `match.js` 搬入，拆成規則與詞表兩個檔案，不改變結果。`node docs/admin/ask/check.mjs shared/ask.js` 要全部通過
- [ ] **Step 3:** 之後調整詞表時，不可為了通過而改題目的預期結果
- [ ] **Step 4:** `npm test`；Commit：`feat: 小幫手的比對規則`

### Task 10.3: 打字問問題

**Files:**
- Create: `src/components/ask/AskResult.vue`、`src/utils/ask.js`、`shared/askLinks.js`（連結代碼 → 路由或 `email`、`map`）、`src/utils/visitorGuide.js`（訪客導覽的三個頁面，`HomeGuide.vue` 改成讀這裡，畫面不變）
- Modify: `AskPanel.vue`、`src/components/home/HomeGuide.vue`、locales
- Test: `tests/shared/askReport.test.js`

**Interfaces:**
- Consumes：Task 10.2 的 `buildIndex`、`ask`
- Produces：`askSite(text)`；`AskResult.vue`（props：`result`、`question`；emits：`pick(id)`、`none`），後台「試問看看」也會用；`reportUrl(template, question) → string`，放 `shared/askLinks.js`

- [ ] **Step 1:** 寫 `reportUrl` 的測試：設定的連結含有 `QUESTION`，換成編碼過的問題；不是 `https://docs.google.com/forms/` 開頭或沒有 `QUESTION` 時回傳空字串；問題含 `&`、`#`、換行、表情符號都正確
- [ ] **Step 2:** `answer`、`choose`、`none` 三種結果，照「回答」；搜尋資料在第二段才接上
- [ ] **Step 3:** 按 Enter 送出，`isComposing` 時不送；上限 100 字；空白不送；新的回答出現時捲到那一則的開頭
- [ ] **Step 4:** 點站內連結後，電腦版面板保持打開，720px 以下收起。站外連結開新分頁、`rel="noopener"`
- [ ] **Step 5:** 位置檢查：首頁往下箭頭、團隊頭像箭頭、頁尾的複製與地圖圖示、研究成果頁的篩選面板與 QR code 視窗都不能被蓋住；面板的滾輪與按鍵不傳到 `homeSnap.js`
- [ ] **Step 6:** 390px、768px、1280px，中英文與深淺色都看過。`npm test`、`npm run build`；Commit：`feat: 小幫手可以打字問問題`
- [ ] **Step 7:** push `feat/ask`，**停下來回報**

## 第二段

### Task 10.4: 搜尋網站資料

**Files:**
- Modify: `src/utils/ask.js`、`AskResult.vue`、locales
- Test: `tests/shared/askDocs.test.js`（整理資料的純函式放 `shared/askDocs.js`）

**Interfaces:**
- Produces：`toDocs(data) → [{ id, kind, title, body }]`；`docView(doc, lang) → { title, meta, to? , href? }`

- [ ] **Step 1:** 寫測試：著作（標題、作者、期刊、標籤、研究領域、合作主題、年份）、計畫、成員姓名、學位論文、消息、專題、專欄（標題、摘要、標籤、系列、內文去掉 HTML 標籤）；中英文放進同一筆；舊 JSON 缺欄位時不報錯；內容是範例的欄位照樣處理，不特別排除
- [ ] **Step 2:** 每一筆的連結：計畫與專欄到詳情頁；著作用 `paperLink`，沒有時到研究著作分頁；成員到研究團隊；學位論文到 `/people/theses#class-<級別>`；消息有 `link` 用它，否則到消息頁；專題到專題研究頁
- [ ] **Step 3:** `found` 與「另外找到 N 筆」的畫面；只提到種類時給那一頁的連結
- [ ] **Step 4:** `npm test`、`npm run build`；Commit：`feat: 小幫手可以搜尋網站資料`

### Task 10.5: 網站導覽

**Files:**
- Create: `src/utils/askTours.js`、`src/components/ask/AskTour.vue`、`AskWalker.vue`（帶路的水豚與站點路線；props：`count`、`index`）
- Modify: `AskPanel.vue`、`AskPanelCapybara.vue`（換成新的 `capybara-panel.*`，多了 `away` 與 `back`；大小由 128px 改為 112px，導覽時才不會變大變小）、`askState.js`、`src/views/UndergradView.vue`（專題獲獎加 `id="awards"`、歷屆專題加 `id="projects"`，畫面不變）、locales
- Test: `tests/shared/askTours.test.js`（路線的純函式放 `shared/`，不 import Vue）

**Interfaces:**
- Produces：`tourStops(who, has) → [{ id, to?, textKey }]`；`has(stopId) → boolean` 決定那一站有沒有內容

- [ ] **Step 1:** 寫測試：四條路線的順序同「網站導覽」；沒有內容的站跳過；全部都有內容時的站數；`to` 不含語言，由前台補上
- [ ] **Step 2:** 實作選身分、換站、結束、最後一站
- [ ] **Step 3:** 水豚帶路，和 `capybara-tour.html` 比對。要試：連按好幾次、走到一半按結束、剛結束又馬上開始、導覽中關掉面板再打開（停在同一站，不重播開場）、換頁後位置不變；Safari 也要看過
- [ ] **Step 4:** 途中問問題後出現「繼續導覽」；自己換頁、按上一頁都不拉回；切換語言時導覽結束
- [ ] **Step 5:** 720px 以下換站時縮成一小條（水豚與第幾站仍看得到），點它可以展開；焦點移到這一站的說明
- [ ] **Step 6:** 首頁的站捲到正確位置，不和捲動對齊互相拉扯；從別頁直接換到 `#profile`、`#join` 也正確
- [ ] **Step 7:** `npm test`、`npm run build`；Commit：`feat: 水豚帶路逛網站`；push，**停下來回報**

### Task 10.5b: 答案附上網站資料、打招呼與閒聊

維護者 2026-12-31 同意。先修第二段檢查出來的一個問題，再做這一項。

**第二段要修的問題：** 按了「帶我逛網站」、正在選身分時，在輸入框打字送出，回答不會出現（按「取消」後才看得到）。原因：`AskPanel.vue` 的 `send()` 只處理 `askState.tour`，沒有把 `picking` 改回 `false`。修好後，送出問題就離開選身分、顯示對話。

**規格：答案附上網站資料**

問答多一欄 `data`（選填，一題一種），答案下方直接列出網站上的資料，內容即時從 `siteData` 算出來，不另外填。

| 代碼 | 顯示 |
| --- | --- |
| `awards-professor` | 頒給教授的獲獎消息：「共 N 項，近期的有」＋最近 3 項（年份、標題） |
| `awards-all` | 全部獲獎消息：同上，學生的獎在前面加身分標籤（同首頁精選獎項） |
| `awards-undergrad` | 頒給專題生的：「近期的有」＋最近 3 項。**不寫總數**，因為答案寫的是歷年 27 次，網站上不會有全部 |
| `publications` | 「共 N 篇，近期的有」＋最近 3 篇 |
| `projects` | 「共 N 項」＋執行中的優先，最多 3 項（期間、名稱） |
| `courses` | 教授開設的課程，全部列出 |
| `office-hours` | Office Hours 的內容 |
| `research-areas` | 全部研究領域，每個連到 `/research?area=<id>` |
| `members` | 現任各身分的人數（沒有人的身分不列），加上碩博士畢業生人數 |
| `news` | 最近 3 則 |
| `recommend` | 從代表著作（`featured`）隨機一篇，附「閱讀論文」；再按「換一篇」換另一篇 |
| `updated` | 「網站內容最後更新於 …」，日期依語言寫法。讀 `meta.json` 的 `content_updated_at`，第三段才有這個欄位；沒有時當成沒有資料 |

- 沒有資料時不顯示「共 0 項」：有寫答案就只顯示答案；沒寫答案又沒有資料的題目不出現在回答、選項與開頭按鈕裡（例如目前沒有任何獲獎消息、沒有代表著作）
- 列出來的每一筆用 `docView` 的標題與連結，點了到那一筆；只有一筆時不寫「近期的有」；總數不超過 3 筆時全部列出，也不寫「近期的有」
- `links` 照常顯示在最下面

**規格：打招呼與閒聊**

- 整句都是這些話才算；後面還有別的內容（「嗨，請問有收博士生嗎」「有沒有天氣相關的研究」）照一般問題回答
- 只顯示那一句，不出現「你想問的是…」「不是這個？」。先於問答比對判斷
- 說法與回答都是 `faq` 的資料，不寫在程式裡（和本節不同時以 Task 10.5c 為準）

| 訪客說 | 中文 | English |
| --- | --- | --- |
| 哈囉、嗨、你好、hi | Hello！想找什麼呢？（下方接開頭的按鈕） | Hello! What are you looking for? |
| 早安／午安／晚安 | 早安！／午安！／晚安，早點休息喔。 | Good morning! / Good afternoon! / Good night, and rest well. |
| 謝謝 | 不客氣！還有任何想知道的都可以問我喔。 | You're welcome! Feel free to ask me anything else. |
| 掰掰、再見 | 掰掰，歡迎再來找我喝咖啡！ | Bye! Come back for coffee anytime. |
| 你是誰、你叫什麼名字 | 我是這個研究室的水豚，負責帶路和回答問題。 | I'm the lab's capybara. I show people around and answer questions. |
| 你好可愛 | 謝謝你！ | Thank you! |
| 你在喝什麼 | 咖啡。寫東西的時候少不了它。 | Coffee. I can't write without it. |
| 今天天氣如何、會下雨嗎 | {lab_short_name} web 裡的天氣一直都很好。 | The weather is always lovely here at {lab_short_name} web. |
| 你在寫什麼、你在忙什麼 | 在整理研究筆記。你來得正好，我剛好想休息一下。 | Tidying up my research notes. Good timing, I was about to take a break. |
| 可以摸摸你嗎 | 可以，請輕一點。 | Sure, but gently, please. |
| 你喜歡吃什麼 | 橘子。放在頭上也可以。 | Oranges. They also go nicely on my head. |
| 你幾歲 | 這是秘密，不過我讀過這裡的每一篇論文。 | That's a secret, but I've read every paper here. |
| 你會寫程式嗎 | 會一點，不過橘子常常掉到鍵盤上。 | A little, but oranges keep falling on my keyboard. |
| 說個笑話 | 為什麼水豚適合做研究？因為不管審查意見怎麼寫，牠都很淡定。 | Why are capybaras good at research? They stay calm no matter what the reviewers say. |
| 新年快樂 | 新年快樂！祝你論文順利、實驗成功。 | Happy New Year! May your papers and experiments go well. |

- 打招呼、「你好可愛」「可以摸摸你嗎」時，右下角按鈕的水豚兩耳一起抖一下（同滑鼠移上去；減少動態效果時不動；720px 以下按鈕藏起來，不用處理）

**規格：可以直接做的事**

| 訪客說 | 小幫手 |
| --- | --- |
| 你會做什麼、怎麼用 | 「我可以做三件事：」回答問題、找論文計畫和成員、帶你逛網站，附按鈕「帶我逛網站」與開頭的問題按鈕 |
| 隨便給我看點什麼 | 從專欄、著作、專題隨機一筆，附「再換一個」 |
| 切換英文／中文 | 直接切換語言，停在同一頁。切換後對話會清空，所以不另外回答 |
| 深色模式／淺色模式 | 切換並回答「換好了。」；已經是那個模式時回答「現在就是深色模式。」 |

**Files:**
- Create: `shared/askData.js`（各代碼的資料與有沒有資料，純函式）、`shared/askChat.js`（閒聊與指令的判斷）、`src/components/ask/AskData.vue`、`AskChat.vue`
- Modify: `src/data/faq.json`（用新的 `faq-draft.json`）、`src/utils/ask.js`、`AskPanel.vue`、`AskResult.vue`、`AskCapybara.vue`、`shared/askVocabulary.js`、locales
- Test: `tests/shared/askData.test.js`、`tests/shared/askChat.test.js`、`tests/shared/fixtures/`（換成新的 `questions.json`、`faq-draft.json`）

**Interfaces:**
- Produces：`faqData(code, data, { lang, random }) → { total?, items, … } | null`；`chatIntent(text) → { type: 'chat' | 'command', id } | null`

- [ ] **Step 1:** 先修上面的問題，單獨一個 commit
- [ ] **Step 2:** 寫 `askData` 的測試：每個代碼有資料與沒資料；獲獎的對象分得對；成員不含未公開；舊 JSON 缺欄位不報錯；`recommend` 換一篇不會換到同一篇（只有一篇時不顯示「換一篇」）
- [ ] **Step 3:** 寫 `askChat` 的測試：每一種說法中英文各幾句；標點、空白、大小寫、「～」「!!」不影響；後面接了別的內容就不算；`questions.json` 裡除了「你是誰」「今天天氣如何」「what is the weather」，沒有任何一題被當成閒聊
- [ ] **Step 4:** 沒有資料又沒有答案的題目要在建立索引前就排除。`questions.json` 仍要全過（測試時當成每一題都有資料），預期結果不要改
- [ ] **Step 5:** 畫面。每一種都中英文、390px 看過
- [ ] **Step 6:** `npm test`、`npm run build`；Commit：`feat: 小幫手的答案附上網站資料`、`feat: 水豚會打招呼`；push，**停下來回報**

### Task 10.5c: 閒聊和問答放在同一份資料

維護者 2027-01-01 決定：閒聊也要能在後台修改，並和問題放在同一張表。這一項把 Task 10.5b 寫在程式裡的句子搬進 `faq`；正式與測試試算表的 `faq` 分頁已經是合併後的樣子。

**資料：** `faq` 多一欄 `type`（`faq`＝問題、`chat`＝閒聊，空白當成 `faq`）。內容見 `docs/admin/ask/faq-draft.json`：23 題問題＋20 種閒聊，現有的說法都已經搬進去，照抄不要改寫。

**`type` 為 `chat` 的列：**

- 訪客說的整句話和 `question_*`、`phrases_*` 其中一個相同才回答（沿用 `askChat.js` 現在的整理方式：標點、空白、大小寫、句尾語氣詞不影響）。兩種語言在任何一頁都認得
- 只顯示 `answer_*`（依頁面語言，空白時顯示另一種，保留換行），不出現「你想問的是…」「不是這個？」。`links`、`data` 照問題的規則顯示在下方；`featured` 不管有沒有勾都不放在開頭按鈕
- **不可進入問答比對的索引**，也不會出現在「你想問的是哪一個？」的選項裡
- 兩列有相同說法時用 `order` 在前的那一列
- 開頭是招呼、後面還有問題時（「嗨，請問有收博士生嗎」），先去掉招呼再比對問答。只有招呼後面接標點或空白才去掉；招呼指 `chat-hello`、`chat-morning`、`chat-afternoon`、`chat-night` 的說法。現在這一句會多問「你想問的是這個嗎？」
- 任何一種閒聊，右下角按鈕的水豚都抖一下耳朵，不再分哪幾句

**`data` 多三個代碼**（問題與閒聊都能用）：

| 代碼 | 顯示 |
| --- | --- |
| `menu` | 「帶我逛網站」與開頭的問題按鈕 |
| `random` | 隨機一筆專欄、著作或專題，附「再換一個」；一筆都沒有時當成沒有資料 |
| `tour` | 選身分的四個按鈕（同按「帶我逛網站」後看到的），按了就開始導覽。導覽途中打這句話，回答下方仍有「繼續導覽」；改選身分時從新路線的第一站開始 |

**仍寫在程式裡的只有切換語言與深淺色**：它們是功能，不是內容。說法留在 `shared/askVocabulary.js` 的 `COMMANDS`，「換好了。」這類回答留在 `src/locales/`。判斷順序：切換語言與深淺色 → 閒聊 → 問答比對。

**Files:**
- Modify: `src/data/faq.json`、`tests/shared/fixtures/faq-draft.json`（都用新的 `faq-draft.json`）、`shared/askChat.js`、`shared/askVocabulary.js`、`shared/askData.js`、`src/utils/ask.js`、`src/components/ask/AskPanel.vue`、`AskChat.vue`、`AskResult.vue`、`AskData.vue`、locales、`docs/admin/ask/check.mjs`（只用 `type` 不是 `chat` 的列建索引）
- Test: `tests/shared/askChat.test.js`、`askData.test.js`

**Interfaces:**
- Produces：`chatIntent(text, rows) → { type: 'chat', row } | { type: 'command', id } | null`，`rows` 是公開的閒聊

- [ ] **Step 1:** 測試：`faq-draft.json` 每一種閒聊的每個說法都找得到對應的列；沒勾 `show` 不算；後面接了別的內容不算；`questions.json` 裡只有「你是誰」「今天天氣如何」「what is the weather」會被當成閒聊；閒聊不在問答索引裡；沒有 `type` 欄的舊資料全部當成問題；「嗨，請問有收博士生嗎」「Hi, are you accepting Ph.D. students?」直接回答 `faq-phd`；打「帶我逛網站」「導覽」「show me around」會出現四個身分按鈕
- [ ] **Step 2:** 實作。刪掉程式與 locales 裡已經搬走的句子，不要留兩份
- [ ] **Step 3:** `questions.json` 356 題全過；`npm test`、`npm run build`；中英文、390px 看過
- [ ] **Step 4:** Commit：`refactor: 閒聊和問答放在同一份資料`；push，**停下來回報**

## 第三段

`faq` 分頁（問題與閒聊）在正式與測試的學生試算表都已建好。

### Task 10.6: 接上試算表

**Files:**
- Modify: `shared/schema.js`、`shared/validate.js`、`scripts/sync/index.js`、`src/components/SiteFooter.vue`、locales
- Create: `docs/templates/student/faq.csv`
- Test: `tests/shared/validate.test.js`

- [ ] **Step 1:** 寫測試：沒勾 `show` 的不輸出；`show` 勾了但問題或答案中英文都空白 → 警告，前台略過；`links` 有不認得的代碼 → 警告並略過；兩題公開的問答有相同問法 → 警告並寫出是哪兩題；`ask_report_url` 有填但格式不對 → 警告；`data` 有不認得的代碼 → 警告並當成空白；有填 `data` 時答案可以空白，不警告；`type` 不認得 → 警告並當成 `faq`；閒聊的說法和別列相同 → 警告
- [ ] **Step 2:** 實作。只用測試複本跑一次同步確認。Commit：`feat: 同步 faq 分頁`
- [ ] **Step 3:** 內容最後更新日期。現在的 `meta.json` 只有 `updated_at`（每天同步的時間，內容沒變也會換），另外加 `content_updated_at`：寫檔前和 repo 內原本的 JSON 比對（`meta.json` 除外），任何一份不同才換成這次的時間，否則沿用舊值；沒有舊值時用這次的時間。判斷寫成純函式並測試：內容相同、某一份不同、第一次沒有舊值、舊檔壞掉
- [ ] **Step 4:** Footer 最下面一行右側顯示「最後更新：YYYY-MM-DD」／「Last updated: YYYY-MM-DD」，讀 `content_updated_at`，沒有時不顯示；日期用台灣時間。電腦版右側不能被右下角的 FAQ 按鈕蓋住，手機版排在版權下一行。小幫手的 `updated` 用同一個函式。Commit：`feat: 顯示內容最後更新日期`

### Task 10.7: 後台維護問答

**Files:**
- Modify: `admin/src/records.js`、`forms.js`、`lib/ids.js`、`lib/previewData.js`、`lib/pending.js`、`lib/english.js`、`components/SideMenu.vue`、`components/PendingView.vue`、`preview/main.js`
- Create: `admin/src/components/fields/AskTryField.vue`
- Test: `tests/admin/records.test.js`、`ids.test.js`、`pending.test.js`、`previewData.test.js`

- [ ] **Step 1:** 左邊選單在「消息與獲獎」後面加「FAQ」：問題與閒聊在同一份清單，可以篩選「全部／問題／閒聊」，有單筆與新增多筆，以及「回報表單連結」。欄位：「類型」（問題／閒聊，各附一句說明差別；選閒聊時不顯示「放在開頭按鈕」，欄位名稱改成「訪客說的話」「水豚的回答」「其他說法」）、問題、答案、其他問法、連結（複選，中文名稱）、「附上網站資料」（下拉選單，中文名稱，預設「不附」；選了之後下方直接預覽會列出什麼，現在沒有資料時說明「目前沒有資料，網站上不會出現」）、「放在開頭按鈕」、「顯示在網站上」。公開時問題必填；答案必填，除非有附上網站資料，沒公開時答案可以空白
- [ ] **Step 2:** id 用 `slugId(question_en, used, 'faq')` 並確保 `faq-` 開頭（閒聊用 `chat-`；存檔後再改類型，id 不變）；新的一題排最後，清單可以用按鈕調整順序
- [ ] **Step 3:** 「試問看看」：用目前表單的內容加上其他問答立刻顯示結果，閒聊也算，順序和前台相同。沒公開的也算進去並標「未公開」
- [ ] **Step 4:** 存檔前提醒（不擋）：問法和另一題重複、開頭按鈕超過 5 個、只填中文
- [ ] **Step 5:** 中間畫面不顯示浮動水豚。等待上線、草稿、兩人同時改、離開前詢問照現有規則
- [ ] **Step 6:** `npm test`、`npm run build`；Commit：`feat: 後台維護 FAQ`

### Task 10.8: 文件

- [ ] **Step 1:** `CLAUDE.md`：加小幫手規格、`faq` 欄位、連結代碼與資料代碼、閒聊規則、`ask_report_url`、`content_updated_at`；同步腳本與 Footer「最後更新」的說明改成內容更新日期。「搜尋」一節與導覽列「搜尋圖示」的說明改掉，實際上沒有這個圖示
- [ ] **Step 2:** `README.md`：怎麼新增問答與閒聊、其他問法怎麼寫、怎麼試問、怎麼看回報。`docs/DEVELOPER.md`：怎麼加同義詞、跑測試題、加導覽的一站
- [ ] **Step 3:** Commit：`docs: 小幫手說明`；push，**停下來回報**，不要合併

## 已知限制（寫進 README）

- 少見的說法會找不到。例如中文「手機銷售」找不到標題是英文 smartphone sales 的論文，要替該著作加中文標籤或補同義詞
- 訪客要按「送出」表單才會回報，收到的只是一部分
