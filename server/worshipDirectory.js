/**
 * Live Worship Order Link Directory Aggregator
 *
 * Strictly extracts ONLY index-page metadata (zero redirect intermediaries):
 *   { id, title, url, sourceId, sourceName, domain, denomination, denominationGroup, publishedAt, topic, topics }
 * Never fetches or parses individual post bodies, PDFs, HWP files, or images.
 */

import { extractWorshipReferences } from '../public/js/worshipLocalParser.js';

const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Malsseum25/2.0';

const BASE_CACHE_TTL_MS = 15 * 60 * 1000;
const FORCE_REFRESH_COOLDOWN_MS = 10 * 1000;

export const WORSHIP_TOPICS = [
  { id: 'all', label: '전체' },
  { id: 'family', label: '가정' },
  { id: 'holiday', label: '명절' },
  { id: 'memorial', label: '추모' },
  { id: 'newyear', label: '신년·송구영신' },
  { id: 'season', label: '절기' }
];

const VALID_TOPIC_IDS = new Set(WORSHIP_TOPICS.map((t) => t.id).filter((id) => id !== 'all'));

export const WORSHIP_DENOMINATIONS = [
  { id: 'all', label: '전체' },
  { id: 'hapdong', label: '예장합동' },
  { id: 'tonghap', label: '예장통합' },
  { id: 'baptist', label: '기침' },
  { id: 'holiness', label: '기성' },
  { id: 'other', label: '기타' }
];

const VALID_DENOM_GROUPS = new Set(['hapdong', 'tonghap', 'baptist', 'holiness', 'other']);

export const EMBEDDABLE_DOMAINS = new Set([
  'woorichurch.org',
  'oryun.org',
  'yhdch.org',
  'byschurch.org',
  'kidok.com',
  'youngnak.net',
  'pckworld.com',
  'jiguchon.or.kr',
  'joongshin.org',
  'christiantoday.co.kr',
  'godpia.com',
  'duranno.com',
  'sum.su.or.kr'
]);

const TOPIC_RULES = [
  ['newyear', /송구영신|신년|새해|원단|송년|1월\s*1일|12월\s*31일|올\s*한\s*해/],
  ['memorial', /추모|추도|기일|소천|장례/],
  ['holiday', /설날|설\s*명절|설명절|설맞이|설\s*가정예배|설\s*예배|설예배|추석|명절|-\s*설(?:\s|$)/],
  ['season', /성탄|크리스마스|부활|고난|성금요일|종려|사순|대림|강림|성령강림|맥추|추수감사|감사주일|어린이주일|어버이주일|종교개혁|창립/],
  ['family', /가정예배|가족예배|가정나눔지|구역예배|목장예배|소그룹|쉐마/]
];

