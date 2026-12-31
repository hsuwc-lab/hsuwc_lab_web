<script setup>
import NavBar from '../components/NavBar.vue'
import SiteFooter from '../components/SiteFooter.vue'
// 右下角的 FAQ 水豚；放在這裡，換頁時不會重建，對話也就留著
import AskButton from '../components/ask/AskButton.vue'
</script>

<template>
  <div class="layout">
    <NavBar />
    <main class="layout-main">
      <RouterView />
    </main>
    <SiteFooter />
    <AskButton />
  </div>
</template>

<style scoped>
/* 內容很少時，Footer 也會貼在畫面底部 */
.layout { display: flex; flex-direction: column; min-height: 100vh; }
.layout-main { flex: 1; }
</style>