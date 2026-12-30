// 上次更新時讀不到的專欄文件（同步腳本寫進 meta.json 的 column_doc_errors：[{ id, lang }]）
// 舊的 meta.json 沒有這個欄位時當成沒有錯誤。全部專欄、表單的文件欄、等待上線頁靠它提醒
import meta from '../../src/data/meta.json'

export const columnDocErrors = Array.isArray(meta.column_doc_errors) ? meta.column_doc_errors : []
