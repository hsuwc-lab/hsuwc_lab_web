// 照片裁切：在瀏覽器裡算出要取原圖的哪一塊、輸出多大、檔名
// 純函式（tests/admin/photo.test.js）；真正畫到 canvas 上在 components/fields/PhotoField.vue

// ratio 是寬÷高（教授照片 4:5 = 0.8）；zoom 1 = 放得進原圖的最大範圍，越大取的範圍越小
// x、y 是 0～1 的位置（0.5 是置中）；任何值都不會取到原圖外面
export function cropRect({ width, height, ratio, zoom, x, y }) {
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
  const z = Math.max(1, Number(zoom) || 1)
  let sw = width / height > ratio ? height * ratio : width
  let sh = sw / ratio
  sw /= z
  sh /= z
  return { sx: (width - sw) * clamp(x, 0, 1), sy: (height - sh) * clamp(y, 0, 1), sw, sh }
}

// 輸出大小：超過 max 時等比縮小，不放大；比 min 小時 low = true（提醒網站上可能模糊，但不擋）
export function outputSize({ sw, sh, min, max }) {
  const scale = Math.min(1, max.width / sw, max.height / sh)
  return { width: Math.round(sw * scale), height: Math.round(sh * scale), low: sw < min.width || sh < min.height }
}

// 新照片的檔名：同步只下載新檔名的照片，所以每次都要不同（含日期與時間）
export function photoName(prefix, date) {
  const pad = (n) => String(n).padStart(2, '0')
  const day = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`
  const time = `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  return `${prefix}-${day}-${time}.jpg`
}
