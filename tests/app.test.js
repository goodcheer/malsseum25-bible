import test from 'node:test';
import assert from 'node:assert/strict';

import {
  toJamo,
  extractChosung,
  fuzzySearchItems,
  highlightText
} from '../public/js/fuzzySearch.js';
import { BookmarkStore } from '../public/js/bookmarks.js';
import {
  WORSHIP_SOURCES,
  clearDirectoryCache,
  classifyWorshipTopics,
  fetchLiveWorshipDirectory
} from '../server/worshipDirectory.js';
import fs from 'node:fs';
import {
  BIBLE_CHAPTERS,
  BIBLE_BOOKS,
  HYMNS
} from '../public/js/data.js';
import {
  setBibleData,
  getBibleStats,
  getChapterData,
  getAdjacentChapterKey,
  searchFullBible
} from '../public/js/bibleLoader.js';
import { createServer } from '../server.js';

function buildTestCorpus() {
  const items = [];
  for (const [key, ch] of Object.entries(BIBLE_CHAPTERS)) {
    const b = BIBLE_BOOKS.find((x) => x.id === ch.bookId);
    items.push({
      id: `ch:${key}`,
      type: 'bible',
      title: `${b.name} ${ch.chapter}장 — ${ch.title}`,
      subtitle: `${b.en} ${ch.chapter}`,
      body: ch.study.commentary,
      tags: [b.name, b.abbr, b.en]
    });
    for (const v of ch.verses) {
      items.push({
        id: `v:${key}:${v.v}`,
        type: 'bible',
        title: `${b.name} ${ch.chapter}:${v.v}`,
        subtitle: ch.title,
        body: `${v.ko} ${v.en}`,
        tags: [b.name, b.abbr, b.en]
      });
    }
  }
  for (const h of HYMNS) {
    items.push({
      id: `h:${h.number}`,
      type: 'hymn',
      title: `찬송가 ${h.number}장 — ${h.title}`,
      subtitle: h.enTitle,
      body: h.lyrics.join(' '),
      tags: ['찬송가', `${h.number}장`, h.category]
    });
  }
  items.push({
    id: 'worship:sample',
    type: 'worship',
    title: '2026 가정 추도예배 순서지',
    subtitle: '오륜교회 · oryun.org · 예장합동',
    body: '오륜교회 oryun.org 예장합동 추도예배',
    tags: ['예배순서지', '추모']
  });
  return items;
}

test('Hangul jamo decomposition and chosung extraction', () => {
  assert.equal(extractChosung('요한복음'), 'ㅇㅎㅂㅇ');
  assert.equal(extractChosung('추도예배'), 'ㅊㄷㅇㅂ');
  assert.ok(toJamo('사랑').includes('ㅅㅏㄹㅏㅇ'));
  assert.ok(toJamo('과').includes('ㄱㅗㅏ'));
});

test('Fuzzy search matches typos in title and body (요한복응, 여화와 목자, 추도애배, sheperd)', () => {
  const corpus = buildTestCorpus();

  const r1 = fuzzySearchItems(corpus, '요한복응');
  assert.ok(r1.length > 0, 'should match 요한복음 for typo 요한복응');
  assert.ok(r1[0].item.title.includes('요한복음'));

  const r2 = fuzzySearchItems(corpus, '여화와 목자');
  assert.ok(r2.some((r) => r.item.id === 'v:psa:23:1'), 'should match Psalm 23:1 for typo 여화와 목자');

  const r3 = fuzzySearchItems(corpus, '추도애배');
  assert.ok(
    r3.some((r) => r.item.title.includes('추도예배')),
    'should match 추도예배 for typo 추도애배'
  );

  const r4 = fuzzySearchItems(corpus, 'sheperd');
  assert.ok(
    r4.some((r) => r.item.id === 'v:psa:23:1'),
    'should match Psalm 23:1 English shepherd for typo sheperd'
  );
});

test('Fuzzy search supports Korean chosung and multi-token non-contiguous queries', () => {
  const corpus = buildTestCorpus();

  const cho1 = fuzzySearchItems(corpus, 'ㅇㅎㅂㅇ');
  assert.ok(cho1.length > 0 && cho1[0].item.title.includes('요한복음'));

  const cho2 = fuzzySearchItems(corpus, 'ㅊㄷㅇㅂ');
  assert.ok(cho2.some((r) => r.item.title.includes('추도예배')));

  const multi = fuzzySearchItems(corpus, '하나님 세상 사량');
  const topIds = multi.slice(0, 3).map((r) => r.item.id);
  assert.ok(
    topIds.includes('v:jhn:3:16') && topIds.includes('ch:jhn:3'),
    `expected John 3 and John 3:16 in top results, got ${topIds.join(', ')}`
  );
  const john316 = multi.find((r) => r.item.id === 'v:jhn:3:16');
  assert.ok(highlightText(john316.item.body, john316.matchedTerms).includes('<mark class="fuzzy-mark">'));
});

test('BookmarkStore CRUD, highlights, tags, and JSON export/import', () => {
  const mem = new Map();
  const mockStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v))
  };

  const store = new BookmarkStore(mockStorage);
  assert.ok(store.isBookmarked('psa:23:1'));

  store.addOrUpdate({
    type: 'bible',
    refKey: 'rom:8:28',
    chapterKey: 'rom:8',
    verse: 28,
    title: '로마서 8:28',
    content: '모든 것이 합력하여 선을 이루느니라',
    tags: ['위로', '확신'],
    note: '어려울 때 붙드는 약속',
    color: 'mint'
  });

  assert.ok(store.isBookmarked('rom:8:28'));
  assert.equal(store.getHighlight('rom:8:28'), 'mint');
  assert.ok(store.allTags().includes('확신'));

  const backup = store.exportJSON();
  store.removeByRefKey('rom:8:28');
  assert.equal(store.isBookmarked('rom:8:28'), false);

  const restored = store.importJSON(backup);
  assert.ok(restored >= 3);
  assert.ok(store.isBookmarked('rom:8:28'));
});

function toNumericEntities(str) {
  return Array.from(str)
    .map((ch) => (ch.charCodeAt(0) > 127 ? `&#${ch.charCodeAt(0)};` : ch))
    .join('');
}

