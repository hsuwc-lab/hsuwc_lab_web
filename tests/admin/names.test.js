// 專題成員欄（lib/names.js）：清單每一項的狀態、一次加入好幾個名字：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { describeNames, linkNames } from '../../admin/src/lib/names.js'

const members = [
  { id: 'm-2025-chen-pohan-ms', name_zh: '陳品豪', name_en: 'Po-Han Chen', degree: 'ms', entry_year: 2025, show: true },
  { id: 'm-2024-lin-yu-ms', name_zh: '林語', degree: 'ms', entry_year: 2024, show: false },
  { id: 'm-2020-wang-xm-ms', name_zh: '王小明', degree: 'ms', entry_year: 2020, show: true },
  { id: 'm-2023-wang-xm-phd', name_zh: '王小明', degree: 'phd', entry_year: 2023, show: true },
]

test('describeNames：公開的成員、未公開、找不到、純姓名；找不到的不顯示 id', () => {
  const rows = describeNames(['m-2025-chen-pohan-ms', 'm-2024-lin-yu-ms', 'm-2019-gone-ms', '伊東和毅'], members)
  assert.deepEqual(rows.map((r) => [r.state, r.name]), [
    ['member', '陳品豪'], ['hidden', '林語'], ['missing', '找不到的成員'], ['text', '伊東和毅'],
  ])
  assert.ok(rows.every((r) => !r.name.includes('m-')))
})

test('describeNames：同名的成員註明身分與入學年', () => {
  const [a, b] = describeNames(['m-2020-wang-xm-ms', 'm-2023-wang-xm-phd'], members)
  assert.equal(a.extra, '碩士生・2020 入學')
  assert.equal(b.extra, '博士生・2023 入學')
  assert.equal(describeNames(['m-2025-chen-pohan-ms'], members)[0].extra, '')
})

test('輸入框還沒加入的字：存進草稿、算有變更，重新打開還在', async () => {
  const { setup } = await import('./helpers/fakeSheet.js')
  const { sheet, drafts, form } = setup()
  sheet.seed('undergrad_projects', [{ id: 'u-2025-1', year: 2025, title_zh: '題目', members: '陳品豪', show: true }])
  form.open('undergrad_projects', 'u-2025-1')
  assert.equal(form.dirty.value, false)
  form.input('members', { list: ['陳品豪'], pending: '王小' })
  assert.equal(form.dirty.value, true)
  const again = setup({}, { sheet, drafts }).form
  again.open('undergrad_projects', 'u-2025-1')
  assert.equal(again.state.values.members.pending, '王小')
})

test('awardPreset：分類、獲獎的人、得獎的專題、影片連結直接帶入；標題與摘要只是灰字範例（examples），按 Tab 才帶入', async () => {
  const { awardPreset } = await import('../../admin/src/lib/names.js')
  const project = { id: 'u-2025-1', title_zh: 'AI 語音助理的擬人化設計', members: 'm-2025-chen-pohan-ms、伊東和毅,m-2024-lin-yu-ms,m-2019-gone-ms', video_url: 'https://youtu.be/abc' }
  assert.deepEqual(awardPreset(project, members), {
    category: 'Award', award_to: 'undergrad', related_project: 'u-2025-1', link: ['https://youtu.be/abc'],
    examples: {
      title_zh: '陳品豪、伊東和毅獲',
      summary_zh: '恭賀團隊成員陳品豪、伊東和毅以「AI 語音助理的擬人化設計」參賽，獲得「」。',
      title_en: '', summary_en: '',
    },
  })
  const bare = awardPreset({ id: 'u-2025-2', title_zh: '題目', members: '', video_url: '' }, members)
  assert.equal(bare.examples.title_zh, '')
  assert.equal(bare.examples.summary_zh, '恭賀專題團隊以「題目」參賽，獲得「」。')
  assert.deepEqual(bare.link, [])
})

