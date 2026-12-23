// 首頁 Hero 收合效果的共用設定：HomeView（JS 備援）、router（捲到 #profile）、homeSnap.js（依方向對齊）都要用，寫在同一處

// 啟用條件（收合動畫、依方向對齊、往下箭頭共用），必須和 HomeHero、HomeProfile、HomeView、ScrollHint 的 <style> media query 一致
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

// 收合完成的捲動位置：完整介紹（#profile）頂端對齊導覽列下緣，蓋住整個 Hero、佔滿一個畫面
// （收合動畫只用前面的收合距離；動畫結束後完整介紹繼續上升，把姓名也蓋過去）
// router（捲到 #profile）、homeSnap.js（停靠點與往下箭頭）共用
export function collapsedTop() {
  const profile = document.getElementById('profile')
  if (!profile) return 0
  return profile.getBoundingClientRect().top + window.scrollY - navHeight()
}