function createMockWorshipFetch({ failSources = [] } = {}) {
  const failSet = new Set(failSources);
  const fixtures = {
    'woorichurch.org/wch/s_board/list.asp?board_seq=10': `
      <table>
        <tr class="sboard_list_line common"><td class="col02"><a href="read.asp?board_seq=10&seq=427987">[안내] 2026 추석 가정예배 순서지</a></td><td class="col04">2026.09.17</td></tr>
        <tr class="sboard_list_line common"><td class="col02"><a href="read.asp?board_seq=10&seq=421991">[안내] 2025 성탄감사예배 순서지</a></td><td class="col04">2025.12.24</td></tr>
        <tr class="sboard_list_line common"><td class="col02"><a href="read.asp?board_seq=10&seq=414157">[안내] 임직 감사 예배 순서지</a></td><td class="col04">2024.10.26</td></tr>
        <tr class="sboard_list_line common"><td class="col02"><a href="read.asp?board_seq=10&seq=427900">2026년 셔틀 차량운행표</a></td><td class="col04">2026.09.01</td></tr>
      </table>`,
    'woorichurch.org/wch/s_board/list.asp?board_seq=83': `
      <table>
        <tr class="sboard_list_line notice"><td class="col02"><a href="read.asp?board_seq=83&seq=1">한 구절 가정예배 안내</a></td><td class="col04">2023.05.03</td></tr>
        <tr class="sboard_list_line common"><td class="col02"><a href="read.asp?board_seq=83&seq=428590">[한 구절 가정예배] 2026년 12월 20일</a></td><td class="col04">2026.12.20</td></tr>
        <tr class="sboard_list_line common"><td class="col02"><a href="read.asp?board_seq=83&seq=428589">[한 구절 가정예배] 2026년 12월 13일</a></td><td class="col04">2026.12.13</td></tr>
      </table>`,
    'byschurch.org': `
      <table>
        <tr class="sboard_list_line noti_color"><td><a href="read.asp?board_seq=1&seq=822">2026년 송구영신예배 안내</a></td><td>2026-12-25</td></tr>
        <tr class="sboard_list_line"><td><a href="read.asp?board_seq=1&seq=782">2026년 추석 가정예배 순서지</a></td><td>2026-09-18</td></tr>
        <tr class="sboard_list_line"><td><a href="read.asp?board_seq=1&seq=11">2022년 설날 가정예배 순서지</a></td><td>2022-01-30</td></tr>
      </table>`,
    'oryun.org': `
      <a href="/life/?menu=430&mode=view&bid=5159"><span class="title">2026 추석 가정예배 순서지</span><span class="date">2026-09-12</span></a>
      <a href="/life/?menu=430&mode=view&bid=4716"><span class="title">2026 추모예배 순서지</span><span class="date">2026-02-13</span></a>
      <a href="/life/?menu=430&mode=view&bid=579"><span class="title">2020 소그룹인도법 훈련생 지원서</span><span class="date">2020-09-25</span></a>`,
    'samilchurch.com/news': `
      <table>
        <tr><td class="title"><a href="https://www.samilchurch.com/news/1805205">2026 성탄예배 / 직분자 은퇴식 / 송구영신예배 일정 안내</a></td><td class="time">2026.12.24</td></tr>
        <tr><td class="title"><a href="https://www.samilchurch.com/news/1798149">2026년 추석 가정예배 순서지</a></td><td class="time">2026.09.17</td></tr>
        <tr><td class="title"><a href="https://www.samilchurch.com/news/1726336">결혼예배 신청안내(2027년 상반기)</a></td><td class="time">2023.03.09</td></tr>
      </table>`,
    'yhdch.org': `
      <ul class="list_photo">
        <li><a href="/bbs_shop/read.htm?board_code=memorial&idx=126461"><p class="subject">${'가족추도 예배순서지'.normalize('NFD')}</p><p class="date">2025-11-21</p></a></li>
        <li><a href="/bbs_shop/read.htm?board_code=memorial&idx=130014"><p class="subject">2026년 설맞이 가족예배 모범</p><p class="date">2026-02-12</p></a></li>
      </ul>`,
    'youngnak.net/news/reference-room': `
      <table>
        <tr class="kboard-list-notice"><td class="kboard-list-title"><a href="/news/reference-room/?mod=document&#038;uid=22462"><div class="kboard-default-cut-strings">영락교회 청빙 지원서 양식</div></a></td><td class="kboard-list-date">2026.01.01.</td></tr>
        <tr><td class="kboard-list-title"><a href="/news/reference-room/?mod=document&#038;uid=22950"><div class="kboard-default-cut-strings">소그룹전담부 11월 구역예배 교안(예시)</div></a></td><td class="kboard-list-date">2026.11.06.</td></tr>
        <tr><td class="kboard-list-title"><a href="/news/reference-room/?keyword=%EC%98%88%EB%B0%B0&#038;mod=document&#038;uid=22736"><div class="kboard-default-cut-strings">2026 추석 가정예배모범 <span class="kboard-comments-count"></span></div></a></td><td class="kboard-list-date">2026.09.11.</td></tr>
        <tr><td class="kboard-list-title"><a href="/news/reference-room/?mod=document&#038;uid=23062"><div class="kboard-default-cut-strings">2026 영락교회 성탄카드</div></a></td><td class="kboard-list-date">2026.12.01.</td></tr>
      </table>`,
    'dreamforestchurch.org': `
      <table>
        <tr><td>93</td><td><a href="/Board/Detail/143/179506">2026년 12월 25일 성탄절 연합예배 순서지</a></td><td>2026-12-24</td></tr>
        <tr><td>92</td><td><a href="/Board/Detail/143/176697">2026년 추석명절 가정예배 순서지</a></td><td>2026-09-20</td></tr>
        <tr><td>90</td><td><a href="/Board/Detail/143/171864">2026 성금요일 성찬예배 순서지</a></td><td>2026-04-02</td></tr>
      </table>`,
    'ydpc.org': `
      <table>
        <tr><td>374</td><td><a href="/Board/Detail/50926/193573">2026년 추석가정예배순서지</a></td><td>2026-09-12</td></tr>
        <tr><td>370</td><td><a href="/Board/Detail/50926/180499">2025년 은퇴, 추대 및 임직예식(순서지)</a></td><td>2025-12-14</td></tr>
        <tr><td>373</td><td><a href="/Board/Detail/50926/168883">스마트 성도 앱(App) 설치 안내</a></td><td>2026-09-01</td></tr>
      </table>`,
    'phnsrc.com': `
      <table>
        <tr><td>15</td><td><a href="/Board/Detail/62/9497">${toNumericEntities('2026-09-25-추석가정예배순서지')}</a></td><td>2026-09-20</td></tr>
        <tr><td>13</td><td><a href="/Board/Detail/62/7742">2025년 송구영신예배 순서지</a></td><td>2025-12-31</td></tr>
        <tr><td>12</td><td><a href="/Board/Detail/62/7683">2025년 성탄연합예배 순서지</a></td><td>2025-12-25</td></tr>
        <tr><td>10</td><td><a href="/Board/Detail/62/5000">133기 영남사랑의동산</a></td><td>2025-02-09</td></tr>
      </table>`,
    'hanyoung.org': `
      <div>
        <a href="/Board/Detail/27/33282">by 한영교회 2026-09-17 503 Views</a>
        <a href="/Board/Detail/27/33282">2026년 추석 가정예배 순서지 및 설교 영상 2026-09-17</a>
      </div>`,
    'gwks.org': `
      <table>
        <tr><td>585</td><td><a href="/Board/Detail/61/45060">2026년 추석 가정예배 순서지</a></td><td>2026-09-09</td></tr>
      </table>`,
    'jiguchon.or.kr': `
      <table>
        <tr class="bo_notice"><td class="td_subject"><a href="https://www.jiguchon.or.kr/bbs/board.php?bo_table=G01&amp;wr_id=701">직원모집 공고</a></td><td class="td_date">2026-11-25</td></tr>
        <tr><td class="td_subject"><a href="https://www.jiguchon.or.kr/bbs/board.php?bo_table=G01&amp;wr_id=644">2025 송구영신예배 &amp; 2026 신년감사예배 순서지</a></td><td class="td_date">2025-12-31</td></tr>
        <tr><td class="td_subject"><a href="https://www.jiguchon.or.kr/bbs/board.php?bo_table=G01&amp;wr_id=650">2026년 설 명절 추모 가정예배 순서지</a></td><td class="td_date">2026-02-05</td></tr>
      </table>`,
    'dskehc.org': `
      <table>
        <tr><td class="document-number">24</td><td class="document-title"><a href="/Board/Detail/6573/35152">${toNumericEntities('2026 추석예배 순서지(찬송가)')}</a></td><td class="document-writer">김현수 목사</td></tr>
      </table>`,
    'joongshin.org': `
      <table>
        <tr><td>32</td><td>예배순서지</td><td><a href="javascript:read_post(13789)" class="titleHref"><span class="titleTxt">2026 추석 명절 예배 순서 <span class='comment_count'></span> <span class="visible-xs" style="font-size:14px;">운영자 26.09.18</span></span></a></td></tr>
      </table>`,
    'kidok.com': `
      <section id="section-list">
        <ul>
          <li>
            <a href="https://www.kidok.com/news/articleView.html?idxno=509565"><img src="https://cdn.kidok.com/news/thumbnail/202611/509565_v150.jpg" /></a>
            <h2 class="titles"><a href="https://www.kidok.com/news/articleView.html?idxno=509565">[가정예배] 잘 되시거든 저를 기억해 주세요</a></h2>
            <div class="byline">11-24 11:53</div>
          </li>
          <li>
            <h2 class="titles"><a href="https://www.kidok.com/news/articleView.html?idxno=509600">노회 정기총회 개최 안내</a></h2>
            <div class="byline">11-25 09:00</div>
          </li>
        </ul>
      </section>`,
    'pckworld.com': `
      <div>
        <a href='/article.php?aid=11319782754' class='sectiontitle'>아기 예수님의 따뜻한 가정</a>
        <font class='title2'> 2026년 12월 23일 드리는 가정예배</font>
      </div>`,
    'christiantoday.co.kr': `
      <article>
        <h2 class="h1"><a href="https://www.christiantoday.co.kr/news/377569">2026년 추석 가정예배(추도예배) 순서지(분당우리교회)</a></h2>
      </article>
      <ul>
        <li>
          <h3 class="h3"><a href="https://www.christiantoday.co.kr/news/377534">2026년 추석 명절 가정예배 순서지(두레온라인교회)</a></h3>
          <div class="date-line"><time datetime="2026-09-24 06:58:36">2026.09.24 06:58</time></div>
        </li>
        <li>
          <h3 class="h3"><a href="https://www.christiantoday.co.kr/news/364899">[카드뉴스] 수능 치기 전 읽어볼 성경 말씀 5</a></h3>
          <div class="date-line"><time datetime="2026-11-10 09:00:00">2026.11.10 09:00</time></div>
        </li>
      </ul>`,
    'kmib.co.kr': `
      <div>
        <a href="https://www.kmib.co.kr/article/20261225500370">[가정예배 365-12월 26일] 먼 길을 걸어온 경배</a>
        <a href="https://www.kmib.co.kr/article/20261225500399">일반 교계 뉴스 소식</a>
      </div>`
  };

  return async (url) => {
    const s = String(url);
    for (const bad of failSet) {
      if (s.includes(bad)) {
        return { ok: false, status: 500, text: async () => 'boom' };
      }
    }
    const key = Object.keys(fixtures).find((k) => s.includes(k));
    const body = key ? fixtures[key] : '';
    return { ok: true, status: 200, text: async () => body };
  };
}

