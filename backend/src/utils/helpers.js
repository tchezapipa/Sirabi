const { RecordId } = require('surrealdb');

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.details = details;
  }
}

const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ------------------------------------------------------------
// Enums de domínio
// ------------------------------------------------------------
const SEXES = ['M', 'F'];
const MARITAL_STATUSES = ['solteiro', 'casado', 'divorciado', 'viuvo', 'uniao_facto'];
const DOCUMENTARY_SITUATIONS = ['never_had_bi', 'lost_bi', 'damaged_bi', 'expired_bi', 'never_requested', 'other', 'bi_obtido'];
const PROCESS_STATUSES = [
  'sem_processo',
  'necessita_orientacao',
  'documentacao_preparatoria',
  'processo_iniciado',
  'em_acompanhamento',
  'bi_obtido',
  'suspenso',
  'encerrado',
];
const TERMINAL_PROCESS_STATUSES = ['bi_obtido', 'encerrado'];
// Transições de estado permitidas entre estados não terminais.
// Os estados terminais (bi_obtido, encerrado) não permitem novas transições;
// manter o mesmo estado é sempre permitido (atualização de notas/datas).
const PROCESS_TRANSITIONS = {
  sem_processo: ['necessita_orientacao', 'documentacao_preparatoria', 'processo_iniciado', 'em_acompanhamento', 'suspenso', 'encerrado'],
  necessita_orientacao: ['documentacao_preparatoria', 'processo_iniciado', 'em_acompanhamento', 'suspenso', 'encerrado'],
  documentacao_preparatoria: ['processo_iniciado', 'em_acompanhamento', 'bi_obtido', 'suspenso', 'encerrado'],
  processo_iniciado: ['documentacao_preparatoria', 'em_acompanhamento', 'bi_obtido', 'suspenso', 'encerrado'],
  em_acompanhamento: ['documentacao_preparatoria', 'processo_iniciado', 'bi_obtido', 'suspenso', 'encerrado'],
  suspenso: ['necessita_orientacao', 'documentacao_preparatoria', 'processo_iniciado', 'em_acompanhamento', 'encerrado'],
  bi_obtido: [],
  encerrado: [],
};
const ROLES = ['superadmin', 'admin', 'supervisor', 'agent', 'auditor'];

// ------------------------------------------------------------
// IDs / registos
// ------------------------------------------------------------
const ID_RE = /^[A-Za-z0-9_-]+$/;

function toRecordId(table, id) {
  if (id === null || id === undefined || id === '') return null;
  if (typeof id === 'object' && id.table !== undefined && id.id !== undefined) {
    if (String(id.table) !== table) throw new HttpError(400, `Identificador inválido (${table})`);
    return id;
  }
  let s = String(id).trim();
  if (s.includes(':')) s = s.slice(s.indexOf(':') + 1);
  s = s.replace(/^⟨|⟩$/g, '');
  if (!ID_RE.test(s)) throw new HttpError(400, `Identificador inválido (${table})`);
  return new RecordId(table, s);
}

function ridString(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'object' && v.table !== undefined && v.id !== undefined) {
    return `${v.table}:${v.id}`;
  }
  return String(v);
}

function idPart(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'object' && v.table !== undefined && v.id !== undefined) {
    return String(v.id);
  }
  const s = String(v);
  const i = s.indexOf(':');
  const raw = i >= 0 ? s.slice(i + 1) : s;
  const clean = raw.replace(/^⟨|⟩$/g, '');
  return clean;
}

function toRecordIds(table, list) {
  if (!Array.isArray(list)) return [];
  return list.map((id) => toRecordId(table, id)).filter(Boolean);
}

// ------------------------------------------------------------
// Datas
// ------------------------------------------------------------
function toIso(v) {
  if (v === null || v === undefined || v === '') return null;
  const d = v instanceof Date ? v : new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function toDateOnly(v) {
  const iso = toIso(v);
  return iso ? iso.slice(0, 10) : null;
}

/** Converte 'YYYY-MM-DD' num Date (UTC). Lança HttpError 400 se inválida. */
function parseDateOnly(value, fieldLabel = 'Data') {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    throw new HttpError(400, `${fieldLabel} inválida. Utilize o formato AAAA-MM-DD.`);
  }
  const [y, m, d] = value.trim().split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    throw new HttpError(400, `${fieldLabel} inválida.`);
  }
  return date;
}

