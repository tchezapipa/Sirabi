import express, { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { config } from '../config';
import { hashForAudit, logAudit } from '../audit';
import { callPrivateApi, UpstreamHttpError } from '../upstream';
import { issueFormToken, verifyFormToken, verifyTurnstile } from '../security';
import {
  centersQuerySchema,
  formatZodIssues,
  newsQuerySchema,
  preRegistrationSchema,
  referenceParamSchema,
  trackingVerifySchema,
} from '../validation';
import {
  formTokenLimiter,
  preRegLimiter,
  trackingVerifyLimiter,
  trackingViewLimiter,
} from '../rateLimits';

const router = express.Router();

type Handler = (req: Request, res: Response, next: NextFunction) => unknown | Promise<unknown>;
const wrap = (fn: Handler) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

function clientIp(req: Request): string {
  return String(req.ip || req.socket.remoteAddress || '').replace(/^::ffff:/, '');
}

function ipHash(req: Request): string {
  return hashForAudit(clientIp(req));
}

function badRequest(res: Response, error: z.ZodError, generic = 'Dados inválidos. Verifique os campos assinalados.') {
  return res.status(400).json({ success: false, error: generic, fields: formatZodIssues(error) });
}

// ------------------------------------------------------------------
// Configuração pública do portal (sem segredos)
// ------------------------------------------------------------------
router.get(
  '/config',
  wrap((_req, res) => {
    res.set('Cache-Control', 'public, max-age=60');
    res.json({
      success: true,
      api_version: '1.0',
      turnstile_site_key: config.turnstileSiteKey || null,
      form_token_ttl_seconds: config.formTokenTtlSeconds,
      form_token_min_submit_seconds: config.formTokenMinSubmitSeconds,
    });
  }),
);

// ------------------------------------------------------------------
// Token assinado para o formulário de pré-registo (anti-bot)
// ------------------------------------------------------------------
router.get(
  '/form-token',
  formTokenLimiter,
  wrap((req, res) => {
    const issued = issueFormToken();
    logAudit('PUBLIC_FORM_TOKEN_ISSUED', { ip_hash: ipHash(req), request_id: req.requestId });
    res.set('Cache-Control', 'no-store').json({
      success: true,
      form_token: issued.token,
      expires_in: issued.expiresIn,
      min_submit_seconds: issued.minSubmitSeconds,
    });
  }),
);

// ------------------------------------------------------------------
// Informação pública (nível 1): apenas leitura, dados agregados/institucionais
// ------------------------------------------------------------------
router.get(
  '/provinces',
  wrap(async (_req, res) => {
    const result = await callPrivateApi({ method: 'GET', path: '/api/integration/public/geography' });
    res.set('Cache-Control', 'public, max-age=60');
    res.json(result.data);
  }),
);

router.get(
  '/centers',
  wrap(async (req, res) => {
    const parsed = centersQuerySchema.safeParse(req.query);
    if (!parsed.success) return badRequest(res, parsed.error);
    const result = await callPrivateApi({
      method: 'GET',
      path: '/api/integration/public/centers',
      query: { province_id: parsed.data.province_id },
    });
    res.set('Cache-Control', 'public, max-age=60');
    res.json(result.data);
  }),
);

router.get(
  '/news',
  wrap(async (req, res) => {
    const parsed = newsQuerySchema.safeParse(req.query);
    if (!parsed.success) return badRequest(res, parsed.error);
    const result = await callPrivateApi({
      method: 'GET',
      path: '/api/integration/public/news',
      query: { limit: parsed.data.limit },
    });
    res.set('Cache-Control', 'public, max-age=60');
    res.json(result.data);
  }),
);

router.get(
  '/statistics',
  wrap(async (_req, res) => {
    const result = await callPrivateApi({ method: 'GET', path: '/api/integration/public/statistics' });
    res.set('Cache-Control', 'public, max-age=60');
    res.json(result.data);
  }),
);

// ------------------------------------------------------------------
// Pré-registo (nível 2): validação, anti-bot, idempotência e auditoria.
// Nunca aprova cidadãos nem cria registos oficiais (responsabilidade da API privada).
// ------------------------------------------------------------------
router.post(
  '/pre-registrations',
  preRegLimiter,
  wrap(async (req, res) => {
    const idemKey = String(req.headers['x-idempotency-key'] || '').trim();
    if (!idemKey || idemKey.length < 8 || idemKey.length > 128 || !/^[A-Za-z0-9._:-]+$/.test(idemKey)) {
      return res.status(400).json({
        success: false,
        error: 'Chave de idempotência em falta ou inválida (cabeçalho X-Idempotency-Key).',
      });
    }

    const parsed = preRegistrationSchema.safeParse(req.body);
    if (!parsed.success) {
      logAudit('PUBLIC_PREREGISTRATION_REJECTED', { reason: 'VALIDATION', ip_hash: ipHash(req), request_id: req.requestId });
      return badRequest(res, parsed.error);
    }
    const input = parsed.data;

    // Honeypot: bots que preenchem campos ocultos são rejeitados silenciosamente.
    if (typeof input.website === 'string' && input.website.trim() !== '') {
      logAudit('PUBLIC_HONEYPOT_TRIGGERED', { ip_hash: ipHash(req), request_id: req.requestId });
      return res.status(400).json({ success: false, error: 'Submissão inválida.' });
    }

    // Token do formulário: assinatura, validade, tempo mínimo e uso único.
    const tokenCheck = verifyFormToken(input.form_token);
    if (!tokenCheck.ok) {
      const messages: Record<string, string> = {
        FORM_TOKEN_MISSING: 'Sessão do formulário em falta. Recarregue a página e tente novamente.',
        FORM_TOKEN_MALFORMED: 'Sessão do formulário inválida. Recarregue a página e tente novamente.',
        FORM_TOKEN_SIGNATURE: 'Sessão do formulário inválida. Recarregue a página e tente novamente.',
        FORM_TOKEN_EXPIRED: 'Sessão do formulário expirada. Recarregue a página e tente novamente.',
        FORM_TOKEN_TOO_FAST: 'Submissão demasiado rápida. Aguarde alguns segundos e tente novamente.',
        FORM_TOKEN_REPLAY: 'Este formulário já foi utilizado. Recarregue a página para uma nova submissão.',
      };
      logAudit('PUBLIC_PREREGISTRATION_REJECTED', {
        reason: tokenCheck.reason,
        ip_hash: ipHash(req),
        request_id: req.requestId,
      });
      return res.status(400).json({ success: false, error: messages[tokenCheck.reason] || 'Sessão do formulário inválida.' });
    }

    // Verificação anti-bot adicional (Turnstile) quando configurada.
    const turnstile = await verifyTurnstile(input.turnstile_token, clientIp(req));
    if (!turnstile.ok) {
      logAudit('PUBLIC_PREREGISTRATION_REJECTED', {
        reason: turnstile.reason || 'TURNSTILE_FAILED',
        ip_hash: ipHash(req),
        request_id: req.requestId,
      });
      return res.status(403).json({
        success: false,
        error: 'Não foi possível confirmar a verificação de segurança. Atualize a página e tente novamente.',
      });
    }

    const payload: Record<string, unknown> = {
      full_name: input.full_name,
      sex: input.sex,
      date_of_birth: input.date_of_birth,
      phone_contact: input.phone_contact,
      province_id: input.province_id,
      documentary_situation: input.documentary_situation,
      consent_terms: true,
    };
    if (input.email && input.email.trim() !== '') payload.email = input.email.trim();
    if (input.municipality_id && input.municipality_id !== '') payload.municipality_id = input.municipality_id;
    if (input.commune_id && input.commune_id !== '') payload.commune_id = input.commune_id;
    if (input.notes && input.notes.trim() !== '') payload.notes = input.notes.trim();

    try {
      const result = await callPrivateApi({
        method: 'POST',
        path: '/api/integration/public/pre-registrations',
        body: payload,
        headers: { 'X-Idempotency-Key': idemKey, 'X-Request-Id': req.requestId },
      });
      const replayed = Boolean(result.data?.replayed);
      logAudit(replayed ? 'PUBLIC_PREREGISTRATION_REPLAYED' : 'PUBLIC_PREREGISTRATION_CREATED', {
        reference_hash: hashForAudit(String(result.data?.reference || '')),
        upstream_status: result.status,
        ip_hash: ipHash(req),
        request_id: req.requestId,
      });
      return res.status(result.status).set('Cache-Control', 'no-store').json(result.data);
    } catch (err) {
      if (err instanceof UpstreamHttpError) {
        logAudit('PUBLIC_PREREGISTRATION_REJECTED', {
          reason: 'UPSTREAM',
          upstream_status: err.status,
          ip_hash: ipHash(req),
          request_id: req.requestId,
        });
      }
      throw err;
    }
  }),
);

// ------------------------------------------------------------------
// Acompanhamento (nível 2): verificação adicional obrigatória
// ------------------------------------------------------------------
router.post(
  '/tracking/verify',
  trackingVerifyLimiter,
  wrap(async (req, res) => {
    const parsed = trackingVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      logAudit('PUBLIC_TRACKING_VERIFY_FAILED', { reason: 'VALIDATION', ip_hash: ipHash(req), request_id: req.requestId });
      return badRequest(res, parsed.error);
    }
    try {
      const result = await callPrivateApi({
        method: 'POST',
        path: '/api/integration/public/tracking/verify',
        body: parsed.data,
        headers: { 'X-Request-Id': req.requestId },
      });
      const data = result.data || {};
      logAudit('PUBLIC_TRACKING_VERIFIED', {
        reference_hash: hashForAudit(String(data?.pre_registration?.reference || parsed.data.reference)),
        ip_hash: ipHash(req),
        request_id: req.requestId,
      });
      return res.status(200).set('Cache-Control', 'no-store').json(data);
    } catch (err) {
      if (err instanceof UpstreamHttpError) {
        logAudit('PUBLIC_TRACKING_VERIFY_FAILED', {
          reason: 'UPSTREAM',
          upstream_status: err.status,
          reference_hash: hashForAudit(parsed.data.reference.toUpperCase()),
          ip_hash: ipHash(req),
          request_id: req.requestId,
        });
      }
      throw err;
    }
  }),
);

