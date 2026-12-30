// 只填了中文、英文空白的格子：存檔前提醒「尚未填寫英文內容，是否繼續」，可以繼續存，不擋
// （前台某語言空白時會顯示另一語言，所以不是錯誤，只是常常忘了填）
// 純函式（tests/admin/english.test.js）；問的視窗在 App.vue
import { fieldsOf } from '../records.js'
import { recordToForm } from './convert.js'

const blank = (value) => !String(value ?? '').trim()

// cells：[{ label, zh, en, was? }]；was 是打開時的 { zh, en }
// 打開時就是「有中文、沒英文」、這次也沒改的格子不再問：舊資料本來就沒英文，改別格時不要每次都跳出來
export function missingEnglish(cells) {
  return cells
    .filter(({ zh, en, was }) => !blank(zh) && blank(en) && (!was || zh !== was.zh || en !== was.en))
    .map(({ label }) => label)
}

// 一筆資料（消息、成員、研究計畫、研究著作）的雙語格子；opened 是打開時試算表的那一列（新增是 null）
export function recordCells(tab, values, opened) {
  const before = opened ? recordToForm(tab, opened) : null
  return fieldsOf(tab)
    // 專欄內文（Google 文件）、系列不算：英文文件選填，沒有時英文頁顯示中文版
    .filter((field) => field.languages === 2 && !['doc', 'series'].includes(field.input) && (!field.showIf || field.showIf(values)))
    .map((field) => ({
      label: field.label,
      zh: values[`${field.key}_zh`],
      en: values[`${field.key}_en`],
      was: before && { zh: before[`${field.key}_zh`], en: before[`${field.key}_en`] },
    }))
}
