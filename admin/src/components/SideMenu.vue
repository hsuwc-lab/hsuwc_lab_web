<script setup>
// 左邊選單：和前台導覽列同名同順序的六頁；目前頁面下方列出這一頁可以改的項目，點了打開表單並捲到那裡
// 1100px 以下移到上方，排成一排（只列六頁）
import { PAGES, textOf } from '../pageTexts.js'

const props = defineProps({
  page: { type: String, required: true },
  editing: { type: String, default: '' },
  unsaved: { type: Array, default: () => [] },   // 有草稿（還沒存）的項目，標示「未儲存」
})
const emit = defineEmits(['open'])

// 大標（頁面）上的數字：這一頁有幾項還沒存。切到別頁時看不到小標的「未儲存」，靠這個提醒
const unsavedCount = (item) => item.sections.filter((target) => props.unsaved.includes(target)).length
</script>

<template>
  <nav class="menu" aria-label="網站頁面">
    <template v-for="item in PAGES" :key="item.id">
      <a :href="`#/${item.id === 'home' ? '' : item.id}`" class="menu-page" :class="{ on: page === item.id }" :aria-current="page === item.id ? 'page' : undefined">
        {{ item.label }}<span v-if="unsavedCount(item)" class="unsaved">{{ unsavedCount(item) }} 項未儲存</span>
      </a>
      <template v-if="page === item.id">
        <button
          v-for="target in item.sections"
          :key="target"
          type="button"
          class="menu-sec"
          :class="{ on: editing === target }"
          @click="emit('open', target)"
        >
          {{ textOf(target).label }}<span v-if="unsaved.includes(target)" class="unsaved">未儲存</span>
        </button>
      </template>
    </template>
  </nav>
</template>

<style scoped>
.menu { flex: 0 0 212px; overflow-y: auto; background: var(--chrome); padding: 10px 0 30px; border-top: 1px solid #ffffff22; }
.menu-page, .menu-sec {
  display: flex; align-items: center; gap: 8px; width: 100%; min-height: 44px; padding: 0 18px;
  border: 0; border-left: 3px solid transparent; background: none; color: #fff; text-align: left; text-decoration: none;
}
.menu-page:hover, .menu-sec:hover { background: #ffffff14; }
.menu-page.on { border-left-color: #8db7e0; background: #ffffff1f; }
.menu-sec { min-height: 36px; padding: 6px 18px 6px 36px; font-size: 14px; line-height: 1.4; color: #ffffffb3; }
.menu-sec.on { color: #fff; font-weight: 600; }
.unsaved { flex: none; font-size: 12px; padding: 0 6px; border-radius: 4px; background: var(--warn); color: var(--warnt); font-weight: 400; }

@media (max-width: 1100px) {
  .menu { flex: none; display: flex; overflow-x: auto; padding: 0 8px; border: 0; }
  .menu-page { width: auto; flex: none; border-left: 0; border-bottom: 3px solid transparent; padding: 0 13px; white-space: nowrap; }
  .menu-page.on { border-bottom-color: #8db7e0; background: none; }
  .menu-sec { display: none; }
}
</style>
