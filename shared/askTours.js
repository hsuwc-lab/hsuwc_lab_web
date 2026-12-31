// 小幫手的網站導覽：依訪客的身分，一站一站帶他看網站
// 只有路線（去哪幾頁、什麼順序），不碰 Vue 與網站資料；哪一站有沒有內容由前台判斷後傳進來（src/utils/askTours.js）
// 每一站的標題與說明是介面文字，在 src/locales 的 ask.tour.stops

// 身分，順序就是選身分時按鈕的順序
export const TOUR_WHO = ['collab', 'grad', 'undergrad', 'browse']

// 每一站要去的頁面（name、hash 和 src/router/index.js 的路由相同；不寫 lang，沿用目前網址的語言）
// contact（聯絡方式）不換頁，在面板裡直接顯示 Email 與地址
const STOP_PAGES = {
  home: { name: 'home' },
  profile: { name: 'home', hash: '#profile' },
  research: { name: 'research' },
  theses: { name: 'theses' },
  'people-join': { name: 'people', hash: '#join' },
  people: { name: 'people' },
  column: { name: 'column' },
  news: { name: 'news' },
  'undergrad-awards': { name: 'undergrad', hash: '#awards' },
  'undergrad-join': { name: 'undergrad', hash: '#join' },
  'undergrad-projects': { name: 'undergrad', hash: '#projects' },
  contact: undefined,
}

// 四條路線（計畫「網站導覽」的表）
const ROUTES = {
  collab: ['research', 'profile', 'contact'],                                       // 想合作的學者
  grad: ['profile', 'research', 'theses', 'people-join'],                           // 想讀研究所
  undergrad: ['undergrad-awards', 'undergrad-join', 'undergrad-projects', 'contact'], // 想做專題
  browse: ['home', 'research', 'column', 'people', 'news'],                         // 隨便看看
}

// 某個身分的路線 → [{ id, to?, textKey }]
// has(stopId)：那一站有沒有內容；沒有的跳過（例如目前沒有專題獲獎），總站數跟著減少
export function tourStops(who, has = () => true) {
  return (ROUTES[who] ?? [])
    .filter((id) => has(id))
    .map((id) => ({ id, to: STOP_PAGES[id], textKey: `ask.tour.stops.${id}` }))
}
