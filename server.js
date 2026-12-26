/**
 * 말씀25 Unified Bible PWA Server + Real-Time Online Worship Order Fetcher
 * Enforces mandatory 대한예수교장로회(합동) (GAPCK) denomination verification on all worship orders.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { INITIAL_WORSHIP_ORDERS } from './public/js/data.js';
import {
  HAPDONG_DENOMINATION,
  VERIFIED_HAPDONG_DOMAINS,
  parseWorshipOrderText,
  verifyHapdongDenomination
} from './public/js/worshipParser.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = parseInt(process.env.PORT || '8080', 10);
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json; charset=utf-8'
};

// Strictly verified 대한예수교장로회(합동) church online sources
const LIVE_ONLINE_PRESETS = [
  {
    id: 'preset-woori-memorial',
    title: '분당우리교회(예장합동) — 부모님 기일 추도예배 순서',
    category: '추도예배',
    denomination: HAPDONG_DENOMINATION,
    sourceName: '분당우리교회 (대한예수교장로회 합동)',
    url: 'https://www.woorichurch.org/modu/s_board/read.asp?board_seq=26&board_sub_seq=&view_sub_seq=0&seq=419272',
    description: '대한예수교장로회(합동) 분당우리교회 부모님 기일 추도예배 순서지'
  },
  {
    id: 'preset-ct-woori-chuseok',
    title: '분당우리교회(예장합동) — 명절 가정·추도예배 순서지',
    category: '추도예배',
    denomination: HAPDONG_DENOMINATION,
    sourceName: '크리스천투데이 · 분당우리교회 (대한예수교장로회 합동)',
    url: 'https://www.christiantoday.co.kr/news/377569',
    description: '대한예수교장로회(합동) 분당우리교회 명절 가정·추도예배 순서지'
  },
  {
    id: 'preset-gapck-official',
    title: '대한예수교장로회(합동) 총회 공식 자료실',
    category: '추도예배',
    denomination: HAPDONG_DENOMINATION,
    sourceName: '대한예수교장로회(합동) 총회',
    url: 'https://gapck.org/',
    description: '대한예수교장로회(합동) 총회 공식 홈페이지'
  }
];

function isSafeExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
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

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req, limitBytes = 256 * 1024) {
  return new Promise((resolve, reject) => {
    let body = '';
    let bytes = 0;
    req.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > limitBytes) {
        reject(new Error('요청 본문이 너무 큽니다.'));
        req.destroy();
        return;
      }
      body += chunk.toString('utf-8');
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('잘못된 JSON 형식입니다.'));
      }
    });
    req.on('error', reject);
  });
}

function parseRssItems(xml) {
  const items = [];
  const itemMatches = xml.matchAll(/<item>([\s\S]*?)<\/item>/gi);
  for (const match of itemMatches) {
    const block = match[1];
    const getTag = (tag) => {
      const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
      return m
        ? m[1]
            .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
            .replace(/<[^>]+>/g, '')
            .replace(/&amp;/g, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .trim()
        : '';
    };
    const title = getTag('title');
    const link = getTag('link');
    const pubDate = getTag('pubDate');
    const source = getTag('source') || '온라인 RSS';
    if (title && link) {
      const check = verifyHapdongDenomination({ title, sourceName: source, url: link });
      if (check.verified) {
        items.push({
          title,
          link,
          pubDate,
          source,
          denomination: HAPDONG_DENOMINATION,
          verificationEvidence: check.evidence
        });
      }
    }
    if (items.length >= 10) break;
  }
  return items;
}

async function handleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;

  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, {
      ok: true,
      denominationPolicy: HAPDONG_DENOMINATION,
      timestamp: new Date().toISOString()
    });
  }

  if (pathname === '/api/worship-orders/catalog' && req.method === 'GET') {
    return sendJson(res, 200, {
      syncedAt: new Date().toISOString(),
      denominationPolicy: HAPDONG_DENOMINATION,
      verifiedDomains: Object.keys(VERIFIED_HAPDONG_DOMAINS),
      orders: INITIAL_WORSHIP_ORDERS,
      onlinePresets: LIVE_ONLINE_PRESETS
    });
  }

  if (pathname === '/api/worship-orders/search' && req.method === 'GET') {
    const rawQ = (urlObj.searchParams.get('q') || '추도예배 순서지').trim();
    // Always scope live online search to 대한예수교장로회(합동)
    const scopedQ = /합동|분당우리교회|사랑의교회|수영로교회|새에덴교회|충현교회/.test(rawQ)
      ? rawQ
      : `${rawQ} 대한예수교장로회 합동`;
    const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(scopedQ)}&hl=ko&gl=KR&ceid=KR:ko`;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const response = await fetch(rssUrl, {
        signal: controller.signal,
        headers: { 'User-Agent': 'Malsseum25PWA/1.1' }
      });
      clearTimeout(timeout);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const xml = await response.text();
      const verifiedItems = parseRssItems(xml);

      // If live RSS returned zero Hapdong-verified items, provide verified Hapdong presets
      const results =
        verifiedItems.length > 0
          ? verifiedItems
          : LIVE_ONLINE_PRESETS.map((p) => ({
              title: p.title,
              link: p.url,
              pubDate: new Date().toUTCString(),
              source: p.sourceName,
              denomination: HAPDONG_DENOMINATION,
              verificationEvidence: `교단 검증 완료: ${p.sourceName}`
            }));

      return sendJson(res, 200, {
        live: true,
        query: scopedQ,
        denominationPolicy: HAPDONG_DENOMINATION,
        fetchedAt: new Date().toISOString(),
        message:
          verifiedItems.length > 0
            ? `${HAPDONG_DENOMINATION} 검증을 통과한 실시간 검색 결과 ${verifiedItems.length}건입니다.`
            : `실시간 RSS에서 ${HAPDONG_DENOMINATION} 검증 항목이 없어 검증된 합동 소속 교회 추천 목록을 표시합니다.`,
        results
      });
    } catch (err) {
      return sendJson(res, 200, {
        live: false,
        query: scopedQ,
        denominationPolicy: HAPDONG_DENOMINATION,
        fetchedAt: new Date().toISOString(),
        message: `외부 RSS 연결이 지연되어 검증된 ${HAPDONG_DENOMINATION} 소속 교회 추천 순서지를 표시합니다.`,
        error: err.message,
        results: LIVE_ONLINE_PRESETS.map((p) => ({
          title: p.title,
          link: p.url,
          pubDate: new Date().toUTCString(),
          source: p.sourceName,
          denomination: HAPDONG_DENOMINATION,
          verificationEvidence: `교단 검증 완료: ${p.sourceName}`
        }))
      });
    }
  }

  if (pathname === '/api/worship-orders/fetch-url' && req.method === 'POST') {
    try {
      const { url, title, category } = await readJsonBody(req);
      if (!url || !isSafeExternalUrl(url)) {
        return sendJson(res, 400, { error: '유효한 공개 http/https URL을 입력해 주세요.' });
      }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; Malsseum25PWA/1.1)',
          Accept: 'text/html,application/json,text/plain;q=0.9,*/*;q=0.8'
        }
      });
      clearTimeout(timeout);
      if (!response.ok) {
        return sendJson(res, 502, { error: `원본 페이지 응답 오류 (HTTP ${response.status})` });
      }

      const contentType = response.headers.get('content-type') || '';
      const rawText = await response.text();
      const hostname = new URL(url).hostname;
      let order;

      if (contentType.includes('application/json')) {
        const json = JSON.parse(rawText);
        const check = verifyHapdongDenomination({
          rawText: JSON.stringify(json),
          url,
          title: json.title || title || '',
          sourceName: json.sourceName || hostname
        });
        if (!check.verified) {
          return sendJson(res, 422, {
            live: false,
            code: check.code,
            error: check.reason
          });
        }
        if (json && Array.isArray(json.steps)) {
          order = {
            ...json,
            id: json.id || `order-json-${Date.now()}`,
            sourceUrl: url,
            denomination: HAPDONG_DENOMINATION,
            denominationVerified: true,
            verificationEvidence: check.evidence,
            syncedAt: new Date().toISOString(),
            isLiveFetched: true
          };
        } else {
          order = parseWorshipOrderText(JSON.stringify(json, null, 2), {
            title,
            category,
            sourceName: hostname,
            sourceUrl: url,
            requireHapdong: true
          });
        }
      } else {
        order = parseWorshipOrderText(rawText, {
          title,
          category,
          sourceName: hostname,
          sourceUrl: url,
          requireHapdong: true
        });
      }

      return sendJson(res, 200, { live: true, order });
    } catch (err) {
      if (err.code === 'OTHER_DENOMINATION' || err.code === 'UNVERIFIED_DENOMINATION') {
        return sendJson(res, 422, {
          live: false,
          code: err.code,
          error: err.message
        });
      }
      return sendJson(res, 502, {
        live: false,
        error: `실시간 페이지 수집에 실패했습니다: ${err.message}. 대한예수교장로회(합동) 순서지 본문을 복사해 "텍스트 자동 파싱"으로 바로 변환할 수 있습니다.`
      });
    }
  }

  if (pathname === '/api/worship-orders/parse-text' && req.method === 'POST') {
    try {
      const { text, title, category, sourceName, sourceUrl } = await readJsonBody(req);
      if (!text || !text.trim()) {
        return sendJson(res, 400, { error: '파싱할 예배순서지 본문을 입력해 주세요.' });
      }
      const order = parseWorshipOrderText(text, {
        title,
        category,
        sourceName: sourceName || '직접 입력·파싱',
        sourceUrl: sourceUrl || '',
        requireHapdong: true
      });
      return sendJson(res, 200, { order });
    } catch (err) {
      if (err.code === 'OTHER_DENOMINATION' || err.code === 'UNVERIFIED_DENOMINATION') {
        return sendJson(res, 422, {
          code: err.code,
          error: err.message
        });
      }
      return sendJson(res, 400, { error: err.message });
    }
  }

  return sendJson(res, 404, { error: 'Not Found' });
}

