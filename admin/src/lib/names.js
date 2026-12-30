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

// 把打的字加進清單：可以一次打好幾個（頓號、逗號分隔），已經有的不重複
// 長得像成員 id 的不加入、留在輸入框：介面不出現 id，成員要從名單選
export function addNames(value, text) {
  const list = [...value.list]
  const rejected = []
  for (const name of splitNames(text)) {
    if (isMemberId(name)) rejected.push(name)
    else if (!list.includes(name)) list.push(name)
  }
  return { list, pending: rejected.join('、') }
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
