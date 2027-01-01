// SIRABI - Relay de borda para o gateway Express local.
// Worker Cloudflare + Durable Object: mantém um WebSocket persistente com o
// agente local (sirabi-gateway-relay/agent.mjs) e reencaminha pedidos HTTP
// públicos para o gateway Express em 127.0.0.1:3020. O gateway continua a ser
// a única camada com validação, CORS, rate limit, auditoria e segredos.

const MAX_BODY_BYTES = 64 * 1024;
const REQUEST_TIMEOUT_MS = 15000;

function unavailableResponse(origin, env, retryAfter = '30') {
  const headers = new Headers({
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'retry-after': retryAfter,
  });
  addAllowedOrigin(headers, origin, env);
  return new Response(
    JSON.stringify({
      success: false,
      error: 'Serviço temporariamente indisponível. Tente novamente dentro de alguns minutos. Nenhum dado foi perdido.',
    }),
    { status: 503, headers },
  );
}

function allowedOrigins(env) {
  return String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function addAllowedOrigin(headers, origin, env) {
  if (!origin) return;
  if (!allowedOrigins(env).includes(origin)) return;
  if (!headers.has('access-control-allow-origin')) {
    headers.set('access-control-allow-origin', origin);
    headers.append('vary', 'Origin');
  }
}

function jsonResponse(status, payload, origin, env) {
  const headers = new Headers({
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  addAllowedOrigin(headers, origin, env);
  return new Response(JSON.stringify(payload), { status, headers });
}

function base64FromBuffer(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function bufferFromBase64(value) {
  if (!value) return null;
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export class Relay {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.pending = new Map();
    this.seq = 0;
  }

  agentSockets() {
    return this.state.getWebSockets('agent').filter((ws) => ws.readyState === 1);
  }

  rejectAllPending(reason) {
    for (const [id, pending] of this.pending) {
      clearTimeout(pending.timer);
      pending.resolve({ error: reason });
      this.pending.delete(id);
    }
  }

  async fetch(request) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';

    if (url.pathname === '/tunnel') return this.handleTunnel(request);

    if (url.pathname === '/relay-status') {
      return jsonResponse(
        200,
        {
          success: true,
          service: 'sirabi-public-gateway-relay',
          agent_connected: this.agentSockets().length > 0,
          pending_requests: this.pending.size,
          timestamp: new Date().toISOString(),
        },
        origin,
        this.env,
      );
    }

    if (request.method === 'OPTIONS' && !this.agentSockets().length) {
      if (origin && !allowedOrigins(this.env).includes(origin)) {
        return jsonResponse(403, { success: false, error: 'Origem não autorizada.' }, origin, this.env);
      }
      const headers = new Headers({ 'cache-control': 'no-store', 'access-control-max-age': '600' });
      addAllowedOrigin(headers, origin, this.env);
      if (origin) {
        const reqMethod = request.headers.get('Access-Control-Request-Method');
        const reqHeaders = request.headers.get('Access-Control-Request-Headers');
        if (reqMethod) headers.set('access-control-allow-methods', reqMethod);
        if (reqHeaders) headers.set('access-control-allow-headers', reqHeaders);
      }
      return new Response(null, { status: 204, headers });
    }

    let bodyBuffer = null;
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      const declared = Number(request.headers.get('content-length') || '0');
      if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
        return jsonResponse(413, { success: false, error: 'Pedido demasiado grande.' }, origin, this.env);
      }
      bodyBuffer = await request.arrayBuffer();
      if (bodyBuffer.byteLength > MAX_BODY_BYTES) {
        return jsonResponse(413, { success: false, error: 'Pedido demasiado grande.' }, origin, this.env);
      }
    }

    const sockets = this.agentSockets();
    if (!sockets.length) return unavailableResponse(origin, this.env);
    const ws = sockets[sockets.length - 1];

    const id = `${Date.now().toString(36)}-${(this.seq += 1).toString(36)}`;
    const headers = {};
    for (const [key, value] of request.headers.entries()) headers[key] = value;

    const message = {
      type: 'request',
      id,
      method: request.method,
      path: url.pathname + url.search,
      headers,
      body: bodyBuffer && bodyBuffer.byteLength ? base64FromBuffer(bodyBuffer) : null,
      client_ip: request.headers.get('cf-connecting-ip') || '',
    };

    const result = await new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        resolve({ error: 'timeout' });
      }, REQUEST_TIMEOUT_MS);
      this.pending.set(id, { resolve, timer });
      try {
        ws.send(JSON.stringify(message));
      } catch {
        clearTimeout(timer);
        this.pending.delete(id);
        resolve({ error: 'agent_unavailable' });
      }
    });

    if (result.error === 'timeout') return unavailableResponse(origin, this.env, '15');
    if (result.error) return unavailableResponse(origin, this.env);

    const responseHeaders = new Headers();
    for (const [key, value] of Object.entries(result.headers || {})) {
      const lower = key.toLowerCase();
      if (
        lower === 'content-length' ||
        lower === 'content-encoding' ||
        lower === 'transfer-encoding' ||
        lower === 'connection' ||
        lower === 'keep-alive'
      ) {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) responseHeaders.append(key, String(item));
      } else if (value !== undefined && value !== null) {
        responseHeaders.set(key, String(value));
      }
    }
    addAllowedOrigin(responseHeaders, origin, this.env);
    responseHeaders.set('x-sirabi-edge', 'cloudflare-worker');

    return new Response(bufferFromBase64(result.body), {
      status: Number(result.status) || 502,
      headers: responseHeaders,
    });
  }

  handleTunnel(request) {
    const upgrade = request.headers.get('Upgrade');
    if (!upgrade || upgrade.toLowerCase() !== 'websocket') {
      return jsonResponse(426, { success: false, error: 'Upgrade de WebSocket obrigatório.' }, '', this.env);
    }
    const expected = `Bearer ${String(this.env.TUNNEL_TOKEN || '')}`;
    const provided = request.headers.get('Authorization') || '';
    if (!this.env.TUNNEL_TOKEN || provided !== expected) {
      return jsonResponse(401, { success: false, error: 'Não autorizado.' }, '', this.env);
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.state.acceptWebSocket(server, ['agent']);
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, message) {
    let data;
    try {
      data = JSON.parse(typeof message === 'string' ? message : new TextDecoder().decode(message));
    } catch {
      return;
    }
    if (!data || typeof data !== 'object') return;
    if (data.type === 'ping') {
      try {
        ws.send(JSON.stringify({ type: 'pong' }));
      } catch {
        // socket a fechar
      }
      return;
    }
    if (data.type === 'response' && typeof data.id === 'string') {
      const pending = this.pending.get(data.id);
      if (!pending) return;
      clearTimeout(pending.timer);
      this.pending.delete(data.id);
      pending.resolve(data);
    }
  }

  webSocketClose(ws, code, reason) {
    try {
      ws.close(code, reason);
    } catch {
      // já fechado
    }
    if (!this.agentSockets().length) this.rejectAllPending('agent_closed');
  }

  webSocketError(ws, error) {
    console.error(
      JSON.stringify({
        ts: new Date().toISOString(),
        service: 'sirabi-public-gateway-relay',
        event: 'AGENT_WEBSOCKET_ERROR',
        message: String(error && error.message ? error.message : error),
      }),
    );
    if (!this.agentSockets().length) this.rejectAllPending('agent_error');
  }
}

export default {
  async fetch(request, env) {
    const id = env.RELAY.idFromName('sirabi-gateway');
    return env.RELAY.get(id).fetch(request);
  },
};