export function isNewYearSeasonDate(publishedAt) {
  const s = String(publishedAt || '').trim();
  const m = s.match(/^\d{4}-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const month = parseInt(m[1], 10);
  const day = parseInt(m[2], 10);
  return (month === 12 && day >= 26 && day <= 31) || (month === 1 && day >= 1 && day <= 7);
}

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

function normalizeDomain(rawUrlOrHost) {
  try {
    const candidate = String(rawUrlOrHost || '').trim();
    const host = /^https?:\/\//i.test(candidate) ? new URL(candidate).hostname : candidate;
    return host.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

function normalizeDate(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';

  const ymd = s.match(/(\d{4})[./\-\s년]+(\d{1,2})[./\-\s월]+(\d{1,2})/);
  if (ymd) {
    const [, y, m, d] = ymd;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  const shortYmd = s.match(/(?:^|\D)(\d{2})\.(\d{2})\.(\d{2})(?:\D|$)/);
  if (shortYmd) {
    const [, yy, m, d] = shortYmd;
    return `20${yy}-${m}-${d}`;
  }

  const compactYmd = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compactYmd) {
    const [, y, m, d] = compactYmd;
    return `${y}-${m}-${d}`;
  }

  const parsed = Date.parse(s);
  if (Number.isFinite(parsed)) {
    return new Date(parsed).toISOString().slice(0, 10);
  }
  return '';
}

function fnv1aBase36(input) {
  let h = 0x811c9dc5;
  const s = String(input || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

export function isDomainEmbeddable(rawDomainOrUrl) {
  return EMBEDDABLE_DOMAINS.has(normalizeDomain(rawDomainOrUrl));
}

export function isSafeExternalUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '[::1]' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host.startsWith('0.') ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function makeSafeItemId(sourceId, uniqueKey) {
  const safeSrc = String(sourceId || 'src')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 28) || 'src';
  const rawKey = String(uniqueKey || '');
  const cleanKey = /^[a-zA-Z0-9_-]+$/.test(rawKey) && rawKey.length > 0 && rawKey.length <= 44
    ? rawKey
    : fnv1aBase36(rawKey || `${safeSrc}-${Date.now()}`);
  return `${safeSrc}-${cleanKey}`.slice(0, 75);
}

export function classifyWorshipTopics(title, defaultTopic = 'family', { publishedAt = '' } = {}) {
  const text = String(title || '');
  const fallback = VALID_TOPIC_IDS.has(defaultTopic) ? defaultTopic : 'family';
  const found = [];

  for (const [topicId, re] of TOPIC_RULES) {
    if (re.test(text)) found.push(topicId);
  }

  if ((fallback === 'family' || fallback === 'memorial') && !found.includes(fallback)) {
    found.push(fallback);
  }

  // Auto-surface Dec 26 ~ Jan 7 weekly/daily family worship sheets in the 신년·송구영신 tab
  if (isNewYearSeasonDate(publishedAt) && (found.includes('family') || fallback === 'family') && !found.includes('newyear')) {
    found.push('newyear');
  }

  if (found.length === 0) {
    found.push(fallback);
  }

  const ordered = [];
  for (const [topicId] of TOPIC_RULES) {
    if (found.includes(topicId)) ordered.push(topicId);
  }
  if (ordered.length === 0) ordered.push(fallback);

  return {
    topic: ordered[0],
    topics: ordered
  };
}

export function normalizeDirectoryItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const rawUrl = decodeEntities(raw.url || '').trim();
  if (!isSafeExternalUrl(rawUrl)) return null;
  const parsedUrl = new URL(rawUrl);

  const title = stripTags(raw.title || '').slice(0, 200);
  if (!title) return null;

  const sourceId = String(raw.sourceId || 'worship').slice(0, 40);
  const sourceName = stripTags(raw.sourceName || normalizeDomain(parsedUrl.hostname) || '출처').slice(0, 80);
  const domain = normalizeDomain(raw.domain || parsedUrl.hostname) || normalizeDomain(parsedUrl.hostname);
  const denominationGroup = VALID_DENOM_GROUPS.has(raw.denominationGroup) ? raw.denominationGroup : 'other';
  const denomination = stripTags(raw.denomination || '기독교언론').slice(0, 40);
  const publishedAt = normalizeDate(raw.publishedAt || '');
  const { topic, topics } = classifyWorshipTopics(title, raw.defaultTopic || raw.topic || 'family', { publishedAt });
  const id = makeSafeItemId(sourceId, raw.uniqueKey || raw.id || parsedUrl.href);

  return {
    id,
    title,
    url: parsedUrl.href,
    sourceId,
    sourceName,
    domain,
    embeddable: isDomainEmbeddable(domain),
    isNewYearSeason: isNewYearSeasonDate(publishedAt),
    denomination,
    denominationGroup,
    publishedAt,
    topic,
    topics
  };
}

function extractWebchurchBoard(html, source, { basePath, boardSeq, includeRe = null, excludeRe = null }) {
  const rows = [...String(html || '').matchAll(/<tr\s+class="([^"]*sboard_list_line[^"]*)"[^>]*>([\s\S]*?)<\/tr>/gi)];
  const items = [];
  for (const m of rows) {
    const rowClass = m[1];
    if (/notice|noti_color/i.test(rowClass)) continue;
    const row = m[2];
    const anchor = row.match(/<a[^>]*href="([^"]*read\.asp[^"]*)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!anchor) continue;
    const href = decodeEntities(anchor[1]);
    const title = stripTags(anchor[2]);
    if (!title || /이용\s*안내|가정예배\s*안내/.test(title)) continue;
    if (includeRe && !includeRe.test(title)) continue;
    if (excludeRe && excludeRe.test(title)) continue;
    const dateMatch =
      row.match(/<td\s+class="col04"[^>]*>([\s\S]*?)<\/td>/i) ||
      row.match(/(\d{4}[.-]\d{2}[.-]\d{2})/);
    const seqMatch = href.match(/[?&]seq=(\d+)/i);
    const url = seqMatch
      ? `${basePath}read.asp?board_seq=${boardSeq}&seq=${seqMatch[1]}`
      : new URL(href, basePath).href;
    const item = normalizeDirectoryItem({
      sourceId: source.id,
      uniqueKey: seqMatch ? seqMatch[1] : url,
      title,
      url,
      sourceName: source.name,
      domain: source.domain,
      denomination: source.denomination,
      denominationGroup: source.denominationGroup,
      defaultTopic: source.defaultTopic,
      publishedAt: stripTags(dateMatch?.[1] || '')
    });
    if (item) items.push(item);
    if (items.length >= source.limit) break;
  }
  return items;
}

function extractOhmychurchBoard(html, source, { includeRe = null, excludeRe = null, formatTitle = null } = {}) {
  const origin = new URL(source.url).origin;
  const rawHtml = String(html || '');
  const candidates = [];

  // Layout A: <tr> table rows (naesoo, dreamforest, ydpc, phnsrc, gwks, dskehc)
  const trRows = [...rawHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
  for (const m of trRows) {
    const row = m[1];
    const anchor = row.match(/<a[^>]*href="([^"]*\/Board\/Detail\/(\d+)\/(\d+)[^"]*)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!anchor) continue;
    const boardId = anchor[2];
    const postId = anchor[3];
    const title = stripTags(anchor[4]);
    const tail = row.slice(anchor.index + anchor[0].length);
    const dateMatch =
      tail.match(/(\d{4}[-./]\d{2}[-./]\d{2})/) ||
      row.match(/(\d{4}[-./]\d{2}[-./]\d{2})/);
    candidates.push({ boardId, postId, title, publishedAt: dateMatch?.[1] || '' });
  }

  // Layout B: card / dual-anchor layout (hanyoung, dure, kdchurch)
  if (candidates.length === 0) {
    const grouped = new Map();
    const anchors = [...rawHtml.matchAll(/<a[^>]*href="([^"]*\/Board\/Detail\/(\d+)\/(\d+)[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi)];
    for (const m of anchors) {
      const boardId = m[2];
      const postId = m[3];
      const key = `${boardId}/${postId}`;
      const text = stripTags(m[4]);
      if (!grouped.has(key)) grouped.set(key, { boardId, postId, texts: [] });
      if (text) grouped.get(key).texts.push(text);
    }
    for (const { boardId, postId, texts } of grouped.values()) {
      const metaText = texts.find((t) => /^by\s+/i.test(t)) || '';
      const rawTitle = texts.find((t) => t && !/^by\s+/i.test(t)) || '';
      const publishedAt =
        metaText.match(/(\d{4}[-./]\d{2}[-./]\d{2})/)?.[1] ||
        rawTitle.match(/(\d{4}[-./]\d{2}[-./]\d{2})/)?.[1] ||
        '';
      const title = rawTitle.replace(/^(.+?)\s+\d{4}[-./]\d{2}[-./]\d{2}$/, '$1').trim();
      candidates.push({ boardId, postId, title, publishedAt });
    }
  }

  const items = [];
  for (const cand of candidates) {
    const formatted = formatTitle ? formatTitle(cand.title) : cand.title;
    if (!formatted) continue;
    if (includeRe && !includeRe.test(formatted)) continue;
    if (excludeRe && excludeRe.test(formatted)) continue;
    const item = normalizeDirectoryItem({
      sourceId: source.id,
      uniqueKey: `${cand.boardId}-${cand.postId}`,
      title: formatted,
      url: `${origin}/Board/Detail/${cand.boardId}/${cand.postId}`,
      sourceName: source.name,
      domain: source.domain,
      denomination: source.denomination,
      denominationGroup: source.denominationGroup,
      defaultTopic: source.defaultTopic,
      publishedAt: cand.publishedAt
    });
    if (item) items.push(item);
    if (items.length >= source.limit) break;
  }
  return items;
}

function extractYhdchMemorial(html, source) {
  const anchors = [
    ...String(html || '').matchAll(
      /<a[^>]*href="([^"]*\/bbs_shop\/read\.htm[^"]*idx=(\d+)[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi
    )
  ];
  const items = [];
  for (const m of anchors) {
    const idx = m[2];
    const inner = m[3];
    const subjectMatch = inner.match(/<p[^>]*class="[^"]*subject[^"]*"[^>]*>([\s\S]*?)<\/p>/i);
    const dateMatch = inner.match(/<p[^>]*class="[^"]*date[^"]*"[^>]*>([\s\S]*?)<\/p>/i);
    const rawDate = dateMatch ? stripTags(dateMatch[1]) : (stripTags(inner).match(/\d{4}[-./]\d{2}[-./]\d{2}/)?.[0] || '');
    const rawTitle = subjectMatch
      ? stripTags(subjectMatch[1])
      : stripTags(inner).replace(/\s*\d{4}[-./]\d{2}[-./]\d{2}$/, '').trim();
    if (!rawTitle) continue;
    const item = normalizeDirectoryItem({
      sourceId: source.id,
      uniqueKey: idx,
      title: rawTitle,
      url: `https://www.yhdch.org/bbs_shop/read.htm?board_code=memorial&idx=${idx}`,
      sourceName: source.name,
      domain: source.domain,
      denomination: source.denomination,
      denominationGroup: source.denominationGroup,
      defaultTopic: source.defaultTopic,
      publishedAt: rawDate
    });
    if (item) items.push(item);
    if (items.length >= source.limit) break;
  }
  return items;
}

function extractOryunDownloads(html, source) {
  const links = [
    ...String(html || '').matchAll(
      /<a[^>]*href="([^"]*menu=430&(?:amp;)?mode=view&(?:amp;)?bid=(\d+)[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi
    )
  ];
  const items = [];
  for (const m of links) {
    const bid = m[2];
    const inner = m[3];
    const titleMatch = inner.match(/<span[^>]*class="[^"]*title[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
    const dateMatch = inner.match(/<span[^>]*class="[^"]*date[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
    const rawDate = dateMatch ? stripTags(dateMatch[1]) : (stripTags(inner).match(/\d{4}[-.]\d{2}[-.]\d{2}/)?.[0] || '');
    const rawTitle = titleMatch ? stripTags(titleMatch[1]) : stripTags(inner).replace(/\d{4}[-.]\d{2}[-.]\d{2}/g, '').trim();
    if (!rawTitle) continue;
    if (!/가정예배|추모예배|추도예배|추석.*순서지|설.*순서지|명절.*순서지/.test(rawTitle) || /지원서|모집|입찰|주보|임직/.test(rawTitle)) continue;
    const item = normalizeDirectoryItem({
      sourceId: source.id,
      uniqueKey: bid,
      title: rawTitle,
      url: `https://oryun.org/life/?menu=430&mode=view&bid=${bid}`,
      sourceName: source.name,
      domain: source.domain,
      denomination: source.denomination,
      denominationGroup: source.denominationGroup,
      defaultTopic: source.defaultTopic,
      publishedAt: rawDate
    });
    if (item) items.push(item);
    if (items.length >= source.limit) break;
  }
  return items;
}

function extractSamilNews(html, source) {
  const rows = [...String(html || '').matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
  const items = [];
  for (const m of rows) {
    const row = m[1];
    const anchor = row.match(/<a[^>]*href="(https:\/\/www\.samilchurch\.com\/news\/(\d+)[^"]*)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!anchor) continue;
    const docId = anchor[2];
    const title = stripTags(anchor[3]);
    if (!title) continue;
    if (!/가정예배|추도예배|추모예배/.test(title)) continue;
    if (/일정\s*안내|결혼예배|모집|입찰|대체합니다|은퇴식|위임식/.test(title)) continue;
    const dateMatch = row.match(/<td\s+class="time"[^>]*>([\s\S]*?)<\/td>/i);
    const item = normalizeDirectoryItem({
      sourceId: source.id,
      uniqueKey: docId,
      title,
      url: `https://www.samilchurch.com/news/${docId}`,
      sourceName: source.name,
      domain: source.domain,
      denomination: source.denomination,
      denominationGroup: source.denominationGroup,
      defaultTopic: source.defaultTopic,
      publishedAt: stripTags(dateMatch?.[1] || '')
    });
    if (item) items.push(item);
    if (items.length >= source.limit) break;
  }
  return items;
}

function extractYoungnakKboard(html, source, { boardPath, requireWorshipFilter }) {
  const rows = [...String(html || '').matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
  const items = [];
  for (const m of rows) {
    const fullRow = m[0];
    if (/kboard-list-notice/i.test(fullRow)) continue;
    const uidMatch = fullRow.match(/uid=(\d+)/i);
    const titleMatch = fullRow.match(/<div\s+class="kboard-default-cut-strings"[^>]*>([\s\S]*?)<\/div>/i);
    if (!uidMatch || !titleMatch) continue;
    const uid = uidMatch[1];
    const cleanedTitleHtml = titleMatch[1].replace(/<span\s+class="kboard-comments-count"[^>]*>[\s\S]*?<\/span>/gi, '');
    const title = stripTags(cleanedTitleHtml);
    if (!title) continue;
    if (requireWorshipFilter) {
      if (!/가정예배|추도|추모/.test(title) || /교안|공지|기도카드|성탄카드|청빙|폰트/.test(title)) continue;
    }
    const dateMatch = fullRow.match(/<td\s+class="kboard-list-date"[^>]*>([\s\S]*?)<\/td>/i);
    const item = normalizeDirectoryItem({
      sourceId: source.id,
      uniqueKey: uid,
      title,
      url: `https://www.youngnak.net${boardPath}?mod=document&uid=${uid}`,
      sourceName: source.name,
      domain: source.domain,
      denomination: source.denomination,
      denominationGroup: source.denominationGroup,
      defaultTopic: source.defaultTopic,
      publishedAt: stripTags(dateMatch?.[1] || '')
    });
    if (item) items.push(item);
    if (items.length >= source.limit) break;
  }
  return items;
}

function extractJiguchonOrders(html, source) {
  const rows = [...String(html || '').matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
  const items = [];
  for (const m of rows) {
    const fullRow = m[0];
    if (/bo_notice/i.test(fullRow)) continue;
    const anchor = fullRow.match(/<a[^>]*href="([^"]*bo_table=G01[^"]*wr_id=(\d+)[^"]*)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!anchor) continue;
    const wrId = anchor[2];
    const title = stripTags(anchor[3]);
    if (!title) continue;
    const hasFamilySheet = /가정예배|가정나눔지/.test(title);
    if (!/가정예배|가정나눔지|추모|추도|명절|추석|설/.test(title)) continue;
    if (/연합예배|임직/.test(title) || (!hasFamilySheet && /송구영신|신년감사예배/.test(title))) continue;
    const dateMatch = fullRow.match(/<td\s+class="td_date"[^>]*>([\s\S]*?)<\/td>/i);
    const item = normalizeDirectoryItem({
      sourceId: source.id,
      uniqueKey: wrId,
      title,
      url: `https://www.jiguchon.or.kr/bbs/board.php?bo_table=G01&wr_id=${wrId}`,
      sourceName: source.name,
      domain: source.domain,
      denomination: source.denomination,
      denominationGroup: source.denominationGroup,
      defaultTopic: source.defaultTopic,
      publishedAt: stripTags(dateMatch?.[1] || '')
    });
    if (item) items.push(item);
    if (items.length >= source.limit) break;
  }
  return items;
}

function extractJoongshinOrders(html, source) {
  const rows = [...String(html || '').matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
  const items = [];
  for (const m of rows) {
    const row = m[1];
    if (!row.includes('예배순서지')) continue;
    const idMatch = row.match(/read_post\((\d+)\)/i);
    const titleMatch = row.match(/<span\s+class="titleTxt"[^>]*>([\s\S]*?)<\/a>/i);
    if (!idMatch || !titleMatch) continue;
    const postId = idMatch[1];
    const rawDateMatch =
      row.match(/(\d{4}[.-]\d{2}[.-]\d{2})/) ||
      row.match(/(?:^|\D)(\d{2}\.\d{2}\.\d{2})(?:\D|$)/);
    const cleanedTitleHtml = titleMatch[1]
      .replace(/<span[^>]*class="[^"]*visible-xs[^"]*"[^>]*>[\s\S]*?<\/span>/gi, '')
      .replace(/<span[^>]*class=['"]comment_count['"][^>]*>[\s\S]*?<\/span>/gi, '');
    const title = stripTags(cleanedTitleHtml);
    if (!title) continue;
    const item = normalizeDirectoryItem({
      sourceId: source.id,
      uniqueKey: postId,
      title,
      url: `https://www.joongshin.org/home/f04/read_post/${postId}`,
      sourceName: source.name,
      domain: source.domain,
      denomination: source.denomination,
      denominationGroup: source.denominationGroup,
      defaultTopic: source.defaultTopic,
      publishedAt: rawDateMatch?.[1] || ''
    });
    if (item) items.push(item);
    if (items.length >= source.limit) break;
  }
  return items;
}

function extractChristianTodayContents(html, source) {
  const rawHtml = String(html || '');
  const blocks = [
    ...[...rawHtml.matchAll(/<article[^>]*>([\s\S]*?)<\/article>/gi)].map((m) => m[1]),
    ...[...rawHtml.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => m[1])
  ];
  const seenIds = new Set();
  const items = [];

  for (const block of blocks) {
    const anchor = block.match(/<h[1-4][^>]*>[\s\S]*?<a[^>]*href="([^"]*\/news\/(\d+)[^"]*)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!anchor) continue;
    const id = anchor[2];
    if (seenIds.has(id)) continue;
    const title = stripTags(anchor[3]);
    if (!title || !/순서지|가정예배\s*순서|추도예배|추모예배|예배\s*순서/.test(title)) continue;
    seenIds.add(id);

    const timeAttr = block.match(/<time[^>]*datetime="([^"]+)"/i)?.[1];
    const timeText = block.match(/<time[^>]*>([\s\S]*?)<\/time>/i)?.[1];
    const rawDate = timeAttr || stripTags(timeText || '');

    const item = normalizeDirectoryItem({
      sourceId: source.id,
      uniqueKey: id,
      title,
      url: `https://www.christiantoday.co.kr/news/${id}`,
      sourceName: source.name,
      domain: source.domain,
      denomination: source.denomination,
      denominationGroup: source.denominationGroup,
      defaultTopic: source.defaultTopic,
      publishedAt: rawDate
    });
    if (item) items.push(item);
    if (items.length >= source.limit) break;
  }
  return items;
}

function extractKidokFamily(html, source) {
  const rawHtml = String(html || '');
  const section = rawHtml.match(/<section[^>]*id="section-list"[\s\S]*?<\/section>/i)?.[0] || rawHtml;
  const rows = [...section.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)];
  const items = [];

  for (const m of rows) {
    const row = m[1];
    const anchor = row.match(
      /<h[234][^>]*class="[^"]*titles[^"]*"[^>]*>[\s\S]*?<a[^>]*href="([^"]*articleView\.html\?idxno=(\d+)[^"]*)"[^>]*>([\s\S]*?)<\/a>/i
    );
    if (!anchor) continue;
    const idxno = anchor[2];
    const title = stripTags(anchor[3]);
    if (!title || !/가정예배|예배|순서지/.test(title)) continue;

    const byline = stripTags(row.match(/<div[^>]*class="[^"]*byline[^"]*"[^>]*>([\s\S]*?)<\/div>/i)?.[1] || '');
    const fullDate = byline.match(/(\d{4}[.-]\d{2}[.-]\d{2})/)?.[1];
    let rawDate = fullDate || '';
    if (!rawDate) {
      const mmdd = byline.match(/(?:^|\D)(\d{2})-(\d{2})(?:\D|$)/);
      if (mmdd) {
        const year = row.match(/\/thumbnail\/(\d{4})\d{2}\//)?.[1] || String(new Date().getFullYear());
        rawDate = `${year}-${mmdd[1]}-${mmdd[2]}`;
      }
    }

    const item = normalizeDirectoryItem({
      sourceId: source.id,
      uniqueKey: idxno,
      title,
      url: `https://www.kidok.com/news/articleView.html?idxno=${idxno}`,
      sourceName: source.name,
      domain: source.domain,
      denomination: source.denomination,
      denominationGroup: source.denominationGroup,
      defaultTopic: source.defaultTopic,
      publishedAt: rawDate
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
  const seenIds = new Set();
  const items = [];

  for (const m of matches) {
    const aid = m[1] || m[4];
    if (!aid || seenIds.has(aid)) continue;
    const rawTitle = stripTags(m[2] || m[5] || '');
    if (!rawTitle) continue;
    seenIds.add(aid);

    const sub = stripTags(m[3] || m[6] || '');
    const title = /예배/.test(rawTitle) ? rawTitle : `[가정예배] ${rawTitle}`;
    const item = normalizeDirectoryItem({
      sourceId: source.id,
      uniqueKey: aid,
      title,
      url: `https://www.pckworld.com/article.php?aid=${aid}`,
      sourceName: source.name,
      domain: source.domain,
      denomination: source.denomination,
      denominationGroup: source.denominationGroup,
      defaultTopic: source.defaultTopic,
      publishedAt: sub
    });
    if (item) items.push(item);
    if (items.length >= source.limit) break;
  }
  return items;
}

function extractKmibFamily(html, source) {
  const matches = [
    ...String(html || '').matchAll(/<a[^>]*href="(?:https:\/\/www\.kmib\.co\.kr)?(\/article\/(\d{8}\d+))"[^>]*>([\s\S]*?)<\/a>/gi)
  ];
  const seenIds = new Set();
  const items = [];

  for (const m of matches) {
    const id = m[2];
    if (seenIds.has(id)) continue;
    const title = stripTags(m[3]);
    if (!title || !/가정예배\s*365|예배\s*순서지|가정예배\s*순서/.test(title)) continue;
    seenIds.add(id);

    const item = normalizeDirectoryItem({
      sourceId: source.id,
      uniqueKey: id,
      title,
      url: `https://www.kmib.co.kr/article/${id}`,
      sourceName: source.name,
      domain: source.domain,
      denomination: source.denomination,
      denominationGroup: source.denominationGroup,
      defaultTopic: source.defaultTopic,
      publishedAt: id.slice(0, 8)
    });
    if (item) items.push(item);
    if (items.length >= source.limit) break;
  }
  return items;
}

export const WORSHIP_SOURCES = [
  // 예장합동 (7)
  {
    id: 'woorichurch-home',
    name: '분당우리교회',
    domain: 'woorichurch.org',
    url: 'https://www.woorichurch.org/wch/s_board/list.asp?board_seq=83',
    denomination: '예장합동',
    denominationGroup: 'hapdong',
    defaultTopic: 'family',
    limit: 12,
    extract: (html, src) =>
      extractWebchurchBoard(html, src, { basePath: 'https://www.woorichurch.org/wch/s_board/', boardSeq: '83' })
  },
  {
    id: 'woorichurch-special',
    name: '분당우리교회',
    domain: 'woorichurch.org',
    url: 'https://www.woorichurch.org/wch/s_board/list.asp?board_seq=10&search_select=subject&search_text=%EC%88%9C%EC%84%9C%EC%A7%80',
    denomination: '예장합동',
    denominationGroup: 'hapdong',
    defaultTopic: 'holiday',
    limit: 10,
    extract: (html, src) =>
      extractWebchurchBoard(html, src, {
        basePath: 'https://www.woorichurch.org/wch/s_board/',
        boardSeq: '10',
        includeRe: /가정예배|가정나눔지/,
        excludeRe: /임직|모집|신청|셔틀|차량/
      })
  },
  {
    id: 'oryun-downloads',
    name: '오륜교회',
    domain: 'oryun.org',
    url: 'https://oryun.org/life/?menu=430',
    denomination: '예장합동',
    denominationGroup: 'hapdong',
    defaultTopic: 'holiday',
    limit: 12,
    extract: extractOryunDownloads
  },
  {
    id: 'samil-news',
    name: '삼일교회',
    domain: 'samilchurch.com',
    url: 'https://www.samilchurch.com/news',
    denomination: '예장합동',
    denominationGroup: 'hapdong',
    defaultTopic: 'holiday',
    limit: 10,
    extract: extractSamilNews
  },
  {
    id: 'yhdch-memorial',
    name: '인천 용현동교회',
    domain: 'yhdch.org',
    url: 'https://www.yhdch.org/bbs_shop/list.htm?board_code=memorial',
    denomination: '예장합동',
    denominationGroup: 'hapdong',
    defaultTopic: 'memorial',
    limit: 10,
    extract: extractYhdchMemorial
  },
  {
    id: 'byschurch-notice',
    name: '곁에있는교회',
    domain: 'byschurch.org',
    url: 'https://byschurch.org/modu/s_board/list.asp?board_seq=1&search_select=subject&search_text=%EC%88%9C%EC%84%9C%EC%A7%80',
    denomination: '예장합동',
    denominationGroup: 'hapdong',
    defaultTopic: 'holiday',
    limit: 10,
    extract: (html, src) =>
      extractWebchurchBoard(html, src, {
        basePath: 'https://byschurch.org/modu/s_board/',
        boardSeq: '1',
        includeRe: /순서지|가정예배/,
        excludeRe: /셔틀|차량|수료예배|모집/
      })
  },
  {
    id: 'kidok-family',
    name: '기독신문',
    domain: 'kidok.com',
    url: 'https://www.kidok.com/news/articleList.html?sc_serial_code=SRN107&view_type=sm',
    denomination: '예장합동',
    denominationGroup: 'hapdong',
    defaultTopic: 'family',
    limit: 8,
    extract: extractKidokFamily
  },

  // 예장통합 (7)
  {
    id: 'youngnak-ref',
    name: '영락교회',
    domain: 'youngnak.net',
    url: 'https://www.youngnak.net/news/reference-room/?keyword=%EC%98%88%EB%B0%B0',
    denomination: '예장통합',
    denominationGroup: 'tonghap',
    defaultTopic: 'holiday',
    limit: 12,
    extract: (html, src) => extractYoungnakKboard(html, src, { boardPath: '/news/reference-room/', requireWorshipFilter: true })
  },
  {
    id: 'dreamforest-orders',
    name: '꿈의숲교회',
    domain: 'dreamforestchurch.org',
    url: 'https://www.dreamforestchurch.org/Board/Index/143',
    denomination: '예장통합',
    denominationGroup: 'tonghap',
    defaultTopic: 'holiday',
    limit: 10,
    extract: (html, src) =>
      extractOhmychurchBoard(html, src, {
        includeRe: /가정예배|가정나눔지|추도|추모/,
        excludeRe: /연합예배|새벽기도회|성찬예배|임명|모집/
      })
  },
  {
    id: 'ydpc-notice',
    name: '연동교회',
    domain: 'ydpc.org',
    url: 'https://www.ydpc.org/Board/Index/50926',
    denomination: '예장통합',
    denominationGroup: 'tonghap',
    defaultTopic: 'holiday',
    limit: 8,
    extract: (html, src) =>
      extractOhmychurchBoard(html, src, {
        includeRe: /가정예배|추도|추모/,
        excludeRe: /예식|은퇴|추대|임직|모집|설치|총회결의|표어/
      })
  },
  {
    id: 'phnsrc-orders',
    name: '포항늘사랑교회',
    domain: 'phnsrc.com',
    url: 'https://www.phnsrc.com/Board/Index/62',
    denomination: '예장통합',
    denominationGroup: 'tonghap',
    defaultTopic: 'holiday',
    limit: 10,
    extract: (html, src) =>
      extractOhmychurchBoard(html, src, {
        includeRe: /가정예배|가정나눔지|추석|설\s*명절|설명절|명절|추도|추모/,
        excludeRe: /^(?!.*(?:가정예배|가정나눔지)).*(?:송구영신|성탄)|연합예배|부흥회|영남사랑의동산|모집/
      })
  },
  {
    id: 'hanyoung-family',
    name: '한영교회',
    domain: 'hanyoung.org',
    url: 'https://www.hanyoung.org/Board/Index/27',
    denomination: '예장통합',
    denominationGroup: 'tonghap',
    defaultTopic: 'family',
    limit: 10,
    extract: (html, src) =>
      extractOhmychurchBoard(html, src, { includeRe: /가정예배|온\s*가족\s*예배|순서지/, excludeRe: /모집/ })
  },
  {
    id: 'gwks-news',
    name: '높은뜻광성교회',
    domain: 'gwks.org',
    url: 'https://www.gwks.org/Board/Index/61',
    denomination: '예장통합',
    denominationGroup: 'tonghap',
    defaultTopic: 'holiday',
    limit: 6,
    extract: (html, src) => extractOhmychurchBoard(html, src, { includeRe: /가정예배/, excludeRe: /모집|안내|매뉴얼/ })
  },
  {
    id: 'pckworld-family',
    name: '한국기독공보',
    domain: 'pckworld.com',
    url: 'https://www.pckworld.com/section.php?sid=4',
    denomination: '예장통합',
    denominationGroup: 'tonghap',
    defaultTopic: 'family',
    limit: 8,
    extract: extractPckworldFamily
  },

  // 기독교한국침례회 (1)
  {
    id: 'jiguchon-orders',
    name: '지구촌교회',
    domain: 'jiguchon.or.kr',
    url: 'https://www.jiguchon.or.kr/bbs/board.php?bo_table=G01&sfl=wr_subject&stx=%EC%88%9C%EC%84%9C%EC%A7%80',
    denomination: '기독교한국침례회',
    denominationGroup: 'baptist',
    defaultTopic: 'holiday',
    limit: 12,
    extract: extractJiguchonOrders
  },

  // 기독교대한성결교회 (1)
  {
    id: 'dskehc-orders',
    name: '대신성결교회',
    domain: 'dskehc.org',
    url: 'https://dskehc.org/Board/Index/6573',
    denomination: '기독교대한성결교회',
    denominationGroup: 'holiness',
    defaultTopic: 'holiday',
    limit: 12,
    extract: (html, src) => extractOhmychurchBoard(html, src, { includeRe: /순서지|예배지|예배/ })
  },

  // 독립·언론 (3)
  {
    id: 'joongshin-orders',
    name: '과천 중신교회',
    domain: 'joongshin.org',
    url: 'https://www.joongshin.org/home/f04/',
    denomination: '독립교회(WAIC)',
    denominationGroup: 'other',
    defaultTopic: 'holiday',
    limit: 12,
    extract: extractJoongshinOrders
  },
  {
    id: 'christiantoday-orders',
    name: '크리스천투데이',
    domain: 'christiantoday.co.kr',
    url: 'https://www.christiantoday.co.kr/sections/%EA%B8%B0%EB%8F%85%EC%BB%A8%ED%85%90%EC%B8%A0',
    denomination: '기독교언론',
    denominationGroup: 'other',
    defaultTopic: 'holiday',
    limit: 10,
    extract: extractChristianTodayContents
  },
  {
    id: 'kmib-family365',
    name: '국민일보 더미션',
    domain: 'kmib.co.kr',
    url: 'https://www.kmib.co.kr/list/755',
    denomination: '기독교언론',
    denominationGroup: 'other',
    defaultTopic: 'family',
    limit: 6,
    extract: extractKmibFamily
  }
];

export function getConfiguredSourcesMeta() {
  return WORSHIP_SOURCES.map(({ id, name, domain, url, denomination, denominationGroup, defaultTopic }) => ({
    id,
    name,
    domain,
    url,
    denomination,
    denominationGroup,
    defaultTopic
  }));
}

function sortDateKey(item) {
  if (item.publishedAt) return item.publishedAt;
  const y = String(item.title || '').match(/(?:^|\D)(20\d{2})(?:\D|$)/)?.[1];
  return y ? `${y}-00-00` : '0000-00-00';
}

export function dedupeAndSortItems(items) {
  const seenUrls = new Set();
  const seenTitleSource = new Set();
  const out = [];

  for (const item of items) {
    if (!item || !item.url || !item.title) continue;
    const urlKey = item.url.replace(/\/$/, '').toLowerCase();
    const titleKey = `${item.title.replace(/\s+/g, '').toLowerCase()}::${item.sourceName.toLowerCase()}`;
    if (seenUrls.has(urlKey) || seenTitleSource.has(titleKey)) continue;
    seenUrls.add(urlKey);
    seenTitleSource.add(titleKey);
    out.push(item);
  }

  return out.sort((a, b) => {
    const da = sortDateKey(a);
    const db = sortDateKey(b);
    if (da !== db) return db.localeCompare(da);
    return a.title.localeCompare(b.title, 'ko');
  });
}

export function filterDirectoryItems(items, { topic = 'all', denomination = 'all', source = '', q = '' } = {}) {
  const t = String(topic || 'all').trim().toLowerCase();
  const d = String(denomination || 'all').trim().toLowerCase();
  const s = String(source || '').trim().toLowerCase();
  const tokens = String(q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);

  return (items || []).filter((item) => {
    if (t && t !== 'all' && !(Array.isArray(item.topics) && item.topics.includes(t))) {
      return false;
    }
    if (d && d !== 'all' && item.denominationGroup !== d) {
      return false;
    }
    if (s && item.sourceId.toLowerCase() !== s && item.domain.toLowerCase() !== s) {
      return false;
    }
    if (tokens.length > 0) {
      const hay = `${item.title} ${item.sourceName} ${item.domain} ${item.denomination}`.toLowerCase();
      if (!tokens.every((tok) => hay.includes(tok))) return false;
    }
    return true;
  });
}

async function fetchTextWithTimeout(fetchImpl, url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/rss+xml,application/xml;q=0.9,*/*;q=0.8'
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

let baseCache = null; // { items, sources, fetchedAtMs, fetchedAt }
const refsCache = new Map(); // url -> { scriptures, hymns, fetchedAtMs }
const REFS_CACHE_MAX = 200;

export function clearDirectoryCache() {
  baseCache = null;
  refsCache.clear();
}

export function isAllowedWorshipDomain(rawUrl) {
  if (!isSafeExternalUrl(rawUrl)) return false;
  const host = normalizeDomain(rawUrl).replace(/^m\./, '');
  if (!host) return false;
  for (const src of WORSHIP_SOURCES) {
    if (host === src.domain || host.endsWith(`.${src.domain}`)) return true;
  }
  return false;
}

async function fetchArticleHtmlForRefs(fetchImpl, url, timeoutMs = 6000) {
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
    if (typeof res.arrayBuffer === 'function') {
      const buf = Buffer.from(await res.arrayBuffer());
      const ct = String(res.headers?.get?.('content-type') || '');
      const headLatin = buf.slice(0, 2048).toString('latin1');
      const isEucKr =
        /euc-kr|ks_c_5601|cp949/i.test(ct) ||
        /charset\s*=\s*['"]?(?:euc-kr|ks_c_5601|cp949)/i.test(headLatin);
      return new TextDecoder(isEucKr ? 'euc-kr' : 'utf-8').decode(buf);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

function htmlToReferenceLines(html) {
  const raw = String(html || '');
  const metaBits = [];
  const titleMatch = raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch) metaBits.push(decodeEntities(titleMatch[1]));
  for (const m of raw.matchAll(/<meta[^>]+(?:name|property)=["'](?:description|og:description|og:title)["'][^>]*content=["']([^"']+)["'][^>]*>/gi)) {
    metaBits.push(decodeEntities(m[1]));
  }
  const stripped = raw
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|header|nav|footer)[^>]*>[\s\S]*?<\/\1>/gi, '\n')
    .replace(/<(?:br|\/p|\/div|\/li|\/tr|\/h[1-6]|\/td|\/th)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  const text = decodeEntities(stripped)
    .replace(/[ \t\r\f\v]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim()
    .normalize('NFC');
  return [...metaBits, text].filter(Boolean).join('\n');
}

/**
 * Extracts ONLY factual bibliographic references (Bible verse ranges + 1..645 hymn numbers)
 * from an allowlisted worship-order URL. Never returns or stores article body prose.
 */
export async function extractWorshipRefsFromUrl(
  rawUrl,
  { fetchImpl = fetch, now = Date.now, timeoutMs = 6000 } = {}
) {
  const cleanUrl = String(rawUrl || '').trim();
  if (!isAllowedWorshipDomain(cleanUrl)) {
    throw new Error('Disallowed domain');
  }
  // Canonicalize mobile pckworld URL back to desktop HTTPS for clean server-side extraction
  const fetchTarget = cleanUrl.replace(/^https?:\/\/m\.pckworld\.com\//i, 'https://www.pckworld.com/');
  const currentMs = now();
  const cachedEntry = refsCache.get(cleanUrl);
  if (cachedEntry && currentMs - cachedEntry.fetchedAtMs < BASE_CACHE_TTL_MS) {
    return {
      url: cleanUrl,
      scriptures: cachedEntry.scriptures,
      hymns: cachedEntry.hymns,
      cached: true
    };
  }

  const html = await fetchArticleHtmlForRefs(fetchImpl, fetchTarget, timeoutMs);
  const text = htmlToReferenceLines(html);
  const extracted = extractWorshipReferences(text);
  const scriptures = extracted.scriptures.slice(0, 5).map((s) => ({
    label: s.label,
    chapterKey: s.chapterKey,
    verseStart: s.verseStart,
    verseEnd: s.verseEnd
  }));
  const hymns = extracted.hymns.slice(0, 6);

  if (refsCache.size >= REFS_CACHE_MAX) {
    const oldestKey = refsCache.keys().next().value;
    if (oldestKey) refsCache.delete(oldestKey);
  }
  refsCache.set(cleanUrl, { scriptures, hymns, fetchedAtMs: currentMs });

  return {
    url: cleanUrl,
    scriptures,
    hymns,
    cached: false
  };
}

export async function fetchLiveWorshipDirectory({
  fetchImpl = fetch,
  forceRefresh = false,
  topic = 'all',
  denomination = 'all',
  source = '',
  q = '',
  now = Date.now,
  timeoutMs = 6500
} = {}) {
  const currentMs = now();
  const canUseCache =
    baseCache &&
    (currentMs - baseCache.fetchedAtMs < BASE_CACHE_TTL_MS) &&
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
      WORSHIP_SOURCES.map(async (src) => {
        const body = await fetchTextWithTimeout(fetchImpl, src.url, timeoutMs);
        const extracted = src.extract(body, src) || [];
        return { src, extracted };
      })
    );

    const aggregated = [];
    sourceStatuses = settled.map((result, idx) => {
      const src = WORSHIP_SOURCES[idx];
      if (result.status === 'fulfilled') {
        aggregated.push(...result.value.extracted);
        return {
          id: src.id,
          name: src.name,
          domain: src.domain,
          denomination: src.denomination,
          denominationGroup: src.denominationGroup,
          count: result.value.extracted.length,
          ok: true
        };
      }
      return {
        id: src.id,
        name: src.name,
        domain: src.domain,
        denomination: src.denomination,
        denominationGroup: src.denominationGroup,
        count: 0,
        ok: false
      };
    });

    baseItems = dedupeAndSortItems(aggregated);
    fetchedAt = new Date(currentMs).toISOString();
    baseCache = { items: baseItems, sources: sourceStatuses, fetchedAtMs: currentMs, fetchedAt };
  }

  const trimmedQ = String(q || '').trim();
  const items = filterDirectoryItems(baseItems, { topic, denomination, source, q: trimmedQ });

  return {
    items,
    sources: sourceStatuses,
    topics: WORSHIP_TOPICS,
    denominations: WORSHIP_DENOMINATIONS,
    fetchedAt,
    cached
  };
}
