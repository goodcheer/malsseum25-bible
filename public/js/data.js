/**
 * 말씀25 (Bible Unified App) Core Public-Domain Datasets
 * - Bible Korean: 성경전서 개역한글판 (1961, Public Domain)
 * - Bible English: King James Version (KJV, Public Domain)
 * - Classic Hymns: Traditional Public-Domain Hymns & Melodies
 * - Dictionary, Gospel Letters, New Believer's Guide, Worship Orders
 */

export const BIBLE_BOOKS = [
  // 구약 39권 (Old Testament)
  { id: 'gen', name: '창세기', abbr: '창', en: 'Genesis', testament: 'OT', chapters: 50, category: '모세오경', summary: '천지창조와 인류의 시작, 족장들의 언약 역사' },
  { id: 'exo', name: '출애굽기', abbr: '출', en: 'Exodus', testament: 'OT', chapters: 40, category: '모세오경', summary: '애굽 탈출과 시내산 언약, 십계명과 성막' },
  { id: 'lev', name: '레위기', abbr: '레', en: 'Leviticus', testament: 'OT', chapters: 27, category: '모세오경', summary: '거룩한 예배와 제사 규례, 성결의 삶' },
  { id: 'num', name: '민수기', abbr: '민', en: 'Numbers', testament: 'OT', chapters: 36, category: '모세오경', summary: '광야 40년 여정과 하나님의 신실하신 인도' },
  { id: 'deu', name: '신명기', abbr: '신', en: 'Deuteronomy', testament: 'OT', chapters: 34, category: '모세오경', summary: '가나안 입성 전 모세의 고별 설교와 언약 갱신' },
  { id: 'jos', name: '여호수아', abbr: '수', en: 'Joshua', testament: 'OT', chapters: 24, category: '역사서', summary: '가나안 정복과 땅 분배, 믿음의 결단' },
  { id: 'jdg', name: '사사기', abbr: '삿', en: 'Judges', testament: 'OT', chapters: 21, category: '역사서', summary: '사사 시대의 타락과 회개, 구원의 순환' },
  { id: 'rut', name: '룻기', abbr: '룻', en: 'Ruth', testament: 'OT', chapters: 4, category: '역사서', summary: '모압 여인 룻의 헌신과 기업 무를 자 보아스' },
  { id: '1sa', name: '사무엘상', abbr: '삼상', en: '1 Samuel', testament: 'OT', chapters: 31, category: '역사서', summary: '사무엘, 사울, 다윗으로 이어지는 왕정 시대 개막' },
  { id: '2sa', name: '사무엘하', abbr: '삼하', en: '2 Samuel', testament: 'OT', chapters: 24, category: '역사서', summary: '다윗 왕의 통치와 다윗 언약' },
  { id: '1ki', name: '열왕기상', abbr: '왕상', en: '1 Kings', testament: 'OT', chapters: 22, category: '역사서', summary: '솔로몬 성전 건축과 남북 왕국 분열, 엘리야' },
  { id: '2ki', name: '열왕기하', abbr: '왕하', en: '2 Kings', testament: 'OT', chapters: 25, category: '역사서', summary: '엘리사와 분열 왕국의 역사, 포로기' },
  { id: '1ch', name: '역대상', abbr: '대상', en: '1 Chronicles', testament: 'OT', chapters: 29, category: '역사서', summary: '아담부터 다윗까지의 구속사와 성전 예배 준비' },
  { id: '2ch', name: '역대하', abbr: '대하', en: '2 Chronicles', testament: 'OT', chapters: 36, category: '역사서', summary: '솔로몬 성전 봉헌과 유다 왕들의 신앙 개혁' },
  { id: 'ezr', name: '에스라', abbr: '스', en: 'Ezra', testament: 'OT', chapters: 10, category: '역사서', summary: '바벨론 포로 귀환과 성전 재건, 말씀 부흥' },
  { id: 'neh', name: '느헤미야', abbr: '느', en: 'Nehemiah', testament: 'OT', chapters: 13, category: '역사서', summary: '예루살렘 성벽 재건과 공동체 신앙 회복' },
  { id: 'est', name: '에스더', abbr: '에', en: 'Esther', testament: 'OT', chapters: 10, category: '역사서', summary: '보이지 않는 손길로 민족을 구하신 하나님의 섭리' },
  { id: 'job', name: '욥기', abbr: '욥', en: 'Job', testament: 'OT', chapters: 42, category: '시가서', summary: '고난 가운데서도 주권자 하나님을 경외하는 믿음' },
  { id: 'psa', name: '시편', abbr: '시', en: 'Psalms', testament: 'OT', chapters: 150, category: '시가서', summary: '이스라엘의 찬양과 탄원, 감사와 신뢰의 기도집' },
  { id: 'pro', name: '잠언', abbr: '잠', en: 'Proverbs', testament: 'OT', chapters: 31, category: '시가서', summary: '여호와를 경외하는 지혜와 일상 삶의 교훈' },
  { id: 'ecc', name: '전도서', abbr: '전', en: 'Ecclesiastes', testament: 'OT', chapters: 12, category: '시가서', summary: '해 아래 인생의 허무함과 창조주 경외의 참 의미' },
  { id: 'sng', name: '아가', abbr: '아', en: 'Song of Solomon', testament: 'OT', chapters: 8, category: '시가서', summary: '신랑과 신부의 순결하고 깊은 사랑의 노래' },
  { id: 'isa', name: '이사야', abbr: '사', en: 'Isaiah', testament: 'OT', chapters: 66, category: '대선지서', summary: '심판과 위로, 고난받는 종 메시야의 구원 예언' },
  { id: 'jer', name: '예레미야', abbr: '렘', en: 'Jeremiah', testament: 'OT', chapters: 52, category: '대선지서', summary: '눈물의 선지자가 전한 회개와 새 언약의 소망' },
  { id: 'lam', name: '예레미야애가', abbr: '애', en: 'Lamentations', testament: 'OT', chapters: 5, category: '대선지서', summary: '폐허 속에서도 아침마다 새로운 주의 인자하심' },
  { id: 'ezk', name: '에스겔', abbr: '겔', en: 'Ezekiel', testament: 'OT', chapters: 48, category: '대선지서', summary: '마른 뼈의 회복과 새 영, 새 성전의 환상' },
  { id: 'dan', name: '다니엘', abbr: '단', en: 'Daniel', testament: 'OT', chapters: 12, category: '대선지서', summary: '이방 제국 속에서 뜻을 정한 믿음과 영원한 하나님 나라' },
  { id: 'hos', name: '호세아', abbr: '호', en: 'Hosea', testament: 'OT', chapters: 14, category: '소선지서', summary: '끝까지 포기하지 않으시는 하나님의 변함없는 사랑' },
  { id: 'jol', name: '요엘', abbr: '욜', en: 'Joel', testament: 'OT', chapters: 3, category: '소선지서', summary: '여호와의 날과 만민에게 부어질 성령의 약속' },
  { id: 'amo', name: '아모스', abbr: '암', en: 'Amos', testament: 'OT', chapters: 9, category: '소선지서', summary: '공법을 물같이 정의를 하수같이 흐르게 하라' },
  { id: 'oba', name: '오바댜', abbr: '옵', en: 'Obadiah', testament: 'OT', chapters: 1, category: '소선지서', summary: '교만에 대한 심판과 시온산의 구원' },
  { id: 'jon', name: '요나', abbr: '욘', en: 'Jonah', testament: 'OT', chapters: 4, category: '소선지서', summary: '열방을 향한 하나님의 크신 긍휼과 선교' },
  { id: 'mic', name: '미가', abbr: '미', en: 'Micah', testament: 'OT', chapters: 7, category: '소선지서', summary: '정의와 인자를 사랑하며 겸손히 하나님과 동행' },
  { id: 'nah', name: '나훔', abbr: '나', en: 'Nahum', testament: 'OT', chapters: 3, category: '소선지서', summary: '니느웨 심판과 환난 날의 산성이 되신 주' },
  { id: 'hab', name: '하박국', abbr: '합', en: 'Habakkuk', testament: 'OT', chapters: 3, category: '소선지서', summary: '의인은 믿음으로 말미암아 살리라, 없는 중의 감사' },
  { id: 'zep', name: '스바냐', abbr: '습', en: 'Zephaniah', testament: 'OT', chapters: 3, category: '소선지서', summary: '너로 말미암아 기쁨을 이기지 못하시는 하나님' },
  { id: 'hag', name: '학개', abbr: '학', en: 'Haggai', testament: 'OT', chapters: 2, category: '소선지서', summary: '성전 재건의 우선순위와 나중 영광의 약속' },
  { id: 'zec', name: '스갸랴', abbr: '슥', en: 'Zechariah', testament: 'OT', chapters: 14, category: '소선지서', summary: '힘으로 되지 않고 오직 나의 신으로 되느니라' },
  { id: 'mal', name: '말라기', abbr: '말', en: 'Malachi', testament: 'OT', chapters: 4, category: '소선지서', summary: '참된 예배 회복과 의로운 해의 도래' },

  // 신약 27권 (New Testament)
  { id: 'mat', name: '마태복음', abbr: '마', en: 'Matthew', testament: 'NT', chapters: 28, category: '복음서', summary: '약속된 왕 메시야 예수 그리스도와 산상수훈, 천국 비유' },
  { id: 'mrk', name: '마가복음', abbr: '막', en: 'Mark', testament: 'NT', chapters: 16, category: '복음서', summary: '섬기러 오신 고난받는 종 예수 그리스도의 생동감 있는 복음' },
  { id: 'luk', name: '누가복음', abbr: '눅', en: 'Luke', testament: 'NT', chapters: 24, category: '복음서', summary: '잃어버린 자를 찾아 구원하시는 인자 예수 그리스도' },
  { id: 'jhn', name: '요한복음', abbr: '요', en: 'John', testament: 'NT', chapters: 21, category: '복음서', summary: '말씀이 육신이 되신 하나님의 아들, 영생과 사랑의 복음' },
  { id: 'act', name: '사도행전', abbr: '행', en: 'Acts', testament: 'NT', chapters: 28, category: '역사서', summary: '성령 강림과 땅 끝까지 퍼져가는 초대교회의 증언' },
  { id: 'rom', name: '로마서', abbr: '롬', en: 'Romans', testament: 'NT', chapters: 16, category: '바울서신', summary: '복음의 핵심: 이신칭의, 성령 안의 생명, 끊을 수 없는 사랑' },
  { id: '1co', name: '고린도전서', abbr: '고전', en: '1 Corinthians', testament: 'NT', chapters: 16, category: '바울서신', summary: '십자가의 지혜, 사랑장(13장)과 부활장(15장)' },
  { id: '2co', name: '고린도후서', abbr: '고후', en: '2 Corinthians', testament: 'NT', chapters: 13, category: '바울서신', summary: '약한 데서 온전하여지는 그리스도의 능력과 화목의 직분' },
  { id: 'gal', name: '갈라디아서', abbr: '갈', en: 'Galatians', testament: 'NT', chapters: 6, category: '바울서신', summary: '율법이 아닌 믿음으로 얻는 자유와 성령의 아홉 가지 열매' },
  { id: 'eph', name: '에베소서', abbr: '엡', en: 'Ephesians', testament: 'NT', chapters: 6, category: '바울서신', summary: '그리스도 안의 영적 복과 교회의 하나 됨, 하나님의 전신갑주' },
  { id: 'php', name: '빌립보서', abbr: '빌', en: 'Philippians', testament: 'NT', chapters: 4, category: '바울서신', summary: '옥중에서도 넘치는 기쁨, 평강, 내게 능력 주시는 자' },
  { id: 'col', name: '골로새서', abbr: '골', en: 'Colossians', testament: 'NT', chapters: 4, category: '바울서신', summary: '만물의 으뜸이시며 충만하신 그리스도' },
  { id: '1th', name: '데살로니가전서', abbr: '살전', en: '1 Thessalonians', testament: 'NT', chapters: 5, category: '바울서신', summary: '항상 기뻐하고 쉬지 말고 기도하며 재림의 소망으로 위로' },
  { id: '2th', name: '데살로니가후서', abbr: '살후', en: '2 Thessalonians', testament: 'NT', chapters: 3, category: '바울서신', summary: '인내와 믿음으로 흔들리지 않는 종말론적 소망' },
  { id: '1ti', name: '디모데전서', abbr: '딤전', en: '1 Timothy', testament: 'NT', chapters: 6, category: '바울서신', summary: '바른 교훈과 경건의 훈련, 교회의 질서' },
  { id: '2ti', name: '디모데후서', abbr: '딤후', en: '2 Timothy', testament: 'NT', chapters: 4, category: '바울서신', summary: '선한 싸움을 싸우고 믿음을 지킨 바울의 마지막 당부' },
  { id: 'tit', name: '디도서', abbr: '딛', en: 'Titus', testament: 'NT', chapters: 3, category: '바울서신', summary: '복음에 합당한 선한 행실과 교회의 지도력' },
  { id: 'phm', name: '빌레몬서', abbr: '몬', en: 'Philemon', testament: 'NT', chapters: 1, category: '바울서신', summary: '그리스도 안에서 형제로 용서하고 품는 사랑' },
  { id: 'heb', name: '히브리서', abbr: '히', en: 'Hebrews', testament: 'NT', chapters: 13, category: '일반서신', summary: '영원한 대제사장 예수 그리스도와 믿음의 선진들(11장)' },
  { id: 'jas', name: '야고보서', abbr: '약', en: 'James', testament: 'NT', chapters: 5, category: '일반서신', summary: '행함이 있는 살아있는 믿음과 지혜의 실천' },
  { id: '1pe', name: '베드로전서', abbr: '벧전', en: '1 Peter', testament: 'NT', chapters: 5, category: '일반서신', summary: '고난 중의 산 소망과 왕 같은 제사장의 정체성' },
  { id: '2pe', name: '베드로후서', abbr: '벧후', en: '2 Peter', testament: 'NT', chapters: 3, category: '일반서신', summary: '신성한 성품에 참여함과 주의 날을 사모하는 경건' },
  { id: '1jn', name: '요한일서', abbr: '요일', en: '1 John', testament: 'NT', chapters: 5, category: '일반서신', summary: '하나님은 사랑이시라, 빛 가운데 행하는 교제' },
  { id: '2jn', name: '요한이서', abbr: '요이', en: '2 John', testament: 'NT', chapters: 1, category: '일반서신', summary: '진리 안에서 서로 사랑하라' },
  { id: '3jn', name: '요한삼서', abbr: '요삼', en: '3 John', testament: 'NT', chapters: 1, category: '일반서신', summary: '영혼이 잘됨같이 범사에 잘되고 강건하기를' },
  { id: 'jud', name: '유다서', abbr: '유', en: 'Jude', testament: 'NT', chapters: 1, category: '일반서신', summary: '단번에 주신 믿음의 도를 위하여 힘써 싸우라' },
  { id: 'rev', name: '요한계시록', abbr: '계', en: 'Revelation', testament: 'NT', chapters: 22, category: '예언서', summary: '새 하늘과 새 땅, 모든 눈물을 씻기시는 어린 양의 승리' }
];

