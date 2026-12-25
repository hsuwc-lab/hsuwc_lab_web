<script setup>
// 右側表單：改一段頁面說明（中文／English 分頁、多行輸入框、提示、放棄／儲存）
// 打字的內容由 App.vue 管：立刻更新中間畫面並存草稿；這個元件只負責畫面
import { computed, nextTick, ref, watch } from 'vue'

const props = defineProps({
  text: { type: Object, required: true },        // PAGE_TEXTS 的一項
  lang: { type: String, required: true },        // 目前編輯的語言，和上方列連動
  values: { type: Object, required: true },      // { value_zh, value_en }
  dirty: { type: Boolean, default: false },      // 和打開時不同 = 有還沒儲存的變更
  restored: { type: Boolean, default: false },   // 這次打開時找回了草稿
  saving: { type: Boolean, default: false },
  errors: { type: Array, default: () => [] },    // 存檔被擋下的原因（invalid）
  message: { type: String, default: '' },        // 存檔失敗的說明（failed）
})
const emit = defineEmits(['input', 'lang', 'discard', 'drop-draft', 'save', 'close'])

const field = computed(() => `value_${props.lang}`)
const blank = (value) => !String(value ?? '').trim()
const zhBlank = computed(() => blank(props.values.value_zh))
const enBlank = computed(() => blank(props.values.value_en))

function onInput(event) {
  emit('input', { ...props.values, [field.value]: event.target.value })
}

// 打開時把游標放進輸入框
const box = ref(null)
watch(() => props.text.target, () => nextTick(() => box.value?.focus()), { immediate: true })
</script>

<template>
  <aside class="panel" aria-label="編輯" @keydown.esc="emit('close')">
    <div class="panel-head">
      <h2>{{ text.label }}</h2>
      <button type="button" class="x" aria-label="關閉" @click="emit('close')">✕</button>
    </div>

    <div class="panel-body">
      <p v-if="restored" class="restored">
        已找回上次沒存的內容
        <button type="button" class="link" @click="emit('drop-draft')">不要，改回原本的</button>
      </p>

      <div class="tabs" role="tablist" aria-label="語言">
        <button type="button" role="tab" :aria-selected="lang === 'zh'" :class="{ on: lang === 'zh' }" @click="emit('lang', 'zh')">中文</button>
        <button type="button" role="tab" :aria-selected="lang === 'en'" :class="{ on: lang === 'en' }" @click="emit('lang', 'en')">English</button>
      </div>

      <label class="field-label" :for="`edit-${text.key}`">{{ lang === 'zh' ? '中文' : 'English' }}<i>選填</i></label>
      <textarea
        :id="`edit-${text.key}`"
        ref="box"
        rows="4"
        :value="values[field]"
        :lang="lang === 'zh' ? 'zh-Hant' : 'en'"
        @input="onInput"
      ></textarea>
      <p class="hint">{{ text.hint }}</p>
      <p v-if="zhBlank && enBlank" class="hint">空白時網站不顯示這段說明</p>
      <p v-else-if="enBlank" class="hint">英文版會顯示中文</p>

      <div v-if="errors.length" class="err" role="alert">
        <p>這次不能存，原因：</p>
        <ul><li v-for="error in errors" :key="error">{{ error }}</li></ul>
      </div>
      <p v-if="message" class="err" role="alert">{{ message }}</p>
    </div>

    <div class="panel-foot">
      <span class="status">{{ dirty ? '有還沒儲存的變更' : '沒有變更' }}</span>
      <button type="button" class="btn" :disabled="!dirty || saving" @click="emit('discard')">放棄</button>
      <button type="button" class="btn main" :disabled="!dirty || saving" @click="emit('save')">{{ saving ? '儲存中…' : '儲存' }}</button>
    </div>
  </aside>
</template>

<style scoped>
.panel { flex: 0 0 420px; display: flex; flex-direction: column; border-left: 1px solid var(--rule); background: var(--bg); min-height: 0; }
.panel-head { display: flex; align-items: center; gap: 8px; padding: 12px 20px; border-bottom: 1px solid var(--rule); }
.panel-head h2 { flex: 1; font: 21px var(--disp); }
.x { background: none; border: 0; width: 44px; height: 44px; font-size: 20px; color: var(--ink); }
.panel-body { flex: 1; overflow-y: auto; padding: 16px 20px 24px; }
.restored { margin-bottom: 16px; padding: 8px 12px; border-radius: 4px; background: var(--bsoft); font-size: 14px; }
.restored .link { margin-left: 8px; padding: 0; }
.tabs { display: flex; gap: 24px; margin-bottom: 16px; border-bottom: 1px solid var(--rule); }
.tabs button { background: none; border: 0; border-bottom: 2px solid transparent; min-height: 44px; padding: 0; color: var(--mute); }
.tabs .on { color: var(--navy); border-color: var(--navy); font-weight: 600; }
.field-label { display: block; margin-bottom: 4px; font-size: 15px; font-weight: 600; }
.field-label i { margin-left: 8px; font-style: normal; font-weight: 400; color: var(--mute); font-size: 14px; }
textarea { width: 100%; min-height: 44px; padding: 8px 11px; border: 1px solid light-dark(#a9b6c4, #4a5b6e); border-radius: 4px; background: var(--bg); resize: vertical; line-height: 1.55; }
.hint { margin-top: 4px; font-size: 14px; color: var(--mute); }
.err { margin-top: 16px; color: var(--bad); font-size: 14px; }
.err ul { padding-left: 1.2em; list-style: disc; }
.panel-foot { display: flex; align-items: center; gap: 10px; padding: 12px 20px; border-top: 1px solid var(--rule); }
.status { flex: 1; font-size: 14px; color: var(--mute); }

/* 1100px 以下表單蓋住畫面 */
@media (max-width: 1100px) {
  .panel { position: fixed; inset: 0; z-index: 20; border-left: 0; }
}
</style>
