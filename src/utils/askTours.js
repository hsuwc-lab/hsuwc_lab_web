// 網站導覽在前台的部分：每一站有沒有內容、換到那一站
// 路線本身在 shared/askTours.js（純函式，可以用 npm test 測）
import { tourStops } from '../../shared/askTours.js'
import { askState } from './askState.js'
import {
  getColumns, getNews, getSetting, getSettingText, getThesisGroups, getUndergradAwards, getUndergradProjectGroups,
} from './content.js'

// 那一站有沒有內容：條件和各頁「那一區塊顯示與否」相同，畫面上沒有的區塊就不帶過去
// 沒列出來的（首頁、教授介紹、研究成果、研究團隊）一定有
const HAS_CONTENT = {
  'undergrad-awards': () => getUndergradAwards().length > 0,
  'undergrad-join': () => Boolean(getSettingText('undergrad_text', 'zh')),   // getSettingText 兩種語言有一個有字就算
  'undergrad-projects': () => getUndergradProjectGroups().length > 0,
  'people-join': () => Boolean(getSettingText('join_text', 'zh')),
  theses: () => getThesisGroups().length > 0,
  column: () => getColumns().length > 0,
  news: () => getNews().length > 0,
  contact: () => Boolean(getSetting('email', 'zh') || getSetting('address', 'zh')),
}

function hasStop(id) {
  return HAS_CONTENT[id] ? HAS_CONTENT[id]() : true
}

// 某個身分這次要走的站
export function siteTourStops(who) {
  return tourStops(who, hasStop)
}

// 換到某一站：push（不是 replace），按瀏覽器的上一頁會回到上一站的頁面；聯絡方式不換頁
export function goToStop(router, stop) {
  if (stop?.to) router.push(stop.to)
}

// 開始導覽（或改選身分）：從這個身分路線的第一站開始
// 選身分的按鈕有兩個地方（按「帶我逛網站」後的 AskTour，以及閒聊「帶我逛網站」回答下方的 AskData），都用這一個
export function startTour(router, who) {
  askState.tour = { who, index: 0, paused: false }
  goToStop(router, siteTourStops(who)[0])
}
