// 格子下方浮出清單的開關（SeriesField、TagsField 共用）
// 只有「點到這一格外面」或「焦點移到這一格外面」（例如按 Tab）才關閉；不看 focusout 的 relatedTarget：
//   清單裡被點的按鈕會從畫面移除（例如「＋ 新增」換成填寫欄位），Safari 點按鈕時也不給焦點，
//   這兩種情況 relatedTarget 都是 null，會被誤當成離開這一格，清單在 click 之前就關掉
// Esc 只關清單，不讓事件往上傳（表單面板按 Esc 會關閉）
import { onBeforeUnmount, onMounted, ref } from 'vue'

export function usePopover(root, onClose = () => {}) {
  const open = ref(false)
  const outside = (target) => open.value && target instanceof Node && !root.value?.contains(target)
  function close() {
    if (!open.value) return
    open.value = false
    onClose()
  }
  const onPointerDown = (event) => { if (outside(event.target)) close() }
  const onFocusIn = (event) => { if (outside(event.target)) close() }
  function onEsc(event) {
    if (!open.value) return
    event.stopPropagation()
    close()
  }
  onMounted(() => {
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('focusin', onFocusIn)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('pointerdown', onPointerDown, true)
    document.removeEventListener('focusin', onFocusIn)
  })
  return { open, close, onEsc }
}
