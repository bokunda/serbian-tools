// Public HTTP API for serbian-tools. No dependencies, no storage, no request logging.
import http from 'node:http';
import {
  ipsBuild, qrSvg, pibValid, accountValid, normalizeAccount, model97Reference, model97Valid, vatSplit, toCyrillic, toLatin,
} from '../src/index.js';
import { qrPng } from '../src/png.js';

const PORT = Number(process.env.PORT ?? 3020);
const MAX_BODY = 32 * 1024;
const MAX_TEXT = 20000;

const docs = {
  name: 'Bitcrafta public API (serbian-tools)',
  docs: 'https://bitcrafta.com/api/',
  source: 'https://github.com/bokunda/serbian-tools',
  privacy: 'Requests are processed in memory and never stored or logged.',
  endpoints: {
    'POST /v1/ips-qr': '{ account, payee, amount, code?, purpose?, payer?, model?, reference?, format?: "svg"|"png"|"base64"|"json", scale? }',
    'POST /v1/pib': '{ pib }',
    'POST /v1/account': '{ account }',
    'POST /v1/model97': '{ reference } – adds control digits, or { reference, check: true } – validates',
    'POST /v1/vat': '{ amount, rate?: 20, mode?: "net"|"gross" }',
    'POST /v1/transliterate': '{ text, to: "cyrillic"|"latin" }',
  },
};

const send = (res, status, body, type = 'application/json; charset=utf-8') => {
  res.writeHead(status, {
    'Content-Type': type,
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(type.startsWith('application/json') ? JSON.stringify(body) : body);
};
const fail = (res, status, error, details) => send(res, status, { ok: false, error, ...(details ? { details } : {}) });

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('body_too_large'), { status: 413 }));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {});
      } catch {
        reject(Object.assign(new Error('invalid_json'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

const routes = {
  '/v1/ips-qr': (b, res) => {
    const r = ipsBuild(b);
    if (!r.ok) return fail(res, 422, 'invalid_fields', r.errors);
    const format = String(b.format ?? 'svg');
    if (format === 'svg') return send(res, 200, qrSvg(r.text), 'image/svg+xml; charset=utf-8');
    if (format === 'png') return send(res, 200, qrPng(r.text, { scale: Number(b.scale) || 8 }), 'image/png');
    if (format === 'base64') {
      const png = qrPng(r.text, { scale: Number(b.scale) || 8 }).toString('base64');
      return send(res, 200, { ok: true, text: r.text, png: png, dataUrl: `data:image/png;base64,${png}` });
    }
    if (format === 'json') return send(res, 200, { ok: true, text: r.text, svg: qrSvg(r.text) });
    return fail(res, 400, 'invalid_format', ['svg', 'png', 'base64', 'json']);
  },
  '/v1/pib': (b, res) => send(res, 200, { ok: true, pib: String(b.pib ?? ''), valid: pibValid(b.pib) }),
  '/v1/account': (b, res) => {
    const normalized = normalizeAccount(b.account);
    send(res, 200, { ok: true, normalized, valid: accountValid(normalized) });
  },
  '/v1/model97': (b, res) => {
    if (b.check) return send(res, 200, { ok: true, reference: String(b.reference ?? ''), valid: model97Valid(b.reference) });
    const reference = model97Reference(b.reference);
    if (!reference) return fail(res, 422, 'invalid_reference');
    send(res, 200, { ok: true, model: '97', reference });
  },
  '/v1/vat': (b, res) => {
    const rate = b.rate === undefined ? 20 : Number(b.rate);
    const r = vatSplit(b.amount, rate, b.mode === 'gross' ? 'gross' : 'net');
    if (!r) return fail(res, 422, 'invalid_amount');
    send(res, 200, { ok: true, ...r, currency: 'RSD' });
  },
  '/v1/transliterate': (b, res) => {
    const text = String(b.text ?? '');
    if (text.length > MAX_TEXT) return fail(res, 413, 'text_too_long', [`max ${MAX_TEXT} characters`]);
    if (b.to !== 'cyrillic' && b.to !== 'latin') return fail(res, 400, 'invalid_target', ['cyrillic', 'latin']);
    send(res, 200, { ok: true, to: b.to, text: b.to === 'cyrillic' ? toCyrillic(text) : toLatin(text) });
  },
};

const server = http.createServer(async (req, res) => {
  const path = new URL(req.url ?? '/', 'http://x').pathname.replace(/\/+$/, '') || '/';
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    });
    return res.end();
  }
  if (req.method === 'GET' && (path === '/' || path === '/v1')) return send(res, 200, docs);
  if (req.method === 'GET' && path === '/health') return send(res, 200, { ok: true });
  const handler = routes[path];
  if (!handler) return fail(res, 404, 'not_found');
  if (req.method !== 'POST') return fail(res, 405, 'use_post');
  try {
    handler(await readJson(req), res);
  } catch (e) {
    fail(res, e.status ?? 500, e.status ? e.message : 'internal_error');
  }
});

server.listen(PORT, () => console.log(`serbian-tools API on :${PORT}`));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => server.close(() => process.exit(0)));
