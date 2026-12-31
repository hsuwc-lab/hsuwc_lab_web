<script setup>
// 新增多筆：一整頁，蓋住中間畫面與右側表單（左邊選單照常）。流程在 useBatch.js，這裡只負責畫面
// 最下方固定一列：「＋ 複製上一筆再改」「＋ 新增空白一筆」、筆數、「全部存進試算表」
import { computed, nextTick, ref, watch } from 'vue'
import BatchCard from './BatchCard.vue'
import { MAX_ENTRIES } from '../useBatch.js'
import { useFocusBack } from './useFocusBack.js'

const props = defineProps({
  batch: { type: Object, required: true },   // useBatch 的回傳值
})
const emit = defineEmits(['close', 'open'])

const state = computed(() => props.batch.state)
const label = computed(() => props.batch.label())
const isPubs = computed(() => state.value.tab === 'publications')
const doiText = ref('')
const pasteDois = async () => {
  const text = doiText.value
  doiText.value = ''
  await props.batch.pasteDois(text)
}
// 複製來還沒改的卡片有幾張
const copiedCount = computed(() => state.value.entries.filter((entry) => props.batch.copiedOf(entry).length).length)

// 捲到某一張卡片（新增後、點錯誤摘要時）；底部那一列會蓋住下面一段，所以捲到畫面中間
const page = ref(null)
async function scrollToCard(key, focus = true) {
  await nextTick()
  const card = page.value?.querySelector(`[data-card="${CSS.escape(key)}"]`)
  if (!card) return
  const target = card.querySelector('.field.has-error, .card-head') ?? card
  target.scrollIntoView({ block: 'center', behavior: 'smooth' })
  if (focus) (card.querySelector('.field.has-error input, .field.has-error textarea, .field.has-error button') ?? card.querySelector('input, textarea, select'))?.focus({ preventScroll: true })
}
const add = (key) => { if (key) scrollToCard(key) }
// 存檔被擋下：捲到第一張有問題的卡片
watch(() => props.batch.errorCards.value, (keys) => { if (keys.length) scrollToCard(keys[0]) })

// 儲存結束後焦點回到「全部存進試算表」；存好清空、按鈕停用時回到第一張卡片的第一格
// （有問題的卡片由上面的 errorCards 捲過去並放焦點）
const saveBtn = ref(null)
useFocusBack(() => state.value.saving, () => (saveBtn.value?.disabled ? page.value?.querySelector('.card input, .card textarea, .card select') : saveBtn.value))

const numbers = (keys) => keys.map((key) => `第 ${props.batch.numberOf(key)} 筆`).join('、')
</script>

<template>
  <main ref="page" class="batch" :aria-label="`新增多筆${label}`" :aria-busy="state.saving">
    <!-- 儲存中整頁鎖住：輸入框、新增、複製、移除、復原、確認相同、選照片、DOI、全部不要、儲存都停用（useBatch 也會略過途中的修改） -->
    <fieldset class="lock" :disabled="state.saving">
    <div class="head">
      <h1>新增多筆{{ label }}</h1>
      <button type="button" class="x" aria-label="關閉" @click="emit('close')">✕</button>
    </div>
    <p class="lead">一筆一張卡片，填完一次存進試算表。可以「複製上一筆再改」，相同的欄位不用再輸入一次。</p>

    <p v-if="state.restored" class="note">已找回上次沒存的內容</p>
    <p v-if="state.photoLost" class="note warn">有卡片原本選了照片，照片不會存在草稿裡，請重新選</p>

    <!-- 著作：一次貼多個 DOI，每個一張卡片 -->
    <section v-if="isPubs" class="dois">
      <label for="batch-dois" class="field-label">貼上 DOI (可以一次貼多個)</label>
      <div class="doi-row">
        <textarea id="batch-dois" v-model="doiText" rows="2" placeholder="例如 10.4018/JGIM.318661，一行一個，或用逗號、空白分開" :disabled="state.queue.running"></textarea>
        <button type="button" class="btn" :disabled="state.queue.running || !doiText.trim()" @click="pasteDois">帶入</button>
      </div>
      <p v-if="state.queue.running" class="progress" role="status">
        正在查第 {{ Math.min(state.queue.done + 1, state.queue.total) }} 個，共 {{ state.queue.total }} 個
        <button type="button" class="link" @click="batch.stop">停止</button>
      </p>
      <div v-if="state.queue.existing.length" class="note warn">
        <p>這些著作已經有了，沒有加入：</p>
        <ul>
          <li v-for="item in state.queue.existing" :key="item.doi">
            {{ item.title }}（{{ item.doi }}）
            <button v-if="!item.inBatch" type="button" class="link" @click="emit('open', `publications:${item.id}`)">打開</button>
          </li>
        </ul>
      </div>
    </section>

    <div v-if="batch.errorCards.value.length || state.syncErrors.length || state.message" class="summary" role="alert">
      <p v-if="Object.keys(state.errors).length">
        <button type="button" class="link" @click="scrollToCard(batch.errorCards.value[0])">{{ numbers(Object.keys(state.errors)) }}</button>
        還有必填沒填或格式不對
      </p>
      <template v-if="state.syncErrors.length">
        <p>這次不能存，會讓網站更新失敗：</p>
        <ul><li v-for="error in state.syncErrors" :key="error">{{ error }}</li></ul>
      </template>
      <p v-if="state.message">{{ state.message }}</p>
    </div>

    <BatchCard
      v-for="(entry, index) in state.entries"
      :key="entry.key"
      :tab="state.tab"
      :entry="entry"
      :number="index + 1"
      :errors="state.errors[entry.key] ?? {}"
      :failed="state.failedKeys.includes(entry.key)"
      :copied="batch.copiedOf(entry)"
      :warnings="batch.warningsOf(entry)"
      :only="state.entries.length === 1"
      :own="batch.ownOf(entry)"
      :full="batch.full.value"
      @input="(at, value) => batch.input(index, at, value)"
      @copy="add(batch.copyAt(index))"
      @remove="batch.remove(index)"
      @confirm="(key) => batch.confirm(index, key)"
      @photo="batch.setPhoto(index, $event)"
      @import="batch.importDoi(entry.key)"
      @unlock="batch.unlock(index)"
      @open="emit('open', $event)"
    />

    <div class="foot">
      <div class="foot-add">
        <button type="button" class="btn" :disabled="batch.full.value" @click="add(batch.copyLast())">＋ 複製上一筆再改</button>
        <button type="button" class="btn" :disabled="batch.full.value" @click="add(batch.addBlank())">＋ 新增空白一筆</button>
      </div>
      <p class="foot-info">
        <span>共 {{ batch.filled.value.length }} 筆</span>
        <span v-if="batch.full.value">一次最多 {{ MAX_ENTRIES }} 筆，請先存進去再繼續新增</span>
        <span v-else-if="copiedCount">{{ copiedCount }} 筆有和上一筆相同、還沒改的欄位，不影響存檔</span>
        <span v-if="state.undo">已移除第 {{ state.undo.index + 1 }} 筆 <button type="button" class="link" @click="batch.undoRemove">復原</button></span>
      </p>
      <div class="foot-save">
        <button type="button" class="btn" :disabled="!batch.dirty.value || state.saving" @click="batch.discardAll">全部不要</button>
        <button ref="saveBtn" type="button" class="btn main" :disabled="!batch.filled.value.length || state.saving" @click="batch.save">
          {{ state.saving ? '儲存中…' : '全部存進試算表' }}
        </button>
      </div>
    </div>
    </fieldset>
  </main>
