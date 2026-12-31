// 教授專欄（records.js 的 columns）：id、檢查、標籤、系列、不會誤判未儲存、建立 Google 文件：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recordToForm, changedFields, checkRecord } from '../../admin/src/lib/convert.js'
import { makeId } from '../../admin/src/lib/ids.js'
import { addTags } from '../../admin/src/lib/names.js'
import { seriesOptions } from '../../admin/src/lib/series.js'
import { GoogleError, messageOf } from '../../admin/src/lib/errors.js'
import { RECORDS } from '../../admin/src/records.js'
import { setup } from './helpers/fakeSheet.js'

const TAB = 'columns'
const DOC = 'https://docs.google.com/document/d/1AbCdEf123456/edit'
const old = { id: 'c-20250501-0930', date: '2025-05-01', series_zh: '人機共生', series_en: 'Symbiosis', title_zh: '舊文章', title_en: '', summary_zh: '', summary_en: '', doc_zh: DOC, doc_en: '', author_ids: '', tags: 'AI, 健康', original_url: '', publish: true }

test('id：c-年月日-時分，撞到時加 -2、-3', () => {
  const now = new Date(2026, 11, 30, 9, 5)
  assert.equal(makeId(TAB, {}, [], now), 'c-20261230-0905')
  assert.equal(makeId(TAB, {}, ['c-20261230-0905'], now), 'c-20261230-0905-2')
  assert.equal(makeId(TAB, {}, ['c-20261230-0905', 'c-20261230-0905-2'], now), 'c-20261230-0905-3')
})

test('勾了公開、中英文文件都空白：擋下；草稿不擋；文件連結不是 Google 文件：擋下', () => {
  const base = { ...recordToForm(TAB, old), doc_zh: '', doc_en: '' }
  assert.equal(checkRecord(TAB, { ...base, publish: true }).doc_zh, '公開前至少要有一份 Google 文件')
  assert.equal(checkRecord(TAB, { ...base, publish: false }).doc_zh, undefined)
  assert.equal(checkRecord(TAB, { ...base, publish: false, doc_en: 'https://docs.google.com/forms/d/abc/edit' }).doc_en, '請貼上 Google 文件的連結')
  assert.equal(checkRecord(TAB, { ...base, publish: true, doc_en: DOC }).doc_zh, undefined)
})

test('標籤：存成半形逗號；打「AI，健康」拆成兩個；已經有的不分大小寫視為同一個，沿用原本的寫法', () => {
  assert.deepEqual(addTags({ list: [], pending: '' }, 'AI，健康'), { list: [{ zh: 'AI', en: '' }, { zh: '健康', en: '' }], pending: '' })
  const existing = [{ zh: '資料科學', en: 'Data Science' }, { zh: 'data', en: '' }]
  assert.deepEqual(addTags({ list: [{ zh: 'AI', en: '' }], pending: '' }, 'ai、Data、data science', existing), {
    list: [{ zh: 'AI', en: '' }, { zh: 'data', en: '' }, { zh: '資料科學', en: 'Data Science' }], pending: '',
  })
  // 在清單裡新增時填了中英文
  assert.deepEqual(addTags({ list: [], pending: '健' }, { zh: '健康', en: 'Health' }), { list: [{ zh: '健康', en: 'Health' }], pending: '' })
  const form = recordToForm(TAB, old)
  assert.deepEqual(form.tags, { list: [{ zh: 'AI', en: '' }, { zh: '健康', en: '' }], pending: '' })
  assert.equal(checkRecord(TAB, { ...form, tags: { list: [], pending: '新' } }).tags, '輸入框還有字，請從清單選一個或按 Enter 加入，或把字清掉')
})

test('系列：由現有文章整理；同一個中文名稱有不同英文時用最新一篇的英文', () => {
  assert.deepEqual(seriesOptions([
    { date: '2025-01-01', series_zh: '人機共生', series_en: 'Old' },
    { date: '2025-06-01', series_zh: '人機共生', series_en: 'Symbiosis' },
    { date: '2025-03-01', series_zh: '', series_en: '' },
    { date: '2025-02-01', series_zh: '健康', series_en: '' },
  ]), [{ zh: '人機共生', en: 'Symbiosis' }, { zh: '健康', en: '' }])
})

test('現有文章打開不改：沒有變更；只改標題時只動標題那一格', () => {
  const form = recordToForm(TAB, old)
  assert.deepEqual(changedFields(TAB, form, old), [])
  assert.deepEqual(changedFields(TAB, { ...form, title_zh: '新標題' }, old), ['title_zh'])
  assert.equal(RECORDS.columns.noBatch, true)
})