router.get(
  '/tracking/:reference',
  trackingViewLimiter,
  wrap(async (req, res) => {
    const parsedRef = referenceParamSchema.safeParse(req.params.reference);
    if (!parsedRef.success) return badRequest(res, parsedRef.error, 'Referência inválida.');

    const header = String(req.headers.authorization || '');
    if (!header.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: 'Verificação de acompanhamento necessária.' });
    }
    const token = header.slice(7).trim();
    if (!token || token.length > 4096) {
      return res.status(401).json({ success: false, error: 'Sessão de acompanhamento inválida ou expirada.' });
    }

    try {
      const result = await callPrivateApi({
        method: 'GET',
        path: `/api/integration/public/tracking/${encodeURIComponent(parsedRef.data.toUpperCase())}`,
        headers: { Authorization: `Bearer ${token}`, 'X-Request-Id': req.requestId },
      });
      logAudit('PUBLIC_TRACKING_VIEWED', {
        reference_hash: hashForAudit(parsedRef.data.toUpperCase()),
        ip_hash: ipHash(req),
        request_id: req.requestId,
      });
      return res.status(200).set('Cache-Control', 'no-store').json(result.data);
    } catch (err) {
      if (err instanceof UpstreamHttpError) {
        logAudit('PUBLIC_TRACKING_ACCESS_DENIED', {
          upstream_status: err.status,
          reference_hash: hashForAudit(parsedRef.data.toUpperCase()),
          ip_hash: ipHash(req),
          request_id: req.requestId,
        });
      }
      throw err;
    }
  }),
);

export default router;