test('Worship directory extracts metadata from all 19 full-text direct sources with zero outline-only bulletins, zero Google News, and caches', async () => {
  clearDirectoryCache();
  assert.equal(WORSHIP_SOURCES.length, 19);
  const mockFetch = createMockWorshipFetch({ failSources: ['gwks.org'] });

  const first = await fetchLiveWorshipDirectory({ fetchImpl: mockFetch, now: () => 1_700_000_000_000 });
  assert.equal(first.cached, false);
  assert.equal(first.sources.length, 19);
  const okSources = first.sources.filter((s) => s.ok);
  assert.equal(okSources.length, 18);
  assert.ok(okSources.every((s) => s.count >= 1), `Expected every healthy source to emit >=1 item`);

  // Zero parsed body / steps fields, zero Google News links, zero outline-only church bulletins, NFC titles, and noise filtered out
  for (const item of first.items) {
    assert.equal('steps' in item, false);
    assert.equal('body' in item, false);
    assert.equal(item.url.includes('news.google.com'), false, `Google News link leaked: ${item.url}`);
    assert.equal(item.title.includes('-->'), false, `HTML comment leaked: ${item.title}`);
    assert.equal(item.title, item.title.normalize('NFC'), `Non-NFC title leaked: ${item.title}`);
    assert.ok(item.url.startsWith('https://'));
    assert.equal(
      /지원서|결혼예배|채용공고|성탄카드|일반 뉴스|셔틀|영남사랑의동산|설치 안내|수능 치기 전|정기총회|일반 교계 뉴스|성탄감사예배|성탄절 연합예배|성탄연합예배|성금요일|임직|은퇴식|일정 안내|교안|신년감사예배/.test(item.title),
      false,
      `Outline-only or noise item leaked: ${item.title}`
    );
  }

  // Woorichurch seq= not shadowed by board_seq=
  const wooriHome = first.items.filter((i) => i.sourceId === 'woorichurch-home');
  assert.equal(wooriHome.length, 2, `Expected 2 woorichurch-home items, got ${wooriHome.length}`);
  assert.ok(wooriHome.some((i) => i.url.endsWith('&seq=428590')));
  assert.ok(wooriHome.some((i) => i.url.endsWith('&seq=428589')));

  // Byschurch skips noti_color pinned notice
  const bysItems = first.items.filter((i) => i.sourceId === 'byschurch-notice');
  assert.equal(bysItems.some((i) => i.title.includes('송구영신예배 안내')), false);
  assert.ok(bysItems.some((i) => i.url.endsWith('board_seq=1&seq=782')));

  // Mixed boards keep full-text family/memorial worship orders only
  assert.ok(first.items.some((i) => i.sourceId === 'dreamforest-orders' && i.title.includes('추석명절 가정예배')));
  assert.ok(first.items.some((i) => i.sourceId === 'oryun-downloads' && i.title.includes('추모예배')));
  assert.ok(first.items.some((i) => i.sourceId === 'samil-news' && i.title.includes('추석 가정예배')));
  assert.ok(first.items.some((i) => i.sourceId === 'jiguchon-orders' && i.title.includes('설 명절 추모 가정예배')));

  // Joongshin, Youngnak, Ohmychurch (entities + board date priority + dual-anchor), yhdch (NFD->NFC), holiness group
  const joongshin = first.items.find((i) => i.sourceId === 'joongshin-orders');
  assert.ok(joongshin && joongshin.title === '2026 추석 명절 예배 순서' && joongshin.publishedAt === '2026-09-18');
  const youngnak = first.items.find((i) => i.sourceId === 'youngnak-ref');
  assert.ok(youngnak && youngnak.publishedAt === '2026-09-11' && !youngnak.title.includes('운영자'));
  const phnsrc = first.items.find((i) => i.sourceId === 'phnsrc-orders');
  assert.ok(phnsrc && phnsrc.title === '2026-09-25-추석가정예배순서지' && phnsrc.publishedAt === '2026-09-20');
  const hanyoung = first.items.find((i) => i.sourceId === 'hanyoung-family');
  assert.ok(hanyoung && hanyoung.title === '2026년 추석 가정예배 순서지 및 설교 영상' && hanyoung.publishedAt === '2026-09-17');
  const yhdchMemorial = first.items.find((i) => i.sourceId === 'yhdch-memorial' && i.title === '가족추도 예배순서지');
  assert.ok(yhdchMemorial && yhdchMemorial.topics.includes('memorial'));

  // 4 Direct Christian press sources
  const kidok = first.items.find((i) => i.sourceId === 'kidok-family');
  assert.ok(kidok && kidok.publishedAt === '2026-11-24' && kidok.denominationGroup === 'hapdong' && kidok.url === 'https://www.kidok.com/news/articleView.html?idxno=509565');
  const pckworld = first.items.find((i) => i.sourceId === 'pckworld-family');
  assert.ok(pckworld && pckworld.title === '[가정예배] 아기 예수님의 따뜻한 가정' && pckworld.publishedAt === '2026-12-23' && pckworld.denominationGroup === 'tonghap');
  const ctItems = first.items.filter((i) => i.sourceId === 'christiantoday-orders');
  assert.equal(ctItems.length, 2);
  assert.ok(ctItems.every((i) => i.url.startsWith('https://www.christiantoday.co.kr/news/')));
  assert.ok(ctItems.some((i) => i.publishedAt === '2026-09-24'));
  const kmib = first.items.find((i) => i.sourceId === 'kmib-family365');
  assert.ok(kmib && kmib.publishedAt === '2026-12-25' && kmib.url === 'https://www.kmib.co.kr/article/20261225500370');

  // Undated 2026 dskehc item keeps empty publishedAt, holiness group, and sorts above 2022 item
  const dskehcIdx = first.items.findIndex((i) => i.sourceId === 'dskehc-orders');
  const old2022Idx = first.items.findIndex((i) => i.title.includes('2022년 설날'));
  assert.ok(
    dskehcIdx >= 0 &&
      first.items[dskehcIdx].publishedAt === '' &&
      first.items[dskehcIdx].title === '2026 추석예배 순서지(찬송가)' &&
      first.items[dskehcIdx].denominationGroup === 'holiness'
  );
  assert.ok(old2022Idx > dskehcIdx, 'Undated 2026 item should sort above 2022 item');

  // Multi-topic classification check
  const multiTopic = classifyWorshipTopics('2026년 설 명절 추모 가정예배 순서지', 'holiday');
  assert.ok(multiTopic.topics.includes('holiday'));
  assert.ok(multiTopic.topics.includes('memorial'));
  assert.ok(multiTopic.topics.includes('family'));
  const seolFamily = classifyWorshipTopics('2026년 설맞이 가족예배 모범', 'memorial');
  assert.ok(seolFamily.topics.includes('holiday'));
  assert.ok(seolFamily.topics.includes('family'));
  assert.ok(seolFamily.topics.includes('memorial'));

  // Failure isolation: one 500 board doesn't break the rest
  const failedGwks = first.sources.find((s) => s.id === 'gwks-news');
  assert.equal(failedGwks.ok, false);

  // Second call hits 15-min TTL cache and supports denomination filtering
  const second = await fetchLiveWorshipDirectory({
    fetchImpl: mockFetch,
    denomination: 'hapdong',
    now: () => 1_700_000_005_000
  });
  assert.equal(second.cached, true);
  assert.ok(second.items.length > 0 && second.items.every((i) => i.denominationGroup === 'hapdong'));

  // Legacy dummy datasets removed from data.js
  const dataMod = await import('../public/js/data.js');
  assert.equal('INITIAL_WORSHIP_ORDERS' in dataMod, false);
  assert.equal('STANDARD_TEXTS' in dataMod, false);
});

