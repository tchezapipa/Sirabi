import crypto from 'crypto';
import { config } from './config';
import { logAudit } from './audit';

// ------------------------------------------------------------------
// Token de formulário assinado (anti-bot leve, sem cookies de terceiros)
//  - HMAC-SHA256 sobre payload base64url (iat, exp, nonce)
//  - tempo mínimo de preenchimento
//  - uso único (lista de nonces em memória com expiração)
// ------------------------------------------------------------------

const usedNonces = new Map<string, number>();
const sweeper = setInterval(() => {
  const now = Date.now();
  for (const [nonce, expiresAt] of usedNonces) {
    if (expiresAt <= now) usedNonces.delete(nonce);
  }
}, 60_000);
sweeper.unref?.();

function sign(body: string): string {
  return crypto.createHmac('sha256', config.formTokenSecret).update(body).digest('base64url');
}

export interface IssuedFormToken {
  token: string;
  expiresIn: number;
  minSubmitSeconds: number;
}

export function issueFormToken(): IssuedFormToken {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    v: 1,
    iat: now,
    exp: now + config.formTokenTtlSeconds,
    n: crypto.randomBytes(16).toString('hex'),
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  return {
    token: `${body}.${sign(body)}`,
    expiresIn: config.formTokenTtlSeconds,
    minSubmitSeconds: config.formTokenMinSubmitSeconds,
  };
}

export type FormTokenCheck =
  | { ok: true }
  | { ok: false; reason: 'FORM_TOKEN_MISSING' | 'FORM_TOKEN_MALFORMED' | 'FORM_TOKEN_SIGNATURE' | 'FORM_TOKEN_EXPIRED' | 'FORM_TOKEN_TOO_FAST' | 'FORM_TOKEN_REPLAY' };

export function verifyFormToken(token: unknown): FormTokenCheck {
  if (typeof token !== 'string' || token.length < 20 || token.length > 2048) {
    return { ok: false, reason: 'FORM_TOKEN_MISSING' };
  }
  const parts = token.split('.');
  if (parts.length !== 2) return { ok: false, reason: 'FORM_TOKEN_MALFORMED' };
  const [body, providedSig] = parts;

  const expectedSig = sign(body);
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, reason: 'FORM_TOKEN_SIGNATURE' };
  }

  let payload: any;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    return { ok: false, reason: 'FORM_TOKEN_MALFORMED' };
  }
  if (
    !payload ||
    payload.v !== 1 ||
    typeof payload.n !== 'string' ||
    typeof payload.iat !== 'number' ||
    typeof payload.exp !== 'number'
  ) {
    return { ok: false, reason: 'FORM_TOKEN_MALFORMED' };
  }

  const now = Math.floor(Date.now() / 1000);
  if (now > payload.exp) return { ok: false, reason: 'FORM_TOKEN_EXPIRED' };
  if (now - payload.iat < config.formTokenMinSubmitSeconds) return { ok: false, reason: 'FORM_TOKEN_TOO_FAST' };
  if (usedNonces.has(payload.n)) return { ok: false, reason: 'FORM_TOKEN_REPLAY' };

  // Marca como utilizado; a entrada é limpa após expirar.
  usedNonces.set(payload.n, Date.now() + config.formTokenTtlSeconds * 1000 + 60_000);
  return { ok: true };
}

// ------------------------------------------------------------------
// Cloudflare Turnstile (opcional em desenvolvimento, recomendado em produção)
// ------------------------------------------------------------------

export interface TurnstileCheck {
  ok: boolean;
  enabled: boolean;
  reason?: 'TURNSTILE_MISSING' | 'TURNSTILE_FAILED' | 'TURNSTILE_UNAVAILABLE';
}

export async function verifyTurnstile(token: unknown, remoteIp: string): Promise<TurnstileCheck> {
  if (!config.turnstileSecretKey) return { ok: true, enabled: false };
  if (typeof token !== 'string' || token.trim() === '' || token.length > 4096) {
    return { ok: false, enabled: true, reason: 'TURNSTILE_MISSING' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const form = new URLSearchParams({
      secret: config.turnstileSecretKey,
      response: token.trim(),
    });
    if (remoteIp) form.set('remoteip', remoteIp);

    const res = await fetch(config.turnstileVerifyUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form,
      signal: controller.signal,
    });
    const data: any = await res.json().catch(() => null);
    if (data && data.success === true) return { ok: true, enabled: true };
    logAudit('PUBLIC_TURNSTILE_FAILED', { codes: Array.isArray(data?.['error-codes']) ? data['error-codes'] : [] });
    return { ok: false, enabled: true, reason: 'TURNSTILE_FAILED' };
  } catch {
    logAudit('PUBLIC_TURNSTILE_UNAVAILABLE', {});
    return { ok: false, enabled: true, reason: 'TURNSTILE_UNAVAILABLE' };
  } finally {
    clearTimeout(timer);
  }
}
