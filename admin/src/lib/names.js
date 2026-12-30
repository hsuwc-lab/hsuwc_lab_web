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
