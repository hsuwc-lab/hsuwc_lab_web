// 後台連哪份試算表：只有正式網址連正式試算表，其他（本機、預覽、仿冒網域）一律連測試複本
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sheetsFor } from '../../admin/src/config.js'
import { SHEETS } from '../../scripts/sync/config.js'

test('只有正式網址連正式試算表', () => {
  assert.equal(sheetsFor('hsuwc-lab.github.io').student, SHEETS.student)
  assert.equal(sheetsFor('hsuwc-lab.github.io').professor, SHEETS.professor)
  assert.equal(sheetsFor('hsuwc-lab.github.io').isTest, false)
  for (const host of ['localhost', '127.0.0.1', '', 'hsuwc-lab.github.io.evil.tw']) {
    assert.equal(sheetsFor(host).isTest, true)
    assert.notEqual(sheetsFor(host).student, SHEETS.student)
    assert.notEqual(sheetsFor(host).professor, SHEETS.professor)
  }
})

test('照片資料夾：只有正式網址連正式資料夾，其他兩個都是測試資料夾', async () => {
  const { foldersFor } = await import('../../admin/src/config.js')
  const { FOLDERS } = await import('../../scripts/sync/config.js')
  assert.deepEqual(foldersFor('hsuwc-lab.github.io'), { ...FOLDERS, isTest: false })
  for (const host of ['localhost', '', 'hsuwc-lab.github.io.evil.tw']) {
    const folders = foldersFor(host)
    assert.equal(folders.isTest, true)
    assert.notEqual(folders.memberPhotos, FOLDERS.memberPhotos)
    assert.notEqual(folders.professorPhotos, FOLDERS.professorPhotos)
    assert.notEqual(folders.memberPhotos, FOLDERS.professorPhotos)
    assert.notEqual(folders.professorPhotos, FOLDERS.memberPhotos)
  }
})
