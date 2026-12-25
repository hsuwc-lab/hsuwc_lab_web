<script setup>
// 上方列：HWC Lab 後台、中文｜EN（切換中間畫面與表單的語言）、等待上線筆數、登出
defineProps({
  lang: { type: String, required: true },
  pendingCount: { type: Number, default: 0 },
})
const emit = defineEmits(['lang', 'logout'])
</script>

<template>
  <header class="top">
    <span class="brand">HWC Lab<small>後台</small></span>
    <span class="spacer"></span>
    <span class="lang" role="group" aria-label="畫面語言">
      <button type="button" :class="{ on: lang === 'zh' }" :aria-pressed="lang === 'zh'" @click="emit('lang', 'zh')">中文</button>
      <button type="button" :class="{ on: lang === 'en' }" :aria-pressed="lang === 'en'" @click="emit('lang', 'en')">EN</button>
    </span>
    <a class="pending" href="#/pending">{{ pendingCount ? `${pendingCount} 筆等待上線` : '等待上線' }}</a>
    <button type="button" class="top-btn" @click="emit('logout')">登出</button>
  </header>
</template>

<style scoped>
.top { display: flex; align-items: center; gap: 14px; min-height: 56px; padding: 0 20px; background: var(--chrome); color: #fff; flex: none; }
.brand { font: 20px var(--disp); white-space: nowrap; }
.brand small { font: 13px sans-serif; margin-left: 8px; padding: 2px 8px; border: 1px solid #ffffff66; border-radius: 4px; }
.spacer { flex: 1; }
.lang { white-space: nowrap; }
.lang button, .top-btn { background: none; border: 0; color: #fff; min-height: 44px; padding: 0 8px; white-space: nowrap; }
.lang button { opacity: 0.65; }
.lang .on { opacity: 1; text-decoration: underline; text-underline-offset: 5px; font-weight: 600; }
.pending { display: inline-flex; align-items: center; min-height: 36px; padding: 0 12px; border: 1px solid #ffffff66; border-radius: 4px; color: #fff; font-size: 14px; text-decoration: none; white-space: nowrap; }
.pending:hover { background: #ffffff14; }
@media (max-width: 480px) {
  .top { gap: 4px; padding: 0 12px; }
  .brand small { display: none; }
}
</style>