// 假的 Drive：createDoc 被叫幾次、建立的文件
function fakeDrive({ fail } = {}) {
  const calls = []
  let release
  const gate = new Promise((r) => { release = r })
  const createDoc = async (args) => {
    calls.push(args)
    await gate
    if (fail) throw new GoogleError(fail)
    return { id: 'doc1', url: 'https://docs.google.com/document/d/doc1/edit' }
  }
  return { calls, createDoc, release }
}

test('建立文件：連按兩次只送一次；建好後連結存進草稿並提示；放進後台測試資料夾', async () => {
  const drive = fakeDrive()
  const { form, drafts, toasts } = setup({ createDoc: drive.createDoc })
  form.open(TAB, null)
  form.input('title_zh', '新文章')
  const a = form.createDoc('zh')
  const b = form.createDoc('zh')
  assert.equal(form.state.docBusy.zh, true)
  drive.release()
  await Promise.all([a, b])
  assert.equal(drive.calls.length, 1)
  assert.equal(drive.calls[0].folderId, '1-pxfZ-Rdk9db4zZRPslcG51BHGqK__7K')
  assert.equal(drive.calls[0].name, '新文章')
  assert.ok(drive.calls[0].key)
  assert.equal(form.state.values.doc_zh, 'https://docs.google.com/document/d/doc1/edit')
  assert.equal(drafts.get('columns:new').values.doc_zh, 'https://docs.google.com/document/d/doc1/edit')
  assert.ok(toasts.includes('文件建好了，寫完回來按儲存'))
})

test('建立文件：標題空白不能建立；同一張表單再按沿用同一個 key（建好但回應遺失時不會多一份）', async () => {
  const drive = fakeDrive({ fail: 'network' })
  const { form } = setup({ createDoc: drive.createDoc })
  form.open(TAB, null)
  assert.equal(await form.createDoc('zh'), null)
  assert.equal(form.state.docMessage.zh, '先填標題')
  assert.equal(drive.calls.length, 0)
  form.input('title_zh', '新文章')
  const first = form.createDoc('en')
  drive.release()
  await first
  assert.equal(form.state.docMessage.en, messageOf('network'))
  await form.createDoc('en')
  assert.equal(drive.calls[0].key, drive.calls[1].key)
  assert.equal(drive.calls[0].name, '新文章（English）')
})

test('建立文件途中換了表單：晚到的結果不能填進別篇', async () => {
  const drive = fakeDrive()
  const { sheet, form } = setup({ createDoc: drive.createDoc })
  sheet.seed(TAB, [{ ...old, doc_zh: '' }])
  form.open(TAB, null)
  form.input('title_zh', '新文章')
  const job = form.createDoc('zh')
  form.open(TAB, old.id)
  drive.release()
  await job
  assert.equal(form.state.values.doc_zh, '')
})

test('建立文件途中不能存檔；登入過期、沒有權限的提示和其他 Google 錯誤相同', async () => {
  for (const kind of ['expired', 'forbidden']) {
    const drive = fakeDrive({ fail: kind })
    const { form } = setup({ createDoc: drive.createDoc })
    form.open(TAB, null)
    form.input('title_zh', '新文章')
    const job = form.createDoc('zh')
    assert.equal(await form.save(), false)
    drive.release()
    await job
    assert.equal(form.state.docMessage.zh, messageOf(kind))
  }
})

test('系列搜尋：中文或英文包含打的字就列出；完全相同（不分大小寫）的認得出來', async () => {
  const { searchSeries } = await import('../../admin/src/lib/series.js')
  const options = [{ zh: '人機共生', en: 'Symbiosis' }, { zh: '健康照護', en: 'Healthcare' }]
  assert.deepEqual(searchSeries(options, '共生'), { matches: [options[0]], exact: null })
  assert.deepEqual(searchSeries(options, 'health'), { matches: [options[1]], exact: null })
  assert.deepEqual(searchSeries(options, ' 人機共生 '), { matches: [options[0]], exact: options[0] })
  assert.deepEqual(searchSeries(options, ''), { matches: options, exact: null })
  assert.deepEqual(searchSeries(options, '新系列'), { matches: [], exact: null })
})

