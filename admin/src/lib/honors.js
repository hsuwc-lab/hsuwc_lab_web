// 首頁「成就與榮譽」的精選獎項：勾了 honor 的獲獎消息依日期新到舊，只顯示前 5 則（src/utils/content.js 的 getFeaturedAwards）
// 勾第 6 則時，後台彈出清單讓使用者原地取消別則（components/HonorDialog.vue）。純函式（tests/admin/honors.test.js）
export const HONOR_LIMIT = 5

const isHonor = (n) => n.category === 'Award' && n.honor === true

// 別則已經勾滿：再勾這一則，就有一則會被擠下首頁
export const overLimit = (news, id) => news.filter((n) => isHonor(n) && n.id !== id).length >= HONOR_LIMIT

// 清單：別則勾著的＋這一則（表單的值，還沒存），新到舊；checks 是清單裡改過的 { id: 勾不勾 }
// shown：照首頁的規則，勾著的前 5 則才出現
export function honorRows(news, current, checks = {}) {
  const rows = [
    ...news.filter((n) => isHonor(n) && n.id !== current.id).map((n) => ({ id: n.id, date: n.date, title: n.title_zh || n.title_en, mine: false })),
    { id: current.id ?? 'new', date: current.date, title: current.title_zh || current.title_en || '（這一則）', mine: true },
  ].sort((a, b) => String(b.date).localeCompare(String(a.date)))
  let count = 0
  return rows.map((row) => {
    const checked = checks[row.id] ?? true
    return { ...row, checked, shown: checked && count++ < HONOR_LIMIT }
  })
}
