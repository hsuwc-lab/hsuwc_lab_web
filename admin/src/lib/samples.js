// 存檔前提醒「內容還是範例」：灰字範例按 Tab 帶入後沒改完（和範例完全相同，或還有沒填的「」、""），
// 和「尚未填寫英文內容」合成一個視窗，不擋存檔。純函式（tests/admin/samples.test.js）
import { fieldsOf } from '../records.js'
import { recordToForm } from './convert.js'

const text = (value) => String(value ?? '').trim()
const EMPTY_QUOTES = /「」|""|“”/

// cells：[{ label, value, example, was? }]；was 是打開時的值，打開時就是這樣、這次沒改的不再問
export function leftoverSamples(cells) {
  return cells.filter(({ value, example, was }) => {
    const now = text(value)
    if (!now || (was !== undefined && now === text(was))) return false
    return (Boolean(text(example)) && now === text(example)) || EMPTY_QUOTES.test(now)
  }).map(({ label }) => label)
}

// 有範例的格子（records.js 的 example，加上從專題帶來的 examples），中英文各一格
export function sampleCells(tab, values, opened, examples = {}) {
  const before = opened ? recordToForm(tab, opened) : null
  return fieldsOf(tab)
    .filter((field) => field.example && field.languages === 2)
    .flatMap((field) => [`${field.key}_zh`, `${field.key}_en`].map((column) => ({
      label: `${field.label}（${column.endsWith('_en') ? 'English' : '中文'}）`,
      value: values[column],
      example: examples[column] || field.example(values, column),
      was: before ? before[column] : undefined,
    })))
}
