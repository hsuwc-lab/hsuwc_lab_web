// 「訪客導覽」的三個頁面：首頁最後一頁（HomeGuide.vue）與小幫手找不到答案時（AskResult.vue）共用
// 放在同一份，改一個地方兩邊就一起變
//
// label：標題的介面文字代號；more：說明下方的小字連結（告訴訪客會去到哪一頁）
// text：說明那一句的 settings key（空白時不顯示）；to：要去的頁面
export const VISITOR_GUIDE = [
  { label: 'home.guide.collaboration', more: 'research.title', text: 'guide_collab_text', to: { name: 'research' } },
  { label: 'home.guide.admissions', more: 'nav.people', text: 'guide_admissions_text', to: { name: 'people' } },   // 成員頁最上方（先看到現在的團隊）；Join us 那一格才連到 #join
  { label: 'home.guide.undergrad', more: 'undergrad.title', text: 'guide_undergrad_text', to: { name: 'undergrad' } },
]
