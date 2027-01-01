const express = require('express');
const { queryAll, queryOne } = require('../db');
const {
  ah, HttpError, cleanString, ensureEnum, idPart,
} = require('../utils/helpers');
const { authenticate, requirePermission, writeAudit } = require('../middleware/auth');
const {
  PRE_REGISTRATION_STATUSES,
  FINAL_STATUSES,
  STATUS_LABELS,
  DOCUMENTARY_SITUATION_LABELS,
  serializeAdminPreRegistration,
} = require('../utils/publicPortal');

const router = express.Router();
router.use(authenticate);

const PRE_REG_SELECT = `SELECT *,
  province.name AS province_name,
  municipality.name AS municipality_name,
  commune.name AS commune_name
FROM public_pre_registrations`;

function parsePositiveInt(value, fallback, max = 100) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) return fallback;
  return Math.min(n, max);
}

function buildFilter(query, params) {
  const cond = [];
  if (query.status) {
    cond.push('status = $status');
    params.status = ensureEnum(String(query.status), PRE_REGISTRATION_STATUSES, 'Estado');
  }
  const search = cleanString(query.search, { max: 100, field: 'Pesquisa' });
  if (search) {
    cond.push('(string::lowercase(reference_code) CONTAINS $search OR string::lowercase(full_name) CONTAINS $search OR phone_contact CONTAINS $search)');
    params.search = search.toLowerCase();
  }
  if (query.province_id) {
    cond.push('province = type::record("provinces", $province_id)');
    params.province_id = idPart(query.province_id);
  }
  return cond.length > 0 ? `WHERE ${cond.join(' AND ')}` : '';
}

// Lista de pré-registos submetidos pelo portal público (plataforma privada).
router.get('/', requirePermission('citizen:read'), ah(async (req, res) => {
  const page = parsePositiveInt(req.query.page, 1, 100000);
  const limit = parsePositiveInt(req.query.limit, 25, 100);
  const offset = (page - 1) * limit;
  const params = { limit, offset };
  const where = buildFilter(req.query, params);
  const countParams = { ...params };
  delete countParams.limit;
  delete countParams.offset;
  const [rows, countRows] = await Promise.all([
    queryAll(`${PRE_REG_SELECT} ${where} ORDER BY created_at DESC LIMIT $limit START $offset`, params),
    queryAll(`SELECT count() AS total FROM public_pre_registrations ${where} GROUP ALL`, countParams),
  ]);
  const total = countRows[0]?.total ?? 0;
  res.json({
    success: true,
    pre_registrations: rows.map(serializeAdminPreRegistration),
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    statuses: PRE_REGISTRATION_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] })),
    documentary_situations: Object.entries(DOCUMENTARY_SITUATION_LABELS).map(([value, label]) => ({ value, label })),
  });
}));

// Atualização de estado pela equipa da plataforma. Nunca cria cidadão automaticamente.
router.put('/:id/status', requirePermission('citizen:update'), ah(async (req, res) => {
  const id = idPart(req.params.id);
  const existing = await queryOne('SELECT * FROM type::record("public_pre_registrations", $id)', { id });
  if (!existing) throw new HttpError(404, 'Pré-registo não encontrado.');

  const body = req.body || {};
  const nextStatus = ensureEnum(
    cleanString(body.status, { field: 'Estado', required: true }),
    PRE_REGISTRATION_STATUSES,
    'Estado',
  );
  let note;
  if (body.note !== undefined && body.note !== null && String(body.note).trim() !== '') {
    note = cleanString(String(body.note), { max: 500, field: 'Nota interna' });
  }
  if (FINAL_STATUSES.includes(existing.status)) {
    throw new HttpError(400, 'Este pré-registo já se encontra num estado final e não pode ser alterado.');
  }
  if (nextStatus === existing.status && note === undefined) {
    throw new HttpError(400, 'Nenhuma alteração indicada.');
  }

  const now = new Date();
  const data = { status: nextStatus, updated_at: now };
  if (note !== undefined) data.status_note = note;
  const [updated] = await queryAll('UPDATE type::record("public_pre_registrations", $id) MERGE $data', { id, data });
  if (nextStatus !== existing.status) {
    await queryAll('CREATE public_pre_registration_events CONTENT $event', {
      event: { pre_registration: existing.id, status: nextStatus, created_at: now },
    });
  }
  await writeAudit(req, 'UPDATE', 'public_pre_registrations', id, {
    reference: existing.reference_code,
    from: existing.status,
    to: nextStatus,
    note_updated: note !== undefined,
  });

  const rows = await queryAll(`${PRE_REG_SELECT} WHERE id = type::record('public_pre_registrations', $id) LIMIT 1`, { id });
  res.json({ success: true, pre_registration: serializeAdminPreRegistration(rows[0] || updated) });
}));

module.exports = router;
