// 小幫手比對規則用的詞表（規則在 shared/ask.js）
// 要讓小幫手聽懂新的說法，大多只要改這個檔案：把詞加進對的那一組。改完跑 npm test，
// questions.json 的 320 題都要通過；不可為了通過而改題目的預期結果
//
// 每一組的詞當成同一個意思；一個詞只放在一組。key 只給程式用，不會顯示
// 中英文、單複數都要自己列出來（程式不會猜）。長的詞會先比對，所以「碩士論文」會先於「碩士」「論文」

// 一般的詞：身分、想做的事、聯絡方式…
export const CONCEPTS = {
  master: ['碩士班', '碩士生', '碩士', '碩班', '研究所', '研究生', '推甄', '甄試', '考研', '碩一', "master's", 'masters', 'master', 'graduate', 'grad school', 'grad', 'admissions', 'admission'],
  phd: ['博士班', '博士生', '博士', '博班', 'ph.d.', 'ph.d', 'phds', 'phd', 'doctoral', 'doctorate'],
  undergrad: ['大學部專題', '專題研究', '專題生', '專題', '大學部', '大學生', '大三', '大二', '大四', '大一', 'undergraduates', 'undergraduate', 'undergrads', 'undergrad', 'capstone', 'senior project', 'bachelor'],
  // 在職專班
  parttime: ['碩士在職專班', '在職專班', '在職碩士', '在職生', '碩專班', '在職', '上班族', 'part-time master', 'executive master', 'working professionals', 'working professional', 'in-service', 'emba'],
  exchange: ['交換學生', '交換生', '外籍生', '國際學生', '外國學生', '外籍', 'international students', 'international student', 'international', 'exchange student', 'exchange', 'foreign'],
  join: ['加入', '報名', '申請', '招生', '招募', '收學生', '想進', '進入', '錄取', 'join', 'joining', 'apply', 'applying', 'application', 'recruiting', 'recruit', 'openings', 'opening', 'enroll'],
  contact: ['聯絡', '聯繫', '連絡', '信箱', '寄信', '電子郵件', '郵件', '電話', 'e-mail', 'email', 'mail', 'contact', 'reach', 'phone'],
  place: ['地址', '在哪裡', '在哪', '位置', '怎麼去', '怎麼走', '地圖', '地點', '幾樓', '哪一間', 'address', 'location', 'located', 'where', 'map', 'directions', 'get to the lab', 'get to your lab', 'get there', 'office location', 'office', 'building'],
  award: ['得過獎', '得獎', '獲獎', '獎項', '比賽', '競賽', '獎', 'awards', 'award', 'prizes', 'prize', 'competitions', 'competition', 'won'],
  collab: ['產學合作', '合作', '產學', '共同研究', 'collaborations', 'collaboration', 'collaborate', 'collaborating', 'partnership', 'partner', 'cooperate', 'work with your lab', 'work with you', 'work together'],
  course: ['開設課程', '課程', '開課', '上課', '修課', '哪些課', '什麼課', 'courses', 'course', 'classes', 'class', 'teaches', 'teach'],
  hours: ['office hours', 'office hour', '辦公時間', '會談時間', '約時間', '面談', '預約', '有空', 'appointments', 'appointment', 'book a meeting', 'schedule a meeting', 'meetings', 'meeting', 'meet'],
  code: ['寫程式', '程式設計', '程式', 'programming', 'coding', 'code'],
  duration: ['多久', '幾年', '多長', '時程', 'how long', 'duration'],
  howmany: ['多少人', '幾個人', '幾個', '幾組', '幾位', '名額', '人數', '多少', 'how many', 'quota'],
  when: ['什麼時候', '何時', '幾月', '截止', '時間', 'when', 'deadline'],
  salary: ['薪水', '獎學金', '補助', '費用', '助理費', '工讀', '學費', 'salary', 'stipend', 'scholarship', 'funding', 'tuition', 'paid'],
  download: ['下載', '全文', 'pdf', 'download', 'full text'],
  cv: ['履歷', '簡歷', 'cv', 'resume'],
  learn: ['學到', '學會', '收穫', 'learn'],
}

