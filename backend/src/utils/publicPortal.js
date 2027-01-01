const crypto = require('crypto');
const config = require('../config');
const { idPart, toIso } = require('./helpers');

// ------------------------------------------------------------
// Portal Público SIRABI - constantes e utilitários partilhados
// ------------------------------------------------------------

const PRE_REGISTRATION_STATUSES = ['recebido', 'em_analise', 'encaminhado', 'concluido', 'rejeitado'];
const FINAL_STATUSES = ['concluido', 'rejeitado'];

const STATUS_LABELS = {
  recebido: 'Recebido',
  em_analise: 'Em análise',
  encaminhado: 'Encaminhado para atendimento',
  concluido: 'Concluído',
  rejeitado: 'Rejeitado',
};

// Situações documentais aceites no pré-registo (não inclui "bi_obtido").
const PRE_REG_DOCUMENTARY_SITUATIONS = ['never_had_bi', 'lost_bi', 'damaged_bi', 'expired_bi', 'never_requested', 'other'];

const DOCUMENTARY_SITUATION_LABELS = {
  never_had_bi: 'Nunca teve Bilhete de Identidade',
  lost_bi: 'Perdeu o Bilhete de Identidade',
  damaged_bi: 'Bilhete de Identidade danificado',
  expired_bi: 'Bilhete de Identidade expirado',
  never_requested: 'Nunca solicitou Bilhete de Identidade',
  other: 'Outra situação',
  bi_obtido: 'Já obteve Bilhete de Identidade',
};

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

/** Normaliza o telefone angolano para 9 dígitos (sem +244 nem separadores). */
function normalizePhoneCanonical(value) {
  if (typeof value !== 'string') return '';
  let digits = value.replace(/[\s\-()]/g, '');
  if (digits.startsWith('+244')) digits = digits.slice(4);
  else if (digits.startsWith('244') && digits.length === 12) digits = digits.slice(3);
  return digits;
}

/** HMAC-SHA256 do telefone normalizado: permite verificar sem comparar em texto simples. */
function hashPhone(value) {
  const canonical = normalizePhoneCanonical(value);
  return crypto
    .createHmac('sha256', String(config.publicPortal.trackingSecret))
    .update(canonical)
    .digest('hex');
}

function safeHashEquals(a, b) {
  const ba = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function hashIdempotencyKey(key) {
  return sha256(`sirabi-public-idempotency:${String(key)}`);
}

function generateReference() {
  // 8 bytes aleatórios (64 bits) em hexadecimal maiúsculo; não sequencial e sem dados pessoais.
  return `SIR-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
}

function isTrackingReference(value) {
  return typeof value === 'string' && /^SIR-[A-F0-9]{16}$/.test(value.trim().toUpperCase());
}

function normalizeReference(value) {
  return String(value || '').trim().toUpperCase();
}

function statusLabel(status) {
  return STATUS_LABELS[status] || status;
}

function serializeTimeline(events) {
  return (events || [])
    .slice()
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .map((e) => ({
      status: e.status,
      status_label: statusLabel(e.status),
      created_at: toIso(e.created_at),
    }));
}

/** Vista pública e limitada do pré-registo (sem nome, telefone, email, morada ou notas). */
function serializePublicStatus(row, events = []) {
  return {
    reference: row.reference_code,
    status: row.status,
    status_label: statusLabel(row.status),
    province: row.province_name || null,
    submitted_at: toIso(row.created_at),
    updated_at: toIso(row.updated_at),
    timeline: serializeTimeline(events),
  };
}

/** Vista administrativa (plataforma privada). Nunca expõe hashes. */
function serializeAdminPreRegistration(row) {
  return {
    id: idPart(row.id),
    reference: row.reference_code,
    full_name: row.full_name,
    sex: row.sex,
    date_of_birth: toIso(row.date_of_birth)?.slice(0, 10) || null,
    calculated_age: row.calculated_age,
    phone_contact: row.phone_contact,
    email: row.email || null,
    province_id: idPart(row.province),
    province: row.province_name || null,
    municipality_id: idPart(row.municipality),
    municipality: row.municipality_name || null,
    commune_id: idPart(row.commune),
    commune: row.commune_name || null,
    documentary_situation: row.documentary_situation,
    documentary_situation_label: DOCUMENTARY_SITUATION_LABELS[row.documentary_situation] || row.documentary_situation,
    notes: row.notes || null,
    status: row.status,
    status_label: statusLabel(row.status),
    status_note: row.status_note || null,
    source: row.source || 'portal_publico',
    consent_terms: Boolean(row.consent_terms),
    created_at: toIso(row.created_at),
    updated_at: toIso(row.updated_at),
  };
}

module.exports = {
  PRE_REGISTRATION_STATUSES,
  FINAL_STATUSES,
  STATUS_LABELS,
  PRE_REG_DOCUMENTARY_SITUATIONS,
  DOCUMENTARY_SITUATION_LABELS,
  sha256,
  normalizePhoneCanonical,
  hashPhone,
  safeHashEquals,
  hashIdempotencyKey,
  generateReference,
  isTrackingReference,
  normalizeReference,
  statusLabel,
  serializePublicStatus,
  serializeAdminPreRegistration,
};
