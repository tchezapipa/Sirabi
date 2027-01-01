import 'dotenv/config';

function str(name: string, fallback?: string): string {
  const raw = process.env[name];
  if (raw !== undefined && raw.trim() !== '') return raw.trim();
  if (fallback !== undefined) return fallback;
  throw new Error(`Variável de ambiente obrigatória em falta: ${name}`);
}

function int(name: string, fallback: number, min = 1): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min) {
    throw new Error(`Variável de ambiente inválida (${name}): inteiro >= ${min} esperado.`);
  }
  return n;
}

const env = str('NODE_ENV', 'development');
const production = env === 'production';

function isPlaceholderSecret(value: string): boolean {
  return /troque|change[-_]?me|dev-public|sirabi-local|exemplo/i.test(value);
}

const integrationKey = str('PUBLIC_INTEGRATION_KEY');
if (integrationKey.length < 32) {
  throw new Error('PUBLIC_INTEGRATION_KEY deve ter pelo menos 32 caracteres.');
}
if (production && isPlaceholderSecret(integrationKey)) {
  throw new Error('PUBLIC_INTEGRATION_KEY contém um valor de exemplo/desenvolvimento. Gere um segredo próprio para produção.');
}

const formTokenSecret = str('FORM_TOKEN_SECRET');
if (formTokenSecret.length < 32) {
  throw new Error('FORM_TOKEN_SECRET deve ter pelo menos 32 caracteres.');
}
if (production && isPlaceholderSecret(formTokenSecret)) {
  throw new Error('FORM_TOKEN_SECRET contém um valor de exemplo/desenvolvimento. Gere um segredo próprio para produção.');
}

const rawCors = str('CORS_ORIGINS', production ? '' : 'http://localhost:5180,http://127.0.0.1:5180');
const corsOrigins = rawCors
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

if (corsOrigins.includes('*')) {
  throw new Error('CORS_ORIGINS não pode conter "*". Indique as origens autorizadas.');
}
if (production && corsOrigins.length === 0) {
  throw new Error('CORS_ORIGINS é obrigatório em produção (ex.: https://www.sirabi.ao).');
}

const rawTrustProxy = str('TRUST_PROXY', '');
let trustProxy: boolean | number | string = false;
if (rawTrustProxy !== '' && rawTrustProxy.toLowerCase() !== 'false') {
  trustProxy = /^\d+$/.test(rawTrustProxy) ? Number(rawTrustProxy) : rawTrustProxy;
}

const turnstileSecretKey = str('TURNSTILE_SECRET_KEY', '');

export const config = {
  env,
  production,
  host: str('HOST', '127.0.0.1'),
  port: int('PORT', 3020, 1),
  privateApiUrl: str('PRIVATE_API_URL', 'http://127.0.0.1:3010').replace(/\/+$/, ''),
  privateApiTimeoutMs: int('PRIVATE_API_TIMEOUT_MS', 8000, 500),
  integrationKey,
  corsOrigins,
  trustProxy,
  formTokenSecret,
  formTokenTtlSeconds: int('FORM_TOKEN_TTL_SECONDS', 1800, 60),
  formTokenMinSubmitSeconds: int('FORM_TOKEN_MIN_SUBMIT_SECONDS', 3, 0),
  turnstileSecretKey,
  turnstileSiteKey: str('TURNSTILE_SITE_KEY', ''),
  turnstileVerifyUrl: str('TURNSTILE_VERIFY_URL', 'https://challenges.cloudflare.com/turnstile/v0/siteverify'),
  rateLimits: {
    publicWindowMs: int('PUBLIC_RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000, 1000),
    publicMax: int('PUBLIC_RATE_LIMIT_MAX', 600, 1),
    preRegWindowMs: int('PRE_REG_RATE_LIMIT_WINDOW_MS', 60 * 60 * 1000, 1000),
    preRegMax: int('PRE_REG_RATE_LIMIT_MAX', 20, 1),
    trackingWindowMs: int('TRACKING_RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000, 1000),
    trackingMax: int('TRACKING_RATE_LIMIT_MAX', 40, 1),
    formTokenWindowMs: int('FORM_TOKEN_RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000, 1000),
    formTokenMax: int('FORM_TOKEN_RATE_LIMIT_MAX', 60, 1),
  },
} as const;

export type AppConfig = typeof config;
