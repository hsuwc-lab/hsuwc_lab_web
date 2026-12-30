// 畫面中間淡入淡出的錯誤（CenterAlert.vue）：存檔、刪除的錯誤除了表單裡的紅框與說明，另外在畫面中間提醒一次
// （表單長時，下方的錯誤可能沒看到）。App.vue 接線；拆出來是為了在 Node 測試（tests/admin/centerAlert.test.js）
import { ref, watch } from 'vue'
import { alertTitle } from './lib/errors.js'

// busy：是否正在儲存（任何一種表單）
export function useCenterAlert(busy) {
  const alert = ref(null)   // { title, text }
  // 標題：刪除被引用擋下是「不能刪除」，其他是「儲存失敗」（lib/errors.js 的 alertTitle）
  const show = (lines, from = {}) => { alert.value = { title: alertTitle(from), text: lines.join('\n') } }
  const reasons = (errors) => errors.map((error) => `原因：${error}`)

  // 只在錯誤「從沒有變成有」時顯示：打字時紅框逐一消失不會再跳出來。flush: 'sync'：存檔先清空再放新的錯誤，兩次都要看到
  function watchErrors(source, labelOf) {
    watch(() => source().fieldErrors, (now, was) => {
      if (Object.keys(now ?? {}).length && !Object.keys(was ?? {}).length) {
        show(Object.entries(now).map(([at, message]) => `原因：「${labelOf(at)}」${message}`))
      }
    }, { flush: 'sync' })
    watch(() => source().errors, (now) => { if (now?.length) show(reasons(now), source()) }, { flush: 'sync' })
    watch(() => source().message, (now) => { if (now) show(reasons([now])) }, { flush: 'sync' })
  }

  // 開始儲存：先收起上一次的「儲存失敗」。這次又失敗會再跳出來；存好時不會和成功訊息同時出現
  watch(busy, (now) => { if (now) alert.value = null }, { flush: 'sync' })

  return { alert, show, reasons, watchErrors }
}
