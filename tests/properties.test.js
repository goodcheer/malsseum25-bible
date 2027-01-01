/**
 * Property-Based Regression Test Suite for Every Bug Fixed in 말씀25 (Bible Unified App)
 *
 * Each property test corresponds directly to a real historical bug fixed during development
 * and verifies universal invariants across randomized inputs, edge cases, and state sequences.
 * Replay any failure deterministically with: PBT_SEED=<seed> npm test
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { arb, assertProperty } from './pbt.js';
import {
  toJamo,
  extractChosung,
  isChosungOnly,
  editDistance,
  scoreTokenAgainstText,
  fuzzySearchItems
} from '../public/js/fuzzySearch.js';
import { BookmarkStore, HIGHLIGHT_COLORS, sanitizeImportedBookmark } from '../public/js/bookmarks.js';
import {
  BIBLE_BOOKS,
  HYMNS
} from '../public/js/data.js';
import {
  setBibleData,
  hasChapterKey,
  getChapterData,
  getAdjacentChapterKey,
  parseBibleReference
} from '../public/js/bibleLoader.js';
import {
  WORSHIP_SOURCES,
  WORSHIP_TOPICS,
  WORSHIP_DENOMINATIONS,
  EMBEDDABLE_DOMAINS,
  isDomainEmbeddable,
  isNewYearSeasonDate,
  classifyWorshipTopics,
  filterDirectoryItems,
  normalizeDirectoryItem,
  isSafeExternalUrl,
  makeSafeItemId
} from '../server/worshipDirectory.js';
import {
  OFFICIAL_HYMN_CHANNEL_NAME,
  OFFICIAL_HYMN_YOUTUBE_CHANNEL_ID,
  setHymnIndexData,
  getHymnEntry,
  searchHymnCatalog,
  extractYoutubeVideoId,
  buildYoutubeEmbedUrl,
  buildYoutubeWatchUrl,
  buildYoutubeSearchUrl,
  buildOfficialHymnChannelSearchUrl,
  resolveHymnVideo
} from '../public/js/hymnCatalog.js';
import { parseScriptureRefRange, extractWorshipReferences } from '../public/js/worshipLocalParser.js';
import { createRouter } from '../public/js/router.js';
import { createServer } from '../server.js';

// Load full static datasets once for all property tests
const KRV_DATA = JSON.parse(fs.readFileSync(new URL('../public/data/bible-krv.json', import.meta.url), 'utf8'));
const KJV_DATA = JSON.parse(fs.readFileSync(new URL('../public/data/bible-kjv.json', import.meta.url), 'utf8'));
const HYMNS_INDEX = JSON.parse(fs.readFileSync(new URL('../public/data/hymns-index.json', import.meta.url), 'utf8'));
const readJsDir = (relDir) => {
  const dirUrl = new URL(relDir, import.meta.url);
  if (!fs.existsSync(dirUrl)) return '';
  return fs
    .readdirSync(dirUrl, { withFileTypes: true })
    .flatMap((entry) => {
      const childRel = `${relDir}/${entry.name}`;
      if (entry.isDirectory()) return [readJsDir(childRel)];
      if (entry.isFile() && entry.name.endsWith('.js')) {
        return [fs.readFileSync(new URL(childRel, import.meta.url), 'utf8')];
      }
      return [];
    })
    .join('\n');
};

const APP_JS_SOURCE = fs.readFileSync(new URL('../public/js/app.js', import.meta.url), 'utf8');
const STATE_JS_SOURCE = fs.readFileSync(new URL('../public/js/state.js', import.meta.url), 'utf8');
const DOM_JS_SOURCE = fs.readFileSync(new URL('../public/js/ui/dom.js', import.meta.url), 'utf8');
const UI_JS_SOURCE = [
  APP_JS_SOURCE,
  STATE_JS_SOURCE,
  readJsDir('../public/js/ui'),
  readJsDir('../public/js/views')
].join('\n');
const ALL_PUBLIC_JS_SOURCE = readJsDir('../public/js');
const INDEX_HTML_SOURCE = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const SW_JS_SOURCE = fs.readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
const PACKAGE_JSON = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

setBibleData(KRV_DATA, KJV_DATA);
setHymnIndexData(HYMNS_INDEX);

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); }
  };
}

/* ============================================================================
 * PROPERTY 1 (Bug #1): Korean IME Jamo Splitting & Fuzzy Search Metric Laws
 * Historical bug: Search boxes called full render() during Hangul composition,
 * splitting syllables into detached Jamo; fuzzy scoring needed to stay bounded,
 * symmetric, and resilient to partial Jamo / Chosung / typos.
 * ============================================================================ */
