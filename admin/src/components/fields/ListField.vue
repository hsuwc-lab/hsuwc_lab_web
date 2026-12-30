<script setup>
// 清單表單的內容：一項一張小卡，有上移、下移、刪除，最下面「＋ 新增一項」
// 刪除立刻從清單拿掉，按「復原」放回原位；按儲存才會真的刪
// 清單由 App.vue 管（草稿、中間畫面），這裡改完一律 emit 整份新的清單
import { hintInside } from '../../lib/hint.js'
import { nextTick, ref, toRaw, watch } from 'vue'
import { ICONS, itemColumns } from '../../forms.js'
import ResearchIcon from '../../../../src/components/ResearchIcon.vue'

const props = defineProps({
  form: { type: Object, required: true },
  lang: { type: String, required: true },
  items: { type: Array, required: true },             // [{ key, origin, values }]
  errors: { type: Object, default: () => ({}) },      // { '項目的 key.欄位': 訊息 }
  locked: { type: Object, default: () => ({}) },      // 不能刪的項目：{ 項目的 key: 原因 }
})
const emit = defineEmits(['update', 'focus-item'])

const blank = (value) => !String(value ?? '').trim()
const columnOf = (field) => {
  const columns = itemColumns(field)
  return columns.length === 2 && props.lang === 'en' ? columns[1] : columns[0]
}
const inputId = (item, field) => `li-${item.key}-${columnOf(field)}`

// 按鈕的無障礙名稱要說是哪一項：「把 國立中央大學 資訊管理學系 教授 上移」
function nameOf(item, index) {
  const text = String(item.values.title_zh || item.values.text_zh || item.values.title_en || item.values.text_en || '').trim()
  return text ? (text.length > 20 ? `${text.slice(0, 20)}…` : text) : `第 ${index + 1} 項`
}

function set(item, column, value) {
  update(props.items.map((it) => (it.key === item.key ? { ...it, values: { ...it.values, [column]: value } } : it)))
}

// 移動後焦點跟著那一項（同一個按鈕；移到頭或尾時那個按鈕會停用，改放另一個）
const list = ref(null)
async function move(index, step) {
  const items = [...props.items]
  const [item] = items.splice(index, 1)
  items.splice(index + step, 0, item)
  update(items)
  await nextTick()
  const card = list.value?.querySelector(`[data-key="${item.key}"]`)
  const wanted = card?.querySelector(step < 0 ? '.up' : '.down')
  ;(wanted && !wanted.disabled ? wanted : card?.querySelector(step < 0 ? '.down' : '.up'))?.focus()
}

const removed = ref(null)   // { item, index }：剛刪掉的，可以復原

// 這裡改出來的清單都經過 update；清單被外面整份換掉（儲存、放棄、不要草稿、處理衝突、換表單）時收掉「復原」，
// 否則復原的那一項帶著舊的 origin，會和別的項目指到同一列，再存一次就蓋掉別人那一列
let mine = null
function update(items) {
  mine = items
  emit('update', items)
}
watch(() => props.items, (items) => { if (toRaw(items) !== mine) removed.value = null })
function remove(index) {
  removed.value = { item: props.items[index], index }
  update(props.items.filter((it, i) => i !== index))
}
function undo() {
  const { item, index } = removed.value
  removed.value = null
  const items = [...props.items]
  items.splice(Math.min(index, items.length), 0, item)
  update(items)
}

let counter = 0
async function add() {
  const values = {}
  for (const field of props.form.fields) for (const column of itemColumns(field)) values[column] = ''
  const key = `n${Date.now().toString(36)}${counter++}`
  update([...props.items, { key, origin: null, values }])
  await nextTick()
  list.value?.querySelector(`[data-key="${key}"] input, [data-key="${key}"] textarea`)?.focus()
}
// 說明放進格子裡當灰字（放得下的才放，lib/hint.js）；放進去的下方只留給螢幕閱讀器
const insideHint = (field) => hintInside(field.hint, field.input === 'long')
</script>

