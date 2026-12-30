// 畫面中間的「儲存失敗」（centerAlert.js）：再存一次時先收起，成功時不能和成功訊息同時出現：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { computed } from 'vue'
import { setup, setupBatch } from './helpers/fakeSheet.js'
import { useCenterAlert } from '../../admin/src/centerAlert.js'

test('單筆：存檔失敗跳出「儲存失敗」→ 再存一次時先收起，這次存好就不再出現', async () => {
  const { sheet, form, toasts } = setup()
  const { alert, watchErrors } = useCenterAlert(computed(() => form.state.saving))
  watchErrors(() => form.state, (at) => at)
  form.open('news', null)
  form.input('title_zh', '甲')
  sheet.fail = ['before']
  await form.save()
  assert.equal(alert.value?.title, '儲存失敗')
  const again = form.save()
  assert.equal(alert.value, null)
  assert.equal(await again, true)
  assert.equal(alert.value, null)
  assert.ok(toasts.at(-1).startsWith('已存進試算表'))
})

test('多筆：存檔失敗後再存一次，先收起「儲存失敗」；又失敗時再跳出來', async () => {
  const { sheet, batch } = setupBatch()
  const { alert, show } = useCenterAlert(computed(() => batch.state.saving))
  batch.open('news')
  batch.input(0, 'title_zh', '甲')
  sheet.fail = ['before', 'before']
  await batch.save()
  show([batch.state.message])   // App.vue 監看 batch.state.message 時做的事
  assert.ok(alert.value)
  const again = batch.save()
  assert.equal(alert.value, null)
  await again
  show([batch.state.message])
  assert.ok(alert.value)
})
