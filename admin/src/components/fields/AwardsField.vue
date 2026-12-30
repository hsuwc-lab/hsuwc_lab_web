<script setup>
// 論文得獎：列出已經連到這位成員的獲獎消息（要改到那則消息改），以及這次要新增的得獎
// 新增的存檔時和成員一起寫入，自動新增成獲獎消息（useRecordForm.js）；值是 [{ title_zh, title_en, date, honor, id? }]
import { computed } from 'vue'
import { store } from '../../store.js'
import { today } from '../../records.js'

const props = defineProps({
  field: { type: Object, required: true },     // memberId：這位成員的 id（新增時是 null）
  column: { type: String, required: true },
  value: { type: Array, default: () => [] },
  error: { type: String, default: '' },
  note: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['input', 'open'])

const existing = computed(() => (props.field.memberId
  ? (store.records.news ?? []).filter((n) => n.category === 'Award' && n.related_id === props.field.memberId)
  : []))
const set = (index, key, v) => emit('input', props.value.map((item, i) => (i === index ? { ...item, [key]: v } : item)))
const add = () => emit('input', [...props.value, { title_zh: '', title_en: '', date: today(new Date()), honor: false }])
const remove = (index) => emit('input', props.value.filter((_, i) => i !== index))
</script>

<template>
  <div class="field" :class="{ 'has-error': error }" :data-field="`${field.target}.${column}`">
    <p class="field-label">{{ field.label }}</p>
    <ul v-if="existing.length" class="existing">
      <li v-for="news in existing" :key="news.id">
        <span>{{ news.date }}　{{ news.title_zh || news.title_en }}</span>
        <button type="button" class="link" @click="emit('open', `news:${news.id}`)">打開</button>
      </li>
    </ul>
    <p v-if="existing.length" class="hint">要改獎項內容，請打開那則消息修改</p>

    <div v-for="(award, index) in value" :key="index" class="award">
      <label :for="`a-zh-${field.target}-${index}`">獎項名稱<span class="req">必填</span></label>
      <input :id="`a-zh-${field.target}-${index}`" type="text" lang="zh-Hant" :value="award.title_zh" :disabled="disabled" placeholder="例如 最佳論文獎" @input="set(index, 'title_zh', $event.target.value)" />
      <label :for="`a-en-${field.target}-${index}`">英文名稱</label>
      <input :id="`a-en-${field.target}-${index}`" type="text" lang="en" :value="award.title_en" :disabled="disabled" placeholder="例如 Best Paper Award" @input="set(index, 'title_en', $event.target.value)" />
      <label :for="`a-date-${field.target}-${index}`">日期<span class="req">必填</span></label>
      <input :id="`a-date-${field.target}-${index}`" type="date" :value="award.date" :disabled="disabled" @input="set(index, 'date', $event.target.value)" />
      <label class="check"><input type="checkbox" :checked="award.honor" :disabled="disabled" @change="set(index, 'honor', $event.target.checked)" />放到首頁「成就與榮譽」</label>
      <button type="button" class="link" :disabled="disabled" @click="remove(index)">不要這個得獎</button>
    </div>
    <button type="button" class="btn small" :disabled="disabled" @click="add">＋ 新增得獎</button>
    <p class="hint">存檔時會自動新增一則獲獎消息，標題是「姓名獲獎項」，並連到這篇論文</p>
    <p v-if="error" class="field-err">{{ error }}</p>
  </div>
</template>

<style scoped>
.existing li { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 4px 0; border-bottom: 1px solid var(--rule); }
.existing .link { padding: 6px 0; }
.award { margin-bottom: 12px; padding: 10px 12px; border: 1px solid var(--rule); border-radius: 4px; }
.award label { display: block; margin: 8px 0 4px; font-size: 14px; font-weight: 600; }
.award .req { margin-left: 8px; font-size: 13px; color: var(--bad); }
.award .check { display: flex; align-items: center; gap: 8px; }
.award .check input { width: 20px; height: 20px; min-height: 0; }
</style>