<template>
  <div>
    <p v-if="removed" class="removed" role="status">
      已刪除，按儲存才會生效
      <button type="button" class="link" @click="undo">復原</button>
    </p>
    <ol ref="list" class="cards">
      <li v-for="(item, index) in items" :key="item.key" class="card" :data-key="item.key" @focusin="emit('focus-item', item.key)">
        <div class="card-head">
          <span class="card-no">{{ index + 1 }}</span>
          <button type="button" class="btn small up" :disabled="index === 0" :aria-label="`把 ${nameOf(item, index)} 上移`" @click="move(index, -1)">上移</button>
          <button type="button" class="btn small down" :disabled="index === items.length - 1" :aria-label="`把 ${nameOf(item, index)} 下移`" @click="move(index, 1)">下移</button>
          <button type="button" class="btn small" :disabled="Boolean(locked[item.key])" :aria-label="`刪除 ${nameOf(item, index)}`" @click="remove(index)">刪除</button>
        </div>
        <p v-if="locked[item.key]" class="locked">{{ locked[item.key] }}</p>

        <template v-for="field in form.fields" :key="field.key">
          <div class="field" :class="{ 'has-error': errors[`${item.key}.${columnOf(field)}`] }" :data-field="`${item.key}.${columnOf(field)}`">
            <!-- 圖示：六個按鈕，選中的有框線 -->
            <template v-if="field.input === 'icon'">
              <p class="field-label" :id="`${inputId(item, field)}-label`">{{ field.label }}<span v-if="field.required" class="req">必填</span></p>
              <div class="icons" role="group" :aria-labelledby="`${inputId(item, field)}-label`">
                <button
                  v-for="icon in ICONS"
                  :key="icon.id"
                  type="button"
                  class="icon-btn"
                  :class="{ on: item.values[field.key] === icon.id }"
                  :aria-pressed="item.values[field.key] === icon.id"
                  @click="set(item, field.key, icon.id)"
                >
                  <ResearchIcon :name="icon.id" class="icon-svg" />{{ icon.label }}
                </button>
              </div>
            </template>
            <template v-else>
              <label class="field-label" :for="inputId(item, field)">
                {{ field.label }}<span v-if="field.required && !columnOf(field).endsWith('_en')" class="req">必填</span>
              </label>
              <textarea
                v-if="field.input === 'long'"
                :id="inputId(item, field)"
                rows="3"
                :placeholder="insideHint(field) || undefined"
                :value="item.values[columnOf(field)]"
                :lang="columnOf(field).endsWith('_en') ? 'en' : 'zh-Hant'"
                @input="set(item, columnOf(field), $event.target.value)"
              ></textarea>
              <input
                v-else
                :id="inputId(item, field)"
                type="text"
                :placeholder="insideHint(field) || undefined"
                :value="item.values[columnOf(field)]"
                :lang="columnOf(field).endsWith('_en') ? 'en' : 'zh-Hant'"
                @input="set(item, columnOf(field), $event.target.value)"
              />
            </template>
            <p v-if="errors[`${item.key}.${columnOf(field)}`]" class="field-err">{{ errors[`${item.key}.${columnOf(field)}`] }}</p>
            <p v-if="field.hint" class="hint" :class="{ 'sr-only': insideHint(field) }">{{ field.hint }}</p>
            <p v-if="field.languages === 2 && lang === 'en' && blank(item.values[columnOf(field)]) && !blank(item.values[itemColumns(field)[0]])" class="hint">英文版會顯示中文</p>
          </div>
        </template>
      </li>
    </ol>
    <p v-if="!items.length" class="empty">目前沒有任何一項</p>
    <button type="button" class="btn add" @click="add">＋ 新增一項</button>
  </div>
</template>

<style scoped>
.removed { margin-bottom: 12px; padding: 8px 12px; border-radius: 4px; background: var(--warn); color: var(--warnt); font-size: 14px; }
.removed .link { margin-left: 8px; padding: 0; color: inherit; }
.cards { display: grid; gap: 14px; }
.card { padding: 12px 14px 2px; border: 1px solid var(--rule); border-radius: 4px; background: var(--bg); }
.card-head { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; }
.card-no { flex: 1; font-size: 14px; color: var(--mute); }
.locked { margin: -4px 0 12px; font-size: 14px; color: var(--mute); }
.card .field { margin-bottom: 14px; }
.icons { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.icon-btn {
  display: flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 10px;
  border: 1px solid var(--rule); border-radius: 4px; background: var(--bg); color: var(--ink); font-size: 14px;
}
.icon-btn.on { border: 2px solid var(--navy); font-weight: 600; color: var(--navy); }
.icon-svg { width: 20px; height: 20px; flex: none; }
.field.has-error .icons { outline: 2px solid var(--bad); outline-offset: 2px; border-radius: 4px; }
.empty { margin-bottom: 12px; font-size: 14px; color: var(--mute); }
.add { margin-top: 14px; width: 100%; }
</style>
