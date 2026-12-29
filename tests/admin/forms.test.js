// 後台的表單設定：每一格屬於哪個表單、草稿接不接得上、職稱的「一行一個」轉換：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FORMS, formOf, formOfTarget, knownDrafts, upgradeDraft, toForm, toCell, fieldColumns, itemColumns } from '../../admin/src/forms.js'

const fieldForms = FORMS.filter((form) => form.kind === 'fields')

test('每個 target 只屬於一個表單（欄位表單的每一格、清單表單本身）', () => {
  const seen = new Map()
  const targets = (form) => (form.kind === 'fields' ? form.fields.map((field) => field.target) : [form.target])
  for (const form of FORMS) {
    for (const target of targets(form)) {
      assert.ok(!seen.has(target), `${target} 同時在 ${seen.get(target)} 與 ${form.id}`)
      seen.set(target, form.id)
    }
  }
})

test('清單表單：前台點到區塊打開整個清單', () => {
  const found = formOfTarget('professor:經歷')
  assert.equal(found.form.kind, 'list')
  assert.equal(found.form.section, '經歷')
  assert.equal(found.field, null)
  assert.equal(formOfTarget('research').form.tab, 'research')
})

test('教授照片：點照片打開照片表單', () => {
  const found = formOfTarget('professor:基本資料|photo')
  assert.equal(found.form.kind, 'photo')
  assert.equal(found.field, null)
})

test('清單每一項的欄位：雙語寫 _zh／_en，期間只有一欄', () => {
  const form = formOfTarget('professor:學歷').form
  assert.deepEqual(form.fields.map(itemColumns), [['period'], ['text_zh', 'text_en']])
})

test('表單 id 不重複', () => {
  const ids = FORMS.map((form) => form.id)
  assert.equal(new Set(ids).size, ids.length)
})

test('四段頁面說明的表單 id 沿用階段 3 的 target，草稿才接得上', () => {
  for (const key of ['collab_intro', 'column_intro', 'undergrad_intro', 'people_intro']) {
    const form = formOf(`settings:${key}`)
    assert.ok(form, key)
    assert.equal(form.fields[0].target, `settings:${key}`)
  }
})

test('formOfTarget 找到所屬的表單與欄位；不認得的回傳 null', () => {
  const found = formOfTarget('professor:基本資料|tagline')
  assert.equal(found.form.id, formOfTarget('professor:基本資料|name').form.id)
  assert.equal(found.field.target, 'professor:基本資料|tagline')
  assert.equal(formOfTarget('settings:nothing'), null)
})

test('不認得的草稿 key 不列入未儲存數量', () => {
  assert.deepEqual(knownDrafts(['settings:collab_intro', 'settings:old_thing', 'home-name']), ['settings:collab_intro', 'home-name'])
})

test('階段 3 的草稿（只有一格）換成表單的格式', () => {
  const form = formOf('settings:collab_intro')
  const old = { opened: { value_zh: '舊', value_en: '' }, values: { value_zh: '新', value_en: '' } }
  assert.deepEqual(upgradeDraft(form, old), {
    opened: { 'settings:collab_intro': { value_zh: '舊', value_en: '' } },
    values: { 'settings:collab_intro': { value_zh: '新', value_en: '' } },
  })
  const now = { opened: { 'settings:collab_intro': { value_zh: 'a' } }, values: { 'settings:collab_intro': { value_zh: 'b' } } }
  assert.deepEqual(upgradeDraft(form, now), now)
})

test('settings 寫 value_*、教授基本資料寫 text_*；只有一種語言的只寫中文那一格', () => {
  assert.deepEqual(fieldColumns(formOfTarget('settings:join_text').field), ['value_zh', 'value_en'])
  assert.deepEqual(fieldColumns(formOfTarget('professor:基本資料|cv_url').field), ['text_zh', 'text_en'])
  assert.deepEqual(fieldColumns(formOfTarget('professor:基本資料|orcid_url').field), ['text_zh'])
  assert.deepEqual(fieldColumns(formOfTarget('settings:email').field), ['value_zh'])
})

test('職稱：「教授｜系主任」和兩行互換，空白行去掉，半形 | 也認得', () => {
  const roles = formOfTarget('professor:基本資料|roles').field
  assert.equal(toForm(roles, '教授｜系主任'), '教授\n系主任')
  assert.equal(toForm(roles, '教授 | 系主任|'), '教授\n系主任')
  assert.equal(toCell(roles, '教授\n\n 系主任 \n'), '教授｜系主任')
  assert.equal(toCell(roles, ''), '')
  const text = formOfTarget('settings:join_text').field
  assert.equal(toForm(text, 'a｜b'), 'a｜b')
  assert.equal(toCell(text, 'a\nb'), 'a\nb')
})

test('成就數字：只寫中文那一欄；沒動表單時，不認得的代碼不會讓它變成「有變更」', () => {
  const stats = formOfTarget('settings:home_stats').field
  assert.deepEqual(fieldColumns(stats), ['value_zh'])
  assert.equal(toForm(stats, 'pubs, projects'), 'pubs,projects')
  assert.equal(toForm(stats, 'pubs,xyz,projects'), 'pubs,projects')
  // 表單打開時的值 = toForm(試算表的值)；沒動過就和它相同
  assert.equal(toForm(stats, 'pubs,xyz,projects'), toForm(stats, 'pubs,  projects'))
  assert.equal(toCell(stats, 'projects,pubs'), 'projects,pubs')
})
