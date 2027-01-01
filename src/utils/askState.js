// FAQ 小幫手（右下角的水豚）的狀態：面板開著沒有、對話內容、導覽到哪一站
//
// 為什麼放在這個獨立的檔案，而不是放在元件裡：
// 按鈕（AskButton）和面板（AskPanel）是兩個元件，面板還是動態載入的，兩邊要看到同一份資料。
// 這個檔案只會被載入一次，裡面的 askState 就是全站共用的那一份；
// 換頁時元件不會重建（MainLayout 一直都在），對話也就留著。重新整理頁面時檔案重新執行，對話自然重新開始
import { reactive } from 'vue'

// messages 每一則：{ id, from: 'me' | 'faq', text?, result? }
//   from 'me'：訪客打的字或點的問題（text）
//   from 'faq'：水豚的回答（result，格式見 shared/ask.js 的 ask）
// tour：網站導覽進行到哪裡，null 代表沒有在導覽
//   { who: 身分（shared/askTours.js 的 TOUR_WHO）, index: 第幾站（從 0 開始）, paused: 途中問了問題、還沒按「繼續導覽」 }
//   放在這裡而不是 AskTour 裡：關掉面板再打開、換頁，都要停在同一站
// wiggle：每加一，右下角按鈕的水豚就兩耳一起抖一下（打招呼、說牠可愛、想摸摸牠時）
export const askState = reactive({
  open: false,
  messages: [],
  tour: null,
  wiggle: 0,
})

// 每則訊息一個不重複的 id，給 v-for 的 :key 用
let nextId = 1

export function openAsk() {
  askState.open = true
}

export function closeAsk() {
  askState.open = false
}

// 切換語言時清掉對話：已經顯示的回答是舊語言的，留著會中英混雜
// 面板開關不動，訪客正在看面板時不會突然被關掉
export function resetAsk() {
  askState.messages = []
  askState.tour = null
}

export function addMessage(message) {
  askState.messages.push({ id: nextId++, ...message })
}
