# 人機共生與智慧服務研究室網站
# Human-AI Symbiosis & Smart Services Lab — Official Website

網址：https://hsuwc-lab.github.io/hsuwc_lab_web/

> 這份文件給「只要更新網站內容」的人。**不需要會寫程式，也不需要動這個 repo 的任何檔案。**
> 要改版面或程式，請看 [docs/DEVELOPER.md](docs/DEVELOPER.md)。

# 編輯者

需要 GitHub 帳號且是實驗室 Organization 的成員。

## 網站怎麼運作

內容全部放在研究室共用 Google 帳號的雲端硬碟。每天凌晨 3 點多，GitHub 會自動把試算表與照片抓下來、更新網站。
急的話可以手動更新（見下方「馬上更新網站」）。

## 馬上更新網站的方法

1. 打開這個 repo → 上方「Actions」
2. 左邊點「Sync and deploy」
3. 右邊「Run workflow」→ 綠色「Run workflow」
4. 約一分鐘後變成綠勾，重新整理網站就看得到（看不到請用無痕視窗）

## 平常要在哪裡改網站內容

所有東西都在雲端硬碟的「Lab website」資料夾。

| 要改的內容 | 去哪裡 | 誰負責 |
| --- | --- | --- |
| 論文（Publications） | 教授填 Google 表單 → 「網站資料－教授維護」 | 教授 |
| 專欄文章 | 教授填 Google 表單並附上 Google 文件連結 | 教授 |
| 實驗室名稱、介紹、Email | 「網站資料－學生維護」→ settings | 學生 |
| 教授介紹、學經歷、課程 | 「網站資料－學生維護」→ professor | 學生 |
| 首頁 Hero 的標語、職稱 | 「網站資料－學生維護」→ professor「基本資料」的 `tagline`、`roles`（選填；標語太長時只會在逗號後面換行，請用逗號分段；多個職稱用全形直線「｜」分隔，例如 `教授｜研究中心主任`；`roles` 空白時顯示 `title`） | 學生 |
| 研究成果頁的 ORCID／Google Scholar／Scopus／CV 連結 | 「網站資料－學生維護」→ professor「基本資料」的 `orcid_url`、`scholar_url`、`scopus_url`、`cv_url`（選填） | 學生 |
| 首頁「成就與榮譽」要顯示哪些數字 | 「網站資料－學生維護」→ settings 的 `home_stats`（只填中文欄） | 學生 |
| 首頁「成就與榮譽」的精選獎項 | 「網站資料－學生維護」→ news 勾選 `honor`（最多顯示 5 則） | 學生 |
| 指導研究生的期刊論文 | 「網站資料－教授維護」→ publications 勾選 `with_students` | 教授 |
| 研究著作分頁最上方的「代表著作」 | 「網站資料－教授維護」→ publications 勾選 `featured` | 教授 |
| 研究領域（教授介紹的研究專長、研究成果頁左欄「本室研究領域」與領域介紹橫幅，都讀這一份） | 「網站資料－學生維護」→ research | 學生 |
| 成員、校友、論文題目 | 「網站資料－學生維護」→ members | 學生 |
| 研究計畫 | 「網站資料－學生維護」→ projects | 學生 |
| 研究成果頁左欄「跨領域合作」的合作主題（選項、名稱、學群） | 「網站資料－學生維護」→ collab_fields。左欄依「被標記的次數」自動排序、只列前 8 個，其餘在「依學群查看全部」的浮動框裡；`group` 填大學學群（下拉選單，空白歸到「其他」）；`order` 只在次數相同時決定先後 | 學生 |
| 計畫、論文屬於哪些研究領域 | projects／publications 的 `area`（填 research 的 id，半形逗號分隔）；研究成果頁的領域篩選與橫幅的筆數都靠它，論文沒填就不會出現在領域裡 | 學生／教授 |
| 計畫屬於哪些合作主題 | 「網站資料－學生維護」→ projects 的 `collab_fields`（填 collab_fields 的 id，半形逗號分隔） | 學生 |
| 論文屬於哪些合作主題 | 「網站資料－教授維護」→ publications 的 `collab_fields`（同上） | 教授 |
| 研究成果頁標題下方的說明、「我的領域不在這裡」的說明 | 「網站資料－學生維護」→ settings 的 `collab_intro`、`collab_open_text`（選填，可換行；`collab_intro` 在標題帶最多顯示 2 行，超過的會被截掉，字數見下方「頁面說明的字數」；`collab_open_text` 空白時不顯示「我的領域不在這裡」） | 學生 |
| 消息與獲獎 | 「網站資料－學生維護」→ news | 學生 |
| 首頁「訪客導覽」三個連結下方的說明 | 「網站資料－學生維護」→ settings 的 `guide_collab_text`（學術合作）、`guide_admissions_text`（研究生招募）、`guide_undergrad_text`（大學部專題）；選填，空白時只顯示連結 | 學生 |
| 教授專欄、研究團隊頁標題下方的說明 | 「網站資料－學生維護」→ settings 的 `column_intro`、`people_intro`（選填，可換行；研究團隊的成員與學位論文兩頁共用 `people_intro`；標題帶最多顯示 2 行，超過的會被截掉，字數見下方「頁面說明的字數」；空白時不顯示） | 學生 |
| 專題研究頁的介紹文字 | 「網站資料－學生維護」→ settings 的 `undergrad_intro`（標題帶最多顯示 2 行，超過的會被截掉，字數見下方「頁面說明的字數」） | 學生 |
| 歷屆專題題目 | 「網站資料－學生維護」→ undergrad_projects | 學生 |
| 專題獲獎 | 「網站資料－學生維護」→ news（`category` 選 Award、`award_to` 選 undergrad） | 學生 |
| 成員照片 | 「成員照片」資料夾 | 學生 |
| 教授照片 | 「教授照片」資料夾 | 學生 |

