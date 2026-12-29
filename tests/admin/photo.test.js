// 教授照片的裁切範圍、輸出大小、檔名：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cropRect, outputSize, photoName } from '../../admin/src/lib/photo.js'

const inside = (r, width, height) => r.sx >= 0 && r.sy >= 0 && r.sx + r.sw <= width + 1e-9 && r.sy + r.sh <= height + 1e-9

test('zoom 1 時是置中的最大 4:5 範圍', () => {
  // 橫的照片：高度用滿
  assert.deepEqual(cropRect({ width: 4000, height: 3000, ratio: 0.8, zoom: 1, x: 0.5, y: 0.5 }), { sx: 800, sy: 0, sw: 2400, sh: 3000 })
  // 很直的照片：寬度用滿
  assert.deepEqual(cropRect({ width: 1000, height: 2000, ratio: 0.8, zoom: 1, x: 0.5, y: 0.5 }), { sx: 0, sy: 375, sw: 1000, sh: 1250 })
})

test('放大 2 倍：範圍一半大；x、y 是 0～1 的位置', () => {
  assert.deepEqual(cropRect({ width: 4000, height: 3000, ratio: 0.8, zoom: 2, x: 0, y: 1 }), { sx: 0, sy: 1500, sw: 1200, sh: 1500 })
})

test('任何 x、y、zoom 都不超出原圖', () => {
  for (const [width, height] of [[4000, 3000], [3000, 4000], [801, 1001], [100, 100]]) {
    for (const zoom of [0.5, 1, 1.7, 3, 10]) {
      for (const x of [-1, 0, 0.3, 1, 2]) {
        for (const y of [-1, 0, 0.6, 1, 2]) {
          const r = cropRect({ width, height, ratio: 0.8, zoom, x, y })
          assert.ok(inside(r, width, height), JSON.stringify({ width, height, zoom, x, y, r }))
          assert.ok(Math.abs(r.sw / r.sh - 0.8) < 1e-9)
        }
      }
    }
  }
})

test('輸出大小：不放大；超過上限時等比縮小；比建議小時標出來', () => {
  const max = { width: 1600, height: 2000 }
  const min = { width: 800, height: 1000 }
  assert.deepEqual(outputSize({ sw: 2400, sh: 3000, min, max }), { width: 1600, height: 2000, low: false })
  assert.deepEqual(outputSize({ sw: 1000, sh: 1250, min, max }), { width: 1000, height: 1250, low: false })
  assert.deepEqual(outputSize({ sw: 600, sh: 750, min, max }), { width: 600, height: 750, low: true })
})

test('檔名含時間，同步才會當成新照片下載', () => {
  assert.equal(photoName('professor', new Date(2026, 11, 25, 22, 5, 9)), 'professor-20261225-220509.jpg')
})

test('成員照片的檔名以成員 id 開頭', () => {
  assert.equal(photoName('m-2026-lu-yipei-ms', new Date(2026, 11, 29, 14, 5, 0)), 'm-2026-lu-yipei-ms-20261229-140500.jpg')
})
