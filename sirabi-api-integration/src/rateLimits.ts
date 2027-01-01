import rateLimit from 'express-rate-limit';
import { config } from './config';

const message = (text: string) => ({ success: false, error: text });

export const publicLimiter = rateLimit({
  windowMs: config.rateLimits.publicWindowMs,
  limit: config.rateLimits.publicMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: message('Limite de pedidos excedido. Tente novamente mais tarde.'),
});

export const formTokenLimiter = rateLimit({
  windowMs: config.rateLimits.formTokenWindowMs,
  limit: config.rateLimits.formTokenMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: message('Demasiados pedidos de formulário. Aguarde alguns minutos.'),
});

export const preRegLimiter = rateLimit({
  windowMs: config.rateLimits.preRegWindowMs,
  limit: config.rateLimits.preRegMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: message('Limite de submissões de pré-registo atingido. Tente novamente mais tarde.'),
});

export const trackingVerifyLimiter = rateLimit({
  windowMs: config.rateLimits.trackingWindowMs,
  limit: config.rateLimits.trackingMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: message('Demasiadas tentativas de verificação. Aguarde alguns minutos.'),
});

export const trackingViewLimiter = rateLimit({
  windowMs: config.rateLimits.trackingWindowMs,
  limit: config.rateLimits.trackingMax * 3,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: message('Limite de consultas de acompanhamento excedido. Tente novamente mais tarde.'),
});
