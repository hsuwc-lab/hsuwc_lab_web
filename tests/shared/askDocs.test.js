// 小幫手的搜尋資料：網站上的著作、計畫、成員…整理成 { id, kind, title, body }：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { docView, groupDocs, kindPages, toDocs } from '../../shared/askDocs.js'

// 測試用的資料：每一種各一兩筆，欄位和 src/data/*.json 相同
const data = {
  research: [
    { id: 'hci', title_zh: '人機互動', title_en: 'Human-Computer Interaction' },
    { id: 'health', title_zh: '醫療資訊管理', title_en: 'Healthcare' },
  ],
  collab_fields: [{ id: 'public-health', name_zh: '公共衛生', name_en: 'Public Health' }],
  publications: [{
    id: 'pub-1', year: 2024, type: 'journal', title: 'Voice assistants and trust', authors: 'Wen-Chin Hsu, Mu-Heng Li',
    venue: 'Journal of Testing', doi: '10.1/abc', url: '', tags: 'trust; voice', area: 'hci,health', collab_fields: 'public-health',
  }],
  projects: [{
    id: 'p-202508-1', status: 'ongoing', title_zh: '病患接受度', title_en: 'Patient acceptance', start: '2025-08', end: '',
    pi_zh: '許文錦', pi_en: 'Wen-Chin Hsu', funder_zh: '國科會', funder_en: 'NSTC', summary_zh: '雙因子理論', summary_en: 'Dual-factor theory',
    area: 'health', collab_fields: '',
  }],
  members: [
    { id: 'm-2022-li-muheng-phd', name_zh: '李牧衡', name_en: 'Mu-Heng Li', status: 'current', degree: 'phd', show: true },
    { id: 'm-2020-chen-ms', name_zh: '陳小明', name_en: 'Hsiao-Ming Chen', status: 'alumni', degree: 'ms', class_of: 113,
      thesis_title_zh: '語音助理的信任', thesis_title_en: 'Trust in voice assistants', show: true },
    { id: 'm-2021-hidden-ms', name_zh: '沒公開', name_en: '', status: 'current', degree: 'ms', show: false },
  ],
  news: [
    { id: 'n-1', date: '2026-11-30', category: 'News', title_zh: '網站上線', title_en: 'Website is live', summary_zh: '歡迎', summary_en: 'Welcome', link: '' },
    { id: 'n-2', date: '2026-10-01', category: 'Award', title_zh: '專題獲獎', title_en: '', summary_zh: '', summary_en: '', link: 'https://a.tw/x\nhttps://youtu.be/y' },
  ],
  undergrad_projects: [
    { id: 'u-2025-1', year: 2025, title_zh: '韌性通訊 App', title_en: '', desc_zh: '離線通訊', desc_en: '', members: 'm-2022-li-muheng-phd、王小華、m-2021-hidden-ms', show: true },
  ],
  columns: [{
    id: 'c-1', date: '2026-11-20', title_zh: '遇見卡皮巴拉', title_en: 'Meeting the capybara', summary_zh: '佛系外交官', summary_en: '',
    series_zh: '動物', series_en: 'Animals', tags: '水豚,自然', tags_en: 'capybara,', content_zh: '<p>濕地裡的<b>水豚</b> &amp; 朋友</p>', content_en: '',
    publish: true,
  }],
}

const docs = toDocs(data)
const find = (kind, id) => docs.find((doc) => doc.kind === kind && doc.id === id)

test('著作：標題，以及作者、期刊、標籤、研究領域（中英文）、合作主題、年份都在內文裡', () => {
  const doc = find('publications', 'pub-1')
  assert.equal(doc.title, 'Voice assistants and trust')
  for (const word of ['Mu-Heng Li', 'Journal of Testing', 'trust; voice', '人機互動', 'Human-Computer Interaction', '醫療資訊管理', '公共衛生', 'Public Health', '2024']) {
    assert.ok(doc.body.includes(word), `著作內文少了 ${word}`)
  }
})

test('計畫：中英文標題放進同一筆；摘要、主持人、補助單位、研究領域在內文', () => {
  const doc = find('projects', 'p-202508-1')
  assert.equal(doc.title, '病患接受度 Patient acceptance')
  for (const word of ['雙因子理論', 'Dual-factor theory', '許文錦', 'NSTC', '醫療資訊管理']) assert.ok(doc.body.includes(word), word)
})

test('成員：只有公開的；中英文姓名都在標題', () => {
  assert.equal(find('members', 'm-2022-li-muheng-phd').title, '李牧衡 Mu-Heng Li')
  assert.equal(find('members', 'm-2021-hidden-ms'), undefined)
})

test('學位論文：只有有論文的校友；中英文題目是標題、姓名在內文', () => {
  const doc = find('theses', 'm-2020-chen-ms')
  assert.equal(doc.title, '語音助理的信任 Trust in voice assistants')
  assert.equal(doc.body, '陳小明 Hsiao-Ming Chen')
  assert.equal(docs.filter((d) => d.kind === 'theses').length, 1)
})