/** Idade em anos completos à data de hoje. */
function calculateAge(dob, reference = new Date()) {
  const birth = dob instanceof Date ? dob : new Date(String(dob));
  if (Number.isNaN(birth.getTime())) return null;
  let age = reference.getFullYear() - birth.getUTCFullYear();
  const monthDiff = reference.getMonth() - birth.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && reference.getDate() < birth.getUTCDate())) age -= 1;
  return age;
}

function birthDateFromIso(v) {
  const iso = toIso(v);
  return iso ? new Date(`${iso.slice(0, 10)}T00:00:00.000Z`) : null;
}

// ------------------------------------------------------------
// Strings / validação
// ------------------------------------------------------------
function cleanString(value, { max = 255, field = 'Campo', required = false } = {}) {
  if (value === null || value === undefined) {
    if (required) throw new HttpError(400, `${field} é obrigatório.`);
    return undefined;
  }
  if (typeof value !== 'string') throw new HttpError(400, `${field} deve ser texto.`);
  const s = value.trim().replace(/\s+/g, ' ');
  if (required && s.length === 0) throw new HttpError(400, `${field} é obrigatório.`);
  if (s.length > max) throw new HttpError(400, `${field} excede o máximo de ${max} caracteres.`);
  return s;
}

function cleanOptionalText(value, opts) {
  // Texto opcional: '' é permitido (limpa o valor), null/undefined => omitido
  const s = cleanString(value, opts);
  return s === undefined ? undefined : s;
}

function ensureEnum(value, allowed, fieldLabel) {
  if (!allowed.includes(value)) {
    throw new HttpError(400, `${fieldLabel} inválido. Valores permitidos: ${allowed.join(', ')}.`);
  }
  return value;
}

function ensureInt(value, { field = 'Campo', min = 0, max = 999 } = {}) {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new HttpError(400, `${field} deve ser um número inteiro entre ${min} e ${max}.`);
  }
  return n;
}

function ensureBool(value, field = 'Campo') {
  if (typeof value !== 'boolean') throw new HttpError(400, `${field} deve ser verdadeiro ou falso.`);
  return value;
}

function isValidEmail(value) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/** Regra única de palavra-passe (8–128 caracteres, pelo menos uma letra e um dígito). */
function validatePassword(password, field = 'A palavra-passe') {
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw new HttpError(400, `${field} deve ter entre 8 e 128 caracteres.`);
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new HttpError(400, `${field} deve conter pelo menos uma letra e um número.`);
  }
  return password;
}

function isValidPhone(value) {
  if (typeof value !== 'string') return false;
  const digits = value.replace(/[\s\-()]/g, '');
  // Angola: 9 dígitos (ex.: 923456789) ou +244 seguido de 9 dígitos
  return /^(\+244)?\d{9}$/.test(digits);
}

function normalizePhone(value) {
  if (typeof value !== 'string' || value.trim() === '') return undefined;
  if (!isValidPhone(value)) {
    throw new HttpError(400, 'Contacto telefónico inválido. Use 9 dígitos (ex.: 923456789) ou +244923456789.');
  }
  return value.trim();
}

function cleanObject(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== null) out[k] = v;
  }
  return out;
}

function caseInsensitive() {
  // placeholder para clareza; comparações feitas via string::lowercase no SurrealQL
}

module.exports = {
  HttpError,
  ah,
  SEXES,
  MARITAL_STATUSES,
  DOCUMENTARY_SITUATIONS,
  PROCESS_STATUSES,
  TERMINAL_PROCESS_STATUSES,
  PROCESS_TRANSITIONS,
  ROLES,
  toRecordId,
  toRecordIds,
  ridString,
  idPart,
  toIso,
  toDateOnly,
  parseDateOnly,
  calculateAge,
  birthDateFromIso,
  cleanString,
  cleanOptionalText,
  ensureEnum,
  ensureInt,
  ensureBool,
  isValidEmail,
  validatePassword,
  isValidPhone,
  normalizePhone,
  cleanObject,
};
