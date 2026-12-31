// 小幫手的網站導覽：四種身分的路線：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TOUR_WHO, tourStops } from '../../shared/askTours.js'

const ids = (who, has) => tourStops(who, has).map((stop) => stop.id)

test('四條路線的順序（同計畫「網站導覽」的表）', () => {
  assert.deepEqual(TOUR_WHO, ['collab', 'grad', 'undergrad', 'browse'])
  assert.deepEqual(ids('collab'), ['research', 'profile', 'contact'])
  assert.deepEqual(ids('grad'), ['profile', 'research', 'theses', 'people-join'])
  assert.deepEqual(ids('undergrad'), ['undergrad-awards', 'undergrad-join', 'undergrad-projects', 'contact'])
  assert.deepEqual(ids('browse'), ['home', 'research', 'column', 'people', 'news'])
})

test('全部都有內容時的站數：3、4、4、5', () => {
  assert.deepEqual(TOUR_WHO.map((who) => tourStops(who).length), [3, 4, 4, 5])
})

test('沒有內容的站跳過，總站數跟著減少', () => {
  const noAwards = (id) => id !== 'undergrad-awards'
  assert.deepEqual(ids('undergrad', noAwards), ['undergrad-join', 'undergrad-projects', 'contact'])
  const nothing = () => false
  assert.deepEqual(tourStops('browse', nothing), [])
})

test('to 不含語言（由前台的 RouterLink／router 沿用目前網址的語言）；聯絡方式不換頁', () => {
  for (const who of TOUR_WHO) {
    for (const stop of tourStops(who)) {
      if (stop.id === 'contact') {
        assert.equal(stop.to, undefined)
        continue
      }
      assert.ok(stop.to.name, `${stop.id} 沒有路由名稱`)
      assert.equal(stop.to.params?.lang, undefined, `${stop.id} 的 to 帶了語言`)
    }
  }
  assert.deepEqual(tourStops('grad').find((s) => s.id === 'profile').to, { name: 'home', hash: '#profile' })
  assert.deepEqual(tourStops('undergrad').find((s) => s.id === 'undergrad-awards').to, { name: 'undergrad', hash: '#awards' })
})

test('每一站都有說明文字的代號；不認得的身分回傳空的路線', () => {
  for (const stop of tourStops('browse')) assert.equal(stop.textKey, `ask.tour.stops.${stop.id}`)
  assert.deepEqual(tourStops('nobody'), [])
})