function serveStatic(req, res, urlObj) {
  let reqPath = decodeURIComponent(urlObj.pathname);
  if (reqPath === '/') reqPath = '/index.html';
  const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(PUBLIC_DIR, safePath);

  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(fullPath, (err, stat) => {
    if (err || !stat.isFile()) {
      const fallback = path.join(PUBLIC_DIR, 'index.html');
      fs.readFile(fallback, (fbErr, content) => {
        if (fbErr) {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store'
        });
        res.end(content);
      });
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const compressible = ext === '.json' || ext === '.js' || ext === '.css' || ext === '.html' || ext === '.svg';
    const acceptEnc = String(req.headers['accept-encoding'] || '');
    const cacheControl = reqPath.startsWith('/data/')
      ? 'public, max-age=86400'
      : reqPath === '/index.html' || reqPath === '/sw.js'
      ? 'no-store'
      : 'no-cache, must-revalidate';

    const headers = {
      'Content-Type': contentType,
      'Cache-Control': cacheControl,
      Vary: 'Accept-Encoding'
    };

    if (compressible && acceptEnc.includes('gzip')) {
      headers['Content-Encoding'] = 'gzip';
      res.writeHead(200, headers);
      fs.createReadStream(fullPath).pipe(zlib.createGzip({ level: 6 })).pipe(res);
    } else {
      res.writeHead(200, headers);
      fs.createReadStream(fullPath).pipe(res);
    }
  });
}

export function createServer() {
  return http.createServer((req, res) => {
    const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (urlObj.pathname.startsWith('/api/')) {
      handleApi(req, res, urlObj);
    } else {
      serveStatic(req, res, urlObj);
    }
  });
}

if (process.argv[1] === __filename) {
  const server = createServer();
  server.listen(PORT, HOST, () => {
    console.log(`말씀25 성경통합 PWA 서버 실행 중: http://localhost:${PORT}`);
  });
}
