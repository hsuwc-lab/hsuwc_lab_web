// 後台可以一筆一筆新增、修改、刪除的資料（消息、成員、研究計畫、研究著作）：一筆資料一個表單，用 id 對應試算表的一列
// 欄位：{ key, label, input, languages, required?, showIf?(values), clearWhenHidden?, hint?, options?, column?, accepts? }
//   input：text 一行、long 多行、url、choice 按鈕單選、select 下拉選單、date 日期、check 勾選
//   languages：2 = 中英文各一格（key_zh、key_en）；1 = 只有一格，寫在 column（沒寫就是 key）
//   required：true 或 (values) => boolean；showIf 為假時不顯示、不檢查；clearWhenHidden：隱藏時存成空白
//   hint：文字或 (values, records) => 文字；options：(records, values) => [{ value, label }]
//   column＋accepts：好幾格寫同一欄時（得獎的專題、得獎的學位論文都寫 related_id），讀回來時靠 accepts 分給對的那一格
// 選項文字讀前台的 src/locales/zh.json，不另寫一份
import zh from '../../src/locales/zh.json' with { type: 'json' }
import { isMemberId } from '../../shared/related.js'

const pad = (n) => String(n).padStart(2, '0')
export const today = (now) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
const options = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }))

const isAward = (values) => values.category === 'Award'
// 獲獎的人：學生的身分和成員的學籍同一套代碼（前台精選獎項、專題獲獎都靠它挑）；教授在 zh.json 沒有這個詞
const AWARD_TO = [{ value: 'professor', label: '教授' }, ...['phd', 'ms', 'undergrad'].map((value) => ({ value, label: zh.degrees[value] }))]

export const RECORDS = {
  news: {
    label: '消息',
    page: 'news',
    path: () => '/news',
    titleOf: (record) => record.title_zh || record.title_en || '（沒有標題）',
    // 「全部消息」清單：新到舊，每列前面是日期與分類
    sort: (a, b) => String(b.date).localeCompare(String(a.date)),
    metaOf: (record) => [record.date, zh.categories[record.category] ?? record.category],
    fields: [
      { key: 'category', label: '分類', input: 'choice', languages: 1, required: true, options: () => options(zh.categories) },
      { key: 'date', label: '日期', input: 'date', languages: 1, required: true },
      { key: 'title', label: '標題', input: 'text', languages: 2, required: true },
      { key: 'award_to', label: '獲獎的人', input: 'choice', languages: 1, required: true, showIf: isAward, clearWhenHidden: true, options: () => AWARD_TO },
      {
        key: 'related_project', column: 'related_id', accepts: (id) => !isMemberId(id), label: '得獎的專題', input: 'select', languages: 1,
        showIf: (values) => isAward(values) && values.award_to === 'undergrad', clearWhenHidden: true,
        hint: '選了之後，專題研究頁的這個專題會顯示「獲獎」',
        options: (records) => [...(records.undergrad_projects ?? [])]
          .sort((a, b) => (b.year ?? 0) - (a.year ?? 0))
          .map((p) => ({ value: p.id, label: `${p.year ?? ''}　${p.title_zh || p.title_en}` })),
      },
      {
        key: 'related_thesis', column: 'related_id', accepts: isMemberId, label: '得獎的學位論文', input: 'select', languages: 1,
        showIf: (values) => isAward(values) && ['phd', 'ms'].includes(values.award_to), clearWhenHidden: true,
        hint: '選了之後，學位論文頁的這篇論文會顯示「獲獎」',
        options: (records, values) => (records.members ?? [])
          .filter((m) => m.status === 'alumni' && m.degree === values.award_to)
          .map((m) => ({ value: m.id, label: [m.name_zh, m.thesis_title_zh || m.thesis_title_en].filter(Boolean).join('　') })),
      },
      {
        key: 'honor', label: '放到首頁「成就與榮譽」', input: 'check', languages: 1, showIf: isAward, clearWhenHidden: true,
        hint: (values, records) => `首頁最多顯示 5 則，目前已勾 ${(records.news ?? []).filter((n) => n.category === 'Award' && n.honor).length} 則`,
      },
      { key: 'summary', label: '摘要', input: 'long', languages: 2 },
      { key: 'link', label: '相關連結', input: 'url', languages: 1 },
    ],
    defaults: (records, now) => ({ category: 'News', date: today(now) }),
  },
}

export const fieldsOf = (tab) => RECORDS[tab].fields

// 一格寫試算表的哪幾欄
export function columnsOf(field) {
  return field.languages === 2 ? [`${field.key}_zh`, `${field.key}_en`] : [field.column ?? field.key]
}

// 中間畫面的 data-edit 與草稿的 key：「分頁:id」；新增還沒存的是「分頁:new」
export const recordKey = (tab, id) => `${tab}:${id ?? 'new'}`
export function splitRecordKey(key) {
  const index = String(key).indexOf(':')
  const tab = String(key).slice(0, index)
  if (index === -1 || !RECORDS[tab]) return null
  const id = key.slice(index + 1)
  return { tab, id: id === 'new' ? null : id }
}
