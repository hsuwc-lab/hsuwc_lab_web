// 新增時產生 id（格式見 docs/admin/admin-design.md「id 的產生」）；產生後永遠不變，使用者看不到也改不了
// 撞到已有的 id 時流水號往後加。純函式（tests/admin/ids.test.js）

// 第一個沒用過的流水號：make(1)、make(2)…
function firstFree(make, used) {
  let n = 1
  while (used.has(make(n))) n++
  return make(n)
}

const pad = (n) => String(n).padStart(2, '0')

// 英文 → 只有小寫英數字與「-」
const slugify = (text) => String(text ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

// 英文名稱轉成 id；沒有英文或是網址保留字（other、none）時用「前綴-流水號」，重複時加 -2、-3…
const RESERVED = ['other', 'none']
export function slugId(text, usedIds, prefix) {
  const used = new Set(usedIds)
  const slug = slugify(text)
  if (!slug || RESERVED.includes(slug)) return firstFree((n) => `${prefix}-${n}`, used)
  if (!used.has(slug)) return slug
  return firstFree((n) => `${slug}-${n + 1}`, used)
}

// 成員英文姓名 → 「姓-名」：最後一個字是姓，其餘去掉連字號接在一起（Yi-Pei Lu → lu-yipei）
function memberName(nameEn) {
  const words = String(nameEn ?? '').trim().split(/\s+/).map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, '')).filter(Boolean)
  if (!words.length) return ''
  const family = words.pop()
  return [family, words.join('')].filter(Boolean).join('-')
}

// values 是試算表格式的值（entry_year 是西元）；now 是新增的時間（著作用）
export function makeId(tab, values, usedIds, now = new Date()) {
  const used = new Set(usedIds)
  if (tab === 'news') {
    const day = String(values.date ?? '').replaceAll('-', '')
    return firstFree((n) => `n-${day}-${n}`, used)
  }
  if (tab === 'projects') {
    const month = String(values.start ?? '').replaceAll('-', '')
    return firstFree((n) => `p-${month}-${n}`, used)
  }
  if (tab === 'members') {
    // 結尾一定是 -身分：同步檢查 id 結尾要和 degree 一致
    const head = `m-${values.entry_year}`
    const name = memberName(values.name_en)
    if (!name) return firstFree((n) => `${head}-${n}-${values.degree}`, used)
    const id = `${head}-${name}-${values.degree}`
    return used.has(id) ? firstFree((n) => `${head}-${name}-${n + 1}-${values.degree}`, used) : id
  }
  if (tab === 'publications') {
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`
    return firstFree((n) => `pub-${stamp}-${n}`, used)
  }
  if (tab === 'undergrad_projects') return firstFree((n) => `u-${values.year}-${n}`, used)
  if (tab === 'columns') {
    // 和 Google 表單的格式相同（c-送出日期-時間）：看新增的時間，不看發布日期，存好之前改日期不影響 id
    const stamp = `c-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`
    return used.has(stamp) ? firstFree((n) => `${stamp}-${n + 1}`, used) : stamp
  }
  if (tab === 'collab_fields') return slugId(values.name_en, used, 'field')
  throw new Error(`不認得的分頁 ${tab}`)
}

// id 會用到的欄位：新增還沒存好之前這些欄位改了，產生好的 id 就要重新產生（例如成員改了身分，id 結尾要跟著換）
// 著作的 id 只看新增的時間，不必重新產生
const ID_FIELDS = { members: ['degree', 'entry_year', 'name_en'], news: ['date'], projects: ['start'], undergrad_projects: ['year'] }
export function idBasis(tab, record) {
  return JSON.stringify((ID_FIELDS[tab] ?? []).map((field) => String(record[field] ?? '').trim()))
}

// 已經寫進試算表之後，哪些改變一定要換 id：成員的身分（id 結尾要和 degree 一致，否則同步會失敗）
// 其他欄位改了照樣用原本的 id，修改那一列就好
export function idMustChange(tab, before, after) {
  return tab === 'members' && before.degree !== after.degree
}
