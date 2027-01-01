/**
 * 말씀25 Unified Bible PWA Server + Live Worship Order Link Directory API
 * Aggregates ONLY index-page / RSS links (title, url, source, domain, denomination, date, topic).
 * Never fetches or parses individual worship-order post bodies, PDFs, or images.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import {
  WORSHIP_DENOMINATIONS,
  WORSHIP_TOPICS,
  fetchLiveWorshipDirectory,
  getConfiguredSourcesMeta
} from './server/worshipDirectory.js';
import { fetchLiveDevotionalDirectory } from './server/devotionalDirectory.js';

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

function sendJson(res, status, data, req = null) {
  const origin = String(req?.headers?.origin || '');
  const allowedCorsOrigin =
    origin === 'https://malsseum25.local' ||
    origin === 'capacitor://localhost' ||
    origin === 'http://localhost' ||
    /^https?:\/\/localhost(:\d+)?$/i.test(origin)
      ? origin
      : '';
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  };
  if (allowedCorsOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedCorsOrigin;
    headers['Vary'] = 'Origin';
  }
  res.writeHead(status, headers);
  res.end(JSON.stringify(data));
}

async function handleApi(req, res, urlObj, { fetchImpl } = {}) {
  const pathname = urlObj.pathname;

  if (req.method === 'OPTIONS') {
    const origin = String(req.headers.origin || '');
    const headers = { 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
    if (origin === 'https://malsseum25.local' || origin === 'capacitor://localhost' || /^https?:\/\/localhost(:\d+)?$/i.test(origin)) {
      headers['Access-Control-Allow-Origin'] = origin;
      headers['Vary'] = 'Origin';
    }
    res.writeHead(204, headers);
    res.end();
    return;
  }

  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, {
      ok: true,
      timestamp: new Date().toISOString()
    }, req);
  }

  if (pathname === '/api/worship-orders/sources' && req.method === 'GET') {
    return sendJson(res, 200, {
      sources: getConfiguredSourcesMeta(),
      topics: WORSHIP_TOPICS,
      denominations: WORSHIP_DENOMINATIONS
    }, req);
  }

  if (pathname === '/api/worship-orders/live' && req.method === 'GET') {
    try {
      const topic = urlObj.searchParams.get('topic') || 'all';
      const denomination = urlObj.searchParams.get('denomination') || 'all';
      const source = urlObj.searchParams.get('source') || '';
      const q = urlObj.searchParams.get('q') || '';
      const refresh = urlObj.searchParams.get('refresh') === '1';

      const payload = await fetchLiveWorshipDirectory({
        fetchImpl: fetchImpl || fetch,
        forceRefresh: refresh,
        topic,
        denomination,
        source,
        q
      });
      return sendJson(res, 200, payload, req);
    } catch (err) {
      return sendJson(res, 502, { error: err?.message || '실시간 목록 조회에 실패했습니다.' }, req);
    }
  }

  if (pathname === '/api/devotionals/live' && req.method === 'GET') {
    try {
      const category = urlObj.searchParams.get('category') || 'all';
      const refresh = urlObj.searchParams.get('refresh') === '1';
      const payload = await fetchLiveDevotionalDirectory({
        fetchImpl: fetchImpl || fetch,
        forceRefresh: refresh,
        category
      });
      return sendJson(res, 200, payload, req);
    } catch (err) {
      return sendJson(res, 502, { error: err?.message || '오늘의 묵상 목록 조회에 실패했습니다.' }, req);
    }
  }

  return sendJson(res, 404, { error: 'Not Found' }, req);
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

export function createServer({ fetchImpl } = {}) {
  return http.createServer((req, res) => {
    const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (urlObj.pathname.startsWith('/api/')) {
      handleApi(req, res, urlObj, { fetchImpl });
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
