// 首頁 Hero 收合效果的共用設定：HomeView（JS 備援）與 router（捲到 #profile）都要用，寫在同一處

// 啟用條件，必須和 HomeView、HomeHero、HomeProfile 的 <style> media query 一致
export const COLLAPSE_QUERY = '(min-width: 961px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)'

// 導覽列高度（tokens.css 的 --nav-height）
export function navHeight() {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-height')) || 0
}

// 收合距離：從 Hero 頂端碰到導覽列下緣開始，再捲動「畫面高度扣掉導覽列的 2/3」就收合完成
// 和 CSS 的 calc((100vh - var(--nav-height)) * 2 / 3) 相同
export function collapseDistance() {
  return ((window.innerHeight - navHeight()) * 2) / 3
}