test('消息與專題：中英文放同一筆；專題成員換成姓名、略過沒公開的人', () => {
  assert.equal(find('news', 'n-1').title, '網站上線 Website is live')
  const project = find('undergrad', 'u-2025-1')
  assert.ok(project.body.includes('李牧衡') && project.body.includes('Mu-Heng Li') && project.body.includes('王小華'))
  assert.ok(!project.body.includes('沒公開') && !project.body.includes('m-2021'))
})

test('專欄：標題、摘要、標籤、系列、內文（去掉 HTML 標籤）', () => {
  const doc = find('columns', 'c-1')
  assert.equal(doc.title, '遇見卡皮巴拉 Meeting the capybara')
  for (const word of ['佛系外交官', '水豚', '自然', 'capybara', '動物', 'Animals', '濕地裡的 水豚', '& 朋友']) assert.ok(doc.body.includes(word), word)
  assert.ok(!doc.body.includes('<'), '內文還有 HTML 標籤')
})

test('舊 JSON 缺欄位、缺整個分頁也不報錯', () => {
  assert.deepEqual(toDocs({}), [])
  const old = toDocs({ publications: [{ id: 'x', title: 'Old' }], members: [{ id: 'm', name_zh: '甲', show: true }], columns: [{ id: 'c', publish: true }] })
  assert.equal(old.length, 3)
  for (const doc of old) assert.equal(typeof doc.body, 'string')
})

test('內容是範例的欄位照樣放進來（不特別排除）', () => {
  const sample = toDocs({ projects: [{ id: 'p', title_zh: '（計畫中文名稱）', title_en: '(Project title)', summary_zh: '（約 50 字的計畫摘要）' }] })
  assert.equal(sample[0].title, '（計畫中文名稱） (Project title)')
})

test('每一筆的連結', () => {
  const view = (kind, id, lang = 'zh') => docView(find(kind, id), lang)
  // 計畫與專欄到詳情頁，標題用目前語言
  assert.deepEqual(view('projects', 'p-202508-1', 'en').to, { name: 'project-detail', params: { id: 'p-202508-1' } })
  assert.equal(view('projects', 'p-202508-1', 'en').title, 'Patient acceptance')
  assert.deepEqual(view('columns', 'c-1').to, { name: 'column-detail', params: { id: 'c-1' } })
  // 著作有 doi 用 doi.org；標題保留原文
  assert.equal(view('publications', 'pub-1', 'zh').href, 'https://doi.org/10.1/abc')
  assert.equal(view('publications', 'pub-1', 'zh').title, 'Voice assistants and trust')
  // 著作沒有 doi 與 url：到研究著作分頁
  const noLink = docView(toDocs({ publications: [{ id: 'x', title: 'X' }] })[0], 'zh')
  assert.deepEqual(noLink.to, { name: 'research', query: { tab: 'pubs' } })
  assert.equal(noLink.href, undefined)
  // 成員到研究團隊，中英文姓名都顯示
  assert.deepEqual(view('members', 'm-2022-li-muheng-phd').to, { name: 'people' })
  assert.equal(view('members', 'm-2022-li-muheng-phd', 'en').title, '李牧衡 Mu-Heng Li')
  // 成員的小字：現任寫學籍身分，碩博士校友寫「115 級校友」（英文換成西元年）
  assert.equal(view('members', 'm-2022-li-muheng-phd').metaKey, 'degrees.phd')
  assert.deepEqual(view('members', 'm-2020-chen-ms').metaParams, { year: 113 })
  assert.equal(view('members', 'm-2020-chen-ms').metaKey, 'degrees.alumni')
  assert.deepEqual(view('members', 'm-2020-chen-ms', 'en').metaParams, { year: 2024 })
  // 學位論文到那一屆
  assert.deepEqual(view('theses', 'm-2020-chen-ms').to, { name: 'theses', hash: '#class-113' })
  // 消息有 link 用第一個，否則到消息頁
  assert.equal(view('news', 'n-2').href, 'https://a.tw/x')
  assert.deepEqual(view('news', 'n-1').to, { name: 'news' })
  // 專題到專題研究頁的歷屆專題
  assert.deepEqual(view('undergrad', 'u-2025-1').to, { name: 'undergrad', hash: '#projects' })
})

test('依種類分組，照第一次出現的順序', () => {
  const groups = groupDocs([find('news', 'n-1'), find('publications', 'pub-1'), find('news', 'n-2')])
  assert.deepEqual(groups.map((g) => [g.kind, g.docs.map((d) => d.id)]), [['news', ['n-1', 'n-2']], ['publications', ['pub-1']]])
})

test('只打種類詞（論文、最新消息）時要去的頁面：連結代碼，不重複', () => {
  assert.deepEqual(kindPages(['publications']), ['publications'])
  assert.deepEqual(kindPages(['news', 'professor']), ['news', 'profile'])
  assert.deepEqual(kindPages(['research', 'projects']), ['research'])
  assert.deepEqual(kindPages([]), [])
})
