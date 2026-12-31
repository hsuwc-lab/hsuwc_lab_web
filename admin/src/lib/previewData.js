// 中間前台畫面用的資料：試算表「現在」的內容＋還沒存的修改，整理成和同步後 JSON 一樣的樣子
// 這樣前台元件不用改，就能顯示還沒上線的內容
// 純函式（tests/admin/previewData.test.js）
import { TABS } from '../../../shared/schema.js'
import { rowKey } from './rows.js'
import { splitNames } from '../../../shared/related.js'

// edits：{ 'settings:people_intro': { value_zh, value_en } }，key 是「分頁:rowKey」（和表單的 target 相同）
// baseline：上次同步的 JSON（外層的 siteData）；專欄內文與照片檔名只有同步後才有，從這裡補
// placeholders：{ 目標: 提示文字 }，中英文都空白時顯示，否則前台不顯示那段、後台就找不到入口
// 回傳 { data: { 分頁: [...] }, emptyTargets: [顯示提示文字的目標], offTargets: [沒公開的成員、專題與專欄草稿] }
// 這幾種沒公開的也放進中間畫面：公開與否看哪一欄
const SHOWN_BY = { members: 'show', undergrad_projects: 'show', columns: 'publish' }
// 專欄還沒同步過內文時，中間畫面放這段提示（只在中間畫面，不寫進試算表、不上網站）
const NO_CONTENT = '<p>內文更新後才會出現在這裡</p>'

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

// lists：還沒存的清單 [{ tab, section?, items: [{ key, values }] }]，整份取代那個區塊
// listPlaceholders：{ 'professor:學歷': 提示文字 }，清單是空的時放一項提示，否則前台整塊不顯示、找不到入口
// photo：還沒上傳（或剛上傳、還沒同步）的教授照片，blob: 網址
// drafts：還沒存的一筆（消息、成員…）[{ tab, id, values, isNew }]，values 是試算表的格式；
//         修改的換掉那一筆，新增的（id 還沒產生時是 'new'）放進清單，中間畫面立刻看得到
export function toPreviewData({ records, baseline, edits, placeholders, lists = [], listPlaceholders = {}, photo = '', drafts = [] }) {
  const data = {}
  const offTargets = []
  const hiddenMembers = new Set()
  for (const [tab, { keep }] of Object.entries(TABS)) {
    let list = (records[tab] ?? baseline[tab] ?? []).map((record) => {
      const edit = edits[`${tab}:${rowKey(tab, record)}`]
      const draft = drafts.find((d) => d.tab === tab && !d.isNew && d.id === record.id)
      return { ...record, ...edit, ...draft?.values }
    })
    for (const draft of drafts.filter((d) => d.tab === tab && d.isNew)) list.push({ ...draft.values, id: draft.id })
    // 沒公開的成員、專題、專欄草稿照樣顯示（後台才找得到、點得到），記在 offTargets，
    // 中間畫面把它變淡並標「未公開」（專欄標「草稿」）
    if (SHOWN_BY[tab]) {
      for (const row of list.filter((r) => !keep(r))) offTargets.push(`${tab}:${row.id}`)
      if (tab === 'members') list.filter((m) => !keep(m)).forEach((m) => hiddenMembers.add(m.id))
      list = list.map((row) => ({ ...row, [SHOWN_BY[tab]]: true }))
    } else if (keep) list = list.filter(keep)
    data[tab] = list
  }

  // 上面把未公開的成員都標成公開（研究團隊頁才看得到），專題與計畫的參與成員就會顯示他的名字：
  // 從這兩種資料拿掉他的 id（只改中間畫面，不改表單的值，也不改前台元件）
  const visible = (ids) => ids.filter((id) => !hiddenMembers.has(id)).join(',')
  data.undergrad_projects = data.undergrad_projects.map((p) => ({ ...p, members: visible(splitNames(p.members)) }))
  data.projects = data.projects.map((p) => ({ ...p, member_ids: visible(String(p.member_ids ?? '').split(',').map((id) => id.trim()).filter(Boolean)) }))
  // 專欄作者：不能直接拿掉（作者空白代表教授，會誤顯示成教授寫的），改成對不到任何成員的值，
  // 和正式網站一樣（正式網站只認得公開的成員，未公開的作者會被略過）
  data.columns = data.columns.map((c) => ({
    ...c,
    author_ids: String(c.author_ids ?? '').split(',').map((id) => id.trim()).filter(Boolean).map((id) => (hiddenMembers.has(id) ? `~${id}` : id)).join(','),
  }))

  // 還沒存的清單：order 照清單的順序重新編號；新的研究領域還沒有 id，先用暫時的（編輯時中間畫面要開 ?area=）
  for (const { tab, section, items } of lists) {
    const others = data[tab].filter((record) => section !== undefined && record.section !== section)
    const list = items.map((item, index) => ({
      ...(section === undefined ? {} : { section, key: '' }),
      ...item.values,
      ...(tab === 'research' ? { id: item.values.id || `new-${item.key}` } : {}),
      order: index + 1,
    }))
    data[tab] = [...others, ...list]
  }

  // 專欄：JSON 沒有 Google 文件連結，改放同步轉出來的內文；新文章還沒同步過，內文是空的
  const baseColumns = new Map((baseline.columns ?? []).map((c) => [c.id, c]))
  data.columns = data.columns.map(({ doc_zh, doc_en, ...column }) => ({
    ...column,
    // 兩種語言都還沒有同步過的內文（新文章、剛換了文件）：中文放提示
    content_zh: baseColumns.get(column.id)?.content_zh || (baseColumns.get(column.id)?.content_en ? '' : NO_CONTENT),
    content_en: baseColumns.get(column.id)?.content_en ?? '',
  }))

  // 照片：試算表填的是雲端上的原始檔名，同步後才有 repo 裡壓縮好的檔案（副檔名可能不同）；還沒同步的照片先不顯示
  const basePhotos = new Map((baseline.members ?? []).map((m) => [m.id, m.photo]))
  // 剛選好、還沒上傳的照片是 blob: 網址，直接顯示
  data.members = data.members.map((member) => ({ ...member, photo: String(member.photo).startsWith('blob:') ? member.photo : basePhotos.get(member.id) ?? '' }))
  const baseProfessorPhoto = (baseline.professor ?? []).find((row) => row.section === '基本資料' && row.key === 'photo')
  data.professor = data.professor.map((row) =>
    row.section === '基本資料' && row.key === 'photo'
      ? { ...row, text_zh: photo || (baseProfessorPhoto?.text_zh ?? ''), text_en: photo ? '' : baseProfessorPhoto?.text_en ?? '' }
      : row,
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
  // 空的清單：放一項提示（教授的區塊放在 text_zh、研究領域放在名稱）
  for (const [target, text] of Object.entries(listPlaceholders)) {
    const [tab, section] = target.includes(':') ? splitKey(target) : [target, undefined]
    const has = data[tab].some((record) => section === undefined || (record.section === section && (String(record.text_zh ?? '').trim() || String(record.text_en ?? '').trim())))
    if (has) continue
    data[tab].push(tab === 'research'
      ? { id: 'new', order: 1, title_zh: text, title_en: '', desc_zh: '', desc_en: '', icon: '' }
      : { section, key: '', order: 1, period: '', text_zh: text, text_en: '' })
    emptyTargets.push(target)
  }
  return { data, emptyTargets, offTargets }
}
