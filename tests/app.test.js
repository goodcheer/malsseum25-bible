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
  parseWorshipOrderText,
  verifyHapdongDenomination,
  extractBibleRef,
  extractHymnNumber
} from '../public/js/worshipParser.js';
import fs from 'node:fs';
import {
  BIBLE_CHAPTERS,
  BIBLE_BOOKS,
  HYMNS,
  INITIAL_WORSHIP_ORDERS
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
  for (const o of INITIAL_WORSHIP_ORDERS) {
    items.push({
      id: `o:${o.id}`,
      type: 'worship',
      title: o.title,
      subtitle: o.category,
      body: o.steps.map((s) => `${s.title} ${s.content}`).join(' '),
      tags: ['예배순서지', o.category]
    });
  }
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

test('Worship order parser enforces 대한예수교장로회(합동) verification and extracts liturgy steps, Bible refs, and Hymn numbers', () => {
  // 1. Valid Hapdong order passes
  const hapdongSample = `
    [대한예수교장로회(합동) 분당우리교회] 어머니 3주기 추도예배 순서지
    1. 묵도: 다같이
    2. 사도신경
    3. 찬송 491장 저 높은 곳을 향하여
    4. 대표기도: 장남
    5. 성경봉독: 시편 23편 1-6절
    6. 말씀 나눔 및 회고: 인도자
    7. 찬송 608장 후일에 생명 그칠 때
    8. 주기도문
  `;

  const parsed = parseWorshipOrderText(hapdongSample);
  assert.equal(parsed.category, '추도예배');
  assert.equal(parsed.denomination, '대한예수교장로회(합동)');
  assert.equal(parsed.denominationVerified, true);
  assert.equal(parsed.steps.length, 8);
  assert.equal(parsed.steps[2].hymnNumber, 491);
  assert.equal(parsed.steps[4].bibleRef.chapterKey, 'psa:23');
  assert.equal(parsed.steps[6].hymnNumber, 608);

  // 2. Domain verification passes for gapck.org / woorichurch.org
  const domainOk = verifyHapdongDenomination({
    url: 'https://www.woorichurch.org/modu/s_board/read.asp?seq=419272',
    rawText: '1. 묵도\n2. 찬송 491장\n3. 주기도문'
  });
  assert.equal(domainOk.verified, true);
  assert.equal(domainOk.method, 'verified_domain');

  // 3. Other denomination is strictly rejected
  const otherDenom = verifyHapdongDenomination({
    rawText: '대한예수교장로회(통합) OO교회 추도예배 순서지\n1. 묵도\n2. 주기도문'
  });
  assert.equal(otherDenom.verified, false);
  assert.equal(otherDenom.code, 'OTHER_DENOMINATION');

  assert.throws(
    () => parseWorshipOrderText('기독교대한감리회 OO교회 추도예배\n1. 묵도\n2. 주기도문'),
    (err) => err.code === 'OTHER_DENOMINATION'
  );

  // 4. Unverified church without Hapdong proof is strictly rejected
  assert.throws(
    () => parseWorshipOrderText('어느 교회 추도예배 순서지\n1. 묵도\n2. 찬송 491장\n3. 주기도문'),
    (err) => err.code === 'UNVERIFIED_DENOMINATION'
  );

  assert.equal(extractBibleRef('요한복음 14:1-6').chapterKey, 'jhn:14');
  assert.equal(extractHymnNumber('새찬송가 305장 나 같은 죄인 살리신'), 305);
});

test('PWA HTTP Server serves static assets, enforces Hapdong denomination on liturgy APIs, and blocks SSRF', async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const home = await fetch(`${base}/`);
    assert.equal(home.status, 200);
    const html = await home.text();
    assert.ok(html.includes('말씀25'));

    const catalog = await fetch(`${base}/api/worship-orders/catalog`);
    assert.equal(catalog.status, 200);
    const catJson = await catalog.json();
    assert.equal(catJson.denominationPolicy, '대한예수교장로회(합동)');
    assert.ok(Array.isArray(catJson.orders) && catJson.orders.length >= 4);

    // Valid Hapdong text returns 200
    const parsedRes = await fetch(`${base}/api/worship-orders/parse-text`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: '대한예수교장로회(합동) 사랑의교회 아버님 기일 추도예배\n1. 묵도\n2. 찬송 338장\n3. 성경봉독: 요한복음 14장 1-6절\n4. 주기도문'
      })
    });
    assert.equal(parsedRes.status, 200);
    const parsedJson = await parsedRes.json();
    assert.equal(parsedJson.order.category, '추도예배');
    assert.equal(parsedJson.order.denomination, '대한예수교장로회(합동)');
    assert.equal(parsedJson.order.denominationVerified, true);
    assert.equal(parsedJson.order.steps[1].hymnNumber, 338);
    assert.equal(parsedJson.order.steps[2].bibleRef.chapterKey, 'jhn:14');

    // Non-Hapdong (통합) text returns 422
    const rejectedOther = await fetch(`${base}/api/worship-orders/parse-text`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: '대한예수교장로회(통합) OO교회 추도예배\n1. 묵도\n2. 주기도문'
      })
    });
    assert.equal(rejectedOther.status, 422);
    const rejJson = await rejectedOther.json();
    assert.equal(rejJson.code, 'OTHER_DENOMINATION');

    // Unverified church returns 422
    const rejectedUnverified = await fetch(`${base}/api/worship-orders/parse-text`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: '일반 추도예배 순서지\n1. 묵도\n2. 주기도문'
      })
    });
    assert.equal(rejectedUnverified.status, 422);

    const ssrf = await fetch(`${base}/api/worship-orders/fetch-url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'http://127.0.0.1:8080/secret' })
    });
    assert.equal(ssrf.status, 400);
  } finally {
    server.close();
  }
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
    setHymnIndexData,
    getHymnIndexStatus,
    getHymnEntry,
    searchHymnCatalog,
    extractYoutubeVideoId,
    buildYoutubeEmbedUrl,
    buildYoutubeSearchUrl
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



