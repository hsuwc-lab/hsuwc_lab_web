// 整理專欄的系列與標籤的存檔流程：改名稱與合併都是修改用到它的每一篇文章，全部在 columns，一次寫入（全部成功或都不寫）
// 規則在 lib/columnTidy.js；測試 tests/admin/columnTidy.test.js（用假的試算表）
// deps：測試時換成假的試算表；平常不用傳
import { reactive } from 'vue'
import { saveOps, loadAll, store } from './store.js'
import { RECORDS, recordKey } from './records.js'
import { renameSeriesOps, renameTagOps, seriesUsage, tagUsage, swapTags, tagCells, addSeriesOps, addTagOps, tidyNameError, removeSeriesOps, removeTagOps } from './lib/columnTidy.js'
import { tagPairs } from '../../shared/related.js'

export function useColumnTidy({ drafts, notify, deps = {} }) {
  const io = { saveOps, store, reload: () => loadAll({ quiet: true }), ...deps }
  const state = reactive({ saving: false, message: '' })
  let running = null   // 重複按儲存拿到同一次的結果、只寫一次

  // kind：'series' | 'tag'；from：要換掉的名稱；to：{ zh, en }（null 是刪除）；expected：確認時看到的篇數
  // ids：只改這幾篇（把文章從系列或標籤移除），這時不比篇數
  function save(kind, from, to, expected, ids) {
    if (running) return running
    state.saving = true
    state.message = ''
    running = (async () => {
      if (to && !String(to.en ?? '').trim()) { state.message = '請填英文名稱'; return { status: 'failed', message: state.message } }
      // 寫入前重新讀，用最新的內容產生操作：途中別人新增的同系列文章也會改到
      await io.reload()
      const columns = io.store.records.columns ?? []
      const ops = to
        ? (kind === 'series' ? renameSeriesOps(columns, from, to) : renameTagOps(columns, from, to))
        : (kind === 'series' ? removeSeriesOps(columns, from, ids) : removeTagOps(columns, from, ids))
      // 沒有要改的：已經改好（上次寫進去了但回應遺失），不報錯
      if (!ops.length) return done(kind, from, to, ids)
      const total = (kind === 'series' ? seriesUsage(columns) : tagUsage(columns)).filter((item) => from.includes(item.key)).reduce((rows, item) => [...new Set([...rows, ...item.rows])], []).length
      if (!ids && total !== expected) return { status: 'changed', total }
      const result = await io.saveOps({ ops })
      if (result.status === 'saved') return done(kind, from, to, ids)
      state.message = result.status === 'conflict' ? '有文章剛被別人改過，請再按一次' : (result.message ?? result.errors?.join('、') ?? '沒有存好，請再按一次')
      return { status: 'failed', message: state.message }
    })().finally(() => { state.saving = false; running = null })
    return running
  }

  // 存好後，這台電腦的專欄草稿用到舊名稱的一起換（草稿裡的其他內容不動；打開時的內容也換，再存時才不會被當成別人改過）
  function done(kind, from, to, ids) {
    for (const key of drafts.keys().filter((k) => k.startsWith('columns:') && (!ids || ids.includes(k.slice('columns:'.length))))) {
      const draft = drafts.get(key)
      if (!draft || !usesIn(kind, draft.values, from)) continue
      drafts.set(key, { ...draft, opened: draft.opened && swapRecord(kind, draft.opened, from, to), values: swapForm(kind, draft.values, from, to) })
    }
    notify.toast?.({ text: to ? '已存好' : ids ? '已移除' : '已刪除' })
    notify.unsaved?.()
    return { status: 'saved' }
  }

  // 這台電腦用到這些名稱的專欄草稿（改名稱、合併前列出來）
  function draftsUsing(kind, from) {
    const label = RECORDS.columns.label
    return drafts.keys().filter((k) => k.startsWith('columns:')).flatMap((key) => {
      const draft = drafts.get(key)
      if (!draft || !usesIn(kind, draft.values, from)) return []
      return [key === recordKey('columns', null) ? `新增${label}` : `${label}「${RECORDS.columns.titleOf({ ...draft.opened, ...draft.values })}」`]
    })
  }

  // 新增系列、標籤：寫進勾到的那幾篇文章（全部在 columns，一次寫入）
  // 先重新讀；已經套用好（上次寫進去了但回應遺失）時沒有要改的，當成存好；名稱和已有的相同時回報 taken
  function add(kind, ids, to) {
    if (running) return running
    state.saving = true
    state.message = ''
    running = (async () => {
      const fail = (message) => { state.message = message; return { status: 'failed', message } }
      if (!ids.length) return fail('請至少勾一篇文章')
      await io.reload()
      const columns = io.store.records.columns ?? []
      const ops = kind === 'series' ? addSeriesOps(columns, ids, to) : addTagOps(columns, ids, to)
      if (!ops.length) { notify.toast?.({ text: '已新增' }); return { status: 'saved' } }
      const items = (kind === 'series' ? seriesUsage(columns) : tagUsage(columns)).map(({ key, zh, en }) => ({ key, zh, en }))
      const error = tidyNameError(kind, { key: null }, to, items)
      if (error?.mergeWith) return { status: 'taken', field: error.mergeWith }
      if (error) return fail(error.message)
      const result = await io.saveOps({ ops })
      if (result.status !== 'saved') return fail(result.status === 'conflict' ? '有文章剛被別人改過，請再按一次' : (result.message ?? result.errors?.join('、') ?? '沒有存好，請再按一次'))
      notify.toast?.({ text: '已新增' })
      return { status: 'saved' }
    })().finally(() => { state.saving = false; running = null })
    return running
  }

  const renameSeries = ({ fromKeys, to, expected }) => save('series', fromKeys, to, expected)
  const renameTag = ({ fromTags, to, expected }) => save('tag', fromTags, to, expected)
  // 刪除（從用到的每一篇拿掉）；給 ids 是把那幾篇文章從系列或標籤移除
  const removeSeries = ({ keys, ids, expected }) => save('series', keys, null, expected, ids)
  const removeTag = ({ tags, ids, expected }) => save('tag', tags, null, expected, ids)
  const addSeries = ({ ids, to }) => add('series', ids, to)
  const addTag = ({ ids, to }) => add('tag', ids, to)
  return { state, renameSeries, renameTag, removeSeries, removeTag, addSeries, addTag, draftsUsing }
}

// 表單的值：系列是 series_zh／series_en 兩格；標籤是 { list: [{ zh, en }], pending }
const seriesOf = (values) => String(values.series_zh ?? '').trim() || String(values.series_en ?? '').trim()
function usesIn(kind, values, from) {
  if (!values) return false
  return kind === 'series' ? from.includes(seriesOf(values)) : (values.tags?.list ?? []).some((t) => from.includes(t.zh))
}
function swapForm(kind, values, from, to) {
  if (kind === 'series') return from.includes(seriesOf(values)) ? { ...values, series_zh: to?.zh ?? '', series_en: to?.en ?? '' } : values
  return { ...values, tags: { ...values.tags, list: swapTags(values.tags?.list ?? [], from, to) } }
}
function swapRecord(kind, record, from, to) {
  if (kind === 'series') return from.includes(seriesOf(record)) ? { ...record, series_zh: to?.zh ?? '', series_en: to?.en ?? '' } : record
  const pairs = tagPairs(record.tags, record.tags_en)
  return pairs.some((p) => from.includes(p.zh)) ? { ...record, ...tagCells(swapTags(pairs, from, to)) } : record
}
