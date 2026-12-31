// 前台資料的唯一來源：正式網站讀建置時的 JSON（上次同步的內容）
// 後台的預覽畫面（admin/preview.html，iframe 裡）會用 setSiteData 換成還沒同步的資料，邊打邊看到結果
// 所以元件與 content.js 都要「用到時才讀 siteData.xxx」，不能在載入時就把資料存成常數，否則換了也不會更新
import { shallowReactive } from 'vue'
import settings from '../data/settings.json'
import professor from '../data/professor.json'
import research from '../data/research.json'
import members from '../data/members.json'
import projects from '../data/projects.json'
import collabFields from '../data/collab_fields.json'
import news from '../data/news.json'
import undergradProjects from '../data/undergrad_projects.json'
import publications from '../data/publications.json'
import columns from '../data/columns.json'
// 小幫手的問答；第三段接上試算表之前，內容是 docs/admin/ask/faq-draft.json 裡公開的題目
import faq from '../data/faq.json'

// key 和 shared/schema.js 的 TABS 相同（試算表分頁名稱）
export const siteData = shallowReactive({
  settings,
  professor,
  research,
  members,
  projects,
  collab_fields: collabFields,
  news,
  undergrad_projects: undergradProjects,
  publications,
  columns,
  faq,
})

// 只換傳進來的分頁，其他維持原樣。只有後台的預覽畫面會呼叫；後台外層不可呼叫（外層的 siteData 是比對用的基準）
export function setSiteData(partial) {
  for (const [key, value] of Object.entries(partial)) {
    if (key in siteData) siteData[key] = value
  }
}
