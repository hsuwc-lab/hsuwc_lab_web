// 中間前台畫面用的資料：試算表「現在」的內容＋還沒存的修改，整理成和同步後 JSON 一樣的樣子
// 這樣前台元件不用改，就能顯示還沒上線的內容
// 純函式（tests/admin/previewData.test.js）
import { TABS } from '../../../shared/schema.js'
import { rowKey } from './rows.js'

// edits：{ 'settings:people_intro': { value_zh, value_en } }，key 是「分頁:rowKey」（和表單的 target 相同）
// baseline：上次同步的 JSON（外層的 siteData）；專欄內文與照片檔名只有同步後才有，從這裡補
// placeholders：{ 目標: 提示文字 }，中英文都空白時顯示，否則前台不顯示那段、後台就找不到入口
// 回傳 { data: { 分頁: [...] }, emptyTargets: [顯示提示文字的目標] }
// 'professor:基本資料|name' → ['professor', '基本資料|name']
const splitKey = (target) => [target.slice(0, target.indexOf(':')), target.slice(target.indexOf(':') + 1)]

// 試算表少了那一列時，提示文字放在一列新的資料上（只在中間畫面，不寫進試算表）
function emptyRow(tab, key) {
  if (tab === 'professor') {
    const [section, rowKeyName] = key.split('|')
    return { section, key: rowKeyName, order: null, period: '', text_zh: '', text_en: '' }
  }
  return { key, value_zh: '', value_en: '' }
}

export function toPreviewData({ records, baseline, edits, placeholders }) {
  const data = {}
  for (const [tab, { keep }] of Object.entries(TABS)) {
    let list = (records[tab] ?? baseline[tab] ?? []).map((record) => {
      const edit = edits[`${tab}:${rowKey(tab, record)}`]
      return edit ? { ...record, ...edit } : { ...record }
    })
    if (keep) list = list.filter(keep)
    data[tab] = list
  }

  // 專欄：JSON 沒有 Google 文件連結，改放同步轉出來的內文；新文章還沒同步過，內文是空的
  const baseColumns = new Map((baseline.columns ?? []).map((c) => [c.id, c]))
  data.columns = data.columns.map(({ doc_zh, doc_en, ...column }) => ({
    ...column,
    content_zh: baseColumns.get(column.id)?.content_zh ?? '',
    content_en: baseColumns.get(column.id)?.content_en ?? '',
  }))

  // 照片：試算表填的是雲端上的原始檔名，同步後才有 repo 裡壓縮好的檔案（副檔名可能不同）；還沒同步的照片先不顯示
  const basePhotos = new Map((baseline.members ?? []).map((m) => [m.id, m.photo]))
  data.members = data.members.map((member) => ({ ...member, photo: basePhotos.get(member.id) ?? '' }))
  const baseProfessorPhoto = (baseline.professor ?? []).find((row) => row.section === '基本資料' && row.key === 'photo')
  data.professor = data.professor.map((row) =>
    row.section === '基本資料' && row.key === 'photo' ? { ...row, text_zh: baseProfessorPhoto?.text_zh ?? '', text_en: baseProfessorPhoto?.text_en ?? '' } : row,
  )

  // 中英文都空白的格子：中文填提示文字（settings 是 value_*、教授基本資料是 text_*；前台空白時用另一語言，所以兩格都要空白）
  const emptyTargets = []
  for (const [target, text] of Object.entries(placeholders)) {
    const [tab, key] = splitKey(target)
    const prefix = tab === 'settings' ? 'value' : 'text'
    const index = data[tab].findIndex((record) => rowKey(tab, record) === key)
    const record = data[tab][index]
    if (record && (String(record[`${prefix}_zh`] ?? '').trim() || String(record[`${prefix}_en`] ?? '').trim())) continue
    const filled = { ...emptyRow(tab, key), ...record, [`${prefix}_zh`]: text }
    if (index === -1) data[tab].push(filled)
    else data[tab][index] = filled
    emptyTargets.push(target)
  }
  return { data, emptyTargets }
}
