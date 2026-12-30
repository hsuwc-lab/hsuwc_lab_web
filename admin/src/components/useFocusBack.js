// 儲存中整個表單鎖住（<fieldset disabled>），原本有焦點的按鈕或欄位會失去焦點（落到 body）；
// 儲存結束後，如果沒有別的地方接手（紅框的格子、衝突視窗），把焦點放回 target() 給的元素（例如「儲存」按鈕）
import { nextTick, watch } from 'vue'

export function useFocusBack(busy, target) {
  watch(busy, async (now, was) => {
    if (now || !was) return
    await nextTick()
    const active = document.activeElement
    if (active && active !== document.body) return
    target()?.focus()
  })
}
