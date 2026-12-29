// 用 DOI 查 Crossref（公開的 REST API，不需要金鑰）：瀏覽器直接查，不帶 Email 或任何個人資料
// 華藝（Airiti）登記的中文期刊不在 Crossref，查不到就請使用者自己填（docs/admin/spike-results.md B2）
import { fromCrossref } from './lib/doi.js'

const API = 'https://api.crossref.org/works/'
const TIMEOUT = 15000

// signal：使用者改了 DOI 或移除那一筆時取消；15 秒沒有回應當成連不上
// 回傳 { status: 'found', values } | { status: 'notFound' } | { status: 'network' }
export async function lookupDoi(doi, signal) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT)
  const stop = () => controller.abort()
  signal?.addEventListener('abort', stop)
  try {
    const response = await fetch(API + encodeURIComponent(doi), { signal: controller.signal })
    if (response.status === 404) return { status: 'notFound' }
    if (!response.ok) return { status: 'network' }
    const data = await response.json()
    return { status: 'found', values: fromCrossref(data.message) }
  } catch {
    return { status: 'network' }
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', stop)
  }
}