export const BIBLE_CHAPTERS = {
  'gen:1': {
    bookId: 'gen', chapter: 1, title: '천지 창조와 하나님의 보시기에 좋았더라',
    study: {
      summary: '하나님께서 말씀으로 빛과 하늘, 땅과 바다, 생명과 사람을 창조하신 우주 만물의 기원을 선포합니다.',
      commentary: '"태초에 하나님이 천지를 창조하시니라"는 성경 전체의 기초 선언입니다. 혼돈과 공허와 흑암 위에 하나님의 신이 운행하시며 질서와 생명을 불어넣으셨습니다. 인간은 하나님의 형상(Imago Dei)대로 지음 받아 존귀한 존재입니다.',
      meditation: '오늘 나의 삶에 혼돈이나 공허가 느껴질지라도, 창조주 하나님의 말씀이 임하면 새 질서와 생명이 시작됩니다.',
      qa: [
        { q: '하나님의 형상대로 지음 받았다는 의미는 무엇인가요?', a: '하나님과 인격적으로 교제하고, 사랑과 지혜와 의로움으로 피조 세계를 돌보는 대리 통치자의 존귀함을 뜻합니다.' }
      ]
    },
    verses: [
      { v: 1, ko: '태초에 하나님이 천지를 창조하시니라', en: 'In the beginning God created the heaven and the earth.' },
      { v: 2, ko: '땅이 혼돈하고 공허하며 흑암이 깊음 위에 있고 하나님의 신은 수면에 운행하시니라', en: 'And the earth was without form, and void; and darkness was upon the face of the deep. And the Spirit of God moved upon the face of the waters.' },
      { v: 3, ko: '하나님이 가라사대 빛이 있으라 하시매 빛이 있었고', en: 'And God said, Let there be light: and there was light.' },
      { v: 4, ko: '그 빛이 하나님의 보시기에 좋았더라 하나님이 빛과 어두움을 나누사', en: 'And God saw the light, that it was good: and God divided the light from the darkness.' },
      { v: 5, ko: '빛을 낮이라 칭하시고 어두움을 밤이라 칭하시니라 저녁이 되며 아침이 되니 이는 첫째 날이니라', en: 'And God called the light Day, and the darkness he called Night. And the evening and the morning were the first day.' },
      { v: 26, ko: '하나님이 가라사대 우리의 형상을 따라 우리의 모양대로 우리가 사람을 만들고 그로 바다의 고기와 공중의 새와 육축과 온 땅과 땅에 기는 모든 것을 다스리게 하자 하시고', en: 'And God said, Let us make man in our image, after our likeness: and let them have dominion over the fish of the sea, and over the fowl of the air, and over the cattle, and over all the earth.' },
      { v: 27, ko: '하나님이 자기 형상 곧 하나님의 형상대로 사람을 창조하시되 남자와 여자를 창조하시고', en: 'So God created man in his own image, in the image of God created he him; male and female created he them.' },
      { v: 31, ko: '하나님이 그 지으신 모든 것을 보시니 보시기에 심히 좋았더라 저녁이 되며 아침이 되니 이는 여섯째 날이니라', en: 'And God saw every thing that he had made, and, behold, it was very good. And the evening and the morning were the sixth day.' }
    ]
  },
  'psa:23': {
    bookId: 'psa', chapter: 23, title: '여호와는 나의 목자시니',
    study: {
      summary: '다윗이 목자 되신 여호와 하나님의 완벽한 인도하심과 보호, 사망의 음침한 골짜기에서의 동행, 그리고 영원한 집의 소망을 노래한 시입니다.',
      commentary: '1~4절은 선한 목자와 양의 관계로, 5~6절은 귀빈을 대접하는 주인과 손님의 잔치 이미지로 하나님의 풍성한 은혜를 묘사합니다. 특히 추도예배와 위로의 자리에서 가장 많이 봉독되는 소망의 시편입니다.',
      meditation: '부족함이 없다는 고백은 소유가 많아서가 아니라, 여호와께서 나의 목자가 되시기 때문입니다. 오늘도 의의 길로 인도하시는 주님을 신뢰합니다.',
      qa: [
        { q: '지팡이와 막대기는 각각 어떤 역할을 하나요?', a: '막대기(rod)는 맹수로부터 양을 지키는 보호의 도구이고, 지팡이(staff)는 길 잃은 양을 부드럽게 이끄는 인도의 도구입니다.' }
      ]
    },
    verses: [
      { v: 1, ko: '여호와는 나의 목자시니 내가 부족함이 없으리로다', en: 'The LORD is my shepherd; I shall not want.' },
      { v: 2, ko: '그가 나를 푸른 초장에 누이시며 쉴만한 물 가으로 인도하시는도다', en: 'He maketh me to lie down in green pastures: he leadeth me beside the still waters.' },
      { v: 3, ko: '내 영혼을 소생시키시고 자기 이름을 위하여 의의 길로 인도하시는도다', en: 'He restoreth my soul: he leadeth me in the paths of righteousness for his name\'s sake.' },
      { v: 4, ko: '내가 사망의 음침한 골짜기로 다닐찌라도 해를 두려워하지 않을 것은 주께서 나와 함께 하심이라 주의 지팡이와 막대기가 나를 안위하시나이다', en: 'Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me; thy rod and thy staff they comfort me.' },
      { v: 5, ko: '주께서 내 원수의 목전에서 내게 상을 베푸시고 기름으로 내 머리에 바르셨으니 내 잔이 넘치나이다', en: 'Thou preparest a table before me in the presence of mine enemies: thou anointest my head with oil; my cup runneth over.' },
      { v: 6, ko: '나의 평생에 선하심과 인자하심이 정녕 나를 따르리니 내가 여호와의 집에 영원히 거하리로다', en: 'Surely goodness and mercy shall follow me all the days of my life: and I will dwell in the house of the LORD for ever.' }
    ]
  },
  'psa:90': {
    bookId: 'psa', chapter: 90, title: '영원하신 하나님과 지혜로운 마음 (추도예배 본문)',
    study: {
      summary: '하나님의 사람 모세의 기도로, 유한한 인생을 돌아보며 영원하신 하나님께 지혜의 마음과 자비를 구하는 시편입니다.',
      commentary: '추도예배 및 송구영신예배에서 자주 읽히는 본문입니다. 인생의 날을 계수하는 지혜는 허무함에 빠지는 것이 아니라, 하나님 안에서 영원한 가치를 남기는 삶으로 이어집니다.',
      meditation: '우리에게 주어진 하루하루를 계수할 줄 아는 지혜로운 마음을 주시고, 우리 손의 행사를 견고케 하옵소서.',
      qa: [
        { q: '날을 계수함을 가르쳐 달라는 기도의 뜻은 무엇인가요?', a: '시간의 유한함을 깨달아 하나님을 경외하고 사랑하는 본질적인 일에 생명을 드리겠다는 지혜의 기도입니다.' }
      ]
    },
    verses: [
      { v: 1, ko: '주여 주는 대대에 우리의 거처가 되셨나이다', en: 'Lord, thou hast been our dwelling place in all generations.' },
      { v: 2, ko: '산이 생기기 전, 땅과 세계도 주께서 조성하시기 전 곧 영원부터 영원까지 주는 하나님이시니이다', en: 'Before the mountains were brought forth, or ever thou hadst formed the earth and the world, even from everlasting to everlasting, thou art God.' },
      { v: 10, ko: '우리의 년수가 칠십이요 강건하면 팔십이라도 그 년수의 자랑은 수고와 슬픔 뿐이요 신속히 가니 우리가 날아가나이다', en: 'The days of our years are threescore years and ten; and if by reason of strength they be fourscore years, yet is their strength labour and sorrow; for it is soon cut off, and we fly away.' },
      { v: 12, ko: '우리에게 우리 날 계수함을 가르치사 지혜의 마음을 얻게 하소서', en: 'So teach us to number our days, that we may apply our hearts unto wisdom.' },
      { v: 14, ko: '아침에 주의 인자로 우리를 만족케 하사 우리 평생에 즐겁고 기쁘게 하소서', en: 'O satisfy us early with thy mercy; that we may rejoice and be glad all our days.' },
      { v: 17, ko: '주 우리 하나님의 은총을 우리에게 임하게 하사 우리 손의 행사를 우리에게 견고케 하소서 우리 손의 행사를 견고케 하소서', en: 'And let the beauty of the LORD our God be upon us: and establish thou the work of our hands upon us.' }
    ]
  },
  'psa:121': {
    bookId: 'psa', chapter: 121, title: '천지를 지으신 여호와 나의 도움',
    study: {
      summary: '성전에 올라가는 노래로, 졸지도 주무시지도 아니하시고 우리의 출입을 지금부터 영원까지 지키시는 하나님을 찬양합니다.',
      commentary: '순례자들이 험준한 산길을 오르며 불렀던 신뢰의 시입니다. 낮의 해와 밤의 달, 모든 환난 가운데서 영혼을 지키시는 하나님은 오늘 우리의 가정과 일터도 동일하게 지키십니다.',
      meditation: '눈을 들어 천지를 지으신 여호와를 바라볼 때, 염려는 평안으로 바뀝니다.',
      qa: [
        { q: '산의 의미는 무엇인가요?', a: '눈앞의 거대한 장애물이나 우상 숭배의 산당을 넘어, 그 산을 지으신 창조주 하나님께만 참 도움이 있음을 고백하는 표현입니다.' }
      ]
    },
    verses: [
      { v: 1, ko: '내가 산을 향하여 눈을 들리라 나의 도움이 어디서 올꼬', en: 'I will lift up mine eyes unto the hills, from whence cometh my help.' },
      { v: 2, ko: '나의 도움이 천지를 지으신 여호와에게서로다', en: 'My help cometh from the LORD, which made heaven and earth.' },
      { v: 3, ko: '여호와께서 너로 실족지 않게 하시며 너를 지키시는 자가 졸지 아니하시리로다', en: 'He will not suffer thy foot to be moved: he that keepeth thee will not slumber.' },
      { v: 4, ko: '이스라엘을 지키시는 자는 졸지도 아니하고 주무시지도 아니하시리로다', en: 'Behold, he that keepeth Israel shall neither slumber nor sleep.' },
      { v: 5, ko: '여호와는 너를 지키시는 자라 여호와께서 네 우편에서 네 그늘이 되시나니', en: 'The LORD is thy keeper: the LORD is thy shade upon thy right hand.' },
      { v: 6, ko: '낮의 해가 너를 상치 아니하며 밤의 달도 너를 해치 아니하리로다', en: 'The sun shall not smite thee by day, nor the moon by night.' },
      { v: 7, ko: '여호와께서 너를 지켜 모든 환난을 면케 하시며 또 네 영혼을 지키시리로다', en: 'The LORD shall preserve thee from all evil: he shall preserve thy soul.' },
      { v: 8, ko: '여호와께서 너의 출입을 지금부터 영원까지 지키시리로다', en: 'The LORD shall preserve thy going out and thy coming in from this time forth, and even for evermore.' }
    ]
  },
  'pro:3': {
    bookId: 'pro', chapter: 3, title: '마음을 다하여 여호와를 의뢰하라',
    study: {
      summary: '자신의 명철을 의지하지 말고 범사에 여호와를 인정할 때, 하나님께서 친히 우리의 길을 지도하신다는 지혜의 약속입니다.',
      commentary: '잠언 3장 5~6절은 인생의 갈림길마다 방향을 잡아주는 나침반과 같은 말씀입니다. 인자와 진리를 마음에 새기고 하나님을 신뢰할 때 영육 간의 평강이 임합니다.',
      meditation: '내 계획보다 크신 하나님의 지혜를 신뢰하며 오늘의 발걸음을 주께 맡깁니다.',
      qa: [
        { q: '범사에 그를 인정한다는 것은 어떤 삶인가요?', a: '큰 결정뿐 아니라 작은 일상의 선택에서도 하나님의 뜻과 영광을 먼저 구하고 감사하는 태도입니다.' }
      ]
    },
    verses: [
      { v: 1, ko: '내 아들아 나의 법을 잊어버리지 말고 네 마음으로 나의 명령을 지키라', en: 'My son, forget not my law; but let thine heart keep my commandments:' },
      { v: 3, ko: '인자와 진리로 네게서 떠나지 않게 하고 그것을 네 목에 매며 네 마음판에 새기라', en: 'Let not mercy and truth forsake thee: bind them about thy neck; write them upon the table of thine heart:' },
      { v: 5, ko: '너는 마음을 다하여 여호와를 의뢰하고 네 명철을 의지하지 말라', en: 'Trust in the LORD with all thine heart; and lean not unto thine own understanding.' },
      { v: 6, ko: '너는 범사에 그를 인정하라 그리하면 네 길을 지도하시리라', en: 'In all thy ways acknowledge him, and he shall direct thy paths.' },
      { v: 9, ko: '네 재물과 네 소산물의 처음 익은 열매로 여호와를 공경하라', en: 'Honour the LORD with thy substance, and with the firstfruits of all thine increase:' }
    ]
  },
  'isa:40': {
    bookId: 'isa', chapter: 40, title: '여호와를 앙망하는 자는 새 힘을 얻으리니',
    study: {
      summary: '포로기의 백성에게 선포된 위로의 말씀으로, 피곤한 자에게 능력을 주시고 독수리 날개 치며 올라감 같은 새 힘을 약속하십니다.',
      commentary: '인간의 힘과 영광은 풀과 꽃처럼 시들지만, 하나님의 말씀은 영영히 섭니다. 지친 영혼이 회복되는 비결은 자기 노력이 아니라 여호와를 앙망(기다리며 바라봄)하는 것입니다.',
      meditation: '지치고 곤비한 순간, 내 힘의 한계를 인정하고 영원하신 하나님을 앙망할 때 독수리 같은 새 힘이 부어집니다.',
      qa: [
        { q: '앙망한다(Wait upon the LORD)는 뜻은 무엇인가요?', a: '단순히 수동적으로 기다리는 것이 아니라, 간절한 기대와 신뢰를 품고 하나님께 시선과 소망을 고정하는 것입니다.' }
      ]
    },
    verses: [
      { v: 1, ko: '너희 하나님이 가라사대 너희는 위로하라 내 백성을 위로하라', en: 'Comfort ye, comfort ye my people, saith your God.' },
      { v: 8, ko: '풀은 마르고 꽃은 시드나 우리 하나님의 말씀은 영영히 서리라 하라', en: 'The grass withereth, the flower fadeth: but the word of our God shall stand for ever.' },
      { v: 28, ko: '너는 알지 못하였느냐 듣지 못하였느냐 영원하신 하나님 여호와, 땅 끝까지 창조하신 자는 피곤치 아니하시며 곤비치 아니하시며 명철이 한이 없으시며', en: 'Hast thou not known? hast thou not heard, that the everlasting God, the LORD, the Creator of the ends of the earth, fainteth not, neither is weary?' },
      { v: 29, ko: '피곤한 자에게는 능력을 주시며 무능한 자에게는 힘을 더하시나니', en: 'He giveth power to the faint; and to them that have no might he increaseth strength.' },
      { v: 30, ko: '소년이라도 피곤하며 곤비하며 장정이라도 넘어지며 자빠지되', en: 'Even the youths shall faint and be weary, and the young men shall utterly fall:' },
      { v: 31, ko: '오직 여호와를 앙망하는 자는 새 힘을 얻으리니 독수리의 날개치며 올라감 같을 것이요 달음박질하여도 곤비치 아니하겠고 걸어가도 피곤치 아니하리로다', en: 'But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.' }
    ]
  },
  'isa:41': {
    bookId: 'isa', chapter: 41, title: '두려워 말라 내가 너와 함께 함이니라',
    study: {
      summary: '두려움과 놀람 속에 있는 성도에게 하나님께서 친히 오른손으로 붙들고 도와주시겠다고 거듭 약속하시는 위로의 본문입니다.',
      commentary: '이사야 41장 10절에는 "내가 너와 함께 함이니라", "나는 네 하나님이 됨이니라", "굳세게 하리라", "도와 주리라", "붙들리라" 다섯 가지 확실한 약속이 담겨 있습니다.',
      meditation: '내일 일을 알 수 없어 두려울 때, 나의 오른손을 붙들고 계신 의로운 하나님의 손을 기억합니다.',
      qa: [
        { q: '의로운 오른손은 무엇을 상징하나요?', a: '성경에서 오른손은 능력, 구원, 신실한 언약의 성취를 상징합니다.' }
      ]
    },
    verses: [
      { v: 10, ko: '두려워 말라 내가 너와 함께 함이니라 놀라지 말라 나는 네 하나님이 됨이니라 내가 너를 굳세게 하리라 참으로 너를 도와 주리라 참으로 나의 의로운 오른손으로 너를 붙들리라', en: 'Fear thou not; for I am with thee: be not dismayed; for I am thy God: I will strengthen thee; yea, I will help thee; yea, I will uphold thee with the right hand of my righteousness.' },
      { v: 13, ko: '이는 나 여호와 너의 하나님이 네 오른손을 붙들고 네게 이르기를 두려워 말라 내가 너를 도우리라 할 것임이니라', en: 'For I the LORD thy God will hold thy right hand, saying unto thee, Fear not; I will help thee.' }
    ]
  },
  'mat:5': {
    bookId: 'mat', chapter: 5, title: '산상수훈: 팔복과 세상의 소금과 빛',
    study: {
      summary: '예수님께서 제자들에게 가르치신 하나님 나라 백성의 복된 성품(팔복)과 세상 속 사명(소금과 빛)을 선포합니다.',
      commentary: '세상의 복이 소유와 지위에 있다면, 예수님의 팔복은 심령의 가난함, 애통함, 온유함, 의에 주림, 긍휼, 청결, 화평케 함이라는 하나님 나라의 성품에서 비롯됩니다.',
      meditation: '오늘 나의 착한 행실과 온유한 말을 통해 이웃이 하늘에 계신 아버지께 영광을 돌리게 하소서.',
      qa: [
        { q: '심령이 가난하다는 것은 무슨 뜻인가요?', a: '자신 안에 선한 것이 없음을 알고 전적으로 하나님의 은혜만을 의지하는 겸손한 영적 상태를 말합니다.' }
      ]
    },
    verses: [
      { v: 3, ko: '심령이 가난한 자는 복이 있나니 천국이 저희 것임이요', en: 'Blessed are the poor in spirit: for theirs is the kingdom of heaven.' },
      { v: 4, ko: '애통하는 자는 복이 있나니 저희가 위로를 받을 것임이요', en: 'Blessed are they that mourn: for they shall be comforted.' },
      { v: 5, ko: '온유한 자는 복이 있나니 저희가 땅을 기업으로 받을 것임이요', en: 'Blessed are the meek: for they shall inherit the earth.' },
      { v: 6, ko: '의에 주리고 목마른 자는 복이 있나니 저희가 배부를 것임이요', en: 'Blessed are they which do hunger and thirst after righteousness: for they shall be filled.' },
      { v: 7, ko: '긍휼히 여기는 자는 복이 있나니 저희가 긍휼히 여김을 받을 것임이요', en: 'Blessed are the merciful: for they shall obtain mercy.' },
      { v: 8, ko: '마음이 청결한 자는 복이 있나니 저희가 하나님을 볼 것임이요', en: 'Blessed are the pure in heart: for they shall see God.' },
      { v: 9, ko: '화평케 하는 자는 복이 있나니 저희가 하나님의 아들이라 일컬음을 받을 것임이요', en: 'Blessed are the peacemakers: for they shall be called the children of God.' },
      { v: 13, ko: '너희는 세상의 소금이니 소금이 만일 그 맛을 잃으면 무엇으로 짜게 하리요 후에는 아무 쓸데 없어 다만 밖에 버리워 사람에게 밟힐 뿐이니라', en: 'Ye are the salt of the earth: but if the salt have lost his savour, wherewith shall it be salted?' },
      { v: 14, ko: '너희는 세상의 빛이라 산 위에 있는 동네가 숨기우지 못할 것이요', en: 'Ye are the light of the world. A city that is set on an hill cannot be hid.' },
      { v: 16, ko: '이같이 너희 빛을 사람 앞에 비취게 하여 저희로 너희 착한 행실을 보고 하늘에 계신 너희 아버지께 영광을 돌리게 하라', en: 'Let your light so shine before men, that they may see your good works, and glorify your Father which is in heaven.' }
    ]
  },
  'mat:6': {
    bookId: 'mat', chapter: 6, title: '주기도문과 먼저 그의 나라와 의를 구하라',
    study: {
      summary: '예수님께서 친히 가르쳐 주신 기도의 모범(주기도문)과 염려 대신 하나님 나라를 먼저 구하는 신뢰의 삶을 교훈합니다.',
      commentary: '주기도문은 하나님의 이름·나라·뜻을 구하는 전반부와 일용할 양식·용서·시험 보호를 구하는 후반부로 균형을 이룹니다.',
      meditation: '내일 일을 염려하기보다 오늘 먼저 그의 나라와 그의 의를 구할 때, 하늘 아버지께서 모든 필요를 채우십니다.',
      qa: [
        { q: '일용할 양식을 구하라는 의미는 무엇인가요?', a: '하루하루 하나님을 의지하며 살아가는 겸손한 신뢰와 탐욕을 버린 자족의 기도입니다.' }
      ]
    },
    verses: [
      { v: 9, ko: '그러므로 너희는 이렇게 기도하라 하늘에 계신 우리 아버지여 이름이 거룩히 여김을 받으시오며', en: 'After this manner therefore pray ye: Our Father which art in heaven, Hallowed be thy name.' },
      { v: 10, ko: '나라이 임하옵시며 뜻이 하늘에서 이룬 것 같이 땅에서도 이루어지이다', en: 'Thy kingdom come. Thy will be done in earth, as it is in heaven.' },
      { v: 11, ko: '오늘날 우리에게 일용할 양식을 주옵시고', en: 'Give us this day our daily bread.' },
      { v: 12, ko: '우리가 우리에게 죄 지은 자를 사하여 준 것 같이 우리 죄를 사하여 주옵시고', en: 'And forgive us our debts, as we forgive our debtors.' },
      { v: 13, ko: '우리를 시험에 들게 하지 마옵시고 다만 악에서 구하옵소서 (나라와 권세와 영광이 아버지께 영원히 있사옵나이다 아멘)', en: 'And lead us not into temptation, but deliver us from evil: For thine is the kingdom, and the power, and the glory, for ever. Amen.' },
      { v: 33, ko: '너희는 먼저 그의 나라와 그의 의를 구하라 그리하면 이 모든 것을 너희에게 더하시리라', en: 'But seek ye first the kingdom of God, and his righteousness; and all these things shall be added unto you.' },
      { v: 34, ko: '그러므로 내일 일을 위하여 염려하지 말라 내일 일은 내일 염려할 것이요 한 날 괴로움은 그 날에 족하니라', en: 'Take therefore no thought for the morrow: for the morrow shall take thought for the things of itself.' }
    ]
  },
  'mat:11': {
    bookId: 'mat', chapter: 11, title: '수고하고 무거운 짐 진 자들아 다 내게로 오라',
    study: {
      summary: '율법과 삶의 무게에 지친 모든 이들에게 예수님께서 참된 안식과 쉼을 초대하시는 은혜의 말씀입니다.',
      commentary: '예수님의 멍에는 함께 메는 멍에입니다. 온유하고 겸손하신 주님께 배울 때 영혼의 진정한 쉼을 누리게 됩니다.',
      meditation: '홀로 짊어지려 애쓰던 무거운 짐들을 오늘 예수님 발 앞에 내려놓고 참 쉼을 얻습니다.',
      qa: [
        { q: '왜 예수님의 멍에는 쉽고 가볍다고 하셨나요?', a: '주님께서 직접 우리 곁에서 함께 짐을 져 주시며 은혜와 사랑으로 이끄시기 때문입니다.' }
      ]
    },
    verses: [
      { v: 28, ko: '수고하고 무거운 짐 진 자들아 다 내게로 오라 내가 너희를 쉬게 하리라', en: 'Come unto me, all ye that labour and are heavy laden, and I will give you rest.' },
      { v: 29, ko: '나는 마음이 온유하고 겸손하니 나의 멍에를 메고 내게 배우라 그러면 너희 마음이 쉼을 얻으리니', en: 'Take my yoke upon you, and learn of me; for I am meek and lowly in heart: and ye shall find rest unto your souls.' },
      { v: 30, ko: '이는 내 멍에는 쉽고 내 짐은 가벼움이라 하시니라', en: 'For my yoke is easy, and my burden is light.' }
    ]
  },
  'jhn:1': {
    bookId: 'jhn', chapter: 1, title: '태초에 말씀이 계시니라 (성육신의 신비)',
    study: {
      summary: '영원 전부터 하나님과 함께 계셨던 말씀(로고스) 예수 그리스도께서 육신이 되어 우리 가운데 거하신 은혜와 진리를 선포합니다.',
      commentary: '창세기 1장 1절과 평행을 이루며 예수 그리스도의 신성과 창조주 되심을 선언합니다. 그를 영접하는 자에게는 하나님의 자녀가 되는 권세가 주어집니다.',
      meditation: '은혜와 진리가 충만하신 말씀 예수 그리스도를 오늘도 내 마음의 주인으로 영접합니다.',
      qa: [
        { q: '말씀(Logos)은 누구를 가리키나요?', a: '하나님의 뜻과 본체를 온전히 계시하시고 육신을 입고 오신 예수 그리스도이십니다.' }
      ]
    },
    verses: [
      { v: 1, ko: '태초에 말씀이 계시니라 이 말씀이 하나님과 함께 계셨으니 이 말씀은 곧 하나님이시니라', en: 'In the beginning was the Word, and the Word was with God, and the Word was God.' },
      { v: 4, ko: '그 안에 생명이 있었으니 이 생명은 사람들의 빛이라', en: 'In him was life; and the life was the light of men.' },
      { v: 12, ko: '영접하는 자 곧 그 이름을 믿는 자들에게는 하나님의 자녀가 되는 권세를 주셨으니', en: 'But as many as received him, to them gave he power to become the sons of God, even to them that believe on his name:' },
      { v: 14, ko: '말씀이 육신이 되어 우리 가운데 거하시매 우리가 그 영광을 보니 아버지의 독생자의 영광이요 은혜와 진리가 충만하더라', en: 'And the Word was made flesh, and dwelt among us, (and we beheld his glory, the glory as of the only begotten of the Father,) full of grace and truth.' }
    ]
  },
  'jhn:3': {
    bookId: 'jhn', chapter: 3, title: '하나님이 세상을 이처럼 사랑하사 (복음의 핵심)',
    study: {
      summary: '니고데모와의 대화를 통해 거듭남의 비밀과 독생자를 주신 하나님의 무한한 사랑, 영생의 복음을 선포합니다.',
      commentary: '요한복음 3장 16절은 흔히 "성경 속의 작은 복음"이라 불립니다. 구원의 출발점은 인간의 공로가 아니라 세상을 향한 하나님의 사랑입니다.',
      meditation: '나를 위해 독생자를 아끼지 않으신 하나님의 사랑을 묵상하며 오늘 하루 감사와 기쁨으로 살아갑니다.',
      qa: [
        { q: '물과 성령으로 거듭난다는 것은 무엇인가요?', a: '죄의 씻음과 성령님의 새 창조 사역을 통해 하나님 나라의 새 생명으로 다시 태어나는 영적 변화를 말합니다.' }
      ]
    },
    verses: [
      { v: 3, ko: '예수께서 대답하여 가라사대 진실로 진실로 네게 이르노니 사람이 거듭나지 아니하면 하나님 나라를 볼 수 없느니라', en: 'Jesus answered and said unto him, Verily, verily, I say unto thee, Except a man be born again, he cannot see the kingdom of God.' },
      { v: 16, ko: '하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 저를 믿는 자마다 멸망치 않고 영생을 얻게 하려 하심이니라', en: 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.' },
      { v: 17, ko: '하나님이 그 아들을 세상에 보내신 것은 세상을 심판하려 하심이 아니요 저로 말미암아 세상이 구원을 받게 하려 하심이라', en: 'For God sent not his Son into the world to condemn the world; but that the world through him might be saved.' }
    ]
  },
  'jhn:14': {
    bookId: 'jhn', chapter: 14, title: '너희는 마음에 근심하지 말라 (천국 처소와 평안)',
    study: {
      summary: '십자가를 앞두신 예수님께서 근심하는 제자들에게 아버지 집의 영원한 처소와 길·진리·생명 되심, 그리고 보혜사 성령과 참 평안을 약속하십니다.',
      commentary: '추도예배와 장례·위로 예배에서 가장 깊은 소망을 주는 핵심 본문입니다. 주님께서 친히 거처를 예비하시고 다시 와서 영접하시겠다는 약속은 죽음을 넘어선 부활의 확신을 줍니다.',
      meditation: '세상이 줄 수 없는 참 평안을 주시는 주님, 근심과 슬픔 가운데서도 영원한 아버지 집을 소망합니다.',
      qa: [
        { q: '보혜사(Parakletos)는 어떤 뜻인가요?', a: '곁에서 불러 도와주는 위로자, 상담자, 변호자라는 뜻으로 성령님의 친밀한 동행을 나타냅니다.' }
      ]
    },
    verses: [
      { v: 1, ko: '너희는 마음에 근심하지 말라 하나님을 믿으니 또 나를 믿으라', en: 'Let not your heart be troubled: ye believe in God, believe also in me.' },
      { v: 2, ko: '내 아버지 집에 거할 곳이 많도다 그렇지 않으면 너희에게 일렀으리라 내가 너희를 위하여 처소를 예비하러 가노니', en: 'In my Father\'s house are many mansions: if it were not so, I would have told you. I go to prepare a place for you.' },
      { v: 3, ko: '가서 너희를 위하여 처소를 예비하면 내가 다시 와서 너희를 내게로 영접하여 나 있는 곳에 너희도 있게 하리라', en: 'And if I go and prepare a place for you, I will come again, and receive you unto myself; that where I am, there ye may be also.' },
      { v: 6, ko: '예수께서 가라사대 내가 곧 길이요 진리요 생명이니 나로 말미암지 않고는 아버지께로 올 자가 없느니라', en: 'Jesus saith unto him, I am the way, the truth, and the life: no man cometh unto the Father, but by me.' },
      { v: 16, ko: '내가 아버지께 구하겠으니 그가 또 다른 보혜사를 너희에게 주사 영원토록 너희와 함께 있게 하시리니', en: 'And I will pray the Father, and he shall give you another Comforter, that he may abide with you for ever;' },
      { v: 27, ko: '평안을 너희에게 끼치노니 곧 나의 평안을 너희에게 주노라 내가 너희에게 주는 것은 세상이 주는 것 같지 아니하니라 너희는 마음에 근심도 말고 두려워하지도 말라', en: 'Peace I leave with you, my peace I give unto you: not as the world giveth, give I unto you. Let not your heart be troubled, neither let it be afraid.' }
    ]
  },
  'rom:8': {
    bookId: 'rom', chapter: 8, title: '그리스도 안의 자유와 끊을 수 없는 사랑',
    study: {
      summary: '정죄함 없는 자유, 성령의 도우심, 합력하여 선을 이루시는 섭리, 그리고 사망도 끊을 수 없는 하나님의 사랑을 장엄하게 선포합니다.',
      commentary: '로마서 8장은 성경의 "다이아몬드"로 불립니다. 1절의 "정죄함이 없나니"로 시작해 39절의 "끊을 수 없으리라"로 완결되는 구원의 확신입니다.',
      meditation: '지금의 고난은 장차 나타날 영광과 족히 비교할 수 없음을 믿으며, 나를 사랑하시는 주님 안에서 넉넉히 이깁니다.',
      qa: [
        { q: '모든 것이 합력하여 선을 이룬다는 "선"은 무엇인가요?', a: '단순한 세속적 성공을 넘어, 29절이 말하듯 우리가 예수 그리스도의 형상을 닮아가는 궁극적 구원의 완성입니다.' }
      ]
    },
    verses: [
      { v: 1, ko: '그러므로 이제 그리스도 예수 안에 있는 자에게는 결코 정죄함이 없나니', en: 'There is therefore now no condemnation to them which are in Christ Jesus,' },
      { v: 2, ko: '이는 그리스도 예수 안에 있는 생명의 성령의 법이 죄와 사망의 법에서 너를 해방하였음이라', en: 'For the law of the Spirit of life in Christ Jesus hath made me free from the law of sin and death.' },
      { v: 18, ko: '생각건대 현재의 고난은 장차 우리에게 나타날 영광과 족히 비교할 수 없도다', en: 'For I reckon that the sufferings of this present time are not worthy to be compared with the glory which shall be revealed in us.' },
      { v: 26, ko: '이와 같이 성령도 우리 연약함을 도우시나니 우리가 마땅히 빌 바를 알지 못하나 오직 성령이 말할 수 없는 탄식으로 우리를 위하여 친히 간구하시느니라', en: 'Likewise the Spirit also helpeth our infirmities: for we know not what we should pray for as we ought: but the Spirit itself maketh intercession for us with groanings which cannot be uttered.' },
      { v: 28, ko: '우리가 알거니와 하나님을 사랑하는 자 곧 그 뜻대로 부르심을 입은 자들에게는 모든 것이 합력하여 선을 이루느니라', en: 'And we know that all things work together for good to them that love God, to them who are the called according to his purpose.' },
      { v: 37, ko: '그러나 이 모든 일에 우리를 사랑하시는 이로 말미암아 우리가 넉넉히 이기느니라', en: 'Nay, in all these things we are more than conquerors through him that loved us.' },
      { v: 38, ko: '내가 확신하노니 사망이나 생명이나 천사들이나 권세자들이나 현재 일이나 장래 일이나 능력이나', en: 'For I am persuaded, that neither death, nor life, nor angels, nor principalities, nor powers, nor things present, nor things to come,' },
      { v: 39, ko: '높음이나 깊음이나 다른 아무 피조물이라도 우리를 우리 주 그리스도 예수 안에 있는 하나님의 사랑에서 끊을 수 없으리라', en: 'Nor height, nor depth, nor any other creature, shall be able to separate us from the love of God, which is in Christ Jesus our Lord.' }
    ]
  },
  '1co:13': {
    bookId: '1co', chapter: 13, title: '사랑장: 믿음, 소망, 사랑 그 중에 제일은 사랑이라',
    study: {
      summary: '모든 은사보다 가장 좋은 길인 아가페 사랑의 본질과 15가지 성품을 노래합니다.',
      commentary: '사랑은 감정을 넘어 오래 참고 온유하며 자기의 유익을 구치 아니하고 진리와 함께 기뻐하는 구체적 헌신입니다. 가정과 교회를 세우는 영원한 원리입니다.',
      meditation: '오늘 가장 가까운 가족과 이웃에게 오래 참고 온유한 주님의 사랑을 한 걸음 실천해 봅니다.',
      qa: [
        { q: '왜 믿음과 소망보다 사랑이 제일인가요?', a: '주님 앞에 설 날이 오면 믿음은 실재가 되고 소망은 성취되지만, 사랑은 하나님 나라에서도 영원히 남기 때문입니다.' }
      ]
    },
    verses: [
      { v: 1, ko: '내가 사람의 방언과 천사의 말을 할찌라도 사랑이 없으면 소리나는 구리와 울리는 꽹과리가 되고', en: 'Though I speak with the tongues of men and of angels, and have not charity, I am become as sounding brass, or a tinkling cymbal.' },
      { v: 4, ko: '사랑은 오래 참고 사랑은 온유하며 투기하는 자가 되지 아니하며 사랑은 자랑하지 아니하며 교만하지 아니하며', en: 'Charity suffereth long, and is kind; charity envieth not; charity vaunteth not itself, is not puffed up,' },
      { v: 5, ko: '무례히 행치 아니하며 자기의 유익을 구치 아니하며 성내지 아니하며 악한 것을 생각지 아니하며', en: 'Doth not behave itself unseemly, seeketh not her own, is not easily provoked, thinketh no evil;' },
      { v: 6, ko: '불의를 기뻐하지 아니하며 진리와 함께 기뻐하고', en: 'Rejoiceth not in iniquity, but rejoiceth in the truth;' },
      { v: 7, ko: '모든 것을 참으며 모든 것을 믿으며 모든 것을 바라며 모든 것을 견디느니라', en: 'Beareth all things, believeth all things, hopeth all things, endureth all things.' },
      { v: 8, ko: '사랑은 언제까지든지 떨어지지 아니하나 예언도 폐하고 방언도 그치고 지식도 폐하리라', en: 'Charity never faileth: but whether there be prophecies, they shall fail; whether there be tongues, they shall cease; whether there be knowledge, it shall vanish away.' },
      { v: 13, ko: '그런즉 믿음, 소망, 사랑 이 세 가지는 항상 있을 것인데 그 중에 제일은 사랑이라', en: 'And now abideth faith, hope, charity, these three; but the greatest of these is charity.' }
    ]
  },
  'php:4': {
    bookId: 'php', chapter: 4, title: '항상 기뻐하라, 내게 능력 주시는 자 안에서',
    study: {
      summary: '감옥에 갇힌 바울이 성도들에게 주 안에서 기뻐하고 감사함으로 기도할 때 임하는 하나님의 평강과 자족의 비결을 나눕니다.',
      commentary: '염려의 해독제는 감사함으로 드리는 기도입니다. "내게 능력 주시는 자 안에서 내가 모든 것을 할 수 있느니라"(4:13)는 어떤 형편에서도 흔들리지 않고 자족하며 사명을 감당하는 영적 능력을 뜻합니다.',
      meditation: '아무 것도 염려하지 말고 오직 모든 일에 기도와 간구로, 감사함으로 하나님께 아룁니다.',
      qa: [
        { q: '4장 13절의 본래 문맥은 무엇인가요?', a: '풍부할 때나 비천할 때나 어떤 환경에서도 흔들리지 않고 자족하며 그리스도와 동행할 수 있는 능력을 말합니다.' }
      ]
    },
    verses: [
      { v: 4, ko: '주 안에서 항상 기뻐하라 내가 다시 말하노니 기뻐하라', en: 'Rejoice in the Lord alway: and again I say, Rejoice.' },
      { v: 6, ko: '아무 것도 염려하지 말고 오직 모든 일에 기도와 간구로, 너희 구할 것을 감사함으로 하나님께 아뢰라', en: 'Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God.' },
      { v: 7, ko: '그리하면 모든 지각에 뛰어난 하나님의 평강이 그리스도 예수 안에서 너희 마음과 생각을 지키시리라', en: 'And the peace of God, which passeth all understanding, shall keep your hearts and minds through Christ Jesus.' },
      { v: 13, ko: '내게 능력 주시는 자 안에서 내가 모든 것을 할 수 있느니라', en: 'I can do all things through Christ which strengtheneth me.' },
      { v: 19, ko: '나의 하나님이 그리스도 예수 안에서 영광 가운데 그 풍성한 대로 너희 모든 쓸 것을 채우시리라', en: 'But my God shall supply all your need according to his riches in glory by Christ Jesus.' }
    ]
  },
  '1th:4': {
    bookId: '1th', chapter: 4, title: '주 안에서 자는 자들과 부활 재회의 소망 (추도예배 본문)',
    study: {
      summary: '먼저 세상을 떠난 사랑하는 가족을 둔 성도들에게 부활과 영원한 재회의 소망으로 서로 위로하라는 귀한 말씀입니다.',
      commentary: '성경은 믿는 이의 죽음을 끝이 아니라 주 안에서 "자는 것"으로 표현합니다. 추도예배에서 고인을 기억하며 슬픔을 넘어 천국에서의 재회를 소망하는 핵심 본문입니다.',
      meditation: '먼저 천국 본향에 거한 사랑하는 이들을 기억하며, 주님 안에서 다시 만날 영광의 날을 소망합니다.',
      qa: [
        { q: '왜 성경은 믿는 자의 죽음을 "잔다"고 표현하나요?', a: '잠든 이가 아침에 깨어나듯, 그리스도 안에서 부활의 아침에 반드시 깨어날 것이기 때문입니다.' }
      ]
    },
    verses: [
      { v: 13, ko: '형제들아 자는 자들에 관하여는 너희가 알지 못함을 우리가 원치 아니하노니 이는 소망 없는 다른 이와 같이 슬퍼하지 않게 하려 함이라', en: 'But I would not have you to be ignorant, brethren, concerning them which are asleep, that ye sorrow not, even as others which have no hope.' },
      { v: 14, ko: '우리가 예수의 죽었다가 다시 사심을 믿을진대 이와 같이 예수 안에서 자는 자들도 하나님이 저와 함께 데리고 오시리라', en: 'For if we believe that Jesus died and rose again, even so them also which sleep in Jesus will God bring with him.' },
      { v: 17, ko: '그 후에 우리 살아 남은 자도 저희와 함께 구름 속으로 끌어 올려 공중에서 주를 영접하게 하시리니 그리하여 우리가 항상 주와 함께 있으리라', en: 'Then we which are alive and remain shall be caught up together with them in the clouds, to meet the Lord in the air: and so shall we ever be with the Lord.' },
      { v: 18, ko: '그러므로 이 여러 말로 서로 위로하라', en: 'Wherefore comfort one another with these words.' }
    ]
  },
  'heb:11': {
    bookId: 'heb', chapter: 11, title: '믿음장: 바라는 것들의 실상이요 보지 못하는 것들의 증거',
    study: {
      summary: '믿음의 정의와 아벨, 에녹, 노아, 아브라함 등 하늘 본향을 사모하며 살아간 믿음의 선진들의 발자취를 증언합니다.',
      commentary: '추도예배 및 명절 가정예배에서 부모와 믿음의 선배들이 남긴 신앙의 유산을 기리며 자주 봉독하는 본문입니다.',
      meditation: '보이는 현실 너머 영원한 하늘 본향을 바라보며, 다음 세대에 부끄럽지 않은 믿음의 유산을 남기길 기도합니다.',
      qa: [
        { q: '더 나은 본향이란 무엇인가요?', a: '이 땅의 나그네 길을 지나 하나님께서 친히 예비하신 영원한 하늘 도성을 의미합니다.' }
      ]
    },
    verses: [
      { v: 1, ko: '믿음은 바라는 것들의 실상이요 보지 못하는 것들의 증거니', en: 'Now faith is the substance of things hoped for, the evidence of things not seen.' },
      { v: 2, ko: '선진들이 이로써 증거를 얻었느니라', en: 'For by it the elders obtained a good report.' },
      { v: 6, ko: '믿음이 없이는 기쁘시게 못하나니 하나님께 나아가는 자는 반드시 그가 계신 것과 또한 그가 자기를 찾는 자들에게 상 주시는 이심을 믿어야 할찌니라', en: 'But without faith it is impossible to please him: for he that cometh to God must believe that he is, and that he is a rewarder of them that diligently seek him.' },
      { v: 16, ko: '저희가 이제는 더 나은 본향을 사모하니 곧 하늘에 있는 것이라 그러므로 하나님이 저희 하나님이라 일컬음 받으심을 부끄러워 아니하시고 저희를 위하여 한 성을 예비하셨느니라', en: 'But now they desire a better country, that is, an heavenly: wherefore God is not ashamed to be called their God: for he hath prepared for them a city.' }
    ]
  },
  'rev:21': {
    bookId: 'rev', chapter: 21, title: '새 하늘과 새 땅, 모든 눈물을 씻기시리라',
    study: {
      summary: '다시 사망도 애통도 아픔도 없는 새 하늘과 새 땅, 하나님과 영원히 함께 거하는 새 예루살렘의 영광을 보여줍니다.',
      commentary: '창세기 1장의 창조가 요한계시록 21장의 새 창조로 완성됩니다. 주께서 우리의 모든 눈물을 그 눈에서 친히 씻기실 날이 반드시 옵니다.',
      meditation: '이 땅의 슬픔과 눈물도 영원하지 않습니다. 만물을 새롭게 하시는 주님의 약속을 붙들고 소망으로 일어섭니다.',
      qa: [
        { q: '새 예루살렘의 가장 큰 복은 무엇인가요?', a: '하나님의 장막이 사람들과 함께 있어 하나님이 친히 우리와 함께 계시는 임마누엘의 완성입니다.' }
      ]
    },
    verses: [
      { v: 1, ko: '또 내가 새 하늘과 새 땅을 보니 처음 하늘과 처음 땅이 없어졌고 바다도 다시 있지 않더라', en: 'And I saw a new heaven and a new earth: for the first heaven and the first earth were passed away; and there was no more sea.' },
      { v: 3, ko: '내가 들으니 보좌에서 큰 음성이 나서 가로되 보라 하나님의 장막이 사람들과 함께 있으매 하나님이 저희와 함께 거하시리니 저희는 하나님의 백성이 되고 하나님은 친히 저희와 함께 계셔서', en: 'And I heard a great voice out of heaven saying, Behold, the tabernacle of God is with men, and he will dwell with them, and they shall be his people.' },
      { v: 4, ko: '모든 눈물을 그 눈에서 씻기시매 다시 사망이 없고 애통하는 것이나 곡하는 것이나 아픈 것이 다시 있지 아니하리니 처음 것들이 다 지나갔음이러라', en: 'And God shall wipe away all tears from their eyes; and there shall be no more death, neither sorrow, nor crying, neither shall there be any more pain: for the former things are passed away.' },
      { v: 5, ko: '보좌에 앉으신 이가 가라사대 보라 내가 만물을 새롭게 하노라 하시고 또 가라사대 이 말은 신실하고 참되니 기록하라 하시고', en: 'And he that sat upon the throne said, Behold, I make all things new. And he said unto me, Write: for these words are true and faithful.' }
    ]
  }
};

export const HYMNS = [
  {
    number: 1,
    title: '만복의 근원 하나님',
    enTitle: 'Praise God, From Whom All Blessings Flow (Old 100th)',
    category: '송영·예배',
    key: 'G Major',
    tempo: 88,
    notes: [392, 392, 370, 330, 294, 392, 440, 494, 494, 494, 494, 440, 392, 523, 494, 440],
    lyrics: [
      '만복의 근원 하나님 온 백성 찬송드리고\n저 천사여 찬송하세 찬송 성부 성자 성령 아멘'
    ]
  },
  {
    number: 28,
    title: '복의 근원 강림하사',
    enTitle: 'Come, Thou Fount of Every Blessing',
    category: '경배·찬양',
    key: 'D Major',
    tempo: 96,
    notes: [370, 330, 294, 294, 370, 440, 330, 330, 370, 440, 494, 440, 370, 330, 294],
    lyrics: [
      '1. 복의 근원 강림하사 찬송하게 하소서\n한량없이 자비하심 측량할 길 없도다\n천사들의 찬송가로 나를 가르치소서\n구속하신 그 사랑을 항상 찬송합니다',
      '2. 주의 크신 도움 받아 이때까지 왔으니\n이와 같이 천국에도 이르기를 바라네\n하나님의 품을 떠나 죄에 빠진 우리를\n예수 구원하시려고 보혈 흘려 주셨네'
    ]
  },
  {
    number: 79,
    title: '주 하나님 지으신 모든 세계',
    enTitle: 'How Great Thou Art',
    category: '창조·경배',
    key: 'Bb Major',
    tempo: 86,
    notes: [294, 294, 294, 247, 294, 294, 294, 330, 330, 392, 330, 294, 330, 392, 494, 440],
    lyrics: [
      '1. 주 하나님 지으신 모든 세계 내 마음 속에 그리어 볼 때\n하늘의 별 울려 퍼지는 뇌성 주님의 권능 우주에 찼네\n(후렴) 주님의 높고 위대하심을 내 영혼이 찬양하네\n주님의 높고 위대하심을 내 영혼이 찬양하네',
      '2. 숲속이나 험한 산골짝에서 지저귀는 저 새소리들과\n고요하게 흐르는 시냇물은 주님의 솜씨 노래하도다'
    ]
  },
  {
    number: 301,
    title: '지금까지 지내온 것',
    enTitle: 'All the Way My Savior Leads / Ebenezer Grace',
    category: '감사·명절',
    key: 'Eb Major',
    tempo: 90,
    notes: [330, 392, 440, 494, 440, 392, 330, 294, 330, 392, 440, 392, 330, 294, 262],
    lyrics: [
      '1. 지금까지 지내온 것 주의 크신 은혜라\n한이 없는 주의 사랑 어찌 이루 말하랴\n자나 깨나 주의 손이 항상 살펴 주시고\n모든 일을 주 안에서 형통하게 하시네',
      '2. 몸도 맘도 연약하나 새 힘 받아 살았네\n물 붓듯이 부으시는 주의 은혜 족하다\n사랑 없는 거리에나 험한 산길 헤맬 때\n주의 손을 굳게 잡고 찬송하며 가리라',
      '3. 주님 다시 뵈올 날이 날로 날로 다가와\n무거운 짐 주께 맡겨 벗을 날도 멀잖네\n나를 위해 예비하신 고향 집에 돌아가\n아버지의 품 안에서 영원토록 살리라'
    ]
  },
  {
    number: 305,
    title: '나 같은 죄인 살리신',
    enTitle: 'Amazing Grace',
    category: '은혜·구원',
    key: 'G Major',
    tempo: 82,
    notes: [294, 392, 494, 392, 494, 440, 392, 330, 294, 294, 392, 494, 392, 494, 440, 587],
    lyrics: [
      '1. 나 같은 죄인 살리신 주 은혜 놀라워\n잃었던 생명 찾았고 광명을 얻었네',
      '2. 큰 죄악에서 건지신 주 은혜 고마워\n나 처음 믿은 그 시간 귀하고 귀하다',
      '3. 이제껏 내가 산 것도 주님의 은혜라\n또 나를 장차 본향에 인도해 주시리',
      '4. 거기서 우리 영원히 주님의 은혜로\n해처럼 밝게 살면서 주 찬양하리라'
    ]
  },
  {
    number: 338,
    title: '내 주를 가까이 하게 함은',
    enTitle: 'Nearer, My God, to Thee',
    category: '추도·헌신',
    key: 'F Major',
    tempo: 78,
    notes: [440, 392, 349, 349, 294, 294, 262, 349, 440, 392, 440, 392, 349, 349, 294, 262],
    lyrics: [
      '1. 내 주를 가까이 하게 함은 십자가 짐 같은 고생이나\n내 일생 소원은 늘 찬송하면서 주께 더 나가기 원합니다',
      '2. 내 고생하는 것 옛 야곱이 돌베개 베고 잠 같으나\n꿈에도 소원이 늘 찬송하면서 주께 더 나가기 원합니다',
      '3. 천성에 가는 길 험하여도 생명길 되나니 은혜로다\n천사 날 부르니 늘 찬송하면서 주께 더 나가기 원합니다'
    ]
  },
  {
    number: 369,
    title: '죄 짐 맡은 우리 구주',
    enTitle: 'What a Friend We Have in Jesus',
    category: '기도·위로',
    key: 'F Major',
    tempo: 92,
    notes: [392, 392, 440, 392, 330, 262, 262, 220, 262, 330, 392, 330, 294],
    lyrics: [
      '1. 죄 짐 맡은 우리 구주 어찌 좋은 친군지\n걱정 근심 무거운 짐 우리 주께 맡기세\n주께 고함 없는 고로 복을 받지 못하네\n사람들이 어찌하여 아뢸 줄을 모를까',
      '2. 시험 걱정 모든 괴롬 없는 사람 누군가\n부질없이 낙심 말고 기도드려 아뢰세\n이런 진실하신 친구 찾아볼 수 있을까\n우리 약함 아시오니 어찌 아니 아뢸까'
    ]
  },
  {
    number: 413,
    title: '내 평생에 가는 길',
    enTitle: 'It Is Well With My Soul',
    category: '평안·추도',
    key: 'C Major',
    tempo: 84,
    notes: [392, 392, 349, 330, 330, 294, 330, 349, 440, 392, 349, 330, 392, 523, 494, 440],
    lyrics: [
      '1. 내 평생에 가는 길 순탄하여 늘 잔잔한 강 같든지\n큰 풍파로 무섭고 어렵든지 나의 영혼은 늘 편하다\n(후렴) 내 영혼 평안해 내 영혼 내 영혼 평안해',
      '2. 저 마귀는 우리를 삼키려고 입 벌리고 달려와도\n주 예수는 우리의 대장 되니 끝내 싸워서 이기리라'
    ]
  },
  {
    number: 481,
    title: '때 저물어 날 이미 어두니',
    enTitle: 'Abide With Me',
    category: '추도·동행',
    key: 'Eb Major',
    tempo: 76,
    notes: [392, 392, 349, 330, 440, 392, 349, 330, 349, 392, 440, 392, 349, 330],
    lyrics: [
      '1. 때 저물어 날 이미 어두니 구주여 나와 함께 하소서\n내 친구 나를 위로 못할 때 날 돕는 주여 함께 하소서',
      '2. 내 사는 날이 속히 지나고 이 세상 영광 빨리 쇠하나\n만물이 모두 변해 가도다 변찮는 주여 함께 하소서'
    ]
  },
  {
    number: 491,
    title: '저 높은 곳을 향하여',
    enTitle: 'Higher Ground',
    category: '천국·추도',
    key: 'Ab Major',
    tempo: 94,
    notes: [262, 330, 392, 440, 392, 330, 294, 262, 330, 392, 440, 494, 523, 494, 440, 392],
    lyrics: [
      '1. 저 높은 곳을 향하여 날마다 나아갑니다\n내 뜻과 정성 모아서 날마다 기도합니다\n(후렴) 내 주여 내 발 붙드사 그 곳에 서게 하소서\n그 곳은 빛과 사랑이 언제나 넘치옵니다',
      '2. 괴롬과 죄가 있는 곳 나 비록 여기 살아도\n빛나고 높은 저 곳을 날마다 바라봅니다'
    ]
  },
  {
    number: 543,
    title: '어려운 일 당할 때',
    enTitle: 'Simply Trusting Every Day',
    category: '신뢰·위로',
    key: 'G Major',
    tempo: 92,
    notes: [294, 330, 392, 392, 440, 392, 330, 294, 330, 392, 494, 440, 392],
    lyrics: [
      '1. 어려운 일 당할 때 나의 믿음 적으나\n의지하는 내 주를 더욱 의지합니다\n(후렴) 세월 지나갈수록 의지할 것 뿐일세\n무슨 일을 당해도 예수 의지합니다',
      '2. 성령께서 내 맘에 밝히 비춰 주시니\n인도하심 따라서 주만 의지합니다'
    ]
  },
  {
    number: 559,
    title: '사철에 봄바람 불어 잇고',
    enTitle: 'Happy the Home When God Is There',
    category: '가정·명절',
    key: 'Eb Major',
    tempo: 94,
    notes: [330, 392, 440, 392, 330, 294, 262, 330, 392, 440, 494, 440, 392],
    lyrics: [
      '1. 사철에 봄바람 불어 잇고 하나님 아버지 모셨으니\n믿음의 반석도 든든하다 우리 집 즐거운 동산이라\n(후렴) 고마워라 임마누엘 예수만 섬기는 우리 집\n고마워라 임마누엘 복되고 즐거운 하루하루',
      '2. 어버이 우리를 고이시고 동기들 사랑에 뭉쳐 있고\n기쁨과 설움도 같이 하니 한 간의 초가도 천국이라'
    ]
  },
  {
    number: 608,
    title: '후일에 생명 그칠 때',
    enTitle: 'Saved by Grace',
    category: '추도·소망',
    key: 'F Major',
    tempo: 80,
    notes: [330, 349, 392, 440, 392, 349, 330, 294, 262, 330, 392, 440, 392],
    lyrics: [
      '1. 후일에 생명 그칠 때 여전히 찬송 못하나\n성부의 집에 깰 때에 내 기쁨 한량없겠네\n(후렴) 내 주 예수 뵈올 때에 그 은혜 찬송하겠네\n내 주 예수 뵈올 때에 그 은혜 찬송하겠네',
      '2. 내 육신 장막 무너질 그 날을 알지 못하나\n내 주님 나를 영접해 하늘 집 주심 알겠네'
    ]
  }
];

export const DAILY_DEVOTIONALS = [
  {
    id: 'today-1',
    dateLabel: '오늘의 묵상',
    title: '사망의 음침한 골짜기에서도 함께하시는 목자',
    verseRef: '시편 23:1, 4',
    chapterKey: 'psa:23',
    verseText: '여호와는 나의 목자시니 내가 부족함이 없으리로다 ... 내가 사망의 음침한 골짜기로 다닐찌라도 해를 두려워하지 않을 것은 주께서 나와 함께 하심이라',
    meditation: '우리의 하루는 늘 푸른 초장만 있는 것이 아니라 예기치 못한 어두운 골짜기를 지날 때도 있습니다. 그러나 목자 되신 주님은 멀리서 지켜보시는 분이 아니라 바로 곁에서 지팡이와 막대기로 동행하시는 분입니다. 오늘 마주한 염려보다 크신 목자 주님께 발걸음을 맡겨 보십시오.',
    prayer: '선한 목자 되신 하나님 아버지, 오늘 나의 영혼을 소생시키시고 의의 길로 인도해 주소서. 두려움 대신 주와 함께하는 평안으로 하루를 채우게 하옵소서. 예수님의 이름으로 기도합니다. 아멘.',
    crossThought: '십자가는 어떤 어둠 속에서도 나를 버리지 않으시겠다는 하나님의 영원한 서명입니다.'
  },
  {
    id: 'today-2',
    dateLabel: '위로의 말씀',
    title: '두려워 말라, 의로운 오른손으로 붙드시리라',
    verseRef: '이사야 41:10',
    chapterKey: 'isa:41',
    verseText: '두려워 말라 내가 너와 함께 함이니라 놀라지 말라 나는 네 하나님이 됨이니라 내가 너를 굳세게 하리라 참으로 너를 도와 주리라',
    meditation: '마음이 흔들릴 때 가장 필요한 것은 완벽한 상황의 변화보다 "내가 너와 함께 있다"는 확신입니다. 주님은 오늘도 나의 오른손을 놓지 않으십니다.',
    prayer: '능력의 하나님, 연약한 저의 마음을 굳세게 붙들어 주시고 오늘의 모든 걸음 가운데 주님의 도우심을 경험하게 하소서. 아멘.',
    crossThought: '못 자국 난 주님의 손이 오늘 나의 손을 가장 단단히 붙들고 계십니다.'
  },
  {
    id: 'today-3',
    dateLabel: '소망의 말씀',
    title: '모든 지각에 뛰어난 하나님의 평강',
    verseRef: '빌립보서 4:6-7',
    chapterKey: 'php:4',
    verseText: '아무 것도 염려하지 말고 오직 모든 일에 기도와 간구로, 너희 구할 것을 감사함으로 하나님께 아뢰라 그리하면 모든 지각에 뛰어난 하나님의 평강이 그리스도 예수 안에서 너희 마음과 생각을 지키시리라',
    meditation: '염려는 마음을 소진시키지만, 감사가 담긴 기도는 하나님의 평강을 마음에 초청합니다. 오늘 작은 감사 제목 세 가지를 먼저 고백해 보십시오.',
    prayer: '평강의 주님, 제 안의 근심을 기도로 바꾸어 주시고 그리스도 예수 안에서 마음과 생각을 지켜 주소서. 아멘.',
    crossThought: '십자가에서 화평을 이루신 주님만이 세상이 줄 수 없는 참 평안을 주십니다.'
  }
];

export const STANDARD_TEXTS = {
  apostlesCreed:
    '전능하사 천지를 만드신 하나님 아버지를 내가 믿사오며, 그 외아들 우리 주 예수 그리스도를 믿사오니, 이는 성령으로 잉태하사 동정녀 마리아에게 나시고, 본디오 빌라도에게 고난을 받으사, 십자가에 못 박혀 죽으시고, 장사한 지 사흘 만에 죽은 자 가운데서 다시 살아나시며, 하늘에 오르사 전능하신 하나님 우편에 앉아 계시다가, 저리로서 산 자와 죽은 자를 심판하러 오시리라. 성령을 믿사오며, 거룩한 공회와, 성도가 서로 교통하는 것과, 죄를 사하여 주시는 것과, 몸이 다시 사는 것과, 영원히 사는 것을 믿사옵나이다. 아멘.',
  lordsPrayer:
    '하늘에 계신 우리 아버지여, 이름이 거룩히 여김을 받으시오며, 나라이 임하옵시며, 뜻이 하늘에서 이룬 것 같이 땅에서도 이루어지이다. 오늘날 우리에게 일용할 양식을 주옵시고, 우리가 우리에게 죄 지은 자를 사하여 준 것 같이 우리 죄를 사하여 주옵시고, 우리를 시험에 들게 하지 마옵시고, 다만 악에서 구하옵소서. 대개 나라와 권세와 영광이 아버지께 영원히 있사옵나이다. 아멘.'
};

export const INITIAL_WORSHIP_ORDERS = [
  {
    id: 'order-memorial-anniversary',
    category: '추도예배',
    title: '기일 추도예배 표준 순서지',
    subtitle: '사랑하는 고인의 신앙과 삶을 기리며 천국 소망을 나누는 예배',
    sourceName: '대한예수교장로회(합동) 표준 가정 추도예배 예식 (기본 내장)',
    sourceUrl: 'https://gapck.org/',
    denomination: '대한예수교장로회(합동)',
    denominationVerified: true,
    verificationEvidence: '총회 표준 예식 검증: 대한예수교장로회(합동)',
    syncedAt: '2026-12-26T00:00:00Z',
    isLiveFetched: false,
    meta: {
      honoree: '故 홍길동 님',
      occasion: '기일 추도예배',
      leader: '가족 대표 (인도자)',
      prayerPerson: '가족 중 한 분',
      date: ''
    },
    steps: [
      {
        order: 1,
        type: '묵도',
        title: '묵도 (예배로의 부름)',
        leader: '다같이',
        content: '지금부터 사랑하는 {{honoree}}의 {{occasion}}를 하나님 앞에 경건히 드리겠습니다.\n"여호와는 나의 목자시니 내가 부족함이 없으리로다"(시편 23:1)',
        bibleRef: { chapterKey: 'psa:23', label: '시편 23편' }
      },
      {
        order: 2,
        type: '신앙고백',
        title: '신앙고백 (사도신경)',
        leader: '다같이',
        content: STANDARD_TEXTS.apostlesCreed
      },
      {
        order: 3,
        type: '찬송',
        title: '찬송 491장 (저 높은 곳을 향하여)',
        leader: '다같이',
        content: '저 높은 곳을 향하여 날마다 나아갑니다. 내 뜻과 정성 모아서 날마다 기도합니다.',
        hymnNumber: 491
      },
      {
        order: 4,
        type: '기도',
        title: '대표기도',
        leader: '{{prayerPerson}}',
        content: '영원부터 영원까지 살아 계신 하나님 아버지, 오늘 {{honoree}}를 추모하며 온 가족이 한자리에 모여 예배드리게 하심을 감사드립니다. 고인을 통해 우리 가정에 허락하신 사랑과 귀한 가르침을 잊지 않게 하시고, 먼저 천국 본향에 거한 고인을 다시 만날 부활의 소망으로 슬픔을 이기게 하소서. 남은 가족 모두가 믿음 안에서 화목하며 주님을 기쁘시게 하는 가정이 되게 하옵소서. 예수님의 이름으로 기도드립니다. 아멘.'
      },
      {
        order: 5,
        type: '성경봉독',
        title: '성경봉독: 요한복음 14장 1~6절 (또는 데살로니가전서 4:13~18)',
        leader: '인도자 또는 다같이',
        content: '"너희는 마음에 근심하지 말라 하나님을 믿으니 또 나를 믿으라. 내 아버지 집에 거할 곳이 많도다... 내가 너희를 위하여 처소를 예비하러 가노니"',
        bibleRef: { chapterKey: 'jhn:14', label: '요한복음 14장' }
      },
      {
        order: 6,
        type: '말씀',
        title: '말씀 나눔 및 고인 회고',
        leader: '{{leader}}',
        content: '1) 말씀 묵상: 예수님께서는 우리를 위해 영원한 아버지 집의 거처를 예비하시겠다고 약속하셨습니다. 기독교의 추도예배는 슬픔에 머무는 자리가 아니라, 영원한 생명을 주신 하나님께 감사하고 부활과 재회의 소망을 확인하는 시간입니다.\n2) 고인 회고: 가족들이 돌아가며 {{honoree}}와 함께했던 감사한 기억, 고인이 남기신 믿음과 삶의 교훈을 나누며 서로 위로합니다.'
      },
      {
        order: 7,
        type: '찬송',
        title: '찬송 608장 (후일에 생명 그칠 때) 또는 413장',
        leader: '다같이',
        content: '후일에 생명 그칠 때 여전히 찬송 못하나, 성부의 집에 깰 때에 내 기쁨 한량없겠네.',
        hymnNumber: 608
      },
      {
        order: 8,
        type: '주기도문',
        title: '주기도문 (폐회)',
        leader: '다같이',
        content: STANDARD_TEXTS.lordsPrayer
      }
    ]
  },
  {
    id: 'order-holiday-family',
    category: '명절예배',
    title: '설날·추석 명절 가정예배 순서지',
    subtitle: '온 가족이 한자리에 모여 지난 은혜를 감사하고 가정을 축복하는 명절 예배',
    sourceName: '대한예수교장로회(합동) 명절 가정예배 표준안 (기본 내장)',
    sourceUrl: 'https://gapck.org/',
    denomination: '대한예수교장로회(합동)',
    denominationVerified: true,
    verificationEvidence: '총회 표준 예식 검증: 대한예수교장로회(합동)',
    syncedAt: '2026-12-26T00:00:00Z',
    isLiveFetched: false,
    meta: {
      honoree: '우리 가정과 조상',
      occasion: '명절 감사 가정예배',
      leader: '가장 또는 인도자',
      prayerPerson: '가족 대표',
      date: ''
    },
    steps: [
      {
        order: 1,
        type: '묵도',
        title: '묵상기도 및 예배 선언',
        leader: '다같이',
        content: '풍성한 은혜로 우리 가정을 지켜주신 하나님께 감사하며 {{occasion}}를 드리겠습니다.\n"내가 산을 향하여 눈을 들리라 나의 도움이 천지를 지으신 여호와에게서로다"(시편 121:1-2)',
        bibleRef: { chapterKey: 'psa:121', label: '시편 121편' }
      },
      {
        order: 2,
        type: '신앙고백',
        title: '사도신경',
        leader: '다같이',
        content: STANDARD_TEXTS.apostlesCreed
      },
      {
        order: 3,
        type: '찬송',
        title: '찬송 301장 (지금까지 지내온 것)',
        leader: '다같이',
        content: '지금까지 지내온 것 주의 크신 은혜라, 한이 없는 주의 사랑 어찌 이루 말하랴.',
        hymnNumber: 301
      },
      {
        order: 4,
        type: '기도',
        title: '대표기도',
        leader: '{{prayerPerson}}',
        content: '사랑과 은혜가 풍성하신 하나님 아버지, 귀한 명절을 맞아 흩어졌던 가족들이 건강한 모습으로 한자리에 모여 예배드리게 하심을 감사드립니다. 지난 시간 우리의 출입을 지키시고 일용할 양식을 채워주신 은혜를 기억합니다. 부모님께 건강과 평안을 주시고, 자녀들의 앞길을 선하게 인도하시며, 대를 이어 주님을 섬기는 복된 믿음의 가문이 되게 하옵소서. 예수님의 이름으로 기도드립니다. 아멘.'
      },
      {
        order: 5,
        type: '성경봉독',
        title: '성경봉독: 시편 121편 1~8절 (또는 히브리서 11:1~6)',
        leader: '다같이 교독',
        content: '"여호와께서 너의 출입을 지금부터 영원까지 지키시리로다"',
        bibleRef: { chapterKey: 'psa:121', label: '시편 121편' }
      },
      {
        order: 6,
        type: '말씀',
        title: '말씀 나눔 및 가족 감사 제목 나누기',
        leader: '{{leader}}',
        content: '우리 가정의 진정한 복은 천지를 지으시고 졸지도 주무시지도 않으시는 하나님이 우리의 보호자가 되시는 것입니다.\n가족 한 사람씩 돌아가며 최근 감사했던 일 한 가지와 서로를 위한 기도 제목을 나눕니다.'
      },
      {
        order: 7,
        type: '찬송',
        title: '찬송 559장 (사철에 봄바람 불어 잇고)',
        leader: '다같이',
        content: '사철에 봄바람 불어 잇고 하나님 아버지 모셨으니, 믿음의 반석도 든든하다 우리 집 즐거운 동산이라.',
        hymnNumber: 559
      },
      {
        order: 8,
        type: '주기도문',
        title: '주기도문 및 가족 축복 인사',
        leader: '다같이',
        content: STANDARD_TEXTS.lordsPrayer + '\n\n(예배 후 서로 축복하며 인사합니다: "하나님의 은혜와 평강이 가득하시길 축복합니다!")'
      }
    ]
  },
  {
    id: 'order-sunday-home',
    category: '주일예배',
    title: '주일 가정·소그룹 예배 순서지',
    subtitle: '부득이 교회에 참석하지 못할 때 가정에서 온전히 드리는 주일 예배',
    sourceName: '대한예수교장로회(합동) 주일 가정예배 예식 (기본 내장)',
    sourceUrl: 'https://gapck.org/',
    denomination: '대한예수교장로회(합동)',
    denominationVerified: true,
    verificationEvidence: '총회 표준 예식 검증: 대한예수교장로회(합동)',
    syncedAt: '2026-12-26T00:00:00Z',
    isLiveFetched: false,
    meta: {
      honoree: '주일 예배',
      occasion: '주일 가정예배',
      leader: '인도자',
      prayerPerson: '가족 대표',
      date: ''
    },
    steps: [
      {
        order: 1,
        type: '묵도',
        title: '예배의 부름과 묵도',
        leader: '다같이',
        content: '복된 주일을 허락하신 하나님께 신령과 진정으로 예배드리겠습니다.\n"태초에 말씀이 계시니라 이 말씀이 하나님과 함께 계셨으니"(요한복음 1:1)',
        bibleRef: { chapterKey: 'jhn:1', label: '요한복음 1장' }
      },
      {
        order: 2,
        type: '찬송',
        title: '찬송 1장 (만복의 근원 하나님) / 79장',
        leader: '다같이',
        content: '만복의 근원 하나님 온 백성 찬송드리고 저 천사여 찬송하세.',
        hymnNumber: 79
      },
      {
        order: 3,
        type: '신앙고백',
        title: '사도신경',
        leader: '다같이',
        content: STANDARD_TEXTS.apostlesCreed
      },
      {
        order: 4,
        type: '기도',
        title: '대표기도',
        leader: '{{prayerPerson}}',
        content: '거룩하신 하나님 아버지, 한 주간도 우리를 지켜주시고 복된 주일에 예배하게 하심을 감사합니다. 지난 한 주간의 연약함과 허물을 주님 보혈로 씻어 주시고, 오늘 들려주시는 말씀을 통해 영혼이 새로워지게 하소서. 예수님의 이름으로 기도합니다. 아멘.'
      },
      {
        order: 5,
        type: '성경봉독',
        title: '성경봉독: 로마서 8장 28~39절',
        leader: '다같이',
        content: '"우리가 알거니와 하나님을 사랑하는 자 곧 그 뜻대로 부르심을 입은 자들에게는 모든 것이 합력하여 선을 이루느니라"',
        bibleRef: { chapterKey: 'rom:8', label: '로마서 8장' }
      },
      {
        order: 6,
        type: '말씀',
        title: '말씀 묵상 및 적용',
        leader: '{{leader}}',
        content: '그리스도 예수 안에 있는 하나님의 사랑에서는 그 어떤 환난이나 어려움도 우리를 끊을 수 없습니다. 이번 한 주간 이 확신 속에서 담대히 살아갈 구체적 실천을 한 가지 정해 봅시다.'
      },
      {
        order: 7,
        type: '찬송',
        title: '찬송 305장 (나 같은 죄인 살리신)',
        leader: '다같이',
        content: '나 같은 죄인 살리신 주 은혜 놀라워 잃었던 생명 찾았고 광명을 얻었네.',
        hymnNumber: 305
      },
      {
        order: 8,
        type: '주기도문',
        title: '주기도문으로 예배를 마침',
        leader: '다같이',
        content: STANDARD_TEXTS.lordsPrayer
      }
    ]
  },
  {
    id: 'order-thanksgiving',
    category: '감사예배',
    title: '입주·개업·생일 감사예배 순서지',
    subtitle: '인생의 기쁜 날과 새로운 출발을 하나님께 감사하며 축복하는 예배',
    sourceName: '대한예수교장로회(합동) 감사예배 예식 (기본 내장)',
    sourceUrl: 'https://gapck.org/',
    denomination: '대한예수교장로회(합동)',
    denominationVerified: true,
    verificationEvidence: '총회 표준 예식 검증: 대한예수교장로회(합동)',
    syncedAt: '2026-12-26T00:00:00Z',
    isLiveFetched: false,
    meta: {
      honoree: '감사 주인공 / 가정',
      occasion: '감사예배',
      leader: '인도자',
      prayerPerson: '축복 기도자',
      date: ''
    },
    steps: [
      {
        order: 1,
        type: '묵도',
        title: '묵도',
        leader: '다같이',
        content: '선하신 은혜를 베푸신 하나님께 {{honoree}}의 {{occasion}}를 올려드립니다.',
        bibleRef: { chapterKey: 'pro:3', label: '잠언 3장' }
      },
      {
        order: 2,
        type: '찬송',
        title: '찬송 28장 (복의 근원 강림하사)',
        leader: '다같이',
        content: '복의 근원 강림하사 찬송하게 하소서 한량없이 자비하심 측량할 길 없도다.',
        hymnNumber: 28
      },
      {
        order: 3,
        type: '기도',
        title: '감사 및 축복 기도',
        leader: '{{prayerPerson}}',
        content: '모든 좋은 것의 근원 되신 하나님, 오늘 기쁜 날을 허락해 주심을 감사드립니다. 이 자리와 {{honoree}}의 모든 날 위에 하늘의 지혜와 평강이 넘치게 하시고, 이웃에게 복을 흘려보내는 통로가 되게 하옵소서. 예수님의 이름으로 기도합니다. 아멘.'
      },
      {
        order: 4,
        type: '성경봉독',
        title: '성경봉독: 빌립보서 4장 4~7절, 13절',
        leader: '다같이',
        content: '"주 안에서 항상 기뻐하라 내가 다시 말하노니 기뻐하라 ... 내게 능력 주시는 자 안에서 내가 모든 것을 할 수 있느니라"',
        bibleRef: { chapterKey: 'php:4', label: '빌립보서 4장' }
      },
      {
        order: 5,
        type: '말씀',
        title: '축복의 말씀과 격려',
        leader: '{{leader}}',
        content: '감사함으로 시작하는 모든 길에는 하나님의 평강이 마음과 생각을 지켜주십니다. 주님께 범사를 인정하며 기쁨으로 나아가길 축복합니다.'
      },
      {
        order: 6,
        type: '찬송',
        title: '찬송 301장 (지금까지 지내온 것)',
        leader: '다같이',
        content: '지금까지 지내온 것 주의 크신 은혜라.',
        hymnNumber: 301
      },
      {
        order: 7,
        type: '주기도문',
        title: '주기도문',
        leader: '다같이',
        content: STANDARD_TEXTS.lordsPrayer
      }
    ]
  }
];
