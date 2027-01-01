/**
 * Live Daily QT & Devotional Link Directory Aggregator
 *
 * Strictly extracts ONLY public listing/header metadata (title, scripture reference, date, URL).
 * Never stores, republishes, or parses full copyrighted devotional commentary/essays.
 */

import { isDomainEmbeddable, isSafeExternalUrl, makeSafeItemId } from './worshipDirectory.js';

const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Malsseum25/2.0';

const BASE_CACHE_TTL_MS = 15 * 60 * 1000;
const FORCE_REFRESH_COOLDOWN_MS = 10 * 1000;

export const DEVOTIONAL_CATEGORIES = [
  { id: 'all', label: '전체' },
  { id: 'qt', label: '매일 QT' },
  { id: 'family', label: '가정예배' }
];

const CATEGORY_LABEL = {
  qt: '매일 QT',
  family: '가정예배'
};

function decodeEntities(raw) {
  return String(raw || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    })
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'");
}

function stripTags(html) {
  return decodeEntities(
    String(html || '')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim()
    .normalize('NFC');
}

function normalizeDate(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const ymd = s.match(/(\d{4})[./\-\s년]+(\d{1,2})[./\-\s월]+(\d{1,2})/);
  if (ymd) {
    return `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
  }
  const compact = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compact) return `${compact[1]}-${compact[2]}-${compact[3]}`;
  return '';
}

export function extractHymnNumberFromText(raw) {
  const text = stripTags(raw);
  const m = text.match(/(?:새\s*)?찬송(?:가)?\s*(\d{1,3})\s*장?/);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isInteger(n) && n >= 1 && n <= 645 ? n : null;
}

function cleanScriptureRef(raw) {
  return stripTags(raw)
    .replace(/^본문\s*:\s*/i, '')
    .replace(/^오늘의\s*말씀\s*:\s*/i, '')
    .replace(/\([A-Za-z\s]+\)/g, '')
    .replace(/찬송가\s*\d+\s*장.*$/i, '')
    .replace(/\s*:\s*/g, ':')
    .replace(/\s*[-~]\s*/g, '~')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

export function normalizeDevotionalItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const rawUrl = decodeEntities(raw.url || '').trim();
  if (!isSafeExternalUrl(rawUrl)) return null;
  const parsedUrl = new URL(rawUrl);

  const title = stripTags(raw.title || '').slice(0, 200);
  if (!title) return null;

  const sourceId = String(raw.sourceId || 'devotional').slice(0, 40);
  const sourceName = stripTags(raw.sourceName || parsedUrl.hostname.replace(/^www\./, '')).slice(0, 80);
  const domain = String(raw.domain || parsedUrl.hostname.replace(/^www\./, '')).toLowerCase().replace(/^www\./, '');
  const category = raw.category === 'family' ? 'family' : 'qt';
  const scriptureRef = cleanScriptureRef(raw.scriptureRef || '');
  const rawHymn = Number(raw.hymnNumber);
  const hymnNumber =
    Number.isInteger(rawHymn) && rawHymn >= 1 && rawHymn <= 645
      ? rawHymn
      : extractHymnNumberFromText(raw.scriptureRef || '') || extractHymnNumberFromText(title);
  const publishedAt = normalizeDate(raw.publishedAt || '');
  const id = makeSafeItemId(sourceId, raw.uniqueKey || raw.id || `${publishedAt || 'today'}-${title}`);

  return {
    id,
    title,
    scriptureRef,
    hymnNumber,
    url: parsedUrl.href,
    sourceId,
    sourceName,
    domain,
    embeddable: isDomainEmbeddable(domain),
    category,
    categoryLabel: CATEGORY_LABEL[category],
    publishedAt
  };
}

function extractDurannoQt(html, source) {
  const raw = String(html || '');
  const headerMatch =
    raw.match(/<span[^>]*>([^<]*\d+\s*:\s*\d+[^<]*)<\/span>\s*<em[^>]*>([\s\S]*?)<\/em>\s*<\/h1>/i) ||
    raw.match(/([가-힣]+\s*\d+\s*:\s*\d+[^<]*)<\/span>\s*<em[^>]*>([\s\S]*?)<\/em>/i);
  const rawHeaderRef = headerMatch?.[1] || '';
  const scriptureRef = cleanScriptureRef(rawHeaderRef);
  const hymnNumber = extractHymnNumberFromText(rawHeaderRef) || extractHymnNumberFromText(raw.slice(0, 4000));
  const title = stripTags(headerMatch?.[2] || '') || (scriptureRef ? `오늘의 생명의삶 (${scriptureRef})` : '');
  if (!title) return [];

  const dateMatch =
    raw.match(/qtDate=(\d{4}-\d{2}-\d{2})/i) ||
    raw.match(/(\d{4}[.\-/]\d{1,2}[.\-/]\d{1,2})/);
  const publishedAt = normalizeDate(dateMatch?.[1] || '');
  const item = normalizeDevotionalItem({
    sourceId: source.id,
    uniqueKey: publishedAt || 'today',
    title,
    scriptureRef,
    hymnNumber,
    url: source.url,
    sourceName: source.name,
    domain: source.domain,
    category: source.category,
    publishedAt
  });
  return item ? [item] : [];
}

function extractSuDailyBible(html, source) {
  const raw = String(html || '');
  const titleMatch = raw.match(/id="bible_text"[^>]*>([\s\S]*?)<\/div>/i);
  const infoMatch = raw.match(/id="bibleinfo_box"[^>]*>([\s\S]*?)<\/div>/i);
  const dateMatch =
    raw.match(/id="dailybible_info"[^>]*>([\s\S]*?)<\/div>/i) ||
    raw.match(/(\d{4}\.\d{2}\.\d{2})/);

  const rawInfo = infoMatch?.[1] || '';
  const scriptureRef = cleanScriptureRef(rawInfo);
  const hymnNumber = extractHymnNumberFromText(rawInfo);
  const title = stripTags(titleMatch?.[1] || '') || (scriptureRef ? `오늘의 매일성경 (${scriptureRef})` : '');
  if (!title) return [];

  const publishedAt = normalizeDate(stripTags(dateMatch?.[1] || ''));
  const item = normalizeDevotionalItem({
    sourceId: source.id,
    uniqueKey: publishedAt || 'today',
    title,
    scriptureRef,
    hymnNumber,
    url: source.url,
    sourceName: source.name,
    domain: source.domain,
    category: source.category,
    publishedAt
  });
  return item ? [item] : [];
}

function extractBsKoreaDaily(html, source) {
  const raw = String(html || '');
  const rangeMatch = raw.match(/class="[^"]*today-range[^"]*"[^>]*>([\s\S]*?)<\/p>/i);
  const themeMatch = raw.match(/\d{1,2}월의\s*주제\s*:\s*([^<\r\n]+)/i);
  const dateMatch = raw.match(/(\d{4}년\s*\d{1,2}월\s*\d{1,2}일)/);

  const rawRange = rangeMatch?.[1] || '';
  const scriptureRef = cleanScriptureRef(rawRange);
  const hymnNumber = extractHymnNumberFromText(rawRange);
  const theme = stripTags(themeMatch?.[1] || '');
  const title = theme || (scriptureRef ? `매일성경묵상 · ${scriptureRef}` : '');
  if (!title) return [];

  const publishedAt = normalizeDate(dateMatch?.[1] || '');
  const item = normalizeDevotionalItem({
    sourceId: source.id,
    uniqueKey: publishedAt || 'today',
    title,
    scriptureRef,
    hymnNumber,
    url: source.url,
    sourceName: source.name,
    domain: source.domain,
    category: source.category,
    publishedAt
  });
  return item ? [item] : [];
}

function extractGodpiaQt(html, source) {
  const raw = String(html || '');
  const titleMatch = raw.match(/class="[^"]*title-h5-a[^"]*"[^>]*>[\s\S]*?<h5[^>]*>([\s\S]*?)<\/h5>/i);
  const rangeMatch = raw.match(/<h6[^>]*>([^<]*\d+\s*:\s*\d+[^<]*)<\/h6>/i);
  const dateMatch =
    raw.match(/class="[^"]*qt-cal[^"]*"[\s\S]*?<span[^>]*class="text"[^>]*>([\s\S]*?)<\/span>/i) ||
    raw.match(/(\d{4}-\d{2}-\d{2})/);

  const rawRange = rangeMatch?.[1] || '';
  const scriptureRef = cleanScriptureRef(rawRange);
  const hymnNumber = extractHymnNumberFromText(rawRange);
  const title = stripTags(titleMatch?.[1] || '') || (scriptureRef ? `날마다 솟는 샘물 (${scriptureRef})` : '');
  if (!title) return [];

  const publishedAt = normalizeDate(stripTags(dateMatch?.[1] || ''));
  const item = normalizeDevotionalItem({
    sourceId: source.id,
    uniqueKey: publishedAt || 'today',
    title,
    scriptureRef,
    hymnNumber,
    url: source.url,
    sourceName: source.name,
    domain: source.domain,
    category: source.category,
    publishedAt
  });
  return item ? [item] : [];
}

function extractKmibFamily(html, source) {
  const matches = [
    ...String(html || '').matchAll(/<a[^>]*href="(?:https:\/\/www\.kmib\.co\.kr)?(\/article\/(\d{8}\d+))"[^>]*>([\s\S]*?)<\/a>/gi)
  ];
  const seen = new Set();
  const items = [];
  for (const m of matches) {
    const id = m[2];
    if (seen.has(id)) continue;
    const title = stripTags(m[3]);
    if (!title || !/가정예배\s*365/.test(title)) continue;
    seen.add(id);
    const item = normalizeDevotionalItem({
      sourceId: source.id,
      uniqueKey: id,
      title,
      url: `https://www.kmib.co.kr/article/${id}`,
      sourceName: source.name,
      domain: source.domain,
      category: source.category,
      publishedAt: id.slice(0, 8)
    });
    if (item) items.push(item);
    if (items.length >= source.limit) break;
  }
  return items;
}

