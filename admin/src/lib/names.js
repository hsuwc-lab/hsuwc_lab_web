// 專題成員欄：一格裡混著成員 id 與直接打的姓名（shared/related.js 的 splitNames、isMemberId）
// 純函式（tests/admin/names.test.js）；畫面在 components/fields/NamesField.vue
import zh from '../../../src/locales/zh.json' with { type: 'json' }
import { splitNames, isMemberId } from '../../../shared/related.js'

// 清單每一項：member 公開的成員、hidden 沒公開、missing 找不到（介面不能顯示 id）、text 直接打的姓名
// extra：同名的成員（碩士、博士各一筆）註明身分與入學年，規則同 PeopleField
export function describeNames(list, members = []) {
  return list.map((token) => {
    if (!isMemberId(token)) return { token, name: token, state: 'text', extra: '' }
    const member = members.find((m) => m.id === token)
    if (!member) return { token, name: '找不到的成員', state: 'missing', extra: '' }
    const twins = members.filter((m) => m.name_zh === member.name_zh).length > 1
    return {
      token,
      name: member.name_zh || member.name_en,
      state: member.show ? 'member' : 'hidden',
      extra: twins ? `${zh.degrees[member.degree] ?? ''}・${member.entry_year ?? ''} 入學` : '',
    }
  })
}

// 成員只能從名單選（維護者決定）：舊資料裡直接打的名字，名單上剛好一位同名（中文姓名）、而且已公開，就換成他；
// 同名的人裡有未公開的、或不只一位同名、找不到的，照原樣保留（顯示「直接輸入」，讓使用者自己選）。
// 換完後同一位成員不出現兩次，留第一次出現的位置。回傳 { list, linked: 換了幾位 }
export function linkNames(list, members = []) {
  let linked = 0
  const seen = new Set()
  const result = []
  for (const token of list) {
    let id = token
    if (!isMemberId(token)) {
      const same = members.filter((m) => m.name_zh === token)
      if (same.length === 1 && same[0].show) {
        id = same[0].id
        linked++
      }
    }
    if (seen.has(id)) continue
    seen.add(id)
    result.push(id)
  }
  return { list: result, linked }
}

// 從專題新增獲獎消息時先填好的值（useRecordForm 的 open 的 preset，不算使用者改過）：
// 分類、獲獎的人、得獎的專題、影片連結直接帶入；標題與摘要只放灰字範例（examples），使用者按 Tab 才帶入
// 未公開、找不到的成員不寫進去：消息是公開的
export function awardPreset(project, members = []) {
  const shown = describeNames(splitNames(project.members), members).filter((row) => row.state === 'member' || row.state === 'text')
  const names = shown.map((row) => row.name).join('、')
  // 英文：成員用英文姓名（空白時用中文），直接打的名字照原樣；專題有英文題目才帶
  const namesEn = shown.map((row) => (row.state === 'member' && members.find((m) => m.id === row.token)?.name_en) || row.name).join(', ')
  const title = project.title_zh || project.title_en || ''
  const titleEn = String(project.title_en ?? '').trim()
  const video = String(project.video_url ?? '').trim()
  return {
    category: 'Award',
    award_to: 'undergrad',
    related_project: project.id,
    link: video ? [video] : [],
    examples: {
      title_zh: names ? `${names}獲` : '',
      summary_zh: `恭賀${names ? `團隊成員${names}` : '專題團隊'}以「${title}」參賽，獲得「」。`,
      title_en: titleEn && namesEn ? `${namesEn} won` : '',
      summary_en: titleEn ? `Congratulations to ${namesEn || 'our undergraduate team'} on winning "" with "${titleEn}".` : '',
    },
  }
}

// 專欄標籤（清單每一項是 { zh, en }）：input 是打的字（可以一次好幾個，半形、全形逗號或頓號分隔），
// 或在清單裡新增時填好的 { zh, en }。已經在清單裡的不分大小寫不重複加；現有文章用過的（existing，[{ zh, en }]）
// 中文或英文不分大小寫相同就視為同一個、沿用原本的寫法與英文。回傳 { list, pending: '' }
export function addTags(value, input, existing = []) {
  const list = [...value.list]
  const same = (a, b) => String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase()
  const typed = typeof input !== 'object'
  const items = typed
    ? String(input ?? '').split(/[,，、]/).map((t) => t.trim()).filter(Boolean).map((zh) => ({ zh, en: '' }))
    : [{ zh: String(input.zh ?? '').trim(), en: String(input.en ?? '').trim() }]
  for (const item of items) {
    if (!item.zh) continue
    const tag = typed ? existing.find((t) => same(t.zh, item.zh) || (t.en && same(t.en, item.zh))) ?? item : item
    if (!list.some((t) => same(t.zh, tag.zh))) list.push(tag)
  }
  return { list, pending: '' }
}

// 標籤名稱不能有逗號：tags 與 tags_en 用逗號分隔、依位置配對，名稱裡有逗號會錯位；
// 中文也不能有頓號（打字新增時頓號是分隔符號）。回傳錯誤訊息，沒問題是 ''
export function tagNameError({ zh, en } = {}) {
  return /[,，、]/.test(String(zh ?? '')) || /[,，]/.test(String(en ?? '')) ? '標籤名稱不能有逗號' : ''
}

// 專欄作者：直接輸入的作者填中文（必填）與英文（選填），存成「中文｜英文」（沒有英文就只有中文）
// 名字不能有逗號、頓號或「｜」：author_ids 用逗號、頓號分隔，「｜」分開中英文
export function authorNameError({ zh, en } = {}) {
  return /[,，、｜|]/.test(`${zh ?? ''}${en ?? ''}`) ? '名字不能有逗號、頓號或「｜」' : ''
}
export function addAuthor(value, { zh, en }) {
  const token = [String(zh ?? '').trim(), String(en ?? '').trim()].filter(Boolean).join('｜')
  if (!String(zh ?? '').trim() || value.list.includes(token)) return { ...value, pending: '' }
  return { list: [...value.list, token], pending: '' }
}