每個試算表的「說明」分頁有各欄位的填法。

網站上的位置：教授介紹就在首頁（往下捲就是完整介紹）；研究計畫與論文都在「研究成果」頁（兩個分頁），專欄在「教授專欄」頁。

專欄文章與研究計畫詳情頁的瀏覽器分頁標題、LINE／Facebook 分享預覽的標題，就是文章標題、計畫名稱（例如「遇見「卡皮巴拉」｜HWC Lab」），所以標題請取得完整、好懂。

內頁標題帶右下角的分享列（複製連結、LINE、Facebook、QR code）分享的是訪客目前看到的網址，包含語言與篩選條件。以前印出去的短網址 `https://hsuwc-lab.github.io/hsuwc_lab_web/collaborate` 仍然有效，會依瀏覽器語言轉到研究成果頁。

### 頁面說明的字數

研究成果、教授專欄、專題研究、研究團隊的標題下方說明（settings 的 `collab_intro`、`column_intro`、`undergrad_intro`、`people_intro`）**最多顯示 2 行，超過的部分會直接被切掉**（不會出現「…」）。這裡的「行」是畫面上排出來的行數，手機上一行放得比較少：

| 螢幕 | 一行大約 | 2 行合計 |
| --- | --- | --- |
| 電腦、平板 | 中文 40 字／英文 13 個單字 | 中文約 80 字 |
| 一般手機 | 中文 21 字／英文 6 個單字 | 中文約 42 字 |
| 小手機（320px 寬） | 中文 18 字／英文 6 個單字 | 中文約 36 字 |

- **建議：中文 36 字以內、英文 12 個單字以內**，任何螢幕都看得完整
- 儲存格裡按 Alt＋Enter 換行會另起一行，換行後每一段都要放得進一行（中文 18 字左右），否則後面會被截掉；不確定時就不要換行
- 填完、同步後，用手機打開該頁確認一次

### 填試算表的規則