function extractPckworldFamily(html, source) {
  const rawHtml = String(html || '');
  const matches = [
    ...rawHtml.matchAll(
      /<a[^>]*href=['"]\/article\.php\?aid=(\d+)['"][^>]*class=['"]sectiontitle['"][^>]*>([\s\S]*?)<\/a>(?:[\s\S]{0,250}?<font[^>]*class=['"]title2['"][^>]*>([\s\S]*?)<\/font>)?|<a[^>]*class=['"]sectiontitle['"][^>]*href=['"]\/article\.php\?aid=(\d+)['"][^>]*>([\s\S]*?)<\/a>(?:[\s\S]{0,250}?<font[^>]*class=['"]title2['"][^>]*>([\s\S]*?)<\/font>)?/gi
    )
  ];
  const seen = new Set();
  const items = [];
  for (const m of matches) {
    const aid = m[1] || m[4];
    if (!aid || seen.has(aid)) continue;
    const rawTitle = stripTags(m[2] || m[5] || '');
    if (!rawTitle) continue;
    seen.add(aid);
    const sub = stripTags(m[3] || m[6] || '');
    const title = /예배/.test(rawTitle) ? rawTitle : `[가정예배] ${rawTitle}`;
    const item = normalizeDevotionalItem({
      sourceId: source.id,
      uniqueKey: aid,
      title,
      url: `https://www.pckworld.com/article.php?aid=${aid}`,
      sourceName: source.name,
      domain: source.domain,
      category: source.category,
      publishedAt: sub
    });
    if (item) items.push(item);
    if (items.length >= source.limit) break;
  }
  return items;
}

