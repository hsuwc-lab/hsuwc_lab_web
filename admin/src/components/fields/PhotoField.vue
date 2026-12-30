<script setup>
// 換照片：拖進來或選檔案 → 依 ratio 的預覽框（教授 4:5、成員正方形並以圓形預覽），用縮放、左右、上下三個滑桿調整範圍 → 輸出 JPEG
// 讀檔用 <img>：瀏覽器會依照片的拍攝方向（EXIF）轉正，畫到 canvas 上也是轉正後的樣子
// 裁切的計算在 lib/photo.js；上傳與寫進試算表由 App.vue 做
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { cropRect, outputSize } from '../../lib/photo.js'

const props = defineProps({
  form: { type: Object, required: true },        // forms.js 的照片表單，或 records.js 的照片欄位（ratio、min、max、round）
  waiting: { type: Boolean, default: false },    // 試算表已經是新照片、網站還沒更新
  chosen: { type: Boolean, default: false },     // 外層還留著選好的照片；放棄或存好後變成 false，這裡回到選檔案的畫面
})
const emit = defineEmits(['photo'])   // { blob, url, low } 或 null（清掉選的照片）

const image = ref(null)       // 讀進來的原圖（HTMLImageElement）
const message = ref('')
const low = ref(false)
const zoom = ref(1)
const x = ref(50)
const y = ref(50)
const canvas = ref(null)
const dragging = ref(false)
let sourceUrl = ''
let outputUrl = ''

function readFile(file) {
  if (!file) return
  message.value = ''
  const url = URL.createObjectURL(file)
  const img = new Image()
  img.onload = () => {
    URL.revokeObjectURL(sourceUrl)
    sourceUrl = url
    image.value = img
    zoom.value = 1
    x.value = 50
    y.value = 50
    nextTick(render)   // 預覽框（canvas）要等畫面換好才有
  }
  // 部分電腦的瀏覽器讀不了 iPhone 的 HEIC
  img.onerror = () => {
    URL.revokeObjectURL(url)
    message.value = '這個格式讀不到，請改用 JPG 或 PNG'
  }
  img.src = url
}

const onPick = (event) => readFile(event.target.files?.[0])
function onDrop(event) {
  dragging.value = false
  // 儲存中表單鎖住（外層的 <fieldset disabled>）：選檔的按鈕已停用，拖進來的也不收
  if (event.currentTarget.closest('fieldset:disabled')) return
  readFile(event.dataTransfer?.files?.[0])
}

const rect = () => cropRect({
  width: image.value.naturalWidth, height: image.value.naturalHeight,
  ratio: props.form.ratio, zoom: zoom.value, x: x.value / 100, y: y.value / 100,
})

// 預覽框：立刻畫；輸出檔案：停下來 0.3 秒後才做（拉滑桿時不要一直壓縮）
let timer
function render() {
  if (!image.value || !canvas.value) return
  const r = rect()
  const ctx = canvas.value.getContext('2d')
  ctx.drawImage(image.value, r.sx, r.sy, r.sw, r.sh, 0, 0, canvas.value.width, canvas.value.height)
  clearTimeout(timer)
  timer = setTimeout(output, 300)
}

function output() {
  const r = rect()
  const size = outputSize({ sw: r.sw, sh: r.sh, min: props.form.min, max: props.form.max })
  low.value = size.low
  const out = document.createElement('canvas')
  out.width = size.width
  out.height = size.height
  const ctx = out.getContext('2d')
  ctx.fillStyle = '#fff'   // PNG 的透明部分變成白色（JPEG 沒有透明）
  ctx.fillRect(0, 0, size.width, size.height)
  ctx.drawImage(image.value, r.sx, r.sy, r.sw, r.sh, 0, 0, size.width, size.height)
  out.toBlob((blob) => {
    if (!blob) { message.value = '照片處理失敗，請換一張再試'; return }
    URL.revokeObjectURL(outputUrl)
    outputUrl = URL.createObjectURL(blob)
    emit('photo', { blob, url: outputUrl, low: size.low })
  }, 'image/jpeg', 0.9)
}

watch([zoom, x, y], render)
watch(() => props.chosen, (chosen, was) => { if (was && !chosen) image.value = null })

function clear() {
  image.value = null
  low.value = false
  emit('photo', null)
}

onBeforeUnmount(() => {
  clearTimeout(timer)
  URL.revokeObjectURL(sourceUrl)
  // outputUrl 不收回：中間畫面在存好之後還繼續顯示新照片
})
</script>

<template>
  <div class="photo">
    <p v-if="waiting && !image" class="waiting">已有新照片等待上線，明天凌晨 3 點更新後才會出現在網站上</p>

    <label
      v-if="!image"
      class="drop"
      :class="{ on: dragging }"
      @dragover.prevent="dragging = true"
      @dragleave="dragging = false"
      @drop.prevent="onDrop"
    >
      <span class="drop-main">把照片拖到這裡，或按這裡選檔案</span>
      <span class="drop-sub">{{ form.round ? `JPG 或 PNG，建議 ${form.min.width}×${form.min.height} 以上，會裁成正方形` : 'JPG 或 PNG，直式照片最好' }}</span>
      <input type="file" accept="image/jpeg,image/png,image/webp,image/heic" class="sr-only" @change="onPick" />
    </label>

    <template v-else>
      <canvas ref="canvas" class="frame" :class="{ round: form.round }" width="320" :height="Math.round(320 / form.ratio)" aria-label="裁切後的照片"></canvas>
      <div class="sliders">
        <label>縮放<input v-model.number="zoom" type="range" min="1" max="3" step="0.01" /></label>
        <label>左右<input v-model.number="x" type="range" min="0" max="100" step="0.5" /></label>
        <label>上下<input v-model.number="y" type="range" min="0" max="100" step="0.5" /></label>
      </div>
      <p v-if="low" class="warn">照片解析度偏低，網站上可能模糊</p>
      <button type="button" class="link" @click="clear">換一張</button>
    </template>

    <p v-if="message" class="field-err" role="alert">{{ message }}</p>
    <p class="hint">新照片會用新檔名上傳到雲端硬碟，舊照片不會刪除</p>
  </div>
</template>

<style scoped>
.waiting { margin-bottom: 14px; padding: 8px 12px; border-radius: 4px; background: var(--bsoft); font-size: 14px; }
.drop {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px;
  min-height: 200px; padding: 20px; border: 2px dashed light-dark(#a9b6c4, #4a5b6e); border-radius: 4px;
  text-align: center; cursor: pointer;
}
.drop.on, .drop:hover { border-color: var(--blue); background: var(--bsoft); }
.drop:focus-within { outline: 2px solid var(--blue); outline-offset: 2px; }
.drop-main { font-weight: 600; color: var(--navy); }
.drop-sub { font-size: 14px; color: var(--mute); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.frame { display: block; width: 240px; height: auto; margin: 0 auto 16px; border-radius: 4px; border: 1px solid var(--rule); background: var(--soft); }
.frame.round { border-radius: 50%; }
.sliders { display: grid; gap: 8px; }
.sliders label { display: grid; grid-template-columns: 3em 1fr; align-items: center; gap: 10px; font-size: 15px; }
.sliders input { width: 100%; accent-color: var(--blue); }
.warn { margin-top: 10px; font-size: 14px; color: var(--warnt); background: var(--warn); padding: 6px 10px; border-radius: 4px; }
.hint { margin-top: 12px; font-size: 14px; color: var(--mute); }
.field-err { margin-top: 8px; font-size: 14px; color: var(--bad); }
</style>