test('awardPreset：專題有英文題目時也有英文範例；英文姓名空白的用中文姓名', async () => {
  const { awardPreset } = await import('../../admin/src/lib/names.js')
  const project = { id: 'u-2025-1', title_zh: '題目', title_en: 'Anthropomorphic Voice Assistants', members: 'm-2025-chen-pohan-ms、m-2020-wang-xm-ms、伊東和毅', video_url: '' }
  const { examples } = awardPreset(project, members)
  assert.equal(examples.title_en, 'Po-Han Chen, 王小明, 伊東和毅 won')
  assert.equal(examples.summary_en, 'Congratulations to Po-Han Chen, 王小明, 伊東和毅 on winning "" with "Anthropomorphic Voice Assistants".')
  const team = awardPreset({ ...project, members: '' }, members).examples
  assert.equal(team.title_en, '')
  assert.equal(team.summary_en, 'Congratulations to our undergraduate team on winning "" with "Anthropomorphic Voice Assistants".')
})

test('linkNames：直接打的名字，名單上剛好一位同名就換成他；同名不只一位、找不到的保留', () => {
  assert.deepEqual(linkNames(['陳品豪', '王小明', '伊東和毅', 'm-2024-lin-yu-ms'], members), {
    list: ['m-2025-chen-pohan-ms', '王小明', '伊東和毅', 'm-2024-lin-yu-ms'], linked: 1,
  })
  assert.deepEqual(linkNames([], members), { list: [], linked: 0 })
})

test('打開舊專題：名單上找得到的直接打的名字換成成員（算有變更，存檔後生效）並說明', async () => {
  const { setup } = await import('./helpers/fakeSheet.js')
  const { sheet, form } = setup()
  sheet.seed('members', members)
  sheet.seed('undergrad_projects', [{ id: 'u-2025-1', year: 2025, title_zh: '題目', members: '陳品豪、伊東和毅', show: true }])
  form.open('undergrad_projects', 'u-2025-1')
  assert.deepEqual(form.state.values.members.list, ['m-2025-chen-pohan-ms', '伊東和毅'])
  assert.equal(form.dirty.value, true)
  assert.equal(form.state.notes.members, '已把名單上找得到的 1 位換成成員，存檔後生效')
  assert.equal(await form.save(), true)
  assert.equal(sheet.records('undergrad_projects')[0].members, 'm-2025-chen-pohan-ms,伊東和毅')
})

test('linkNames：只換已公開的成員；同名裡有未公開的或不只一位都保留姓名；同一位不出現兩次，留第一次的位置', () => {
  const more = [...members, { id: 'm-2026-chen-ph2-undergrad', name_zh: '陳小一', degree: 'undergrad', entry_year: 2026, show: true }, { id: 'm-2026-chen-ph3-undergrad', name_zh: '陳小一', degree: 'undergrad', entry_year: 2026, show: false }]
  assert.deepEqual(linkNames(['林語', '陳小一', '王小明'], more).list, ['林語', '陳小一', '王小明'])
  assert.deepEqual(linkNames(['陳品豪', '伊東和毅', 'm-2025-chen-pohan-ms'], members), { list: ['m-2025-chen-pohan-ms', '伊東和毅'], linked: 1 })
  assert.deepEqual(linkNames(['m-2025-chen-pohan-ms', '伊東和毅', '陳品豪'], members), { list: ['m-2025-chen-pohan-ms', '伊東和毅'], linked: 1 })
})

test('「存檔後生效」的說明：存好或放棄後消失', async () => {
  const { setup } = await import('./helpers/fakeSheet.js')
  const { sheet, form } = setup()
  sheet.seed('members', members)
  sheet.seed('undergrad_projects', [{ id: 'u-2025-1', year: 2025, title_zh: '題目', members: '陳品豪', show: true }, { id: 'u-2025-2', year: 2025, title_zh: '題目二', members: '陳品豪', show: true }])
  form.open('undergrad_projects', 'u-2025-1')
  assert.ok(form.state.notes.members)
  assert.equal(await form.save(), true)
  assert.deepEqual(form.state.notes, {})
  form.open('undergrad_projects', 'u-2025-2')
  assert.ok(form.state.notes.members)
  await form.discard()
  assert.deepEqual(form.state.notes, {})
})
