// SIRABI - Agente local do relay de borda.
// Mantém um WebSocket persistente com o Worker Cloudflare (sirabi-public-gateway)
// e reencaminha os pedidos recebidos para o gateway Express local (127.0.0.1:3020).
// O gateway Express continua a ser a única camada com validação, CORS, rate limit,
// token de formulário, auditoria e segredos.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
try {
  process.loadEnvFile(path.join(__dirname, '.env'));
} catch {
  // .env opcional se as variáveis forem fornecidas pelo ambiente
}

const WS_URL = process.env.RELAY_WS_URL || 'wss://sirabi-public-gateway.guelchibro.workers.dev/tunnel';
const TOKEN = process.env.RELAY_TOKEN || '';
const LOCAL_GATEWAY_URL = (process.env.LOCAL_GATEWAY_URL || 'http://127.0.0.1:3020').replace(/\/+$/, '');

if (!TOKEN || TOKEN.length < 32) {
  console.error('RELAY_TOKEN em falta ou demasiado curto (mínimo 32 caracteres).');
  process.exit(1);
}

let ws = null;
let pingTimer = null;
let reconnectTimer = null;
let backoffMs = 1000;
let stopping = false;

function log(event, extra = {}) {
  console.log(JSON.stringify({ ts: new Date().toISOString(), service: 'sirabi-relay-agent', event, ...extra }));
}

function safePath(value) {
  return String(value || '/')
    .replace(/\/tracking\/[^/?]+/i, '/tracking/[reference]')
    .split('?')[0];
}

function scheduleReconnect() {
  if (stopping || reconnectTimer) return;
  const delay = backoffMs;
  backoffMs = Math.min(backoffMs * 2, 30000);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect();
  }, delay);
  log('RELAY_AGENT_RECONNECT_SCHEDULED', { delay_ms: delay });
}

function connect() {
  if (stopping) return;
  log('RELAY_AGENT_CONNECTING', { url: WS_URL, gateway: LOCAL_GATEWAY_URL });
  try {
    ws = new WebSocket(WS_URL, {
      headers: { Authorization: `Bearer ${TOKEN}` },
      handshakeTimeout: 10000,
      perMessageDeflate: false,
    });
  } catch (err) {
    log('RELAY_AGENT_CONNECT_ERROR', { message: String(err && err.message ? err.message : err) });
    scheduleReconnect();
    return;
  }

  ws.on('open', () => {
    backoffMs = 1000;
    log('RELAY_AGENT_CONNECTED', { gateway: LOCAL_GATEWAY_URL });
    pingTimer = setInterval(() => {
      if (ws && ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify({ type: 'ping' }));
        } catch {
          // a ligação será tratada pelo evento close/error
        }
      }
    }, 20000);
  });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }
    if (msg && msg.type === 'request' && typeof msg.id === 'string') {
      void handleRequest(msg);
    }
  });

  ws.on('close', (code, reason) => {
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
    log('RELAY_AGENT_DISCONNECTED', { code, reason: String(reason || '') });
    ws = null;
    scheduleReconnect();
  });

  ws.on('error', (err) => {
    log('RELAY_AGENT_ERROR', { message: String(err && err.message ? err.message : err) });
  });
}

const DROP_REQUEST_HEADERS = new Set([
  'host',
  'connection',
  'content-length',
  'transfer-encoding',
  'upgrade',
  'keep-alive',
  'proxy-connection',
  'cf-connecting-ip',
  'cf-ipcountry',
  'cf-ray',
  'cf-visitor',
  'cf-worker',
  'x-forwarded-for',
  'x-forwarded-proto',
  'x-forwarded-host',
  'x-real-ip',
]);

const DROP_RESPONSE_HEADERS = new Set([
  'content-encoding',
  'content-length',
  'transfer-encoding',
  'connection',
  'keep-alive',
]);

function unavailableBody() {
  return Buffer.from(
    JSON.stringify({
      success: false,
      error: 'Serviço temporariamente indisponível. Tente novamente dentro de alguns minutos. Nenhum dado foi perdido.',
    }),
  ).toString('base64');
}

async function handleRequest(msg) {
  const startedAt = Date.now();
  let status = 502;
  let headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
  let body = null;

  try {
    const outHeaders = new Headers();
    for (const [key, value] of Object.entries(msg.headers || {})) {
      const lower = key.toLowerCase();
      if (DROP_REQUEST_HEADERS.has(lower)) continue;
      if (typeof value === 'string') outHeaders.set(key, value);
    }
    if (msg.client_ip) outHeaders.set('x-forwarded-for', String(msg.client_ip));
    outHeaders.set('x-forwarded-proto', 'https');
    outHeaders.set('x-sirabi-relay', 'cloudflare-worker');

    const method = String(msg.method || 'GET').toUpperCase();
    const init = { method, headers: outHeaders, redirect: 'manual' };
    if (method !== 'GET' && method !== 'HEAD' && msg.body) {
      init.body = Buffer.from(String(msg.body), 'base64');
    }

    const target = `${LOCAL_GATEWAY_URL}${msg.path || '/'}`;
    const response = await fetch(target, init);
    status = response.status;
    const responseHeaders = {};
    response.headers.forEach((value, key) => {
      if (!DROP_RESPONSE_HEADERS.has(key.toLowerCase())) responseHeaders[key] = value;
    });
    headers = responseHeaders;
    const buffer = Buffer.from(await response.arrayBuffer());
    body = buffer.toString('base64');
  } catch (err) {
    status = 503;
    headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
    body = unavailableBody();
    log('RELAY_AGENT_UPSTREAM_ERROR', {
      message: String(err && err.message ? err.message : err),
      path: safePath(msg.path),
    });
  }

  if (ws && ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify({ type: 'response', id: msg.id, status, headers, body }));
    } catch (err) {
      log('RELAY_AGENT_SEND_ERROR', { message: String(err && err.message ? err.message : err) });
    }
  }

  log('RELAY_REQUEST', {
    method: msg.method,
    path: safePath(msg.path),
    status,
    duration_ms: Date.now() - startedAt,
  });
}

function shutdown(signal) {
  stopping = true;
  log('RELAY_AGENT_STOPPING', { signal });
  if (pingTimer) clearInterval(pingTimer);
  if (reconnectTimer) clearTimeout(reconnectTimer);
  if (ws) {
    try {
      ws.close(1000, 'shutdown');
    } catch {
      // ignorar
    }
  }
  setTimeout(() => process.exit(0), 300).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

connect();
