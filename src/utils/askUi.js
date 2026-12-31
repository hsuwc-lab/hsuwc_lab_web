// 小幫手畫面上的幾個小判斷，寫成不碰瀏覽器、不 import 任何東西的純函式，才能用 npm test 測

// 打開面板時焦點要放在哪裡：
// - 電腦版：輸入框，打開就能直接打字
// - 720px 以下或觸控裝置：面板本身。焦點一進輸入框，手機就會跳出鍵盤，把面板的內容（招呼語、問題按鈕）擋住
// narrow：畫面 720px 以下；touch：主要的指標是手指（pointer: coarse）
export function openFocusTarget({ narrow, touch }) {
  return narrow || touch ? 'panel' : 'input'
}

// 「讓訪客選」那一則開頭的問句：只有一個選項時問「是這個嗎」，比「哪一個」自然
export function chooseLeadKey(count) {
  return count === 1 ? 'ask.isThisOne' : 'ask.whichOne'
}