function extractWoorichurchHome(html, source) {
  const rows = [...String(html || '').matchAll(/<tr\s+class="([^"]*sboard_list_line[^"]*)"[^>]*>([\s\S]*?)<\/tr>/gi)];
  const items = [];
  for (const m of rows) {
    if (/notice|noti_color/i.test(m[1])) continue;
    const row = m[2];
    const anchor = row.match(/<a[^>]*href="([^"]*read\.asp[^"]*)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!anchor) continue;
    const href = decodeEntities(anchor[1]);
    const title = stripTags(anchor[2]);
    if (!title || /이용\s*안내|가정예배\s*안내/.test(title)) continue;
    const dateMatch =
      row.match(/<td\s+class="col04"[^>]*>([\s\S]*?)<\/td>/i) ||
      row.match(/(\d{4}[.-]\d{2}[.-]\d{2})/);
    const seqMatch = href.match(/[?&]seq=(\d+)/i);
    const url = seqMatch
      ? `https://www.woorichurch.org/wch/s_board/read.asp?board_seq=83&seq=${seqMatch[1]}`
      : new URL(href, 'https://www.woorichurch.org/wch/s_board/').href;
    const item = normalizeDevotionalItem({
      sourceId: source.id,
      uniqueKey: seqMatch ? seqMatch[1] : url,
      title,
      url,
      sourceName: source.name,
      domain: source.domain,
      category: source.category,
      publishedAt: stripTags(dateMatch?.[1] || '')
    });
    if (item) items.push(item);
    if (items.length >= source.limit) break;
  }
  return items;
}

export const DEVOTIONAL_SOURCES = [
  {
    id: 'duranno-qt',
    name: '두란노 생명의삶',
    domain: 'duranno.com',
    url: 'https://www.duranno.com/qt/view/bible.asp',
    category: 'qt',
    encoding: 'euc-kr',
    limit: 1,
    extract: extractDurannoQt
  },
  {
    id: 'su-daily',
    name: '성서유니온 매일성경',
    domain: 'sum.su.or.kr',
    url: 'https://sum.su.or.kr:8888/bible/today',
    category: 'qt',
    encoding: 'utf-8',
    limit: 1,
    extract: extractSuDailyBible
  },
  {
    id: 'bskorea-daily',
    name: '대한성서공회 매일성경묵상',
    domain: 'bskorea.or.kr',
    url: 'https://www.bskorea.or.kr/prog/m_read3_1.php',
    category: 'qt',
    encoding: 'utf-8',
    limit: 1,
    extract: extractBsKoreaDaily
  },
  {
    id: 'godpia-qt',
    name: '갓피아 날마다 솟는 샘물',
    domain: 'godpia.com',
    url: 'https://www.godpia.com/qt/qt.asp',
    category: 'qt',
    encoding: 'utf-8',
    limit: 1,
    extract: extractGodpiaQt
  },
  {
    id: 'kmib-family365',
    name: '국민일보 더미션',
    domain: 'kmib.co.kr',
    url: 'https://www.kmib.co.kr/list/755',
    category: 'family',
    encoding: 'utf-8',
    limit: 3,
    extract: extractKmibFamily
  },
  {
    id: 'pckworld-family',
    name: '한국기독공보',
    domain: 'pckworld.com',
    url: 'https://www.pckworld.com/section.php?sid=4',
    category: 'family',
    encoding: 'utf-8',
    limit: 3,
    extract: extractPckworldFamily
  },
  {
    id: 'woorichurch-home',
    name: '분당우리교회',
    domain: 'woorichurch.org',
    url: 'https://www.woorichurch.org/wch/s_board/list.asp?board_seq=83',
    category: 'family',
    encoding: 'utf-8',
    limit: 2,
    extract: extractWoorichurchHome
  }
];

async function fetchDecodedWithTimeout(fetchImpl, url, encoding, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8'
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (encoding && encoding !== 'utf-8' && typeof res.arrayBuffer === 'function') {
      const buf = await res.arrayBuffer();
      return new TextDecoder(encoding).decode(buf);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

let baseCache = null;

export function clearDevotionalCache() {
  baseCache = null;
}

export async function fetchLiveDevotionalDirectory({
  fetchImpl = fetch,
  forceRefresh = false,
  category = 'all',
  now = Date.now,
  timeoutMs = 6500
} = {}) {
  const currentMs = now();
  const canUseCache =
    baseCache &&
    currentMs - baseCache.fetchedAtMs < BASE_CACHE_TTL_MS &&
    (!forceRefresh || currentMs - baseCache.fetchedAtMs < FORCE_REFRESH_COOLDOWN_MS);

  let baseItems;
  let sourceStatuses;
  let fetchedAt;
  let cached = false;

  if (canUseCache) {
    baseItems = baseCache.items;
    sourceStatuses = baseCache.sources;
    fetchedAt = baseCache.fetchedAt;
    cached = true;
  } else {
    const settled = await Promise.allSettled(
      DEVOTIONAL_SOURCES.map(async (src) => {
        const body = await fetchDecodedWithTimeout(fetchImpl, src.url, src.encoding, timeoutMs);
        const extracted = src.extract(body, src) || [];
        return { src, extracted };
      })
    );

    const aggregated = [];
    sourceStatuses = settled.map((result, idx) => {
      const src = DEVOTIONAL_SOURCES[idx];
      if (result.status === 'fulfilled') {
        aggregated.push(...result.value.extracted);
        return {
          id: src.id,
          name: src.name,
          domain: src.domain,
          category: src.category,
          count: result.value.extracted.length,
          ok: true
        };
      }
      return {
        id: src.id,
        name: src.name,
        domain: src.domain,
        category: src.category,
        count: 0,
        ok: false
      };
    });

    const seenIds = new Set();
    baseItems = aggregated
      .filter((it) => {
        if (!it || seenIds.has(it.id)) return false;
        seenIds.add(it.id);
        return true;
      })
      .sort((a, b) => {
        const da = a.publishedAt || '0000-00-00';
        const db = b.publishedAt || '0000-00-00';
        if (da !== db) return db.localeCompare(da);
        if (a.category !== b.category) return a.category === 'qt' ? -1 : 1;
        return a.sourceName.localeCompare(b.sourceName, 'ko');
      });

    fetchedAt = new Date(currentMs).toISOString();
    baseCache = { items: baseItems, sources: sourceStatuses, fetchedAtMs: currentMs, fetchedAt };
  }

  const cat = String(category || 'all').trim().toLowerCase();
  const items =
    cat && cat !== 'all' ? baseItems.filter((item) => item.category === cat) : baseItems;

  return {
    items,
    sources: sourceStatuses,
    categories: DEVOTIONAL_CATEGORIES,
    fetchedAt,
    cached
  };
}
