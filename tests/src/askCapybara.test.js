// FAQ 按鈕的水豚：滑鼠移到按鈕上，只有兩隻耳朵抖，按鈕本身不動：npm test
// 用 Vue 自己的編譯器（vue 套件附帶的 vue/compiler-sfc，不是新的依賴）把元件的樣式編譯出來，檢查編譯後的選擇器
// 為什麼要測編譯後的結果：曾經寫成 :global(.ask-button:hover) .ear-left，原始碼看起來沒錯，
// 但 Vue 編譯後只剩 .ask-button:hover，變成整顆按鈕在轉
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compileStyle, parse } from 'vue/compiler-sfc'

const file = new URL('../../src/components/ask/AskCapybara.vue', import.meta.url)
const { descriptor } = parse(readFileSync(file, 'utf8'))
const css = descriptor.styles
  .map((style) => compileStyle({ source: style.content, id: 'data-v-test', scoped: style.scoped, filename: 'AskCapybara.vue' }).code)
  .join('\n')

// 所有規則的選擇器（大括號前面那一段）
const selectors = [...css.matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim()).filter((s) => !s.startsWith('@'))

test('沒有任何規則直接套在 .ask-button:hover 上（按鈕本身不會轉）', () => {
  const onButton = selectors.filter((s) => s.split(',').some((part) => /\.ask-button:hover\s*$/.test(part.trim())))
  assert.deepEqual(onButton, [])
})

test('滑鼠移到按鈕上時，左右耳各有一條抖動的規則', () => {
  for (const ear of ['ear-left', 'ear-right']) {
    assert.ok(
      selectors.some((s) => s.includes('.ask-button:hover') && s.endsWith(`.${ear}`)),
      `找不到 .ask-button:hover … .${ear} 的規則`,
    )
  }
})

test('打招呼時（is-wiggling）兩耳一起抖，面板開著也抖', () => {
  for (const ear of ['ear-left', 'ear-right']) {
    const rule = selectors.find((s) => s.includes('.is-wiggling') && s.endsWith(`.${ear}`))
    assert.ok(rule, `找不到 .is-wiggling … .${ear} 的規則`)
    // 權重要高過「面板打開時耳朵停住」（.is-open .ear-left，三個 class）
    assert.ok((rule.match(/\./g) ?? []).length > 3, `${rule} 的權重不夠高`)
  }
})
