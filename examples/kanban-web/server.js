import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore } from './store.js';

const __filename = fileURLToPath(import.meta.url);
const PUBLIC_DIR = resolve(dirname(__filename), 'public');
const MAX_BODY_BYTES = 1024 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function sendError(res, status, message) {
  sendJson(res, status, { error: message });
}

function sendNoContent(res) {
  res.writeHead(204);
  res.end();
}

function readBody(req) {
  return new Promise((resolvePromise, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on('data', (chunk) => {
      if (tooLarge) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        tooLarge = true;
        chunks.length = 0;
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooLarge) {
        const err = new Error('요청 본문이 너무 큽니다.');
        err.status = 413;
        reject(err);
      } else {
        resolvePromise(Buffer.concat(chunks).toString('utf8'));
      }
    });
    req.on('error', reject);
  });
}

async function readJsonBody(req) {
  const text = await readBody(req);
  try {
    return JSON.parse(text);
  } catch {
    const err = new Error('잘못된 JSON 본문입니다.');
    err.status = 400;
    throw err;
  }
}

function handleStoreError(res, err) {
  if (err && err.code === 'INVALID') return sendError(res, 400, err.message);
  if (err && err.code === 'NOT_FOUND') return sendError(res, 404, err.message);
  if (err && err.status) return sendError(res, err.status, err.message);
  console.error(err);
  return sendError(res, 500, '서버 오류가 발생했습니다.');
}

async function handleApi(req, res, pathname, store) {
  const method = req.method;

  if (pathname === '/api/cards') {
    if (method === 'GET') return sendJson(res, 200, store.listCards());
    if (method === 'POST') {
      const body = await readJsonBody(req);
      const title = body !== null && typeof body === 'object' ? body.title : undefined;
      const card = store.addCard(title);
      return sendJson(res, 201, card);
    }
    return sendError(res, 405, '허용되지 않는 메서드입니다.');
  }

  const match = /^\/api\/cards\/([^/]+)$/.exec(pathname);
  if (match) {
    let id;
    try {
      id = decodeURIComponent(match[1]);
    } catch {
      return sendError(res, 400, '잘못된 id입니다.');
    }
    if (method === 'PATCH') {
      const body = await readJsonBody(req);
      const direction = body !== null && typeof body === 'object' ? body.direction : undefined;
      const card = store.moveCard(id, direction);
      return sendJson(res, 200, card);
    }
    if (method === 'DELETE') {
      store.deleteCard(id);
      return sendNoContent(res);
    }
    return sendError(res, 405, '허용되지 않는 메서드입니다.');
  }

  return sendError(res, 404, '찾을 수 없는 API입니다.');
}

async function handleStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendError(res, 405, '허용되지 않는 메서드입니다.');
  }
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return sendError(res, 400, '잘못된 경로입니다.');
  }
  if (decoded.includes('\0')) return sendError(res, 400, '잘못된 경로입니다.');

  const relative = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const filePath = resolve(join(PUBLIC_DIR, relative));
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + sep)) {
    return sendError(res, 404, '찾을 수 없습니다.');
  }

  try {
    const info = await stat(filePath);
    if (!info.isFile()) return sendError(res, 404, '찾을 수 없습니다.');
    const data = await readFile(filePath);
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Content-Length': data.length,
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch (err) {
    if (err && (err.code === 'ENOENT' || err.code === 'ENOTDIR')) {
      return sendError(res, 404, '찾을 수 없습니다.');
    }
    throw err;
  }
}

export function createApp(storePath) {
  const store = createStore(storePath);

  return http.createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://localhost');
      if (pathname === '/api' || pathname.startsWith('/api/')) {
        await handleApi(req, res, pathname, store);
      } else {
        await handleStatic(req, res, pathname);
      }
    } catch (err) {
      if (res.headersSent) {
        res.end();
        return;
      }
      handleStoreError(res, err);
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === __filename) {
  const port = Number(process.env.PORT) || 3000;
  createApp().listen(port, () => {
    console.log('칸반 보드 실행 중: http://localhost:' + port);
  });
}