test('放棄專欄：這張表單建立過的文件列出來提醒去刪（貼上的舊文件不列）；找回草稿後也記得', async () => {
  const drive = fakeDrive()
  drive.release()
  const { form, drafts, sheet, docsLeft } = setup({ createDoc: drive.createDoc })
  form.open(TAB, null)
  form.input('title_zh', '新文章')
  await form.createDoc('zh')
  form.input('doc_en', 'https://docs.google.com/document/d/oldEn/edit')   // 貼上的舊文件
  const again = setup({ createDoc: drive.createDoc }, { sheet, drafts })
  again.form.open(TAB, null)
  await again.form.discard()
  assert.deepEqual(again.docsLeft, [[{ label: '中文文件：新文章', url: 'https://docs.google.com/document/d/doc1/edit' }]])
  assert.deepEqual(docsLeft, [])
})

test('刪除專欄：這篇的中英文文件都列出來提醒去刪', async () => {
  const { sheet, form, docsLeft } = setup()
  sheet.seed(TAB, [{ ...old, doc_en: 'https://docs.google.com/document/d/en1/edit' }])
  form.open(TAB, old.id)
  assert.equal(await form.remove(), true)
  assert.deepEqual(docsLeft, [[
    { label: '中文文件：舊文章', url: DOC },
    { label: '英文文件：舊文章', url: 'https://docs.google.com/document/d/en1/edit' },
  ]])
})

test('系列、標籤依使用次數排序（多的在前，同次數依最新一篇）', async () => {
  const { tagOptions } = await import('../../admin/src/lib/series.js')
  const columns = [
    { date: '2025-01-01', series_zh: '甲', tags: 'AI, 健康' },
    { date: '2025-02-01', series_zh: '乙', tags: 'ai' },
    { date: '2025-03-01', series_zh: '乙', tags: '健康, 教育' },
    { date: '2025-04-01', series_zh: '丙', tags: '教育, AI' },
  ]
  assert.deepEqual(seriesOptions(columns).map((o) => o.zh), ['乙', '丙', '甲'])
  assert.deepEqual(tagOptions(columns).map((t) => t.zh), ['AI', '教育', '健康'])
})

test('標籤英文（tags_en）：和 tags 依位置配對；沒有英文時存成空白；只改英文也算變更、不動其他格', async () => {
  const { formToRecord } = await import('../../admin/src/lib/convert.js')
  const row = { ...old, tags: 'AI,健康,教育', tags_en: 'AI,,Education' }
  const form = recordToForm(TAB, row)
  assert.deepEqual(form.tags.list, [{ zh: 'AI', en: 'AI' }, { zh: '健康', en: '' }, { zh: '教育', en: 'Education' }])
  assert.deepEqual(changedFields(TAB, form, row), [])
  const rec = formToRecord(TAB, form)
  assert.deepEqual([rec.tags, rec.tags_en], ['AI,健康,教育', 'AI,,Education'])
  assert.equal(formToRecord(TAB, { ...form, tags: { list: [{ zh: '甲', en: '' }], pending: '' } }).tags_en, '')
  const english = { ...form, tags: { list: form.tags.list.map((t) => (t.zh === '健康' ? { ...t, en: 'Health' } : t)), pending: '' } }
  assert.deepEqual(changedFields(TAB, english, row), ['tags_en'])
})

test('tagOptions 帶英文：同一個標籤用最新一篇的英文', async () => {
  const { tagOptions } = await import('../../admin/src/lib/series.js')
  assert.deepEqual(tagOptions([
    { date: '2025-01-01', tags: '健康', tags_en: 'Wellness' },
    { date: '2025-02-01', tags: 'AI,健康', tags_en: 'AI,Health' },
  ]), [{ zh: '健康', en: 'Health' }, { zh: 'AI', en: 'AI' }])
})

// ===== 第 2 項：換一份之後建立新文件 =====
test('換一份：換成新的 key，再建立是另一份；換掉的那份是這張表單建立的，放棄時一起列出', async () => {
  let n = 0
  const keys = []
  const createDoc = async ({ key }) => { keys.push(key); n++; return { id: `doc${n}`, url: `https://docs.google.com/document/d/doc${n}/edit` } }
  const { form, docsLeft } = setup({ createDoc })
  form.open(TAB, null)
  form.input('title_zh', '新文章')
  await form.createDoc('zh')
  form.replaceDoc('zh')
  assert.equal(form.state.values.doc_zh, '')
  await form.createDoc('zh')
  assert.notEqual(keys[0], keys[1])
  assert.equal(form.state.values.doc_zh, 'https://docs.google.com/document/d/doc2/edit')
  await form.discard()
  assert.deepEqual(docsLeft.at(-1).map((d) => d.url), ['https://docs.google.com/document/d/doc1/edit', 'https://docs.google.com/document/d/doc2/edit'])
})