</template>

<style scoped>
/* 儲存中整個表單鎖住：<fieldset disabled> 讓裡面的輸入框與按鈕一起停用；display: contents 不影響原本的版面 */
.lock { display: contents; }
.batch { flex: 1; min-width: 0; overflow-y: auto; padding: 24px clamp(16px, 4vw, 48px) 0; background: var(--deep); scroll-padding-bottom: 180px; }   /* 底部那一列不蓋住正在填的格子 */
.head { display: flex; align-items: center; gap: 8px; }
.head h1 { flex: 1; font: 30px/1.25 var(--disp); }
.x { background: none; border: 0; width: 44px; height: 44px; font-size: 20px; color: var(--ink); }
.lead { margin: 6px 0 18px; color: var(--mute); }
.note { margin-bottom: 14px; padding: 8px 12px; border-radius: 4px; background: var(--bsoft); font-size: 14px; }
.note.warn { background: var(--warn); color: var(--warnt); }
.note ul { margin-top: 4px; padding-left: 1.2em; list-style: disc; }
.note .link { padding: 0 0 0 6px; }
.dois { margin-bottom: 20px; padding: 14px 16px; border: 1px solid var(--rule); border-left: 3px solid var(--blue); border-radius: 0 4px 4px 0; background: var(--bg); }
.doi-row { display: flex; gap: 10px; align-items: flex-start; }
.doi-row textarea { flex: 1; min-height: 44px; padding: 8px 11px; border: 1px solid light-dark(#a9b6c4, #4a5b6e); border-radius: 4px; background: var(--bg); color: var(--ink); resize: vertical; }
.progress { margin-top: 8px; font-size: 14px; color: var(--blue); }
.summary { margin-bottom: 16px; padding: 10px 14px; border-left: 3px solid var(--bad); border-radius: 0 4px 4px 0; background: var(--bg); color: var(--bad); font-size: 14px; }
.summary ul { padding-left: 1.2em; list-style: disc; }
.summary .link { padding: 0; color: var(--bad); }
.foot {
  position: sticky; bottom: 0; z-index: 2; display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px;
  margin: 0 calc(-1 * clamp(16px, 4vw, 48px)); padding: 12px clamp(16px, 4vw, 48px); border-top: 1px solid var(--rule); background: var(--bg);
}
.foot-add, .foot-save { display: flex; gap: 10px; flex-wrap: wrap; }
.foot-info { flex: 1; display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 14px; color: var(--mute); }
.foot-info .link { padding: 0; }
@media (max-width: 720px) {
  .foot { gap: 8px; }
  .foot-add, .foot-save { width: 100%; }
  .foot-add .btn, .foot-save .btn { flex: 1; padding: 0 10px; }
}
</style>