// 研究主題：讓中文問題也找得到英文論文（反過來也可以）
// 和上面分開，是因為「只打一個主題」時規則不同（見 shared/ask.js 的 ask）
export const TOPICS = {
  health: ['醫療資訊', '醫療', '醫院', '醫學', '健康', '照護', '病患', '病人', '牙科', '牙醫', '衛教', 'healthcare', 'health', 'medical', 'medicine', 'hospitals', 'hospital', 'dental', 'patients', 'patient', 'clinical'],
  ai: ['人工智慧', '生成式', '機器學習', '深度學習', 'artificial intelligence', 'generative ai', 'machine learning', 'deep learning', 'ai', 'genai'],
  voice: ['語音助理', '語音', 'voice assistants', 'voice assistant', 'voice', 'siri'],
  bot: ['聊天機器人', '對話式', '機器人', 'bots', 'bot', 'chatbots', 'chatbot', 'conversational'],
  trust: ['信任', 'trust', 'trustworthy'],
  shopping: ['電子商務', '電商', '網路購物', '線上購物', '購物', '購買', 'e-commerce', 'ecommerce', 'online shopping', 'shopping', 'purchases', 'purchase', 'impulsive'],
  vr: ['虛擬實境', '擴增實境', '元宇宙', 'virtual reality', 'augmented reality', 'vr', 'ar'],
  social: ['社群媒體', '社群', '社交媒體', '臉書', '粉絲專頁', 'social media', 'facebook'],
  wom: ['口碑', '評論', 'word of mouth', 'word-of-mouth', 'ewom', 'reviews'],
  fraud: ['詐欺', '詐騙', '盜刷', '信用卡', '金融', '銀行', 'fraud', 'credit card', 'finance', 'financial', 'fintech'],
  hci: ['人機互動', '使用者體驗', '介面', 'human-computer interaction', 'human-ai', 'hci', 'ux', 'interfaces', 'interface'],
  consumer: ['消費者行為', '消費者', '消費', 'consumer behavior', 'consumer behaviour', 'consumers', 'consumer'],
  recommend: ['推薦系統', '推薦', 'recommendation', 'recommender'],
  rumor: ['謠言', '假訊息', '假新聞', '不實訊息', 'rumors', 'rumor', 'misinformation', 'fake news'],
  explain: ['可解釋', 'explainable', 'xai'],
  cognitive: ['認知負荷', 'cognitive load'],
  bigdata: ['大數據', '巨量資料', 'big data'],
}

// 指定要找哪一種資料的詞：不當成重要的詞，只用來挑種類
export const KINDS = {
  publications: ['期刊論文', '研討會論文', '研究著作', '論文', '著作', '期刊', '文章', 'publications', 'publication', 'papers', 'paper', 'journal', 'articles', 'article'],
  projects: ['研究計畫', '計畫', 'projects', 'project', 'grants', 'grant'],
  theses: ['碩士論文', '博士論文', '學位論文', '碩論', '博論', '畢業論文', 'theses', 'thesis', 'dissertations', 'dissertation'],
  members: ['畢業生', '學長姐', '學長姊', '學長', '學姐', '學姊', '成員', '校友', '團隊', '學生', 'alumni', 'members', 'member', 'team', 'students', 'student'],
  news: ['最新消息', '消息', '公告', '新聞', 'news', 'announcements'],
  columns: ['教授專欄', '專欄', '部落格', 'column', 'blog', 'essays', 'perspectives'],
  professor: ['指導教授', '許文錦', '教授', '老師', 'professor', 'prof.', 'prof', 'wen-chin hsu', 'hsu', 'advisor', 'supervisor'],
  research: ['擅長', '專長', '研究領域', '研究主題', '研究方向', '研究', '領域', '主題', 'research areas', 'research interests', 'research', 'topics', 'topic', 'areas', 'area'],
}

// 幾乎每一句都會出現、沒有辨別力的中文詞：直接去掉
// 「得」：「得過」「看得到」的「過」「到」去掉後會剩下「得」，兩句就因為這一個字對上（問「老師得過什麼獎」會列出「論文可以下載嗎」）；
// 「得獎」比較長，會先被比對成獎項，不受影響
export const NOISE = ['人機共生與智慧服務研究室', '有沒有', '是不是', '可不可以', '能不能', '要不要', '會不會', '不好意思', '想知道', '想請問', '請問', '你們', '我們', '他們', '研究室', '實驗室', '關於', '相關', '有關', '方面', '哪裡', '哪一', '哪些', '哪個', '什麼', '怎麼樣', '怎麼', '如何', '為什麼', '可以', '需要', '一定', '應該', '目前', '現在', '最近', '曾經', '以前', '或是', '或者', '還是', '以及', '一些', '這個', '那個', '這裡', '網站', '想要', '想找', '想看', '想做', '想讀', '看看', '找到', '找', '看', '讀', '做', '要', '想', '有', '是', '的', '了', '嗎', '呢', '吧', '啊', '呀', '喔', '我', '你', '您', '他', '在', '會', '能', '收', '跟', '和', '與', '及', '到', '去', '嗨', '你好', '您好', '謝謝', '哈囉', '請', '給', '用', '被', '把', '對', '從', '或', '就', '都', '也', '很', '過', '得', '一下', '一']