test('存好之後 docKeys 清掉：再換一份、再建立是新的一份', async () => {
  const keys = []
  const createDoc = async ({ key }) => { keys.push(key); return { id: `d${keys.length}`, url: `https://docs.google.com/document/d/d${keys.length}/edit` } }
  const { form } = setup({ createDoc })
  form.open(TAB, null)
  form.input('title_zh', '新文章')
  await form.createDoc('zh')
  assert.equal(await form.save(), true)
  assert.deepEqual(form.state.docKeys, {})
  form.replaceDoc('zh')
  await form.createDoc('zh')
  assert.notEqual(keys[0], keys[1])
})

// ===== 第 3 項：標籤名稱不能有逗號 =====
test('標籤名稱：中英文不能有逗號，中文也不能有頓號；存檔前再檢查；存好讀回來中英文配對不變', async () => {
  const { tagNameError } = await import('../../admin/src/lib/names.js')
  assert.equal(tagNameError({ zh: '健康', en: 'Health, Care' }), '標籤名稱不能有逗號')
  assert.equal(tagNameError({ zh: '健康，照護', en: '' }), '標籤名稱不能有逗號')
  assert.equal(tagNameError({ zh: '健康、照護', en: '' }), '標籤名稱不能有逗號')
  assert.equal(tagNameError({ zh: '健康', en: 'Health' }), '')
  const base = recordToForm(TAB, old)
  assert.equal(checkRecord(TAB, { ...base, tags: { list: [{ zh: 'AI', en: 'A,I' }], pending: '' } }).tags, '標籤名稱不能有逗號')

  const { sheet, form } = setup()
  sheet.seed(TAB, [{ ...old, doc_zh: DOC }])
  form.open(TAB, old.id)
  const list = [{ zh: 'AI', en: 'AI' }, { zh: '健康', en: '' }, { zh: '教育', en: 'Education' }]
  form.input('tags', { list, pending: '' })
  assert.equal(await form.save(), true)
  form.open(TAB, old.id)
  assert.deepEqual(form.state.values.tags.list, list)
})

// ===== 第 5 項：建立途中放棄或換到別篇 =====
test('建立途中放棄：文件建好後不填進表單，列出「還留在雲端」', async () => {
  const drive = fakeDrive()
  const { form, docsLeft } = setup({ createDoc: drive.createDoc })
  form.open(TAB, null)
  form.input('title_zh', '新文章')
  const job = form.createDoc('zh')
  await form.discard()
  drive.release()
  await job
  assert.equal(form.state.values.doc_zh, '')
  assert.deepEqual(docsLeft.at(-1), [{ label: '中文文件：新文章', url: 'https://docs.google.com/document/d/doc1/edit' }])
})

test('建立途中換到別篇：建好後列出「還留在雲端」', async () => {
  const drive = fakeDrive()
  const { sheet, form, docsLeft } = setup({ createDoc: drive.createDoc })
  sheet.seed(TAB, [old])
  form.open(TAB, null)
  form.input('title_zh', '新文章')
  const job = form.createDoc('en')
  form.open(TAB, old.id)
  drive.release()
  await job
  assert.deepEqual(docsLeft.at(-1), [{ label: '英文文件：新文章', url: 'https://docs.google.com/document/d/doc1/edit' }])
})

test('文件連結還沒存：中英文各自提醒，另一個語言的也看得到；存好後消失；從草稿找回照樣顯示', async () => {
  const { unsavedDocNotes } = await import('../../admin/src/lib/doc.js')
  const URL = 'https://docs.google.com/document/d/new1/edit'
  assert.deepEqual(unsavedDocNotes({ doc_zh: URL, doc_en: '' }, null, 'zh'), ['這份文件的連結還沒儲存，請記得按「儲存」'])
  assert.deepEqual(unsavedDocNotes({ doc_zh: URL, doc_en: '' }, null, 'en'), ['中文文件的連結還沒儲存，請記得按「儲存」'])
  assert.deepEqual(unsavedDocNotes({ doc_zh: DOC, doc_en: URL }, old, 'zh'), ['英文文件的連結還沒儲存，請記得按「儲存」'])
  assert.deepEqual(unsavedDocNotes({ doc_zh: DOC, doc_en: '' }, old, 'zh'), [])
  assert.deepEqual(unsavedDocNotes({ doc_zh: '', doc_en: '' }, old, 'zh'), ['這份文件的連結還沒儲存，請記得按「儲存」'])   // 換一份清掉了也算

  const { sheet, drafts, form } = setup()
  sheet.seed(TAB, [old])
  form.open(TAB, old.id)
  form.input('doc_en', URL)
  assert.deepEqual(unsavedDocNotes(form.state.values, form.state.opened, 'zh'), ['英文文件的連結還沒儲存，請記得按「儲存」'])
  const again = setup({}, { sheet, drafts }).form
  again.open(TAB, old.id)
  assert.deepEqual(unsavedDocNotes(again.state.values, again.state.opened, 'en'), ['這份文件的連結還沒儲存，請記得按「儲存」'])
  assert.equal(await again.save(), true)
  assert.deepEqual(unsavedDocNotes(again.state.values, again.state.opened, 'en'), [])
})

