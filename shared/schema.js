// 每個雲端試算表分頁要輸出哪些欄位、是什麼型別
// shared/ 由同步腳本（Node）、前台與後台（瀏覽器）共用，所以不可 import Node 專用模組，也不可 import JSON
// 只有這裡列出的欄位會寫進 JSON；試算表多出來的欄（備註、edit_url、誤放的個資）一律不輸出
//
// 型別：
//   text   文字（空白 → ''）
//   number 數字（空白 → null）
//   bool   核取方塊（→ true／false）
//   date   日期（→ 'YYYY-MM-DD'）
//
// from：在哪一份試算表（對應 scripts/sync/config.js 的 SHEETS）
// hasId：這個分頁每一列都要有不重複的 id
// keep：哪些列要公開（沒寫就是全部）

export const TABS = {
  settings: {
    from: 'student',
    fields: { key: 'text', value_zh: 'text', value_en: 'text' },
  },
  professor: {
    from: 'student',
    fields: { section: 'text', key: 'text', order: 'number', period: 'text', text_zh: 'text', text_en: 'text' },
  },
  research: {
    from: 'student',
    hasId: true,
    fields: {
      id: 'text', order: 'number', title_zh: 'text', title_en: 'text', desc_zh: 'text', desc_en: 'text', icon: 'text',
    },
  },
  members: {
    from: 'student',
    hasId: true,
    keep: (row) => row.show, // 沒勾 show 的人，連姓名都不進 JSON
    fields: {
      id: 'text', name_zh: 'text', name_en: 'text', status: 'text', degree: 'text',
      entry_year: 'number', class_of: 'number', photo: 'text',
      thesis_title_zh: 'text', thesis_title_en: 'text',
      thesis_url: 'text', // 論文網址，可以放多個，以換行分隔
      show: 'bool',
    },
  },
  projects: {
    from: 'student',
    hasId: true,
    fields: {
      id: 'text', status: 'text', title_zh: 'text', title_en: 'text', start: 'text', end: 'text',
      pi_zh: 'text', pi_en: 'text', funder_zh: 'text', funder_en: 'text', project_no: 'text', area: 'text',
      summary_zh: 'text', summary_en: 'text', description_zh: 'text', description_en: 'text',
      outcomes_zh: 'text', outcomes_en: 'text', member_ids: 'text',
      collab_fields: 'text', // 合作主題：collab_fields 分頁的 id，半形逗號分隔（研究成果頁的篩選與標籤）
    },
  },
  // 合作主題：研究成果頁左欄「跨領域合作」的篩選選項
  // group 填大學學群（中文），研究成果頁左欄「依學群查看全部」的浮動框靠它分欄；空白歸到「其他」
  collab_fields: {
    from: 'student',
    hasId: true,
    fields: { id: 'text', name_zh: 'text', name_en: 'text', group: 'text', order: 'number' },
  },
  news: {
    from: 'student',
    hasId: true,
    fields: {
      id: 'text', date: 'date', category: 'text', title_zh: 'text', title_en: 'text',
      summary_zh: 'text', summary_en: 'text', link: 'text',
      award_to: 'text', // 獲獎者身分：professor／phd／ms／undergrad（category 為 Award 時填）
      honor: 'bool',    // 重要獎項：首頁「成就與榮譽」的精選獎項清單只列勾選的（最多 5 則）
      related_id: 'text', // 得獎的專題（undergrad_projects 的 id）或學位論文（members 的 id）；空白代表沒有連結
    },
  },
  undergrad_projects: {
    from: 'student',
    hasId: true,
    keep: (row) => row.show, // 沒勾 show 的專題不公開
    fields: {
      id: 'text', year: 'number', title_zh: 'text', title_en: 'text', desc_zh: 'text', desc_en: 'text',
      members: 'text', // 成員 id 或姓名，兩種可以混用；半形逗號、全形逗號、頓號都可以分隔
      order: 'number', show: 'bool',
      video_url: 'text', // YouTube 影片連結
    },
  },
  publications: {
    from: 'professor',
    hasId: true,
    fields: {
      id: 'text', year: 'number', type: 'text', title: 'text', authors: 'text', venue: 'text', details: 'text',
      doi: 'text', url: 'text', author_role: 'text', index: 'text', area: 'text', tags: 'text',
      with_students: 'bool', // 有研究生共同作者：首頁「指導研究生期刊論文」的數字靠它計算
      collab_fields: 'text', // 合作主題：同 projects 的 collab_fields
      featured: 'bool',      // 代表著作：研究著作分頁最上方的「代表著作」只列勾選的（舊 JSON 沒有這欄時前端當成 false）
    },
  },

  columns: {
    from: 'professor',
    hasId: true,
    keep: (row) => row.publish, // 草稿不進 JSON
    fields: {
      id: 'text', date: 'date', series_zh: 'text', series_en: 'text',
      title_zh: 'text', title_en: 'text', summary_zh: 'text', summary_en: 'text',
      doc_zh: 'text', doc_en: 'text', // 文件連結：只拿來讀內文，不會輸出
      author_ids: 'text', tags: 'text', original_url: 'text', publish: 'bool',
      tags_en: 'text', // 標籤的英文，和 tags 依位置配對（AI,健康 ↔ AI,Health）；空白時英文頁顯示中文
    },
  },
}