// 英文的雜訊詞（同上）；縮寫拆開後剩下的 s、re、m 也在這裡
export const EN_NOISE = 'a an the is are was were be been do does did have has had i me my we our us you your he she they them it its this that these those of in on at to for from with by about as and or not no any some there here what which who whom whose how why can could would should will may might want wants need needs like get find see show tell know look looking please thanks hello hi lab laboratory website related work works working s re m'.split(' ').concat(["what's", "who's", "where's", "i'm"])

// ── 打招呼與閒聊（shared/askChat.js）───────────────────────
// 訪客「整句」就是這些話才算（不分大小寫，標點、空白、句尾的「呀」「啊」「喔」都不影響）；
// 後面還有別的內容（「嗨，請問有收博士生嗎」）就照一般問題回答。回答的文字在 src/locales 的 ask.chat
// key 只給程式用；同一句話只能放在一組
export const CHAT = {
  hello: ['哈囉', '哈摟', '嗨', '嗨嗨', '你好', '您好', '大家好', 'hi', 'hello', 'hey', 'hi there', 'hello there'],
  morning: ['早安', '早', '早上好', 'good morning', 'morning'],
  afternoon: ['午安', '下午好', 'good afternoon', 'afternoon'],
  night: ['晚安', 'good night', 'goodnight', 'night'],
  thanks: ['謝謝', '謝謝你', '謝謝您', '謝啦', '感謝', '多謝', '感恩', 'thanks', 'thank you', 'thank you so much', 'thx', 'ty'],
  bye: ['掰掰', '拜拜', '再見', '881', 'bye', 'bye bye', 'goodbye', 'see you', 'see ya'],
  who: ['你是誰', '你叫什麼名字', '你叫什麼', '你的名字是什麼', 'who are you', 'what is your name', "what's your name", 'whats your name'],
  cute: ['你好可愛', '好可愛', '可愛', '你很可愛', '你真可愛', 'you are cute', "you're cute", 'so cute', 'cute'],
  drink: ['你在喝什麼', '你喝什麼', '在喝什麼', 'what are you drinking', 'what do you drink'],
  weather: ['今天天氣如何', '天氣如何', '今天天氣怎麼樣', '天氣怎麼樣', '會下雨嗎', '今天會下雨嗎', '明天會下雨嗎', 'what is the weather', "what's the weather", 'how is the weather', 'will it rain', 'is it going to rain'],
  writing: ['你在寫什麼', '你在忙什麼', '你在做什麼', '在寫什麼', 'what are you writing', 'what are you doing', 'what are you working on'],
  pet: ['可以摸摸你嗎', '可以摸你嗎', '摸摸', '摸摸頭', 'can i pet you', 'may i pet you', 'pet'],
  food: ['你喜歡吃什麼', '你愛吃什麼', '你吃什麼', 'what do you like to eat', "what's your favorite food", 'what is your favorite food'],
  age: ['你幾歲', '你今年幾歲', '你多大', 'how old are you'],
  code: ['你會寫程式嗎', '你會寫code嗎', 'can you code', 'can you program', 'do you code'],
  joke: ['說個笑話', '講個笑話', '說笑話', '講笑話', 'tell me a joke', 'tell a joke', 'joke'],
  newyear: ['新年快樂', '新年好', 'happy new year'],
}

// 小幫手可以直接做的事（shared/askChat.js）：同樣是整句才算
export const COMMANDS = {
  help: ['你會做什麼', '你能做什麼', '你可以做什麼', '怎麼用', '要怎麼用', '這要怎麼用', '使用說明', 'what can you do', 'how do i use this', 'how does this work', 'help'],
  random: ['隨便給我看點什麼', '隨便給我看看', '給我看點什麼', '隨便看點什麼', 'show me something', 'show me anything', 'surprise me'],
  english: ['切換英文', '切換成英文', '換成英文', '英文版', 'switch to english', 'english', '英文'],
  chinese: ['切換中文', '切換成中文', '換成中文', '中文版', 'switch to chinese', 'chinese', '中文'],
  dark: ['深色模式', '暗色模式', '切換深色模式', '切換成深色模式', '關燈', 'dark mode', 'switch to dark mode'],
  light: ['淺色模式', '亮色模式', '切換淺色模式', '切換成淺色模式', '開燈', 'light mode', 'switch to light mode'],
}
