<script setup>
// 左邊選單：和前台導覽列同名同順序的六頁；目前頁面下方列出這一頁可以改的表單，點了打開表單並捲到那裡
// 最下面「Footer」（網站名稱與頁尾）不是頁面，點了不換頁
// 1100px 以下移到上方，六頁、目前頁面的表單、Footer排成一排
import { ref, watch } from 'vue'
import { PAGES, SHARED, TIDY, formOf } from '../forms.js'
import { RECORDS, recordKey, splitRecordKey } from '../records.js'
import { store } from '../store.js'

const props = defineProps({
  page: { type: String, required: true },
  editing: { type: String, default: '' },        // 目前打開的：表單 id、一筆資料的「分頁:id」或「list:分頁」
  unsaved: { type: Array, default: () => [] },   // 有草稿（還沒存）的表單，標示「未儲存」
  empty: { type: Array, default: () => [] },     // 每一格都空白的表單，標示「尚未填寫」
})
const emit = defineEmits(['open'])

// 大標（頁面）上的數字：這一頁有幾項還沒存。切到別頁時看不到小標的「未儲存」，靠這個提醒
// 消息等一筆一筆的資料：每一筆的草稿都算（「＋ 新增消息」與每一則）
const recordsOf = (page) => Object.entries(RECORDS).filter(([, record]) => record.page === page).map(([tab, record]) => ({ tab, label: record.label }))
// 「＋ 新增多筆…」平常收起來（每種資料三個選項太亂），縮排放在「＋ 新增…」下面：
// 打開了「＋ 新增…」或新增多筆的頁面、或新增多筆有還沒存的內容（不然找不到草稿）時才出現
// 專欄（noBatch）不提供新增多筆
const showBatch = (tab) => !RECORDS[tab].noBatch && ([recordKey(tab, null), `batch:${tab}`].includes(props.editing) || props.unsaved.includes(`batch:${tab}`))
// 點大標：換到那一頁（中間畫面跟著換）；已經在那一頁時，收合或展開底下的項目
// 在新增多筆的頁面點它所屬頁面的大標，是回到那一頁的畫面，不算「已經在那一頁」
const folded = ref(false)
watch(() => props.page, () => { folded.value = false })
const hrefOf = (item) => `#/${item.id === 'home' ? '' : item.id}`
const here = (item) => props.page === item.id && location.hash.replace(/^#?\/?/, '') === hrefOf(item).slice(2)
function onPage(event, item) {
  if (!here(item)) return   // 照連結換頁
  event.preventDefault()
  folded.value = !folded.value
}
// 這一頁（或 Footer）還沒存的：表單 id、一筆資料的「分頁:id」、新增多筆的「batch:分頁」
const unsavedKeys = (item) => [
  ...item.forms.filter((id) => props.unsaved.includes(id)),
  ...props.unsaved.filter((key) => recordsOf(item.id).some(({ tab }) => key.startsWith(`${tab}:`) || key === `batch:${tab}`)),
]
const unsavedCount = (item) => unsavedKeys(item).length

// 點「N 項未儲存」回到那裡繼續編輯：只有一項直接打開；好幾項時在下方列出，點哪個打開哪個
const resuming = ref('')
function resume(item) {
  const keys = unsavedKeys(item)
  if (keys.length === 1) {
    resuming.value = ''
    emit('open', keys[0])
  } else {
    resuming.value = resuming.value === item.id ? '' : item.id
  }
}
function openDraft(key) {
  resuming.value = ''
  emit('open', key)
}
// 清單上的名稱：表單名稱；新增的「新增消息」；修改的「消息：標題」；新增多筆「新增多筆消息」
function draftLabel(key) {
  if (formOf(key)) return formOf(key).label
  if (key.startsWith('batch:')) return `新增多筆${RECORDS[key.slice('batch:'.length)]?.label ?? ''}`
  const at = splitRecordKey(key)
  if (!at) return key
  const record = RECORDS[at.tab]
  if (!at.id) return `新增${record.label}`
  const row = store.records[at.tab]?.find((r) => r.id === at.id)
  return `${record.label}：${row ? record.titleOf(row) : '（已不在試算表）'}`
}
</script>

<template>
  <nav class="menu" aria-label="網站頁面">
    <template v-for="item in PAGES" :key="item.id">
      <div class="menu-row">
        <a
          :href="hrefOf(item)" class="menu-page" :class="{ on: page === item.id, folded: page === item.id && folded }"
          :aria-current="page === item.id ? 'page' : undefined" :aria-expanded="page === item.id ? !folded : undefined"
          @click="onPage($event, item)"
        >
          <span class="menu-page-name">{{ item.label }}</span>
          <span v-if="page === item.id" class="caret" aria-hidden="true"></span>
        </a>
        <button
          v-if="unsavedCount(item)" type="button" class="unsaved unsaved-btn"
          :aria-expanded="unsavedCount(item) > 1 ? resuming === item.id : undefined" :title="'回到還沒存的地方繼續編輯'"
          @click="resume(item)"
        >{{ unsavedCount(item) }} 項未儲存</button>
      </div>
      <div v-if="resuming === item.id" class="resume">
        <button v-for="key in unsavedKeys(item)" :key="key" type="button" class="menu-sec menu-resume" @click="openDraft(key)">{{ draftLabel(key) }}</button>
      </div>
      <!-- 目前頁面的項目分兩組：「編輯」改已經有的（表單、全部…），「新增」加新的一筆（＋ 新增…、＋ 新增多筆…） -->
      <template v-if="page === item.id && !folded">
        <div class="menu-set">
        <p class="menu-label">編輯</p>
        <button v-for="id in item.forms" :key="id" type="button" class="menu-sec" :class="{ on: editing === id }" @click="emit('open', id)">
          <span>{{ formOf(id).label }}</span>
          <span v-if="unsaved.includes(id)" class="unsaved">未儲存</span>
          <span v-else-if="empty.includes(id)" class="empty">尚未填寫</span>
        </button>
        <button v-for="{ tab, label } in recordsOf(item.id)" :key="`list:${tab}`" type="button" class="menu-sec" :class="{ on: editing === `list:${tab}` }" @click="emit('open', `list:${tab}`)">
          <span>全部{{ label }}</span>
        </button>
        <button v-for="tidy in TIDY.filter((t) => t.page === item.id)" :key="tidy.id" type="button" class="menu-sec" :class="{ on: editing === `tidy:${tidy.id}` }" @click="emit('open', `tidy:${tidy.id}`)">
          <span>{{ tidy.label }}</span>
        </button>
        </div>
        <div v-if="recordsOf(item.id).length" class="menu-set">
          <p class="menu-label">新增</p>
          <template v-for="{ tab, label } in recordsOf(item.id)" :key="tab">
            <button type="button" class="menu-sec" :class="{ on: editing === recordKey(tab, null) }" @click="emit('open', recordKey(tab, null))">
              <span>＋ 新增{{ label }}</span>
              <span v-if="unsaved.includes(recordKey(tab, null))" class="unsaved">未儲存</span>
            </button>
            <button v-if="showBatch(tab)" type="button" class="menu-sec menu-sub" :class="{ on: editing === `batch:${tab}` }" @click="emit('open', `batch:${tab}`)">
              <span>＋ 新增多筆{{ label }}</span>
              <span v-if="unsaved.includes(`batch:${tab}`)" class="unsaved">未儲存</span>
            </button>
          </template>
        </div>
      </template>
    </template>

    <p class="menu-group">
      {{ SHARED.label }}
      <button v-if="unsavedCount(SHARED)" type="button" class="unsaved unsaved-btn shared" :title="'回到還沒存的地方繼續編輯'" @click="resume(SHARED)">{{ unsavedCount(SHARED) }} 項未儲存</button>
    </p>
    <div v-if="resuming === SHARED.id" class="resume">
      <button v-for="key in unsavedKeys(SHARED)" :key="key" type="button" class="menu-sec menu-resume" @click="openDraft(key)">{{ draftLabel(key) }}</button>
    </div>
    <button v-for="id in SHARED.forms" :key="id" type="button" class="menu-sec" :class="{ on: editing === id }" @click="emit('open', id)">
      <span>{{ formOf(id).label }}</span>
      <span v-if="unsaved.includes(id)" class="unsaved">未儲存</span>
      <span v-else-if="empty.includes(id)" class="empty">尚未填寫</span>
    </button>
  </nav>
</template>

<style scoped>
.menu { flex: 0 0 212px; overflow-y: auto; background: var(--chrome); padding: 10px 0 30px; border-top: 1px solid #ffffff22; }
.menu-page, .menu-sec, .menu-group {
  display: flex; align-items: center; gap: 8px; width: 100%; min-height: 44px; padding: 0 18px;
  border: 0; border-left: 3px solid transparent; background: none; color: #fff; text-align: left; text-decoration: none;
}
.menu-page:hover, .menu-sec:hover { background: #ffffff14; }
.menu-page.on { border-left-color: #8db7e0; background: #ffffff1f; }
.menu-page-name { flex: 1; }
/* 目前頁面大標右邊的細線箭頭：展開朝下、收起朝右 */
.caret { flex: none; width: 7px; height: 7px; margin-right: 4px; border-right: 1.5px solid #ffffffb3; border-bottom: 1.5px solid #ffffffb3; transform: translateY(-2px) rotate(45deg); transition: transform 0.15s ease; }
.menu-page.folded .caret { transform: rotate(-45deg); }
@media (prefers-reduced-motion: reduce) { .caret { transition: none; } }
.menu-sec { min-height: 36px; padding: 6px 18px 6px 36px; font-size: 14px; line-height: 1.4; color: #ffffffb3; }
.menu-sec.on { color: #fff; font-weight: 600; }
/* 一組（編輯、新增）：最左邊一條細實直線，從小標一路畫到這組最後一項，看得出哪幾項是同一組 */
.menu-set { position: relative; }
.menu-set::before { content: ''; position: absolute; left: 24px; top: 14px; bottom: 6px; border-left: 1px solid #ffffff40; pointer-events: none; }
/* 「編輯」「新增」小標：和項目文字切齊，小字、淡色、字距加寬，只是分組，點不到 */
.menu-label { margin: 8px 0 0; padding: 4px 18px 2px 39px; font-size: 12px; letter-spacing: 0.12em; color: #ffffff80; }
.menu-sub { position: relative; min-height: 32px; padding-left: 58px; font-size: 13px; }
/* 子項目：一條彎曲的實線從「＋ 新增…」的「＋」底下往下、轉彎接到這一項的「＋」前面，看得出是它的下一層
   往上伸進上一項的下內距（top 為負），線才接得到上一項的「＋」；只用線，不加圖示或底色 */
.menu-sub::before {
  content: ''; position: absolute; left: 42px; top: -9px; width: 10px; height: calc(50% + 9px);
  border-left: 1px solid #ffffff80; border-bottom: 1px solid #ffffff80; border-bottom-left-radius: 8px; pointer-events: none;
}
.menu-sub.on::before { border-left-color: #8db7e0; }
.menu-group { margin-top: 18px; border-top: 1px solid #ffffff22; padding-top: 10px; font-size: 13px; color: #ffffff99; letter-spacing: 0.04em; }
.unsaved, .empty { flex: none; font-size: 12px; padding: 0 6px; border-radius: 4px; font-weight: 400; }
.unsaved { background: var(--warn); color: var(--warnt); }
/* 「N 項未儲存」可以點：回到還沒存的地方繼續編輯（疊在大標那一列的右邊，大標本身照舊是換頁的連結） */
.menu-row { position: relative; }
.unsaved-btn { border: 0; min-height: 24px; cursor: pointer; }
.menu-row .unsaved-btn { position: absolute; right: 32px; top: 50%; transform: translateY(-50%); }
.unsaved-btn:hover { text-decoration: underline; }
.menu-resume { padding-left: 36px; font-size: 13px; color: #fff; background: #ffffff0d; }
.empty { border: 1px solid #ffffff55; color: #ffffffcc; }

@media (max-width: 1100px) {
  .menu { flex: none; display: flex; overflow-x: auto; padding: 0 8px; border: 0; }
  .menu-page { width: auto; flex: none; border-left: 0; border-bottom: 3px solid transparent; padding: 0 13px; white-space: nowrap; }
  .menu-page.on { border-bottom-color: #8db7e0; background: none; }
  /* 表單排在頁面後面，一起橫向捲動：只有網址的表單（學術連結）在中間畫面點不到，選單一定要找得到 */
  .menu-sec { width: auto; flex: none; min-height: 44px; padding: 0 12px; border-left: 0; border-bottom: 3px solid transparent; white-space: nowrap; }
  .menu-sec.on { border-bottom-color: #8db7e0; }
  /* 橫排時沒有上下層，子項目和其他表單一樣排在一起 */
  .menu-sub { min-height: 44px; padding: 0 12px; font-size: 14px; }
  .menu-sub::before { content: none; }
  .menu-set { display: contents; }
  .menu-set::before { content: none; }
  .menu-label { flex: none; display: flex; align-items: center; margin: 0 0 0 8px; padding: 0 6px 0 10px; border-left: 1px solid #ffffff33; white-space: nowrap; }
  .menu-row { display: contents; }
  .menu-row .unsaved-btn { position: static; transform: none; flex: none; align-self: center; margin-right: 6px; }
  .resume { display: contents; }
  .menu-group { width: auto; flex: none; margin: 0 0 0 8px; padding: 0 8px; border-top: 0; border-left: 1px solid #ffffff33; white-space: nowrap; }
}
</style>