- **第一列是欄位名稱，不要改、不要刪**。網站靠欄位名稱讀資料
- 有下拉選單的欄位請用選的，不要自己打字
- `_zh` 是中文、`_en` 是英文。只填一種也可以，網站會自動用另一種補上
- `id` 每列都要有，而且不能重複；**已經上線的 id 不要改**，網址與關聯都靠它
- members、undergrad_projects 的 `show` 沒勾的列不會出現在網站上（連姓名都不會公開）
- 首頁的研究團隊（Hero 右邊、簡介下方）自動列出 members 中現任、勾選 `show` 的博士生與碩士生，不用另外填
- settings 的 `research_intro` 已經不用了（首頁研究領域區塊已刪除），試算表可以刪掉這一列
- 代表著作：在 publications 勾選 `featured` 的論文，會列在研究成果頁「研究著作」分頁最上方（年份新到舊，只顯示標題、期刊名、年份與閱讀論文）。建議只勾幾篇最具代表性的；訪客有選任何篩選條件時這一區會收起來，這些論文在下面的年份清單仍會出現。一篇都沒勾時這一區不顯示
- 首頁「成就與榮譽」的數字是網站自動算的，不用自己填：論文數、計畫數來自 publications、projects；學生得獎次數來自 news 的 `award_to`；指導研究生期刊論文來自 publications 的 `with_students`。settings `home_stats` 只決定要顯示哪些、順序（例如 `pubs,projects,student_awards,student_journals`），數字是 0 的不會顯示
- 教授介紹的「研究專長」直接讀 research 分頁，professor 分頁的「研究專長」不再使用（填了也不會顯示）
- 合作主題：collab_fields 的 id 只用小寫英文、數字與 `-`，**不可取名 `other` 或 `none`**（網址保留字）；上線後不要改 id，印出去的 QR code 網址裡有它。左欄只列出至少有一筆計畫或論文標記的主題
- professor 的連結欄（`orcid_url` 等）要貼完整網址（`https://` 開頭），否則同步會出現警告
- 獲獎消息（`category` 為 Award）要填 `award_to`：一則只放一個獎；師生一起得獎填學生；隊伍有專題生就填 undergrad，否則填學位最高者；交換生依原本學位填 ms 或 phd。詳細規則見 `CLAUDE.md`「獲獎消息的填寫規則」
- 不想公開的東西（電話、學號、備註）可以放在表格最右邊自己加的欄，網站只讀固定的欄位

### 照片

- 檔名要和試算表 `photo` 欄填的一模一樣（含副檔名，例如 `m-2025-wang-xiaoming-ms.jpg`）
- JPG 或 PNG 都可以，尺寸不用自己縮，同步時會自動裁切壓縮
- **同一個檔名只會下載一次**。要換照片，請用新檔名（例如 `m-2025-wang-xiaoming-ms-2.jpg`）並更新試算表
- 舊照片可以從雲端移走，網站上已經有的不會消失

## 出錯了怎麼辦

**網站不會壞**：同步失敗時，網站會繼續顯示上一次成功的內容。

到 Actions 頁點紅色叉叉的那筆 → 點「build」→ 展開紅叉的步驟，看最後幾行。

| 訊息 | 意思 | 怎麼辦 |
| --- | --- | --- |
| `❌ … id 重複` | 兩列用了同一個 id | 改掉其中一列的 id |
| `❌ … 缺少欄位` | 第一列的欄位名稱被改了或刪了 | 對照 `docs/templates/` 的範本改回來 |
| `⚠️ … 找不到照片` | 檔名和試算表不一樣 | 檢查大小寫、副檔名、空格（這是警告，網站仍會更新） |
| `⚠️ … home_stats 的「…」不在選項裡` | settings `home_stats` 打錯代碼 | 只能用 `pubs`、`projects`、`student_awards`、`student_journals`，半形逗號分隔 |
| `❌ collab_fields：id 不能取名「other」` | 合作主題的 id 用了保留字 | 改成別的 id（`other`、`none` 不能用） |
| `⚠️ … collab_fields「…」不在 collab_fields 分頁裡` | 計畫或論文填了不存在的合作主題 id | 對照 collab_fields 分頁修正（這是警告，網站會略過那個主題） |
| `⚠️ collab_fields：… 的 group「…」不是大學學群` | 合作主題的學群打錯字或不在選項裡 | 從下拉選單重選（這是警告，網站會把它歸到「其他」） |
| `⚠️ … 不是 http:// 或 https:// 開頭` | professor 的連結欄沒貼完整網址 | 從瀏覽器網址列整段複製貼上 |
| `403`、`permission` | 試算表或資料夾沒分享給同步帳號 | 請維護程式的人處理（見 DEVELOPER.md） |

# 自動更新失效

較久沒有人動 repo 時(約60天)，GitHub 會停用定時。
到 Actions → 「Sync and deploy」→ 按「Enable workflow」即可。

## 交接

- 研究室共用 Google 帳號的密碼由上一屆**當面交接**，不寫在任何文件、不共享檔案
- 新管理者要加入 GitHub Organization：請現任管理者到 Organization → People → Invite