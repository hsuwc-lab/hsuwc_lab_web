<script setup>
// 左邊選單：和前台導覽列同名同順序的六頁；目前頁面下方列出這一頁可以改的表單，點了打開表單並捲到那裡
// 最下面「Footer」（網站名稱與頁尾）不是頁面，點了不換頁
// 1100px 以下移到上方，六頁、目前頁面的表單、Footer排成一排
import { PAGES, SHARED, formOf } from '../forms.js'
import { RECORDS, recordKey } from '../records.js'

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
const unsavedCount = (item) => item.forms.filter((id) => props.unsaved.includes(id)).length
  + props.unsaved.filter((key) => recordsOf(item.id).some(({ tab }) => key.startsWith(`${tab}:`) || key === `batch:${tab}`)).length
</script>

<template>
  <nav class="menu" aria-label="網站頁面">
    <template v-for="item in PAGES" :key="item.id">
      <a :href="`#/${item.id === 'home' ? '' : item.id}`" class="menu-page" :class="{ on: page === item.id }" :aria-current="page === item.id ? 'page' : undefined">
        {{ item.label }}<span v-if="unsavedCount(item)" class="unsaved">{{ unsavedCount(item) }} 項未儲存</span>
      </a>
      <template v-if="page === item.id">
        <button v-for="id in item.forms" :key="id" type="button" class="menu-sec" :class="{ on: editing === id }" @click="emit('open', id)">
          <span>{{ formOf(id).label }}</span>
          <span v-if="unsaved.includes(id)" class="unsaved">未儲存</span>
          <span v-else-if="empty.includes(id)" class="empty">尚未填寫</span>
        </button>
        <template v-for="{ tab, label } in recordsOf(item.id)" :key="tab">
          <button type="button" class="menu-sec" :class="{ on: editing === recordKey(tab, null) }" @click="emit('open', recordKey(tab, null))">
            <span>＋ 新增{{ label }}</span>
            <span v-if="unsaved.includes(recordKey(tab, null))" class="unsaved">未儲存</span>
          </button>
          <button type="button" class="menu-sec" :class="{ on: editing === `batch:${tab}` }" @click="emit('open', `batch:${tab}`)">
            <span>＋ 新增多筆{{ label }}</span>
            <span v-if="unsaved.includes(`batch:${tab}`)" class="unsaved">未儲存</span>
          </button>
          <button type="button" class="menu-sec" :class="{ on: editing === `list:${tab}` }" @click="emit('open', `list:${tab}`)">
            <span>全部{{ label }}</span>
          </button>
        </template>
      </template>
    </template>

    <p class="menu-group">{{ SHARED.label }}<span v-if="unsavedCount(SHARED)" class="unsaved">{{ unsavedCount(SHARED) }} 項未儲存</span></p>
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
.menu-sec { min-height: 36px; padding: 6px 18px 6px 36px; font-size: 14px; line-height: 1.4; color: #ffffffb3; }
.menu-sec.on { color: #fff; font-weight: 600; }
.menu-group { margin-top: 18px; border-top: 1px solid #ffffff22; padding-top: 10px; font-size: 13px; color: #ffffff99; letter-spacing: 0.04em; }
.unsaved, .empty { flex: none; font-size: 12px; padding: 0 6px; border-radius: 4px; font-weight: 400; }
.unsaved { background: var(--warn); color: var(--warnt); }
.empty { border: 1px solid #ffffff55; color: #ffffffcc; }

@media (max-width: 1100px) {
  .menu { flex: none; display: flex; overflow-x: auto; padding: 0 8px; border: 0; }
  .menu-page { width: auto; flex: none; border-left: 0; border-bottom: 3px solid transparent; padding: 0 13px; white-space: nowrap; }
  .menu-page.on { border-bottom-color: #8db7e0; background: none; }
  /* 表單排在頁面後面，一起橫向捲動：只有網址的表單（學術連結）在中間畫面點不到，選單一定要找得到 */
  .menu-sec { width: auto; flex: none; min-height: 44px; padding: 0 12px; border-left: 0; border-bottom: 3px solid transparent; white-space: nowrap; }
  .menu-sec.on { border-bottom-color: #8db7e0; }
  .menu-group { width: auto; flex: none; margin: 0 0 0 8px; padding: 0 8px; border-top: 0; border-left: 1px solid #ffffff33; white-space: nowrap; }
}
</style>