test('PWA HTTP Server serves static assets, live worship directory APIs, and removes legacy parser endpoints', async () => {
  clearDirectoryCache();
  const server = createServer({ fetchImpl: createMockWorshipFetch() });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const home = await fetch(`${base}/`);
    assert.equal(home.status, 200);
    const html = await home.text();
    assert.ok(html.includes('말씀25'));

    const sourcesRes = await fetch(`${base}/api/worship-orders/sources`);
    assert.equal(sourcesRes.status, 200);
    const sourcesJson = await sourcesRes.json();
    assert.equal(sourcesJson.sources.length, 19);
    assert.ok(Array.isArray(sourcesJson.topics) && sourcesJson.topics.some((t) => t.id === 'memorial'));
    assert.equal(sourcesJson.topics.some((t) => t.id === 'weekly'), false);
    assert.ok(Array.isArray(sourcesJson.denominations) && sourcesJson.denominations.some((d) => d.id === 'holiness'));

    const liveRes = await fetch(`${base}/api/worship-orders/live`);
    assert.equal(liveRes.status, 200);
    const liveJson = await liveRes.json();
    assert.ok(Array.isArray(liveJson.items) && liveJson.items.length >= 19);

    const hapdongRes = await fetch(`${base}/api/worship-orders/live?denomination=hapdong`);
    assert.equal(hapdongRes.status, 200);
    const hapdongJson = await hapdongRes.json();
    assert.ok(hapdongJson.items.length > 0);
    assert.ok(hapdongJson.items.every((i) => i.denominationGroup === 'hapdong'));

    const holinessRes = await fetch(`${base}/api/worship-orders/live?denomination=holiness`);
    assert.equal(holinessRes.status, 200);
    const holinessJson = await holinessRes.json();
    assert.ok(holinessJson.items.length >= 1);
    assert.ok(holinessJson.items.every((i) => i.denominationGroup === 'holiness'));

    // Obsolete content-parsing endpoints must return 404
    for (const legacyPath of ['/api/worship-orders/fetch-url', '/api/worship-orders/parse-text']) {
      const legacy = await fetch(`${base}${legacyPath}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: 'https://example.com', text: '1. 묵도' })
      });
      assert.equal(legacy.status, 404, `${legacyPath} should be removed`);
    }
  } finally {
    server.close();
  }
});

test('resolveBookmarkNavigation opens safe external URLs for worship bookmarks and rejects javascript: URLs', () => {
  const stateSrc = fs.readFileSync(new URL('../public/js/state.js', import.meta.url), 'utf8');
  const extractFn = stateSrc.match(/export function extractSafeHttpUrl[\s\S]*?\n\}/)?.[0].replace(/^export /, '');
  const resolveFn = stateSrc.match(/export function resolveBookmarkNavigation[\s\S]*?\n\}/)?.[0].replace(/^export /, '');
  assert.ok(extractFn && resolveFn, 'Expected extractSafeHttpUrl and resolveBookmarkNavigation in state.js');

  const { resolveBookmarkNavigation } = new Function(
    'HYMNS',
    'hasChapterKey',
    'state',
    `${extractFn}\n${resolveFn}\nreturn { resolveBookmarkNavigation };`
  )(HYMNS, () => true, { customChapters: {} });

  const safeNav = resolveBookmarkNavigation({
    type: 'worship',
    refKey: 'worship:oryun-downloads-5159',
    content: 'https://oryun.org/life/?menu=430&mode=view&bid=5159'
  });
  assert.deepEqual(safeNav, {
    label: '예배',
    action: { externalUrl: 'https://oryun.org/life/?menu=430&mode=view&bid=5159' }
  });

  const unsafeNav = resolveBookmarkNavigation({
    type: 'worship',
    refKey: 'worship:bad',
    content: 'javascript:alert(1)'
  });
  assert.deepEqual(unsafeNav, { label: '예배', action: { tab: 'worship' } });
});

test('All built-in hymn 4-part grand-staff ABC scores parse cleanly with complete lyrics and exact Treble/Bass sync', async () => {
  const { default: abcjs } = await import('abcjs');
  const { HYMN_ABC_SCORES } = await import('../public/js/hymnScores.js');

  const cleanLyric = (str) =>
    str
      .replace(/^\d+\.\s*/gm, '')
      .replace(/\(후렴\)\s*/g, '')
      .replace(/[\s,.!?()·-]+/g, '');

  const countLyricSlots = (musicLine) => {
    const withoutSlurs = musicLine.replace(/\([^)]*\)/g, ' [S] ');
    return (withoutSlurs.match(/\[[^\]]+\]|[A-Ga-g][,']*[0-9/]*/g) || []).length;
  };

  const verifiedScoreNumbers = Object.keys(HYMN_ABC_SCORES)
    .map(Number)
    .sort((a, b) => a - b);
  assert.deepEqual(verifiedScoreNumbers, [1, 28, 79, 305, 338, 369, 413, 481, 491, 543, 608]);

  // Copyrighted modern Korean hymns (301 박재훈, 559 구두회) must NOT ship fabricated ABC melodies
  assert.equal(HYMN_ABC_SCORES[301], undefined);
  assert.equal(HYMN_ABC_SCORES[559], undefined);

  const hymnByNum = new Map(HYMNS.map((h) => [h.number, h]));

  for (const num of verifiedScoreNumbers) {
    const h = hymnByNum.get(num);
    assert.ok(h, `Missing HYMNS metadata for hymn ${num}`);
    const score = HYMN_ABC_SCORES[num];
    assert.ok(score && score.abc, `Missing ABC score for hymn ${num}`);
    const parsed = abcjs.parseOnly(score.abc);
    assert.ok(parsed.length === 1, `Failed to parse ABC for hymn ${num}`);
    assert.equal((parsed[0].warnings || []).length, 0, `ABC warnings on hymn ${num}: ${parsed[0].warnings}`);

    // Verify 100% of Verse 1 + Refrain lyrics are present with 1:1 note-to-syllable alignment
    const lines = score.abc.split('\n');
    const wLines = [];
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].startsWith('w:')) {
        const wText = lines[i].slice(2).trim();
        wLines.push(wText);
        const sylCount = wText.split(/\s+/).filter(Boolean).length;
        const noteCount = countLyricSlots(lines[i - 1]);
        assert.equal(
          noteCount,
          sylCount,
          `Hymn ${num} line ${i}: note slots (${noteCount}) != lyric syllables (${sylCount})`
        );
      }
    }
    const expectedLyric = cleanLyric(h.lyrics[0]);
    const actualLyric = wLines.join('').replace(/[\s*_-]+/g, '');
    assert.equal(actualLyric, expectedLyric, `Hymn ${num} score lyrics omit or differ from HYMNS lyrics`);

    // Verify Treble & Bass tracks both exist and have identical total note duration
    const seq = parsed[0].setUpAudio();
    assert.ok(seq.tracks.length >= 2, `Hymn ${num} should have treble + bass piano tracks`);
    const trebleNotes = seq.tracks[0].filter((e) => e.cmd === 'note');
    const bassNotes = seq.tracks[1].filter((e) => e.cmd === 'note');
    assert.ok(trebleNotes.length >= 10, `Hymn ${num} treble track too short`);
    assert.ok(bassNotes.length >= 10, `Hymn ${num} bass track too short`);
    const trebleDur = trebleNotes.reduce((s, e) => s + e.duration, 0);
    const bassDur = bassNotes.reduce((s, e) => s + e.duration, 0);
    assert.ok(
      Math.abs(trebleDur - bassDur) < 0.001,
      `Hymn ${num} Treble/Bass duration mismatch (${trebleDur} vs ${bassDur})`
    );
  }

  // Verify authentic Soprano melody pitches for 413장 (Ville du Havre, C major) including Refrain ("내 영혼 평안해")
  const { buildPianoPlaybackPlan } = await import('../public/js/audioPlayer.js');
  const tracks413 = abcjs.parseOnly(HYMN_ABC_SCORES[413].abc)[0].setUpAudio().tracks;
  const plan413 = buildPianoPlaybackPlan(tracks413, { style: 'melodyOnly', baseBpm: 80 });
  const soprano413 = plan413.events.filter((e) => e.role === 'melody').map((e) => e.pitch);
  // Opening: "내 평생에 가는 길 순탄하여" = G4(67) G4(67) F4(65) E4(64) E4(64) D4(62) E4(64) F4(65) A4(69) G4(67) F4(65) E4(64)
  assert.deepEqual(soprano413.slice(0, 12), [67, 67, 65, 64, 64, 62, 64, 65, 69, 67, 65, 64]);
  // Refrain closing: "내 영혼 내 영혼 평안해" = E4(64) G4(67) A4(69) A4(69) C5(72) C5(72) B4(71) C5(72) C5(72)
  assert.deepEqual(soprano413.slice(-9), [64, 67, 69, 69, 72, 72, 71, 72, 72]);

  // Verify authentic Soprano melody pitches for 79장 (O Store Gud, Bb major)
  const tracks79 = abcjs.parseOnly(HYMN_ABC_SCORES[79].abc)[0].setUpAudio().tracks;
  const plan79 = buildPianoPlaybackPlan(tracks79, { style: 'melodyOnly', baseBpm: 84 });
  const soprano79 = plan79.events.filter((e) => e.role === 'melody').map((e) => e.pitch);
  // Opening: "주 하나님 지으신 모든 세계" = F4(65) F4(65) F4(65) D4(62) F4(65) F4(65) F4(65) G4(67) G4(67) Eb4(63) G4(67)
  assert.deepEqual(soprano79.slice(0, 11), [65, 65, 65, 62, 65, 65, 65, 67, 67, 63, 67]);
  // Climax closing: "이 찬양하네" = C5(72) D5(74) Eb5(75) A4(69) Bb4(70)
  assert.deepEqual(soprano79.slice(-5), [72, 74, 75, 69, 70]);
});

test('Built-in full 66-book Bible (KRV + KJV) loads all 1,189 chapters, navigates across books, and supports full-Bible fuzzy search', async () => {
  const krv = JSON.parse(fs.readFileSync(new URL('../public/data/bible-krv.json', import.meta.url), 'utf8'));
  const kjv = JSON.parse(fs.readFileSync(new URL('../public/data/bible-kjv.json', import.meta.url), 'utf8'));
  setBibleData(krv, kjv);

  const stats = getBibleStats();
  assert.equal(stats.books, 66);
  assert.equal(stats.chapters, 1189);
  assert.equal(stats.verses, 31103);

  // Spot-check full chapters across OT and NT
  const gen1 = getChapterData('gen:1');
  assert.equal(gen1.verses.length, 31);
  assert.ok(gen1.verses[0].ko.includes('태초에 하나님이 천지를 창조하시니라'));
  assert.ok(gen1.verses[0].en.includes('In the beginning God created'));

  const psa119 = getChapterData('psa:119');
  assert.equal(psa119.verses.length, 176);

  const rev22 = getChapterData('rev:22');
  assert.equal(rev22.verses.length, 21);
  assert.ok(rev22.verses[20].ko.includes('아멘'));

  // Cross-book chapter stepping
  assert.equal(getAdjacentChapterKey('gen:50', 1), 'exo:1');
  assert.equal(getAdjacentChapterKey('exo:1', -1), 'gen:50');
  assert.equal(getAdjacentChapterKey('gen:1', -1), null);
  assert.equal(getAdjacentChapterKey('rev:22', 1), null);

  // Direct reference search
  const refHits = searchFullBible('요 3:16', { limit: 5 });
  assert.equal(refHits[0].item.action.chapterKey, 'jhn:3');
  assert.equal(refHits[0].item.action.verse, 16);

  // Full-Bible multi-token typo search
  const fuzzyHits = searchFullBible('하나님 세상 사량', { limit: 10 });
  assert.ok(fuzzyHits.some((r) => r.item.id === 'verse:jhn:3:16' || r.item.id === 'chapter:jhn:3'));

  // Full-Bible chosung search
  const choHits = searchFullBible('ㅇㅎㅂㅇ', { limit: 10 });
  assert.ok(choHits.some((r) => r.item.title.includes('요한복음')));

  // Verify deleted datasets are no longer exported from data.js
  const dataMod = await import('../public/js/data.js');
  assert.equal('DICTIONARY' in dataMod, false);
  assert.equal('GOSPEL_LETTERS' in dataMod, false);
  assert.equal('NEW_BELIEVER_GUIDE' in dataMod, false);
});

test('Hybrid 1-645 Korean Hymnal index loads all 645 entries, supports unified/fuzzy search, and strictly validates YouTube URLs', async () => {
  const {
    OFFICIAL_HYMN_YOUTUBE_CHANNEL_ID,
    setHymnIndexData,
    getHymnIndexStatus,
    getHymnEntry,
    searchHymnCatalog,
    extractYoutubeVideoId,
    buildYoutubeEmbedUrl,
    buildYoutubeSearchUrl,
    buildOfficialHymnChannelSearchUrl
  } = await import('../public/js/hymnCatalog.js');

  const rawIndex = JSON.parse(
    fs.readFileSync(new URL('../public/data/hymns-index.json', import.meta.url), 'utf8')
  );
  assert.equal(rawIndex.length, 645);
  for (let i = 0; i < 645; i++) {
    assert.equal(rawIndex[i].n, i + 1, `Expected hymn number ${i + 1}`);
    assert.ok(typeof rawIndex[i].t === 'string' && rawIndex[i].t.trim().length > 0);
    assert.equal('lyrics' in rawIndex[i], false, 'Copyrighted lyrics must not be stored in hymns-index.json');
  }

  setHymnIndexData(rawIndex);
  const status = getHymnIndexStatus();
  assert.equal(status.count, 645);
  assert.equal(status.isComplete, true);

  // Spot checks across full 1..645 range
  assert.equal(getHymnEntry(1).title, '만복의 근원 하나님');
  assert.equal(getHymnEntry(305).oldNumber, 405);
  assert.equal(getHymnEntry(305).hasBuiltInScore, true);
  assert.equal(getHymnEntry(94).title, '주 예수보다 더 귀한 것은 없네');
  assert.equal(getHymnEntry(94).hasBuiltInScore, false);
  assert.equal(getHymnEntry(645).title, '아멘');

  // Search by new number, unified number, chosung, and typo
  const numHits = searchHymnCatalog('305');
  assert.equal(numHits[0].entry.number, 305);

  const unifiedHits = searchHymnCatalog('통일405');
  assert.equal(unifiedHits[0].entry.number, 305);

  const nonBuiltInHits = searchHymnCatalog('주 예수보다 더 귀한');
  assert.ok(nonBuiltInHits.some((r) => r.entry.number === 94));

  const typoHits = searchHymnCatalog('할레루야');
  assert.ok(typoHits.length > 0);

  // Strict YouTube ID extraction & XSS rejection
  assert.equal(extractYoutubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYoutubeVideoId('https://youtu.be/dQw4w9WgXcQ?t=12'), 'dQw4w9WgXcQ');
  assert.equal(extractYoutubeVideoId('https://www.youtube.com/embed/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYoutubeVideoId('https://www.youtube.com/shorts/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYoutubeVideoId('dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYoutubeVideoId('https://evil.example/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(extractYoutubeVideoId('javascript:alert(1)'), null);
  assert.equal(extractYoutubeVideoId('too-short'), null);
  assert.equal(buildYoutubeEmbedUrl('dQw4w9WgXcQ'), 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0');
  assert.equal(buildYoutubeEmbedUrl('https://evil.example/watch?v=dQw4w9WgXcQ'), null);

  const ytUrl = buildYoutubeSearchUrl(getHymnEntry(94), 'sheet_piano');
  assert.ok(ytUrl.startsWith('https://www.youtube.com/results?search_query='));
  assert.ok(decodeURIComponent(ytUrl).includes('94장'));

  const officialYtUrl = buildOfficialHymnChannelSearchUrl(getHymnEntry(305));
  assert.equal(
    officialYtUrl,
    `https://www.youtube.com/channel/${OFFICIAL_HYMN_YOUTUBE_CHANNEL_ID}/search?query=${encodeURIComponent('305장 나 같은 죄인 살리신')}`
  );

  // Verify HTTP serving of /data/hymns-index.json
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    const res = await fetch(`http://127.0.0.1:${port}/data/hymns-index.json`);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.length, 645);
  } finally {
    server.close();
  }
});

