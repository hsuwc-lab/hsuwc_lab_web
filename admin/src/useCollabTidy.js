// 整理跨領域合作的存檔流程：改名稱（只改 collab_fields 那一列）與合併（跨兩份試算表）
// 規則在 lib/collabTidy.js；測試 tests/admin/collabTidyFlow.test.js（用假的試算表）
// deps：測試時換成假的試算表；平常不用傳
import { reactive } from 'vue'
import { saveOps, loadAll, store } from './store.js'
import { mergeSteps, nameTaken } from './lib/collabTidy.js'
import { makeId } from './lib/ids.js'

const TAB_NAMES = { projects: '計畫', publications: '著作' }
const RETRIES = 3   // 合併途中別人又把舊領域加到著作，刪除被擋下時，回到第一步重做的次數

export function useCollabTidy({ notify, deps = {} }) {
  const io = { saveOps, store, reload: () => loadAll({ quiet: true }), ...deps }
  // saving：儲存途中鎖住整頁；message：失敗時的說明；conflict：改名稱時別人同時改過同一格
  const state = reactive({ saving: false, message: '', conflict: null })
  let running = null   // 重複按儲存拿到同一次的結果、只寫一次

  const once = (job) => {
    if (running) return running
    state.saving = true
    state.message = ''
    running = job().finally(() => { state.saving = false; running = null })
    return running
  }

  // 改名稱、英文名稱、學群：只寫改過的格子；別人同時改過同一格就回報衝突（force 時用我的）
  function rename({ opened, values, force = false }) {
    return once(async () => {
      state.conflict = null
      if (!String(values.name_zh ?? '').trim()) return fail('請填中文名稱')
      if (!String(values.name_en ?? '').trim()) return fail('請填英文名稱')   // 英文必填（維護者決定）
      const taken = nameTaken(values.name_zh, opened.id, io.store.records) ?? nameTaken(values.name_en, opened.id, io.store.records)
      if (taken) return { status: 'taken', field: taken }
      const changed = Object.fromEntries(['name_zh', 'name_en', 'group']
        .filter((key) => String(values[key] ?? '').trim() !== String(opened[key] ?? '').trim())
        .map((key) => [key, String(values[key] ?? '').trim()]))
      if (!Object.keys(changed).length) return { status: 'saved' }
      const result = await io.saveOps({ ops: [{ type: 'update', tab: 'collab_fields', id: opened.id, opened, values: changed, label: opened.name_zh }], force })
      if (result.status === 'conflict') { state.conflict = result; return { status: 'conflict' } }
      if (result.status !== 'saved') return fail(result.message ?? result.errors?.join('、') ?? '沒有存好，請再試一次')
      notify.toast?.({ text: '已存好' })
      return { status: 'saved' }
    })
  }

  // 合併：fromIds 換成 toId，再刪掉 fromIds；expected 是確認視窗上顯示的篇數
  // 著作（教授試算表）和計畫、領域（學生試算表）不能一次寫入：先改著作，再把計畫和刪除舊領域合成一次寫入
  // 中途失敗時舊領域還在、每一篇都還對得到領域；再按一次從試算表現在的內容接著做
  function merge({ fromIds, toId, expected }) {
    return once(async () => {
      for (let attempt = 0; attempt < RETRIES; attempt++) {
        await io.reload()
        const records = io.store.records
        // 上次已經刪掉的舊領域（寫進去了但回應遺失）不用再合併
        const remaining = fromIds.filter((id) => (records.collab_fields ?? []).some((f) => f.id === id))
        if (!remaining.length) return done()
        const steps = mergeSteps({ fromIds: remaining, toId, records })
        if (steps.error) return fail(steps.error)
        // 只有第一次比對篇數：重做是因為別人剛好加了一篇，照樣要換掉，不再請使用者確認
        if (attempt === 0 && remaining.length === fromIds.length && steps.total !== expected) {
          return { status: 'changed', total: steps.total, projects: steps.projects, publications: steps.publicationsCount }
        }
        if (steps.publications.length) {
          const first = await io.saveOps({ ops: steps.publications })
          if (first.status !== 'saved') return fail(first.status === 'conflict' ? '著作剛被別人改過，請再按一次「合併」' : '沒有存好，請再按一次「合併」')
          await io.reload()
        }
        // 第一步寫完後重新讀：別人剛好把舊領域加到另一篇計畫，也一起換掉
        const second = mergeSteps({ fromIds: remaining, toId, records: io.store.records })
        if (second.error) return fail(second.error)
        const result = await io.saveOps({ ops: second.student })
        if (result.status === 'saved') return done()
        // 刪除被擋下：別人剛好把舊領域加到另一篇著作，回到第一步再做一次
        if (result.status === 'invalid' && result.refs?.length) continue
        return fail(steps.publications.length ? '著作已經換好，計畫還沒，請再按一次「合併」' : '沒有存好，請再按一次「合併」')
      }
      return fail('合併途中一直有人新增用到舊領域的著作，請稍後再按一次「合併」')
    })
  }

  // 新增領域：中文必填；id 由英文名稱產生（lib/ids.js，沒有英文時 field-流水號）；和已有的同名（中英文、不分大小寫）時回報那一個
  // 先重新讀，用最新的 id 與名稱判斷；上次寫進去但回應遺失時，試算表已經有一模一樣的那一列，當成已經存好，不會變成兩筆
  function add(values) {
    return once(async () => {
      const next = { name_zh: String(values.name_zh ?? '').trim(), name_en: String(values.name_en ?? '').trim(), group: String(values.group ?? '').trim() }
      if (!next.name_zh) return fail('請填中文名稱')
      if (!next.name_en) return fail('請填英文名稱')
      await io.reload()
      const fields = io.store.records.collab_fields ?? []
      if (fields.some((f) => ['name_zh', 'name_en', 'group'].every((key) => String(f[key] ?? '').trim() === next[key]))) return { status: 'saved' }
      const taken = nameTaken(next.name_zh, null, io.store.records) ?? nameTaken(next.name_en, null, io.store.records)
      if (taken) return { status: 'taken', field: taken }
      const id = makeId('collab_fields', next, fields.map((f) => f.id))
      const result = await io.saveOps({ ops: [{ type: 'insert', tab: 'collab_fields', id, values: { id, ...next }, label: next.name_zh }] })
      if (result.status !== 'saved') return fail(result.message ?? result.errors?.join('、') ?? '沒有存好，請再按一次')
      notify.toast?.({ text: '已新增' })
      return { status: 'saved', id }
    })
  }

  // 刪除沒有人用的領域；還有計畫或著作用到時（含別人剛加的），store 重新讀兩份試算表後擋下，列出是哪幾篇
  function remove(id) {
    return once(async () => {
      const opened = (io.store.records.collab_fields ?? []).find((f) => f.id === id)
      if (!opened) return { status: 'saved' }
      const result = await io.saveOps({ ops: [{ type: 'delete', tab: 'collab_fields', id, opened, label: opened.name_zh }] })
      if (result.status === 'saved') { notify.toast?.({ text: '已刪除' }); return { status: 'saved' } }
      if (result.refs?.length) return fail(`「${opened.name_zh || opened.name_en}」還列在${result.refs.map((ref) => `${TAB_NAMES[ref.tab]}「${ref.title}」`).join('、')}，不能刪除；要換成別的領域請用「合併」`)
      return fail(result.message ?? result.errors?.join('、') ?? '沒有刪除，請再試一次')
    })
  }

  function done() {
    notify.toast?.({ text: '已合併' })
    return { status: 'saved' }
  }
  function fail(message) {
    state.message = message
    return { status: 'failed', message }
  }

  return { state, rename, merge, remove, add }
}
