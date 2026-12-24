# 階段 1 可行性測試結果

2026-12-24 實測。測試頁是 `spike/index.html`，只連測試複本：「網站資料－學生維護」的測試試算表與「測試照片」資料夾。用戶端 ID 用 Google 的「個人模式」（Personal mode）建立，在 `http://localhost:5173` 用 Chrome 測試。

## 結果表

| 編號 | 測試 | 結果 | 實際的回應 |
| --- | --- | --- | --- |
| A1 | 用 `spreadsheets`＋`drive.file` 登入（個人模式的用戶端） | **通過** | 拿到 access token，`expires_in` 3599 秒（約 60 分鐘），兩個權限都同意了。使用者回報「好像有出現」「未經驗證」警告（不確定），階段 3 用正式網址登入時再確認一次 |
| A2 | 讀 news 的標題列與前 3 列 | **通過** | HTTP 200，標題列 10 欄。日期是天數（`46356` 顯示為 `2026-11-30`），核取方塊是 `true`／`false`。沒資料的第 4 列也會回傳 `honor: false` |
| A3 | 用 `RAW` 在第一個空白列寫一筆 | **通過** | 寫在第 4 列，也就是資料下方第一個空白列，不是分頁最底下（共 999 列）。五格讀回來都相同，`honor` 仍是核取方塊（BOOLEAN）。日期讀回來是**文字** `"2026-12-24"`，不是天數（見「其他發現」1） |
| A4 | 一次 `batchUpdate` 改 news、members 各一格；再送一次有錯的 | **通過** | 第一次 HTTP 200，兩格都改了。第二次 HTTP 400 `Unable to parse range`，正確的那一格也沒寫入（全部不寫）。測試完已還原 |
| A5 | 依 id 刪除整列 | **通過** | HTTP 200。有資料的列 3 → 2，分頁 999 → 998 列，下一列往上移、內容不變。下方兩列的資料驗證都還在：id 自訂公式、date 日期、category／award_to 下拉選單、honor 核取方塊 |
| A6 | 用 `drive.file` 上傳到使用者自己建立的資料夾 | **通過** | 上傳 HTTP 200，`parents` 是測試資料夾。讀資料夾本身的資訊是 404（`drive.file` 看不到不是它建立的檔案），但不影響上傳。使用者在雲端硬碟的測試資料夾看到了上傳的圖 |
| A7 | 完整 `drive` 權限重新登入再上傳 | 通過（A6 已通過，這項是多測的） | 讀資料夾 HTTP 200、`canAddChildren=true`，上傳 HTTP 200。同意畫面怎麼描述雲端硬碟權限：使用者不記得。正式版只用 `drive.file`，不需要這項資訊 |
| A8 | 錯誤的 token → 401 → 重新登入後重送 | **通過** | 假 token 得到 401 `UNAUTHENTICATED`，被程式接住；要寫的內容保留著。重新登入後重送同一筆 HTTP 200，讀回來相同 |
| A9 | `google.accounts.oauth2.revoke` 登出 | **通過** | `successful=true`。用舊 token 再呼叫得到 401 |
| B1 | 從瀏覽器查 Crossref（3 個 DOI） | **通過** | 三個都是 HTTP 200，沒有被 CORS 擋下，標題、作者、期刊、卷期頁、年份、類型都拿得到 |
| B2 | 中文期刊 `10.6656/MR.202101_40(1).CNI021` | 兩邊都拿不到 | Crossref 回 404。doi.org 在瀏覽器裡是 `Failed to fetch`（原因見下方） |

### B2 為什麼拿不到

另外從終端機查了 doi.org 的註冊機構（`https://doi.org/ra/10.6656`）：`10.6656`（管理評論）是在 **Airiti（華藝）** 登記的，不是 Crossref，所以 Crossref 才會查不到。

doi.org 會把請求轉到 `http://data-doi.airiti.com/…`。Airiti 那邊其實有資料：卷期、起始頁、作者都有，作者存成 `literal`（只有整個姓名，沒有分姓和名）。但瀏覽器還是拿不到：

- Airiti 的網址是 `http://`，`https://` 版本連不上。後台在 GitHub Pages 是 `https://`，瀏覽器會擋下混合內容
- Airiti 的回應沒有 `Access-Control-Allow-Origin`，就算換成 `http://` 頁面，CORS 也會擋下來

要拿到 Airiti 的資料，只能透過伺服器代查，但架構規定不架伺服器。現有資料裡另一篇 `10.6656/MR.201910_38(4).ENG105` 也會碰到同樣的情況。

## 和 `src/data/publications.json` 比對：Crossref 的格式差在哪裡