test('作者：新文章預設帶入教授；只有教授時試算表存空白（舊資料、表單送來的不變）；可以刪掉教授、直接打姓名', async () => {
  const { formToRecord } = await import('../../admin/src/lib/convert.js')
  const { form } = setup()
  form.open(TAB, null)
  assert.deepEqual(form.state.values.author_ids, { list: ['professor'], pending: '' })
  assert.equal(formToRecord(TAB, form.state.values).author_ids, '')
  const opened = recordToForm(TAB, old)
  assert.deepEqual(opened.author_ids.list, ['professor'])
  assert.deepEqual(changedFields(TAB, opened, old), [])
  const mixed = { ...opened, author_ids: { list: ['professor', '王小明'], pending: '' } }
  assert.equal(formToRecord(TAB, mixed).author_ids, 'professor,王小明')
  assert.equal(formToRecord(TAB, { ...opened, author_ids: { list: ['王小明'], pending: '' } }).author_ids, '王小明')
  assert.equal(checkRecord(TAB, { ...opened, author_ids: { list: [], pending: '' } }).author_ids, '至少要有一位作者')
  assert.equal(checkRecord(TAB, { ...opened, author_ids: { list: ['professor'], pending: '王' } }).author_ids, '輸入框還有字，請按 Enter 加入，或把字清掉')
})

test('作者：加入時填中文（必填）與英文（選填），存成「中文｜英文」；名字不能有逗號、頓號或｜', async () => {
  const { addAuthor, authorNameError } = await import('../../admin/src/lib/names.js')
  assert.deepEqual(addAuthor({ list: ['professor'], pending: '' }, { zh: ' 王小明 ', en: ' Xiaoming Wang ' }), { list: ['professor', '王小明｜Xiaoming Wang'], pending: '' })
  assert.deepEqual(addAuthor({ list: ['professor'], pending: '' }, { zh: '李小華', en: '' }), { list: ['professor', '李小華'], pending: '' })
  assert.deepEqual(addAuthor({ list: ['李小華'], pending: '' }, { zh: '李小華', en: '' }).list, ['李小華'])
  assert.equal(authorNameError({ zh: '王、小明', en: '' }), '名字不能有逗號、頓號或「｜」')
  assert.equal(authorNameError({ zh: '王小明', en: 'Wang, Xiaoming' }), '名字不能有逗號、頓號或「｜」')
  assert.equal(authorNameError({ zh: '王小明', en: 'Xiaoming Wang' }), '')
  const { formToRecord } = await import('../../admin/src/lib/convert.js')
  const form = recordToForm(TAB, old)
  assert.equal(formToRecord(TAB, { ...form, author_ids: { list: ['professor', '王小明｜Xiaoming Wang'], pending: '' } }).author_ids, 'professor,王小明｜Xiaoming Wang')
  assert.deepEqual(recordToForm(TAB, { ...old, author_ids: 'professor,王小明｜Xiaoming Wang' }).author_ids.list, ['professor', '王小明｜Xiaoming Wang'])
})

test('存檔被擋下、錯誤在只有中文分頁才有的格子（發布日期、作者、原文連結…）：切回中文分頁，游標放進那一格', async () => {
  const { form, moves } = setup()
  form.open(TAB, null)
  form.input('title_zh', '新文章')
  form.input('original_url', 'abc')
  assert.equal(await form.save(), false)
  assert.equal(form.state.fieldErrors.original_url, '請貼上完整網址，開頭是 https://')
  assert.deepEqual(moves, [['lang', 'zh'], ['focus', 'rec.original_url']])

  moves.length = 0
  form.input('original_url', '')
  form.input('date', '')
  assert.equal(await form.save(), false)
  assert.deepEqual(moves, [['lang', 'zh'], ['focus', 'rec.date']])
})
