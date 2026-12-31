// 整理專欄的系列與標籤的存檔流程：改名稱與合併都是修改用到它的每一篇文章，全部在 columns，一次寫入（全部成功或都不寫）
// 規則在 lib/columnTidy.js；測試 tests/admin/columnTidy.test.js（用假的試算表）
// deps：測試時換成假的試算表；平常不用傳
import { reactive } from 'vue'
import { saveOps, loadAll, store } from './store.js'
import { RECORDS } from './records.js'
import { renameSeriesOps, renameTagOps, seriesUsage, tagUsage, swapTags, tagCells } from './lib/columnTidy.js'
import { tagPairs } from '../../shared/related.js'

export function useColumnTidy({ drafts, notify, deps = {} }) {
  const io = { saveOps, store, reload: () => loadAll({ quiet: true }), ...deps }
  const state = reactive({ saving: false, message: '' })
  let running = null   // 重複按儲存拿到同一次的結果、只寫一次

  // kind：'series' | 'tag'；from：要換掉的名稱；to：{ zh, en }；expected：確認時看到的篇數
  function save(kind, from, to, expected) {
    if (running) return running
    state.saving = true
    state.message = ''
    running = (async () => {
      // 寫入前重新讀，用最新的內容產生操作：途中別人新增的同系列文章也會改到
      await io.reload()
      const columns = io.store.records.columns ?? []
      const ops = kind === 'series' ? renameSeriesOps(columns, from, to) : renameTagOps(columns, from, to)
      // 沒有要改的：已經改好（上次寫進去了但回應遺失），不報錯
      if (!ops.length) return done(kind, from, to)
      const total = (kind === 'series' ? seriesUsage(columns) : tagUsage(columns)).filter((item) => from.includes(item.key)).reduce((rows, item) => [...new Set([...rows, ...item.rows])], []).length
      if (total !== expected) return { status: 'changed', total }
      const result = await io.saveOps({ ops })
      if (result.status === 'saved') return done(kind, from, to)
      state.message = result.status === 'conflict' ? '有文章剛被別人改過，請再按一次' : (result.message ?? result.errors?.join('、') ?? '沒有存好，請再按一次')
      return { status: 'failed', message: state.message }
    })().finally(() => { state.saving = false; running = null })
    return running
  }

  // 存好後，這台電腦的專欄草稿用到舊名稱的一起換（草稿裡的其他內容不動；打開時的內容也換，再存時才不會被當成別人改過）
  function done(kind, from, to) {
    for (const key of drafts.keys().filter((k) => k.startsWith('columns:'))) {
      const draft = drafts.get(key)
      if (!draft || !usesIn(kind, draft.values, from)) continue
      drafts.set(key, { ...draft, opened: draft.opened && swapRecord(kind, draft.opened, from, to), values: swapForm(kind, draft.values, from, to) })
    }
    notify.toast?.({ text: '已存好' })
    notify.unsaved?.()
    return { status: 'saved' }
  }

  // 這台電腦用到這些名稱的專欄草稿（改名稱、合併前列出來）
  function draftsUsing(kind, from) {
    const label = RECORDS.columns.label
    return drafts.keys().filter((k) => k.startsWith('columns:')).flatMap((key) => {
      const draft = drafts.get(key)
      if (!draft || !usesIn(kind, draft.values, from)) return []
      return [key.endsWith(':') ? `新增${label}` : `${label}「${RECORDS.columns.titleOf({ ...draft.opened, ...draft.values })}」`]
    })
  }

  const renameSeries = ({ fromKeys, to, expected }) => save('series', fromKeys, to, expected)
  const renameTag = ({ fromTags, to, expected }) => save('tag', fromTags, to, expected)
  return { state, renameSeries, renameTag, draftsUsing }
}

// 表單的值：系列是 series_zh／series_en 兩格；標籤是 { list: [{ zh, en }], pending }
const seriesOf = (values) => String(values.series_zh ?? '').trim() || String(values.series_en ?? '').trim()
function usesIn(kind, values, from) {
  if (!values) return false
  return kind === 'series' ? from.includes(seriesOf(values)) : (values.tags?.list ?? []).some((t) => from.includes(t.zh))
}
function swapForm(kind, values, from, to) {
  if (kind === 'series') return from.includes(seriesOf(values)) ? { ...values, series_zh: to.zh, series_en: to.en } : values
  return { ...values, tags: { ...values.tags, list: swapTags(values.tags?.list ?? [], from, to) } }
}
function swapRecord(kind, record, from, to) {
  if (kind === 'series') return from.includes(seriesOf(record)) ? { ...record, series_zh: to.zh, series_en: to.en } : record
  const pairs = tagPairs(record.tags, record.tags_en)
  return pairs.some((p) => from.includes(p.zh)) ? { ...record, ...tagCells(swapTags(pairs, from, to)) } : record
}