| 欄位 | Crossref 給的 | 網站現有的寫法 | 後台帶入時要怎麼做 |
| --- | --- | --- | --- |
| 標題 | `title` 只有主標題；副標題另外放在 `subtitle`（例如 JGIM 那篇） | `主標題: 副標題` | `title`＋`": "`＋`subtitle`（有副標題才接） |
| 標題大小寫 | 照出版社登記的寫法，例如 `Visualising and mapping the intellectual structure…` 是句首大寫 | 現有資料是每個字大寫（`Visualising and Mapping the Intellectual Structure…`） | 不自動改大小寫，照 Crossref 帶入；想改的人按「資料有錯，我要修改」 |
| 作者 | 陣列，每人 `given`＋`family` | 英文以 `, ` 分隔（`Wen-Chin Hsu, Mu-Heng Lee`）；中文以 `、` 分隔 | `given family` 用 `, ` 接起來；只有 `name`／`literal` 的就用它 |
| 年份 | `issued` 是最早的日期，常常是線上搶先版；JIS 那篇 `issued` 是 2018，`published-print` 是 2019 | 2019（紙本年份） | 先用 `published-print`，沒有再用 `issued` |
| 頁碼 | 半形連字號 `1-21` | en dash `pp. 1–21` | `-` 換成 `–` |
| 卷期頁 | `volume`、`issue`、`page` 分開 | 一個 `details` 字串：`Vol. 31, No. 1, pp. 1–21` | 依現有格式組成 `details`，缺的部分略過 |
| 只有文章編號的期刊 | `page` 和 `article-number` 都是 `103604`（Elsevier） | `Vol. 76, January 2024, 103604` | 頁碼沒有 `-` 時當成文章編號，不加 `pp.`；月份 Crossref 有（`2024-1`），要不要加照現有格式再決定 |
| 研討會 | 沒有卷期；地點在 `event.location`（`Chiang Rai, Thailand`） | `Chiang Rai, Thailand, pp. 86–91` | 研討會的 `details` 用「地點, pp. 頁碼」 |
| 類型 | `journal-article`、`proceedings-article`、`book`、`book-chapter` | `journal`、`conference`、`book`、`chapter` | 對照轉換；對不到的讓使用者自己選 |
| 期刊或會議名 | `container-title[0]` | 相同 | 直接用 |
| DOI | 回傳的是小寫（`10.4018/jgim.318661`） | 保留原本的大小寫 | 存使用者貼上的 DOI，不用 Crossref 回傳的 |

## 其他發現（階段 3 實作時要注意）

1. **RAW 寫入的日期是文字**：既有資料的日期是真正的日期（天數），用 RAW 寫進去的 `2026-12-24` 是文字。同步腳本的 `toDate` 兩種都能處理，前台不受影響。但 date 欄有「日期」資料驗證，在試算表裡看，文字日期可能會出現驗證警告；日期欄混著兩種型態，試算表裡的排序和篩選也可能不一致。階段 3 要決定：日期欄改用 `USER_ENTERED` 寫入，或是用 RAW 寫天數
2. **`drive.file` 看不到資料夾裡原有的檔案**：讀資料夾資訊得到 404，但上傳成功。後台不能列出雲端上原有的照片，也不能檢查同名檔案。設計本來就是用新檔名上傳（檔名含 id 和時間），預覽可以用 repo 裡 `public/images/` 已同步的照片，所以不影響設計
3. **個人模式的用戶端可以用在網頁登入**：這次只測了 `http://localhost:5173`。正式的 `https://hsuwc-lab.github.io` 要在階段 3 加進「已授權的 JavaScript 來源」再測一次。架構書寫的「大約每 7 天重新同意」是「外部＋測試中」的規則，個人模式會不會一樣，要等實際用一段時間才知道
4. **A7 曾經授權完整雲端硬碟權限**：A9 已撤銷那次的 token。建議到 Google 帳戶的「第三方應用程式和服務」確認這個測試用戶端已經沒有存取權

## 結論（依計畫的「看結果怎麼決定」）

| 規則 | 結果 | 決定 |
| --- | --- | --- |
| A1～A5 有任何一項失敗就重新討論設計 | 全部通過 | **設計不用改**，可以進入階段 2 |
| A6 失敗、A7 通過才改用完整 `drive` 權限 | A6 通過 | **正式版只用 `drive.file`**，同意畫面不會出現「查看、編輯、刪除所有雲端硬碟檔案」 |
| B1 失敗就取消 DOI 帶入 | B1 通過 | **保留 DOI 帶入**，照上方比對表轉成現有格式 |
| B2 兩邊都查不到，中文期刊就手動填 | 兩邊都拿不到（Crossref 沒有登記；Airiti 只有 `http://` 又沒有 CORS） | **中文期刊維持手動填**；Crossref 回 404 時，畫面提示「這個 DOI 查不到，請直接填寫」 |
