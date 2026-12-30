/**
 * Cloudflare Worker entry para o SIRABI.
 * - Serve os assets estáticos do build Vite (binding ASSETS).
 * - Expõe o health check em /health-check e /api/health.
 * - Responde em / com JSON quando o cliente pede explicitamente
 *   `Accept: application/json` (browsers continuam a receber o index.html).
 */

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  SURREALDB_URL?: string;
  SURREALDB_NAMESPACE?: string;
  SURREALDB_DATABASE?: string;
  SURREALDB_USER?: string;
  SURREALDB_PASS?: string;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function databaseConfigured(env: Env): boolean {
  return Boolean(
    env.SURREALDB_URL &&
      env.SURREALDB_NAMESPACE &&
      env.SURREALDB_DATABASE &&
      env.SURREALDB_USER &&
      env.SURREALDB_PASS,
  );
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

function healthPayload(env: Env) {
  return {
    status: 'success',
    backend: 'active',
    databaseConfigured: databaseConfigured(env),
    service: 'SIRABI Cloudflare Worker',
    tracing: 'ready',
    timestamp: new Date().toISOString(),
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const isHealthPath =
      url.pathname === '/health-check' ||
      url.pathname === '/api/health' ||
      url.pathname === '/health';
    const wantsJsonAtRoot =
      url.pathname === '/' &&
      (request.headers.get('accept') || '').toLowerCase().includes('application/json');

    if (isHealthPath || wantsJsonAtRoot) {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      }
      if (request.method === 'GET' || request.method === 'HEAD') {
        return jsonResponse(healthPayload(env));
      }
      if (request.method === 'POST') {
        const ok = databaseConfigured(env);
        return jsonResponse(
          ok
            ? {
                status: 'success',
                message: 'Variáveis de ambiente do SurrealDB estão configuradas',
                databaseConfigured: true,
              }
            : { status: 'error', message: 'Variáveis de ambiente do SurrealDB não configuradas' },
          ok ? 200 : 400,
        );
      }
      return jsonResponse({ status: 'error', message: 'Método não permitido' }, 405);
    }

    return env.ASSETS.fetch(request);
  },
};