test('Piano playback planner prioritizes Soprano vocal melody for sing-along across all modes', async () => {
  const { default: abcjs } = await import('abcjs');
  const { HYMN_ABC_SCORES } = await import('../public/js/hymnScores.js');
  const { buildPianoPlaybackPlan } = await import('../public/js/audioPlayer.js');

  const parsed = abcjs.parseOnly(HYMN_ABC_SCORES[305].abc)[0];
  const tracks = parsed.setUpAudio().tracks;

  // 1. Default melodyLead: melody strikes first on melody bus and is >= 2.5x louder than every accompaniment voice
  const lead = buildPianoPlaybackPlan(tracks, { style: 'melodyLead', baseBpm: 82 });
  const leadMelodies = lead.events.filter((e) => e.role === 'melody');
  const leadAccomp = lead.events.filter((e) => e.role !== 'melody');
  assert.ok(leadMelodies.length > 0 && leadAccomp.length > 0);
  assert.ok(leadMelodies.every((e) => e.bus === 'melody' && e.vel === 1.0));
  assert.ok(leadAccomp.every((e) => e.bus === 'accompaniment' && e.vel <= 0.35));
  assert.ok(leadMelodies[0].startSec <= leadAccomp[0].startSec);

  // 2. melodyOnly: 100% vocal melody notes, zero harmony notes
  const only = buildPianoPlaybackPlan(tracks, { style: 'melodyOnly', baseBpm: 82 });
  assert.ok(only.events.length > 0);
  assert.ok(only.events.every((e) => e.role === 'melody' && e.bus === 'melody'));

  // 3. chord & arpeggio: melody still strictly leads every harmony voice
  for (const style of ['chord', 'arpeggio']) {
    const plan = buildPianoPlaybackPlan(tracks, { style, baseBpm: 82 });
    const melMin = Math.min(...plan.events.filter((e) => e.role === 'melody').map((e) => e.vel));
    const accMax = Math.max(...plan.events.filter((e) => e.role !== 'melody').map((e) => e.vel));
    assert.ok(melMin > accMax * 2.0, `${style} melody (${melMin}) should clearly lead accompaniment (${accMax})`);
  }

  // 4. Verify repeated Play -> Stop -> Play -> Stop -> Play creates fresh sessions and schedules new notes every time
  const { AudioEngine } = await import('../public/js/audioPlayer.js');
  let startedOscCount = 0;
  const mockParam = () => ({
    value: 1,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    cancelScheduledValues() {}
  });
  const mockNode = () => ({
    gain: mockParam(),
    frequency: mockParam(),
    Q: mockParam(),
    pan: mockParam(),
    threshold: mockParam(),
    knee: mockParam(),
    ratio: mockParam(),
    attack: mockParam(),
    release: mockParam(),
    connect() {},
    disconnect() {},
    start() { startedOscCount++; },
    stop() {},
    onended: null
  });
  const fakeCtx = {
    state: 'running',
    currentTime: 0,
    sampleRate: 44100,
    destination: {},
    resume: () => Promise.resolve(),
    createGain: mockNode,
    createDynamicsCompressor: mockNode,
    createBiquadFilter: mockNode,
    createStereoPanner: mockNode,
    createConvolver: () => ({ ...mockNode(), buffer: null }),
    createBuffer: (_, len) => ({ getChannelData: () => new Float32Array(len) }),
    createOscillator: mockNode,
    createBufferSource: () => ({ ...mockNode(), buffer: null })
  };

  const prevWindow = globalThis.window;
  globalThis.window = { AudioContext: function () { return fakeCtx; } };
  try {
    const engine = new AudioEngine();
    const stateHistory = [];
    const onStateChange = (id) => stateHistory.push(id);

    // Cycle 1: Play -> Stop
    const ok1 = engine.playHymnFromAbc(305, parsed, { style: 'melodyLead', onStateChange });
    assert.equal(ok1, true);
    assert.equal(engine.playingHymnId, 305);
    const countAfterPlay1 = startedOscCount;
    assert.ok(countAfterPlay1 > 0, 'First play must schedule notes');

    engine.stopHymn();
    assert.equal(engine.playingHymnId, null);

    // Cycle 2: Play again immediately after Stop -> must schedule fresh notes
    fakeCtx.currentTime += 1.0;
    const ok2 = engine.playHymnFromAbc(305, parsed, { style: 'melodyLead', onStateChange });
    assert.equal(ok2, true);
    assert.equal(engine.playingHymnId, 305);
    assert.ok(startedOscCount > countAfterPlay1, 'Restart after stop must schedule fresh notes');

    // Cycle 3: Toggle stop via playHymnFromAbc, then play a 3rd time in melodyOnly
    const stoppedViaToggle = engine.playHymnFromAbc(305, parsed, { style: 'melodyLead', onStateChange });
    assert.equal(stoppedViaToggle, false);
    assert.equal(engine.playingHymnId, null);

    const countBeforePlay3 = startedOscCount;
    fakeCtx.currentTime += 0.5;
    const ok3 = engine.playHymnFromAbc(305, parsed, { style: 'melodyOnly', onStateChange });
    assert.equal(ok3, true);
    assert.equal(engine.playingHymnId, 305);
    assert.ok(startedOscCount > countBeforePlay3, 'Third play after toggle stop must schedule fresh notes');

    // Cycle 4: Sheet click timing lookup + mid-playback seek (forcePlay) + live highlight sync
    const { resolveClickedNoteTiming, midiToNoteLabel } = await import('../public/js/audioPlayer.js');
    assert.equal(midiToNoteLabel(67), '솔4 (G4)');
    const voiceNotes = parsed.lines[0].staff[0].voices[0].filter((el) => el.el_type === 'note');
    assert.ok(voiceNotes.length >= 4);
    const clicked = resolveClickedNoteTiming(parsed, voiceNotes[3], { tempoScale: 1.0, transpose: 2, baseBpm: 82 });
    assert.ok(clicked && clicked.startSec > 0 && clicked.pitches.length > 0);

    const highlightSnapshots = [];
    const jumped = engine.playHymnFromAbc(305, parsed, {
      style: 'melodyLead',
      transpose: 2,
      startOffsetSec: clicked.startSec,
      forcePlay: true,
      onStateChange,
      onHighlightKeys: (keys) => highlightSnapshots.push(keys)
    });
    assert.equal(jumped, true);
    assert.equal(engine.playingHymnId, 305);
    assert.ok(highlightSnapshots.length >= 1 && highlightSnapshots[0].length >= 1, 'Should highlight active playing note');

    engine.stopHymn();
    assert.deepEqual(highlightSnapshots[highlightSnapshots.length - 1], [], 'Stop must clear active note highlights');
  } finally {
    globalThis.window = prevWindow;
  }
});