test('Property 1 [Bug #1]: IME-safe in-place search wiring & Hangul Jamo/Chosung/editDistance metric invariants', async () => {
  // Structural UI invariant: all 5 search inputs are wired via shared IME-safe bindImeInput helper
  for (const inputId of ['fuzzy-search-input', 'bm-search-input', 'hymn-search-input', 'admin-user-search', 'worship-search-input']) {
    assert.ok(UI_JS_SOURCE.includes(inputId), `Expected search input #${inputId} in UI sources`);
  }
  assert.ok(
    DOM_JS_SOURCE.includes('export function bindImeInput') &&
      /addEventListener\(['"]compositionend['"]/.test(DOM_JS_SOURCE),
    'Expected bindImeInput in public/js/ui/dom.js to register compositionend listener'
  );
  for (const viewFile of ['search.js', 'bookmarks.js', 'hymns.js', 'admin.js', 'worship.js']) {
    const src = fs.readFileSync(new URL(`../public/js/views/${viewFile}`, import.meta.url), 'utf8');
    assert.ok(src.includes('bindImeInput('), `Expected views/${viewFile} to wire search via bindImeInput()`);
  }

  // Metric laws for editDistance & toJamo across random Hangul/ASCII strings
  await assertProperty(
    arb.record({
      a: arb.oneOf(arb.hangulWord({ minLength: 1, maxLength: 6 }), arb.asciiWord({ minLength: 1, maxLength: 8 })),
      b: arb.oneOf(arb.hangulWord({ minLength: 1, maxLength: 6 }), arb.asciiWord({ minLength: 1, maxLength: 8 })),
      prefix: arb.hangulWord({ minLength: 1, maxLength: 3 }),
      suffix: arb.hangulWord({ minLength: 1, maxLength: 3 })
    }),
    ({ a, b, prefix, suffix }) => {
      const ja = toJamo(a);
      const jb = toJamo(b);

      // Idempotence of toJamo on decomposed Jamo
      assert.equal(toJamo(ja), ja);

      // Identity & symmetry of Damerau-Levenshtein editDistance
      assert.equal(editDistance(ja, ja), 0);
      assert.equal(editDistance(ja, jb), editDistance(jb, ja));
      assert.ok(editDistance(ja, jb) >= Math.abs(ja.length - jb.length));

      // Early-exit maxDist soundness: if trueDist <= maxDist, cutoff returns exact trueDist; else > maxDist
      const trueDist = editDistance(ja, jb);
      for (const limit of [0, 1, 2, 3]) {
        const bounded = editDistance(ja, jb, limit);
        if (trueDist <= limit) {
          assert.equal(bounded, trueDist);
        } else {
          assert.ok(bounded > limit);
        }
      }

      // Chosung extraction & score monotonicity on sentences containing `a`
      const sentence = `${prefix} ${a} ${suffix}`;
      const exact = scoreTokenAgainstText(a, sentence);
      assert.ok(exact.score >= 0.96 && exact.score <= 1.0, `Exact match should score >=0.96, got ${exact.score}`);

      if (/^[가-힣]+$/.test(a)) {
        const cho = extractChosung(a);
        assert.equal(isChosungOnly(cho), true);
        const choRes = scoreTokenAgainstText(cho, sentence);
        assert.ok(choRes.score >= 0.9 && choRes.score <= exact.score);

        // Partial mid-composition Jamo prefix (simulating user still typing Hangul)
        if (ja.length >= 2) {
          const partial = ja.slice(0, Math.min(ja.length, 3));
          const partialRes = scoreTokenAgainstText(partial, sentence);
          assert.ok(Number.isFinite(partialRes.score) && partialRes.score >= 0 && partialRes.score <= 1);
          assert.ok(partialRes.score >= 0.85, `Partial Jamo "${partial}" should match "${a}"`);
        }
      }

      // Score always bounded in [0, 1] and never NaN
      const arbitraryRes = scoreTokenAgainstText(b, sentence);
      assert.ok(Number.isFinite(arbitraryRes.score) && arbitraryRes.score >= 0 && arbitraryRes.score <= 1);
    },
    { runs: 150, seed: 1001 }
  );
});

/* ============================================================================
 * PROPERTY 2 (Bug #2): Per-Account Bookmark Isolation & Click-to-Navigate Validity
 * Historical bug: Bookmarks needed strict per-account separation and clicking any
 * saved Bible/Hymn bookmark had to resolve cleanly to the exact chapter/verse/hymn.
 * ============================================================================ */
test('Property 2 [Bug #2]: Per-account bookmark isolation, JSON round-trip, and click-to-navigate target resolution', async () => {
  const colorIds = HIGHLIGHT_COLORS.map((c) => c.id);
  const opArb = arb.record({
    account: arb.constantFrom('A', 'B'),
    kind: arb.constantFrom('bible', 'hymn'),
    action: arb.constantFrom('toggle', 'addOrUpdate', 'remove', 'highlight'),
    bookIdx: arb.integer(0, BIBLE_BOOKS.length - 1),
    chapterSeed: arb.integer(1, 150),
    verseSeed: arb.integer(1, 30),
    hymnNum: arb.integer(1, 645),
    color: arb.constantFrom(...colorIds),
    note: arb.hangulWord({ minLength: 2, maxLength: 6 })
  });

  await assertProperty(
    arb.array(opArb, { minLength: 5, maxLength: 20 }),
    (ops) => {
      // Isolated backing storage per user UID (mirrors CloudUserStore per-UID path separation)
      const storeA = new BookmarkStore(createMemoryStorage());
      const storeB = new BookmarkStore(createMemoryStorage());

      const snapshotB0 = storeB.exportJSON();
      const snapshotA0 = storeA.exportJSON();
      let mutatedA = false;
      let mutatedB = false;

      for (const op of ops) {
        const target = op.account === 'A' ? storeA : storeB;
        const other = op.account === 'A' ? storeB : storeA;
        const otherBefore = other.exportJSON();

        if (op.kind === 'bible') {
          const book = BIBLE_BOOKS[op.bookIdx];
          const ch = ((op.chapterSeed - 1) % book.chapters) + 1;
          const chKey = `${book.id}:${ch}`;
          const chData = getChapterData(chKey);
          const v = ((op.verseSeed - 1) % chData.verses.length) + 1;
          const refKey = `${chKey}:${v}`;
          const entry = {
            type: 'bible',
            refKey,
            chapterKey: chKey,
            verse: v,
            title: `${book.name} ${ch}:${v}`,
            content: chData.verses[v - 1].ko,
            color: op.color,
            note: op.note,
            tags: ['묵상']
          };

          if (op.action === 'toggle') target.toggle(entry);
          else if (op.action === 'addOrUpdate') target.addOrUpdate(entry);
          else if (op.action === 'remove') target.removeByRefKey(refKey);
          else target.setHighlight(refKey, op.color);
        } else {
          const hymn = getHymnEntry(op.hymnNum);
          const refKey = `hymn:${hymn.number}`;
          const entry = {
            type: 'hymn',
            refKey,
            hymnNumber: hymn.number,
            title: `새찬송가 ${hymn.number}장. ${hymn.title}`,
            content: hymn.title,
            note: op.note,
            tags: ['찬송']
          };
          if (op.action === 'toggle') target.toggle(entry);
          else if (op.action === 'addOrUpdate') target.addOrUpdate(entry);
          else if (op.action === 'remove') target.removeByRefKey(refKey);
        }

        // Strict isolation: operating on account A MUST NEVER mutate account B (and vice versa)
        assert.equal(other.exportJSON(), otherBefore);
        if (op.account === 'A') mutatedA = true;
        else mutatedB = true;
      }

      // Click-to-navigate target resolution invariant for every saved bookmark in both accounts
      for (const store of [storeA, storeB]) {
        for (const bm of store.list()) {
          if (bm.type === 'bible') {
            assert.equal(hasChapterKey(bm.chapterKey), true, `Bookmark chapterKey invalid: ${bm.chapterKey}`);
            const ch = getChapterData(bm.chapterKey);
            assert.ok(ch.verses.length > 0 && bm.verse >= 1 && bm.verse <= ch.verses.length);
          } else if (bm.type === 'hymn') {
            const num = bm.hymnNumber || parseInt(String(bm.refKey).split(':')[1], 10);
            const resolved = getHymnEntry(num);
            assert.ok(resolved && resolved.number === num && resolved.title.length > 0);
          }
        }

        // Export -> Import lossless round-trip, owner-free payload, and hymn youtubeUrl/content invariants
        const exported = store.exportJSON();
        const parsedExport = JSON.parse(exported);
        assert.equal(exported.includes('"ownerId"'), false, 'Exported JSON must never include ownerId');
        for (const eb of parsedExport.bookmarks) {
          assert.equal('ownerId' in eb, false);
          assert.equal('id' in eb, false);
          if (eb.type === 'hymn') {
            assert.equal('content' in eb, false, 'Exported hymn bookmark must omit static content');
            assert.ok(
              typeof eb.youtubeUrl === 'string' &&
                eb.youtubeUrl.startsWith(`https://www.youtube.com/channel/${OFFICIAL_HYMN_YOUTUBE_CHANNEL_ID}/search?query=`),
              `Exported hymn bookmark must include official YouTube redirect URL: ${eb.refKey}`
            );
          }
          // Even if an attacker injects a foreign ownerId/id, sanitizeImportedBookmark strips them
          const sanitized = sanitizeImportedBookmark({ ...eb, ownerId: 'forged_victim_uid', id: 'forged_victim_uid_x' });
          assert.equal('ownerId' in sanitized, false);
          assert.equal('id' in sanitized, false);
          assert.equal('youtubeUrl' in sanitized, false);
          if (eb.type === 'hymn') assert.ok(sanitized.content.length > 0);
        }

        const cloned = new BookmarkStore(createMemoryStorage());
        cloned.importJSON(exported);
        assert.deepEqual(
          cloned.list().map((b) => b.refKey),
          store.list().map((b) => b.refKey)
        );
      }

      if (!mutatedA) assert.equal(storeA.exportJSON(), snapshotA0);
      if (!mutatedB) assert.equal(storeB.exportJSON(), snapshotB0);
    },
    { runs: 80, seed: 1002 }
  );
});

/* ============================================================================
 * PROPERTY 3 (Bug #3): Live Worship Link Directory Invariants & Zero Content Parsing
 * Historical decision: Replaced dummy templates & Hapdong-only body parser with
 * a live link directory across verified orthodox denominations.
 * ============================================================================ */
test('Property 3 [Bug #3]: Live worship link directory enforces zero parsing, safe URLs, Firestore-safe IDs, and strict topic/denomination filters', async () => {
  // Static guards: legacy parser/importer deleted & dummy catalog removed
  assert.equal(fs.existsSync(new URL('../public/js/worshipParser.js', import.meta.url)), false);
  assert.equal(fs.existsSync(new URL('../public/js/ui/worshipImporter.js', import.meta.url)), false);
  const dataMod = await import('../public/js/data.js');
  assert.equal('INITIAL_WORSHIP_ORDERS' in dataMod, false);
  assert.equal('STANDARD_TEXTS' in dataMod, false);

  const validDenomGroups = new Set(WORSHIP_DENOMINATIONS.map((d) => d.id).filter((id) => id !== 'all'));
  const denomGroupList = [...validDenomGroups];
  const validTopicIds = new Set(WORSHIP_TOPICS.map((t) => t.id).filter((id) => id !== 'all'));

  const worshipDirSrc = fs.readFileSync(new URL('../server/worshipDirectory.js', import.meta.url), 'utf8');
  assert.equal(worshipDirSrc.includes('news.google.com'), false, 'Google News RSS must not be used');
  assert.equal(WORSHIP_TOPICS.some((t) => t.id === 'weekly'), false, 'weekly topic must be removed');

  for (const src of WORSHIP_SOURCES) {
    assert.equal(isSafeExternalUrl(src.url), true, `Source URL must be safe https: ${src.url}`);
    assert.ok(src.url.startsWith('https://'));
    assert.equal(src.url.includes('news.google.com'), false, `Source must not route through Google News: ${src.url}`);
    assert.notEqual(src.domain, 'news.google.com');
    assert.equal(src.id.endsWith('-weekly'), false, `Outline-only weekly source must be removed: ${src.id}`);
    assert.notEqual(src.defaultTopic, 'weekly', `Weekly bulletin source must be removed: ${src.id}`);
    assert.ok(src.domain && !src.domain.startsWith('www.'));
    assert.equal(validDenomGroups.has(src.denominationGroup), true);
    assert.equal(typeof src.extract, 'function');
  }

  // 3A. normalizeDirectoryItem rejects unsafe/SSRF/XSS URLs and never includes steps/body
  await assertProperty(
    arb.oneOf(
      arb.constantFrom(
        'javascript:alert(1)',
        'data:text/html,<script>alert(1)</script>',
        'file:///etc/passwd',
        'ftp://woorichurch.org/a.pdf',
        'http://localhost:8080/secret',
        'http://127.0.0.1/admin',
        'http://10.0.0.5/internal',
        'http://192.168.1.1/router',
        'http://169.254.169.254/latest/meta-data/'
      ),
      arb.record({
        host: arb.constantFrom('woorichurch.org', 'oryun.org', 'youngnak.net', 'jiguchon.or.kr', 'dskehc.org', 'kidok.com'),
        id: arb.integer(1, 99999),
        title: arb.hangulWord({ minLength: 2, maxLength: 8 }),
        denomGroup: arb.constantFrom(...denomGroupList)
      })
    ),
    (input) => {
      if (typeof input === 'string') {
        assert.equal(normalizeDirectoryItem({ sourceId: 's', title: '테스트', url: input }), null);
      } else {
        const item = normalizeDirectoryItem({
          sourceId: 'src',
          uniqueKey: `${input.id}-한글`,
          title: `<b>${input.title.normalize('NFD')}</b> 순서지`,
          url: `https://www.${input.host}/board/${input.id}`,
          denominationGroup: input.denomGroup,
          steps: [{ order: 1, title: 'should-not-exist' }],
          body: 'should-not-exist'
        });
        assert.ok(item);
        assert.equal('steps' in item, false);
        assert.equal('body' in item, false);
        assert.equal(item.domain, input.host);
        assert.equal(item.title.includes('<b>'), false);
        assert.equal(item.title, item.title.normalize('NFC'));
        assert.match(item.id, /^[a-zA-Z0-9_-]{1,75}$/);
        assert.ok((`worship:${item.id}`).length <= 90);
      }
    },
    { runs: 150, seed: 1003 }
  );

  // 3B. makeSafeItemId always produces Firestore-safe refKey suffix
  await assertProperty(
    arb.record({
      src: arb.oneOf(arb.asciiWord({ minLength: 1, maxLength: 20 }), arb.hangulWord({ minLength: 1, maxLength: 10 })),
      key: arb.oneOf(arb.asciiWord({ minLength: 1, maxLength: 60 }), arb.hangulWord({ minLength: 1, maxLength: 15 }))
    }),
    ({ src, key }) => {
      const id = makeSafeItemId(src, key);
      assert.match(id, /^[a-zA-Z0-9_-]{1,75}$/);
      assert.match(`worship:${id}`, /^[a-zA-Z0-9:_-]+$/);
      assert.ok(`worship:${id}`.length <= 90);
    },
    { runs: 120, seed: 1004 }
  );

  // 3C. Topic classification & strict denomination/topic filtering invariants
  const sampleTitles = [
    '2026 추석 명절 가정예배 순서지',
    '2026년 설 명절 추모 가정예배 순서지',
    '2026 송구영신예배 및 신년감사예배',
    '2026 성탄 감사예배 순서',
    '2026 부활절 특별예배',
    '일반 예배 모범'
  ];
  await assertProperty(
    arb.record({
      batch: arb.array(
        arb.record({
          title: arb.constantFrom(...sampleTitles),
          denomGroup: arb.constantFrom(...denomGroupList),
          defaultTopic: arb.constantFrom('family', 'holiday', 'memorial'),
          idNum: arb.integer(1, 500)
        }),
        { minLength: 5, maxLength: 20 }
      ),
      filterDenom: arb.constantFrom(...WORSHIP_DENOMINATIONS.map((d) => d.id)),
      filterTopic: arb.constantFrom(...WORSHIP_TOPICS.map((t) => t.id))
    }),
    ({ batch, filterDenom, filterTopic }) => {
      const items = batch.map((b) =>
        normalizeDirectoryItem({
          sourceId: 't',
          uniqueKey: String(b.idNum),
          title: b.title,
          url: `https://woorichurch.org/p/${b.idNum}`,
          denominationGroup: b.denomGroup,
          defaultTopic: b.defaultTopic
        })
      );
      for (const it of items) {
        assert.ok(Array.isArray(it.topics) && it.topics.length >= 1);
        assert.ok(it.topics.every((t) => validTopicIds.has(t)));
        assert.equal(validTopicIds.has(it.topic), true);
        assert.equal(classifyWorshipTopics(it.title, it.topic).topics.includes(it.topic), true);
      }

      const filtered = filterDirectoryItems(items, { denomination: filterDenom, topic: filterTopic });
      if (filterDenom !== 'all') {
        assert.ok(filtered.every((it) => it.denominationGroup === filterDenom));
      }
      if (filterTopic !== 'all') {
        assert.ok(filtered.every((it) => it.topics.includes(filterTopic)));
      }
    },
    { runs: 100, seed: 1005 }
  );
});

/* ============================================================================
 * PROPERTY 4 (Bug #4): Worship Order Tab Crash (`state.chapters`) & Full 66-Book Navigation
 * Historical bug: Stale `state.chapters[...]` reference crashed renderWorship().
 * Also verifies total bijection across all 1,189 chapters and valid cross-links.
 * ============================================================================ */
test('Property 4 [Bug #4]: Zero stale state.chapters references, exact hasChapterKey bounds, and 1,189-chapter navigation bijection', async () => {
  // Static guard: stale `state.chapters` must never reappear in any public/js file
  assert.equal(/\bstate\.chapters\b/.test(ALL_PUBLIC_JS_SOURCE), false, 'Stale state.chapters reference found in public/js');

  // Randomized bounds + bidirectional stepping bijection + reference parsing across all 66 books
  await assertProperty(
    arb.record({
      bookIdx: arb.integer(0, BIBLE_BOOKS.length - 1),
      chOffset: arb.integer(-2, 155),
      includeVerse: arb.boolean()
    }),
    ({ bookIdx, chOffset, includeVerse }) => {
      const book = BIBLE_BOOKS[bookIdx];
      const key = `${book.id}:${chOffset}`;
      const expectedValid = chOffset >= 1 && chOffset <= book.chapters;
      assert.equal(hasChapterKey(key), expectedValid);

      // Unknown book IDs must always be rejected
      assert.equal(hasChapterKey(`unknown:${Math.max(1, chOffset)}`), false);

      if (expectedValid) {
        const chData = getChapterData(key);
        assert.equal(chData.bookId, book.id);
        assert.equal(chData.chapter, chOffset);
        assert.ok(chData.verses.length > 0);

        // Bidirectional stepping bijection across book boundaries
        const next = getAdjacentChapterKey(key, +1);
        const prev = getAdjacentChapterKey(key, -1);
        if (next) assert.equal(getAdjacentChapterKey(next, -1), key);
        if (prev) assert.equal(getAdjacentChapterKey(prev, +1), key);

        // Direct reference parser round-trip
        const refStr = includeVerse ? `${book.name} ${chOffset}:1` : `${book.abbr} ${chOffset}장`;
        const parsedRef = parseBibleReference(refStr);
        assert.ok(parsedRef && parsedRef.book.id === book.id && parsedRef.chapter === chOffset);
      }
    },
    { runs: 250, seed: 1006 }
  );
});

/* ============================================================================
 * PROPERTY 5 (Bug #5): Hymn Catalog (`hasHymnScore`/`builtIn.verses`) & YouTube XSS Sanitizer
 * Historical bug: Missing `hasHymnScore` export & `.verses` typo broke hymn catalog;
 * YouTube URLs needed strict 11-char ID + host allowlist to block XSS/untrusted embeds.
 * ============================================================================ */
test('Property 5 [Bug #5]: 1~645 Hymn catalog lookup/search invariants & YouTube embed sanitizer', async () => {
  const YT_CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-';

  // 5A. Every hymn 1..645 resolves cleanly with rank-1 numeric search & official YouTube URL
  await assertProperty(
    arb.integer(1, 645),
    (num) => {
      const entry = getHymnEntry(num);
      assert.ok(entry && entry.number === num && entry.title.length > 0);
      assert.ok(entry.officialVideoId && /^[a-zA-Z0-9_-]{11}$/.test(entry.officialVideoId), `Hymn ${num} missing officialVideoId`);
      const officialVideo = resolveHymnVideo(entry, null);
      assert.ok(
        officialVideo &&
          officialVideo.source === 'official' &&
          officialVideo.channelName === OFFICIAL_HYMN_CHANNEL_NAME &&
          officialVideo.embedUrl === `https://www.youtube-nocookie.com/embed/${entry.officialVideoId}?rel=0`
      );
      const customVideo = resolveHymnVideo(entry, { youtubeId: 'dQw4w9WgXcQ', channelName: '테스트' });
      assert.ok(customVideo && customVideo.source === 'custom' && customVideo.youtubeId === 'dQw4w9WgXcQ');
      if (entry.builtIn) {
        assert.ok(Array.isArray(entry.builtIn.lyrics) && entry.builtIn.lyrics.length > 0);
        assert.equal(entry.builtIn.verses, undefined);
      }

      const hits = searchHymnCatalog(String(num));
      assert.ok(hits.length > 0 && hits[0].entry.number === num && hits[0].score === 1.0);

      for (const mode of ['sheet_piano', 'piano_mr', 'lyrics_worship']) {
        const url = buildYoutubeSearchUrl(entry, mode);
        assert.ok(url.startsWith('https://www.youtube.com/results?search_query='));
        assert.ok(decodeURIComponent(url).includes(`${num}장`));
      }

      const officialUrl = buildOfficialHymnChannelSearchUrl(entry);
      assert.ok(officialUrl.startsWith(`https://www.youtube.com/channel/${OFFICIAL_HYMN_YOUTUBE_CHANNEL_ID}/search?query=`));
      const decodedOfficial = decodeURIComponent(officialUrl);
      assert.ok(decodedOfficial.includes(`${num}장`) && decodedOfficial.includes(entry.title));
    },
    { runs: 200, seed: 1007 }
  );

  // 5B. Valid 11-char YouTube IDs round-trip across every allowed URL format
  await assertProperty(
    arb.record({
      id: arb.stringOf(YT_CHARS, { minLength: 11, maxLength: 11 }),
      format: arb.constantFrom('bare', 'watch', 'youtu.be', 'embed', 'shorts', 'live', 'mobile', 'music', 'nocookie'),
      extraParam: arb.asciiWord({ minLength: 2, maxLength: 6 })
    }),
    ({ id, format, extraParam }) => {
      let input = id;
      if (format === 'watch') input = `https://www.youtube.com/watch?v=${id}&t=${extraParam}`;
      else if (format === 'youtu.be') input = `https://youtu.be/${id}?si=${extraParam}`;
      else if (format === 'embed') input = `https://www.youtube.com/embed/${id}`;
      else if (format === 'shorts') input = `https://www.youtube.com/shorts/${id}`;
      else if (format === 'live') input = `https://www.youtube.com/live/${id}`;
      else if (format === 'mobile') input = `https://m.youtube.com/watch?v=${id}`;
      else if (format === 'music') input = `https://music.youtube.com/watch?v=${id}`;
      else if (format === 'nocookie') input = `https://www.youtube-nocookie.com/embed/${id}`;

      assert.equal(extractYoutubeVideoId(input), id);
      assert.equal(buildYoutubeEmbedUrl(input), `https://www.youtube-nocookie.com/embed/${id}?rel=0`);
      assert.equal(buildYoutubeWatchUrl(input), `https://www.youtube.com/watch?v=${id}`);
    },
    { runs: 150, seed: 1008 }
  );

  // 5C. Untrusted hosts, XSS payloads, and invalid ID lengths are ALWAYS rejected
  await assertProperty(
    arb.oneOf(
      arb.stringOf(YT_CHARS, { minLength: 1, maxLength: 10 }),
      arb.stringOf(YT_CHARS, { minLength: 12, maxLength: 18 }),
      arb.record({
        host: arb.constantFrom('evil.com', 'youtube.com.evil.org', 'notyoutube.com', 'localhost', '127.0.0.1'),
        id: arb.stringOf(YT_CHARS, { minLength: 11, maxLength: 11 })
      }).map(({ host, id }) => `https://${host}/watch?v=${id}`),
      arb.constantFrom(
        'javascript:alert(1)',
        'data:text/html,<script>alert(1)</script>',
        'vbscript:msgbox(1)',
        'https://www.youtube.com/watch?v=<script>123',
        'https://www.youtube.com/watch?v=abc"onclick=1'
      )
    ),
    (badInput) => {
      assert.equal(extractYoutubeVideoId(badInput), null, `Should reject malicious/invalid YouTube input: ${badInput}`);
      assert.equal(buildYoutubeEmbedUrl(badInput), null);
      assert.equal(buildYoutubeWatchUrl(badInput), null);
    },
    { runs: 150, seed: 1009 }
  );
});

/* ============================================================================
 * PROPERTY 6 (New Year Family Worship & Embeddable Domain Metadata)
 * Historical bug: 송구영신 tab had 0 items on Jan 1 because excludeRe blocked
 * 가정예배지 posts containing 송구영신 and weekly Dec 26-Jan 7 family sheets were
 * not seasonally tagged into newyear.
 * ============================================================================ */
test('Property 6: New Year seasonal tagging (Dec 26–Jan 7), keyword classification & embeddable domain flags', async () => {
  assert.equal(EMBEDDABLE_DOMAINS.size, 13);
  for (const allowed of ['woorichurch.org', 'pckworld.com', 'duranno.com', 'godpia.com', 'yhdch.org']) {
    assert.equal(isDomainEmbeddable(allowed), true);
  }
  for (const blocked of ['kmib.co.kr', 'bskorea.or.kr', 'dreamforestchurch.org', 'hanyoung.org', 'dskehc.org']) {
    assert.equal(isDomainEmbeddable(blocked), false);
  }

  await assertProperty(
    arb.record({
      year: arb.integer(2023, 2028),
      month: arb.integer(1, 12),
      day: arb.integer(1, 28)
    }),
    ({ year, month, day }) => {
      const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const expected = (month === 12 && day >= 26) || (month === 1 && day <= 7);
      assert.equal(isNewYearSeasonDate(iso), expected);
      const cls = classifyWorshipTopics('[한 구절 가정예배] 주간 묵상', 'family', { publishedAt: iso });
      assert.equal(cls.topics.includes('newyear'), expected);
    },
    { runs: 160, seed: 1010 }
  );
});

/* ============================================================================
 * PROPERTY 7 (Local Worship Reference Parser)
 * Ensures pasted text reliably parses valid Korean Bible verse ranges and
 * 1..645 hymn numbers while rejecting invalid ranges.
 * ============================================================================ */
test('Property 7: Local Korean scripture verse-range & 1..645 hymn parser soundness', async () => {
  await assertProperty(
    arb.record({
      bookIdx: arb.integer(0, BIBLE_BOOKS.length - 1),
      vStart: arb.integer(1, 15),
      vSpan: arb.integer(0, 10),
      hymnNum: arb.integer(1, 645),
      badHymn: arb.constantFrom(0, 646, 700, 999)
    }),
    ({ bookIdx, vStart, vSpan, hymnNum, badHymn }) => {
      const book = BIBLE_BOOKS[bookIdx];
      const vEnd = vStart + vSpan;
      const refStr = vSpan === 0 ? `${book.name} 1:${vStart}` : `${book.name} 1:${vStart}~${vEnd}`;
      const parsed = parseScriptureRefRange(refStr);
      assert.ok(parsed);
      assert.equal(parsed.chapterKey, `${book.id}:1`);
      assert.equal(parsed.verseStart, vStart);
      assert.equal(parsed.verseEnd, vEnd);

      const extracted = extractWorshipReferences(`본문: ${refStr}\n찬송: 새찬송가 ${hymnNum}장 / ${badHymn}장`);
      assert.ok(extracted.scriptures.some((s) => s.chapterKey === `${book.id}:1` && s.verseStart === vStart));
      assert.deepEqual(extracted.hymns, [hymnNum]);
    },
    { runs: 150, seed: 1011 }
  );
});

/* ============================================================================
 * PROPERTY 8 (Hierarchical Back-Gesture Router & Root Exit Guard)
 * Historical bug: Mobile back gesture immediately exited the web app because
 * no History API stack or root sentinel existed.
 * ============================================================================ */
test('Property 8: Randomized back-gesture sequences strictly unwind overlays -> subviews -> history -> root (bible) 2s exit guard', async () => {
  await assertProperty(
    arb.array(
      arb.constantFrom('nav_bible', 'nav_worship', 'nav_hymns', 'open_modal', 'open_companion', 'open_viewer', 'open_session', 'back'),
      { minLength: 8, maxLength: 24 }
    ),
    (ops) => {
      const mockState = {
        tab: 'bible',
        requestedTab: 'bible',
        activeChapterKey: 'psa:23',
        showBookPicker: false,
        selectedVerse: null,
        companion: { open: false },
        worshipSession: { open: false },
        externalViewer: { open: false }
      };
      let modalOpen = false;
      let clock = 10000;
      const toasts = [];
      const router = createRouter({
        state: mockState,
        render: () => {},
        hasOpenModal: () => modalOpen,
        closeActiveModal: () => { modalOpen = false; },
        showToast: (m) => toasts.push(m),
        win: { scrollY: 0, scrollTo: () => {}, addEventListener: () => {} },
        hist: { pushState: () => {}, replaceState: () => {}, back: () => {} },
        now: () => clock
      });

      for (const op of ops) {
        clock += 2500; // exceed 2s window between random ops so single back never exits unexpectedly
        if (op === 'nav_bible') {
          router.pushRoute('bible', 'jhn:3');
          mockState.tab = 'bible';
          mockState.activeChapterKey = 'jhn:3';
        } else if (op === 'nav_worship') {
          router.pushRoute('worship');
          mockState.tab = 'worship';
        } else if (op === 'nav_hymns') {
          router.pushRoute('hymns');
          mockState.tab = 'hymns';
        } else if (op === 'open_modal') {
          modalOpen = true;
        } else if (op === 'open_companion') {
          mockState.companion.open = true;
        } else if (op === 'open_viewer') {
          mockState.externalViewer.open = true;
        } else if (op === 'open_session') {
          mockState.worshipSession.open = true;
        } else if (op === 'back') {
          const hadAnyLayer =
            modalOpen ||
            mockState.companion.open ||
            mockState.worshipSession.open ||
            mockState.externalViewer.open ||
            router.getStackDepth() > 0 ||
            mockState.tab !== 'bible';
          const handled = router.handleBack();
          if (hadAnyLayer) {
            assert.equal(handled, true, 'Back gesture must NEVER exit while an overlay, subview, or history entry exists');
          } else {
            assert.equal(handled, true, 'First back at root after >2s must be absorbed by exit guard toast');
          }
        }
      }
    },
    { runs: 100, seed: 1012 }
  );
});

/* ============================================================================
 * PROPERTY 9 (Lightweight Cleanup & Deleted Features Invariants)
 * Verifies removed 11-hymn ABC/piano engine, low-quality TTS, 오늘 묵상
 * (today.js / devotionalDirectory.js), and default Korean-only Bible stay enforced.
 * ============================================================================ */
test('Property 9: Removed abcjs/piano/browser-TTS/today modules stay deleted and Bible defaults to Korean-only', () => {
  assert.equal(Boolean(PACKAGE_JSON.dependencies?.abcjs), false, 'abcjs dependency must stay removed');
  for (const removedFile of ['hymnScores.js', 'audioPlayer.js', 'ui/hymnSheet.js', 'views/today.js']) {
    assert.equal(
      fs.existsSync(new URL(`../public/js/${removedFile}`, import.meta.url)),
      false,
      `Removed module must not exist: public/js/${removedFile}`
    );
  }
  assert.equal(
    fs.existsSync(new URL('../server/devotionalDirectory.js', import.meta.url)),
    false,
    'Removed server/devotionalDirectory.js must stay deleted'
  );
  assert.match(STATE_JS_SOURCE, /showEnglish:\s*false/, 'Bible must default to Korean-only (showEnglish: false)');
  assert.equal(ALL_PUBLIC_JS_SOURCE.includes('speechSynthesis'), false, 'Low-quality browser speechSynthesis TTS must stay removed');
});

/* ============================================================================
 * PROPERTY 10 (Bug #11 & #12): Removed English PD Section, Cache-Busting Sync,
 * HTTP Cache-Control Policy, SSRF & Path Traversal Protection
 * Historical bugs:
 * - English PD resource card had to stay removed from Korean UI
 * - 1-hour HTTP cache & stale SW trapped users on outdated JS bundles
 * - Private/loopback SSRF & path traversal must always be blocked
 * ============================================================================ */
test('Property 10 [Bugs #11 & #12]: English PD UI removed, ?v=N/SW cache version synchronized, HTTP headers & SSRF/traversal hardened', async () => {
  // Bug #11: English PD resource card must not exist anywhere in public/js
  assert.equal(ALL_PUBLIC_JS_SOURCE.includes('FREE_PUBLIC_HYMN_RESOURCES'), false);
  assert.equal(ALL_PUBLIC_JS_SOURCE.includes('SmallChurchMusic'), false);
  assert.equal(ALL_PUBLIC_JS_SOURCE.includes('무료 공개(Public Domain) 찬송가 악보'), false);

  // Bug #12: index.html ?v=N and sw.js CACHE_NAME + CORE_ASSETS must always be in exact lockstep
  const cssVer = INDEX_HTML_SOURCE.match(/styles\.css\?v=(\d+)/)?.[1];
  const jsVer = INDEX_HTML_SOURCE.match(/app\.bundle\.js\?v=(\d+)/)?.[1];
  const swCacheVer = SW_JS_SOURCE.match(/bible25-unified-v(\d+)/)?.[1];
  const swCssVer = SW_JS_SOURCE.match(/styles\.css\?v=(\d+)/)?.[1];
  const swJsVer = SW_JS_SOURCE.match(/app\.bundle\.js\?v=(\d+)/)?.[1];
  assert.ok(cssVer && jsVer && swCacheVer && swCssVer && swJsVer);
  assert.equal(cssVer, jsVer);
  assert.equal(cssVer, swCacheVer);
  assert.equal(cssVer, swCssVer);
  assert.equal(cssVer, swJsVer);

  // Live HTTP server property checks (cache headers, SSRF blocking, path traversal)
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 10A. Cache-Control policy across randomized URLs and query cache-busters
    await assertProperty(
      arb.record({
        target: arb.constantFrom('root', 'index', 'sw', 'bundle', 'css', 'data', 'api', 'spa'),
        ver: arb.integer(1, 999),
        slug: arb.asciiWord({ minLength: 3, maxLength: 10 })
      }),
      async ({ target, ver, slug }) => {
        const pathMap = {
          root: '/',
          index: '/index.html',
          sw: '/sw.js',
          bundle: `/dist/app.bundle.js?v=${ver}`,
          css: `/css/styles.css?v=${ver}`,
          data: '/data/hymns-index.json',
          api: '/api/health',
          spa: `/nonexistent-${slug}`
        };
        const res = await fetch(`${base}${pathMap[target]}`);
        assert.equal(res.status, 200);
        const cc = res.headers.get('cache-control') || '';

        if (target === 'root' || target === 'index' || target === 'sw' || target === 'api' || target === 'spa') {
          assert.equal(cc, 'no-store', `${target} must return Cache-Control: no-store, got "${cc}"`);
        } else if (target === 'bundle' || target === 'css') {
          assert.equal(cc, 'no-cache, must-revalidate', `${target} must revalidate, got "${cc}"`);
          assert.equal(cc.includes('max-age'), false, `${target} must never set max-age`);
        } else if (target === 'data') {
          assert.ok(cc.includes('max-age=86400'));
        }
      },
      { runs: 32, seed: 1014 }
    );

    // 10B. Randomized SSRF URLs MUST ALWAYS be rejected by isSafeExternalUrl, and legacy endpoints return 404
    await assertProperty(
      arb.oneOf(
        arb.record({ b: arb.integer(0, 255), c: arb.integer(0, 255), d: arb.integer(1, 254) })
          .map(({ b, c, d }) => `http://10.${b}.${c}.${d}/worship`),
        arb.record({ c: arb.integer(0, 255), d: arb.integer(1, 254) })
          .map(({ c, d }) => `http://192.168.${c}.${d}/worship`),
        arb.record({ b: arb.integer(16, 31), c: arb.integer(0, 255), d: arb.integer(1, 254) })
          .map(({ b, c, d }) => `http://172.${b}.${c}.${d}/worship`),
        arb.record({ c: arb.integer(0, 255), d: arb.integer(1, 254) })
          .map(({ c, d }) => `http://169.254.${c}.${d}/latest/meta-data/`),
        arb.record({ p: arb.integer(80, 9999) })
          .map(({ p }) => `http://127.0.0.1:${p}/secret`),
        arb.asciiWord({ minLength: 2, maxLength: 8 })
          .map((h) => `http://${h}.internal/metadata`),
        arb.asciiWord({ minLength: 2, maxLength: 8 })
          .map((h) => `http://${h}.local/admin`),
        arb.constantFrom('file:///etc/passwd', 'ftp://gapck.org/file', 'javascript:alert(1)', 'http://localhost:8080/api')
      ),
      (ssrfUrl) => {
        assert.equal(isSafeExternalUrl(ssrfUrl), false, `SSRF URL must be rejected: ${ssrfUrl}`);
      },
      { runs: 40, seed: 1015 }
    );

    for (const legacyPath of ['/api/worship-orders/fetch-url', '/api/worship-orders/parse-text']) {
      const res = await fetch(`${base}${legacyPath}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: 'https://example.com' })
      });
      assert.equal(res.status, 404, `Legacy endpoint must remain removed: ${legacyPath}`);
    }

    // 10C. Path traversal attempts MUST NEVER leak server.js or files outside public/
    for (const badPath of ['/../server.js', '/%2e%2e/server.js', '/../../package.json', '/..%2fserver.js']) {
      const res = await fetch(`${base}${badPath}`);
      const body = await res.text();
      assert.equal(body.includes('createServer'), false, `Path traversal leaked server.js on ${badPath}`);
      assert.equal(body.includes('"dependencies"'), false, `Path traversal leaked package.json on ${badPath}`);
    }
  } finally {
    server.close();
  }
});

/* ============================================================================
 * PROPERTY 11: Architecture, Simplicity & AX Invariants
 * Enforces slim controller, bounded modular views with uniform render/mount
 * contracts, and absence of removed clutter/helper copy.
 * ============================================================================ */
test('Property 11: Modular view boundaries, slim app.js controller, approval gate, and clutter-free minimal UI invariants', () => {
  const expectedViews = [
    'admin.js',
    'approval.js',
    'bible.js',
    'bookmarks.js',
    'hymns.js',
    'search.js',
    'worship.js'
  ];
  const actualViews = fs
    .readdirSync(new URL('../public/js/views', import.meta.url))
    .filter((f) => f.endsWith('.js'))
    .sort();
  assert.deepEqual(actualViews, expectedViews);

  for (const file of expectedViews) {
    const src = fs.readFileSync(new URL(`../public/js/views/${file}`, import.meta.url), 'utf8');
    const lines = src.trimEnd().split('\n').length;
    assert.ok(lines <= 420, `views/${file} has ${lines} lines (limit: 420)`);
    assert.match(src, /export function render[A-Z]\w*\(/, `views/${file} must export render*`);
    assert.match(src, /export function mount[A-Z]\w*\(/, `views/${file} must export mount*`);
  }

  const appLines = APP_JS_SOURCE.trimEnd().split('\n').length;
  assert.ok(appLines <= 280, `public/js/app.js has ${appLines} lines (limit: 280)`);
  assert.ok(APP_JS_SOURCE.includes('resolveAllowedTab('), 'app.js must enforce resolveAllowedTab on render/tab switches');
  assert.equal(APP_JS_SOURCE.includes('openApprovalRequestModal'), false, 'Obsolete approval modal must stay removed');

  assert.equal(INDEX_HTML_SOURCE.includes('brand-sub'), false, 'index.html must not contain brand-sub tagline');

  for (const banned of [
    '추천 테스트:',
    '💡 원하는 구절을 터치하면',
    '💡 재생 중 현재 음표가',
    'card-hero',
    'INITIAL_WORSHIP_ORDERS',
    'worshipImporter'
  ]) {
    assert.equal(UI_JS_SOURCE.includes(banned), false, `Removed clutter/legacy found in UI sources: ${banned}`);
  }
});

