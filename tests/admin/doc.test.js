// 專欄的 Google 文件（lib/doc.js）：網址取 id、檔名、建立前先找同一個 key 的文件：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { docIdOf, docUrl, docName, findOrCreateDoc } from '../../admin/src/lib/doc.js'
import { foldersFor } from '../../admin/src/config.js'
import { FOLDERS } from '../../scripts/sync/config.js'

const ID = '1AbC-dEf_123456789'

test('docIdOf：Google 文件的各種網址都取得到 id；表單、試算表、資料夾不接受', () => {
  for (const url of [
    `https://docs.google.com/document/d/${ID}/edit`,
    `https://docs.google.com/document/d/${ID}/edit?usp=sharing`,
    `https://docs.google.com/document/u/0/d/${ID}/edit`,
    ` https://docs.google.com/document/d/${ID} `,
  ]) assert.equal(docIdOf(url), ID, url)
  for (const url of [
    `https://docs.google.com/forms/d/${ID}/edit`,
    `https://docs.google.com/spreadsheets/d/${ID}/edit`,
    `https://drive.google.com/drive/folders/${ID}`,
    'https://example.com/document/d/abc',
    '', undefined,
  ]) assert.equal(docIdOf(url), '', String(url))
  assert.equal(docUrl(ID), `https://docs.google.com/document/d/${ID}/edit`)
})

test('docName：英文文件是標題加「（English）」', () => {
  assert.equal(docName({ title: ' 遇見卡皮巴拉 ', lang: 'zh' }), '遇見卡皮巴拉')
  assert.equal(docName({ title: '遇見卡皮巴拉', lang: 'en' }), '遇見卡皮巴拉（English）')
})

test('findOrCreateDoc：建立後回應遺失再按一次，找到同一個 key 的文件，不多建一份', async () => {
  const docs = []
  let lose = true
  const list = async (key) => docs.find((d) => d.key === key) ?? null
  const create = async ({ name, key }) => {
    const doc = { id: `doc${docs.length + 1}`, name, key }
    docs.push(doc)
    if (lose) { lose = false; throw new Error('回應遺失') }
    return doc
  }
  await assert.rejects(findOrCreateDoc({ name: '甲', key: 'k1', list, create }))
  const again = await findOrCreateDoc({ name: '甲', key: 'k1', list, create })
  assert.equal(again.id, 'doc1')
  assert.equal(docs.length, 1)
  assert.equal(again.url, docUrl('doc1'))
})

test('專欄資料夾：只有正式網址拿到正式的「專欄」資料夾，其他是「後台測試」資料夾', () => {
  assert.equal(foldersFor('hsuwc-lab.github.io').columnDocs, FOLDERS.columnDocs)
  assert.equal(FOLDERS.columnDocs, '1ApWXad_cqkpumvdtE2j1yZ52MI9vyqjo')
  for (const host of ['localhost', '', 'hsuwc-lab.github.io.evil.tw']) {
    assert.equal(foldersFor(host).columnDocs, '1-pxfZ-Rdk9db4zZRPslcG51BHGqK__7K')
  }
})
