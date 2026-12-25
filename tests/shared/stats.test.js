// 首頁「成就與榮譽」的數字：前台與後台共用同一套算法：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STAT_KEYS, countStat, parseStats } from '../../shared/stats.js'

const data = {
  publications: [
    { type: 'journal', with_students: true }, { type: 'journal' }, { type: 'conference' }, { type: 'book' },
  ],
  projects: [{}, {}],
  news: [
    { category: 'Award', award_to: 'ms' }, { category: 'Award', award_to: 'professor' },
    { category: 'Award', award_to: 'undergrad' }, { category: 'News', award_to: 'phd' },
  ],
}

test('四種數字的算法', () => {
  assert.deepEqual(STAT_KEYS, ['pubs', 'projects', 'student_awards', 'student_journals'])
  assert.deepEqual(STAT_KEYS.map((key) => countStat(key, data)), [3, 2, 2, 1])
})

test('舊 JSON 沒有 with_students、資料是空的也不出錯', () => {
  assert.equal(countStat('student_journals', { publications: [{ type: 'journal' }] }), 0)
  assert.equal(countStat('pubs', {}), 0)
})

test('「pubs, projects」讀成兩項；不認得的代碼略過', () => {
  assert.deepEqual(parseStats('pubs, projects'), ['pubs', 'projects'])
  assert.deepEqual(parseStats('pubs,xyz,,student_awards'), ['pubs', 'student_awards'])
  assert.deepEqual(parseStats(''), [])
  assert.deepEqual(parseStats(undefined), [])
})
