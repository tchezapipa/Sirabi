const express = require('express');
const jwt = require('jsonwebtoken');
const config = require('../config');
const { queryAll, queryOne } = require('../db');
const {
  ah, HttpError, SEXES, DOCUMENTARY_SITUATIONS,
  cleanString, ensureEnum, parseDateOnly, calculateAge, normalizePhone, isValidEmail, isValidPhone,
  toRecordId, idPart, toIso,
} = require('../utils/helpers');
const { requireIntegrationKey } = require('../middleware/integration');
const { writeAudit } = require('../middleware/auth');
const {
  PRE_REG_DOCUMENTARY_SITUATIONS,
  hashPhone, hashIdempotencyKey, sha256, safeHashEquals,
  generateReference, isTrackingReference, normalizeReference,
  statusLabel, serializePublicStatus,
} = require('../utils/publicPortal');

const router = express.Router();
router.use(requireIntegrationKey);

const PRE_REG_SELECT = `SELECT *,
  province.name AS province_name,
  municipality.name AS municipality_name,
  commune.name AS commune_name
FROM public_pre_registrations`;

function parseLimit(value, fallback = 20, max = 50) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) return fallback;
  return Math.min(n, max);
}

function serializeProvince(row) {
  return {
    id: idPart(row.id),
    name: row.name,
    code: row.code || null,
  };
}

// ============================================================
// Informação pública (nível 1)
// ============================================================

router.get('/geography', ah(async (_req, res) => {
  const [provinces, municipalities, communes] = await Promise.all([
    queryAll('SELECT * FROM provinces WHERE is_active = true ORDER BY name ASC'),
    queryAll('SELECT * FROM municipalities WHERE is_active = true ORDER BY name ASC'),
    queryAll('SELECT * FROM communes WHERE is_active = true ORDER BY name ASC'),
  ]);

  const communesByMunicipality = new Map();
  for (const c of communes) {
    const key = idPart(c.municipality);
    if (!communesByMunicipality.has(key)) communesByMunicipality.set(key, []);
    communesByMunicipality.get(key).push({ id: idPart(c.id), name: c.name });
  }
  const municipalitiesByProvince = new Map();
  for (const m of municipalities) {
    const key = idPart(m.province);
    if (!municipalitiesByProvince.has(key)) municipalitiesByProvince.set(key, []);
    municipalitiesByProvince.get(key).push({
      id: idPart(m.id),
      name: m.name,
      communes: communesByMunicipality.get(idPart(m.id)) || [],
    });
  }

  res.json({
    success: true,
    provinces: provinces.map((p) => ({
      ...serializeProvince(p),
      municipalities: municipalitiesByProvince.get(idPart(p.id)) || [],
    })),
  });
}));

router.get('/centers', ah(async (req, res) => {
  let rows = await queryAll(`SELECT *,
    province.name AS province_name,
    municipality.name AS municipality_name
  FROM public_centers WHERE is_active = true ORDER BY name ASC`);
  if (req.query.province_id) {
    const pid = idPart(toRecordId('provinces', req.query.province_id));
    rows = rows.filter((r) => idPart(r.province) === pid);
  }
  res.json({
    success: true,
    centers: rows.map((r) => ({
      id: idPart(r.id),
      name: r.name,
      province_id: idPart(r.province),
      province: r.province_name || null,
      municipality_id: idPart(r.municipality),
      municipality: r.municipality_name || null,
      address: r.address || null,
      phone_contact: r.phone_contact || null,
      opening_hours: r.opening_hours || null,
      notes: r.notes || null,
    })),
  });
}));

router.get('/news', ah(async (req, res) => {
  const limit = parseLimit(req.query.limit, 10, 20);
  const rows = await queryAll(
    `SELECT * FROM public_news WHERE is_published = true ORDER BY published_at DESC LIMIT $limit`,
    { limit },
  );
  res.json({
    success: true,
    news: rows.map((n) => ({
      id: idPart(n.id),
      slug: n.slug,
      title: n.title,
      summary: n.summary,
      body: n.body,
      category: n.category || 'Institucional',
      published_at: toIso(n.published_at || n.created_at),
    })),
  });
}));

router.get('/statistics', ah(async (_req, res) => {
  const [citizensRows, withBiRows, processRows, provincesRows, municipalitiesRows] = await Promise.all([
    queryAll('SELECT count() AS total FROM citizens GROUP ALL'),
    queryAll("SELECT count() AS total FROM citizens WHERE documentary_situation = 'bi_obtido' GROUP ALL"),
    queryAll('SELECT status, count() AS total FROM document_processes GROUP BY status'),
    queryAll('SELECT count() AS total FROM provinces WHERE is_active = true GROUP ALL'),
    queryAll('SELECT count() AS total FROM municipalities WHERE is_active = true GROUP ALL'),
  ]);
  const totalCitizens = citizensRows[0]?.total ?? 0;
  const withBi = withBiRows[0]?.total ?? 0;
  const processByStatus = {};
  for (const row of processRows) processByStatus[row.status] = row.total;
  const processesTotal = Object.values(processByStatus).reduce((a, b) => a + Number(b || 0), 0);
  res.json({
    success: true,
    statistics: {
      citizens_registered: totalCitizens,
      citizens_with_bi: withBi,
      processes_total: processesTotal,
      processes_active: processesTotal - (processByStatus.bi_obtido || 0) - (processByStatus.encerrado || 0),
      processes_completed: processByStatus.bi_obtido || 0,
      provinces_total: provincesRows[0]?.total ?? 0,
      municipalities_total: municipalitiesRows[0]?.total ?? 0,
      generated_at: new Date().toISOString(),
    },
  });
}));

// ============================================================
// Pré-registos (nível 2) - nunca criam cidadãos nem processos
// ============================================================

function validatePreRegistration(body) {
  const b = body || {};
  const fullName = cleanString(b.full_name, { max: 150, field: 'Nome completo', required: true });
  if (fullName.length < 3) throw new HttpError(400, 'Nome completo demasiado curto.');
  const sex = ensureEnum(cleanString(b.sex, { field: 'Sexo', required: true }), SEXES, 'Sexo');
  const dobDate = parseDateOnly(b.date_of_birth, 'Data de nascimento');
  if (dobDate.getTime() > Date.now()) throw new HttpError(400, 'A data de nascimento não pode ser futura.');
  const age = calculateAge(dobDate);
  if (age === null) throw new HttpError(400, 'Data de nascimento inválida.');
  if (age < 18) {
    throw new HttpError(400, `O pré-registo destina-se apenas a adultos (18 anos ou mais). Idade calculada: ${age} anos.`, { code: 'AGE_UNDER_18' });
  }
  const phoneRaw = cleanString(b.phone_contact, { max: 30, field: 'Telefone', required: true });
  if (!isValidPhone(phoneRaw)) {
    throw new HttpError(400, 'Contacto telefónico inválido. Use 9 dígitos (ex.: 923456789) ou +244923456789.');
  }
  const phone = normalizePhone(phoneRaw);
  let email;
  if (b.email !== undefined && b.email !== null && String(b.email).trim() !== '') {
    email = cleanString(String(b.email), { max: 150, field: 'Email' }).toLowerCase();
    if (!isValidEmail(email)) throw new HttpError(400, 'Formato de email inválido.');
  }
  const documentarySituation = ensureEnum(
    cleanString(b.documentary_situation, { field: 'Situação documental', required: true }),
    PRE_REG_DOCUMENTARY_SITUATIONS,
    'Situação documental',
  );
  if (!b.province_id) throw new HttpError(400, 'Província de residência é obrigatória.');
  let notes;
  if (b.notes !== undefined && b.notes !== null && String(b.notes).trim() !== '') {
    notes = cleanString(String(b.notes), { max: 1000, field: 'Observações' });
  }
  if (b.consent_terms !== true) throw new HttpError(400, 'É necessário aceitar os termos e a política de privacidade.');
  return {
    fullName, sex, dobDate, age, phone, email, documentarySituation,
    provinceId: b.province_id,
    municipalityId: b.municipality_id || null,
    communeId: b.commune_id || null,
    notes,
  };
}

async function resolveResidence({ provinceId, municipalityId, communeId }) {
  const province = await queryOne('SELECT id, is_active FROM type::record("provinces", $id)', { id: idPart(toRecordId('provinces', provinceId)) });
  if (!province || !province.is_active) throw new HttpError(400, 'Província de residência não encontrada.');
  let municipality = null;
  if (municipalityId) {
    municipality = await queryOne('SELECT id, province, is_active FROM type::record("municipalities", $id)', { id: idPart(toRecordId('municipalities', municipalityId)) });
    if (!municipality || !municipality.is_active) throw new HttpError(400, 'Município não encontrado.');
    if (idPart(municipality.province) !== idPart(province.id)) throw new HttpError(400, 'O município não pertence à província selecionada.');
  }
  let commune = null;
  if (communeId) {
    if (!municipality) throw new HttpError(400, 'Indique o município antes da comuna.');
    commune = await queryOne('SELECT id, municipality, is_active FROM type::record("communes", $id)', { id: idPart(toRecordId('communes', communeId)) });
    if (!commune || !commune.is_active) throw new HttpError(400, 'Comuna não encontrada.');
    if (idPart(commune.municipality) !== idPart(municipality.id)) throw new HttpError(400, 'A comuna não pertence ao município selecionado.');
  }
  return { province: province.id, municipality: municipality?.id || null, commune: commune?.id || null };
}

function registrationResponse(row, { replayed = false } = {}) {
  return {
    success: true,
    replayed,
    reference: row.reference_code,
    status: row.status,
    status_label: statusLabel(row.status),
    submitted_at: toIso(row.created_at),
  };
}

router.post('/pre-registrations', ah(async (req, res) => {
  const idemHeader = String(req.headers['x-idempotency-key'] || '').trim();
  if (!idemHeader || idemHeader.length < 8 || idemHeader.length > 128 || !/^[A-Za-z0-9._:-]+$/.test(idemHeader)) {
    throw new HttpError(400, 'Chave de idempotência em falta ou inválida.');
  }
  const input = validatePreRegistration(req.body);
  const geo = await resolveResidence({
    provinceId: input.provinceId,
    municipalityId: input.municipalityId,
    communeId: input.communeId,
  });

  const now = new Date();
  const requestHash = sha256(JSON.stringify({
    full_name: input.fullName,
    sex: input.sex,
    date_of_birth: input.dobDate.toISOString().slice(0, 10),
    phone: input.phone,
    email: input.email || null,
    province_id: idPart(geo.province),
    municipality_id: geo.municipality ? idPart(geo.municipality) : null,
    commune_id: geo.commune ? idPart(geo.commune) : null,
    documentary_situation: input.documentarySituation,
    notes: input.notes || null,
    consent_terms: true,
  }));
  const idemHash = hashIdempotencyKey(idemHeader);

  const findExisting = () => queryOne('SELECT * FROM public_pre_registrations WHERE idempotency_key_hash = $kh LIMIT 1', { kh: idemHash });
  let existing = await findExisting();
  let replayed = false;
  if (existing) {
    if (!safeHashEquals(existing.request_hash, requestHash)) {
      throw new HttpError(409, 'A chave de idempotência já foi utilizada com dados diferentes.');
    }
    replayed = true;
  } else {
    const reference = generateReference();
    const data = {
      reference_code: reference,
      idempotency_key_hash: idemHash,
      request_hash: requestHash,
      full_name: input.fullName,
      sex: input.sex,
      date_of_birth: input.dobDate,
      calculated_age: input.age,
      phone_contact: input.phone,
      phone_hash: hashPhone(input.phone),
      province: geo.province,
      documentary_situation: input.documentarySituation,
      status: 'recebido',
      source: 'portal_publico',
      consent_terms: true,
      created_at: now,
      updated_at: now,
    };
    if (input.email) data.email = input.email;
    if (geo.municipality) data.municipality = geo.municipality;
    if (geo.commune) data.commune = geo.commune;
    if (input.notes) data.notes = input.notes;
    try {
      const [created] = await queryAll('CREATE public_pre_registrations CONTENT $data', { data });
      await queryAll(
        'CREATE public_pre_registration_events CONTENT $event',
        { event: { pre_registration: created.id, status: 'recebido', created_at: now } },
      );
      await writeAudit(req, 'CREATE', 'public_pre_registrations', idPart(created.id), {
        reference, status: 'recebido', province_id: idPart(geo.province), source: 'portal_publico',
      });
      existing = created;
    } catch (err) {
      // Corrida de idempotência: outra submissão com a mesma chave criou o registo.
      const msg = String(err && err.message ? err.message : err);
      if (/already exists|already contains|index.*unique/i.test(msg)) {
        existing = await findExisting();
        if (!existing) throw err;
        if (!safeHashEquals(existing.request_hash, requestHash)) {
          throw new HttpError(409, 'A chave de idempotência já foi utilizada com dados diferentes.');
        }
        replayed = true;
      } else {
        throw err;
      }
    }
  }

  if (replayed) {
    await writeAudit(req, 'PUBLIC_IDEMPOTENT_REPLAY', 'public_pre_registrations', idPart(existing.id), {
      reference: existing.reference_code,
    });
  }
  res.status(replayed ? 200 : 201).set('Cache-Control', 'no-store').json(registrationResponse(existing, { replayed }));
}));

// ============================================================
// Acompanhamento (nível 2): verificação adicional obrigatória
// ============================================================

const TRACKING_TOKEN_TTL_SECONDS = () => config.publicPortal.trackingTtlMinutes * 60;

function signTrackingToken(reference) {
  return jwt.sign(
    { typ: 'public_tracking', ref: reference, sub: reference },
    config.publicPortal.trackingSecret,
    { expiresIn: config.publicPortal.trackingTtlMinutes * 60, issuer: 'sirabi-api' },
  );
}

function verifyTrackingToken(token, reference) {
  try {
    const payload = jwt.verify(token, config.publicPortal.trackingSecret, { issuer: 'sirabi-api' });
    if (!payload || payload.typ !== 'public_tracking' || payload.ref !== reference) return false;
    return true;
  } catch {
    return false;
  }
}

async function loadPublicRegistration(reference) {
  const rows = await queryAll(`${PRE_REG_SELECT} WHERE reference_code = $ref LIMIT 1`, { ref: reference });
  return rows[0] || null;
}

async function loadEvents(registrationId) {
  return queryAll(
    'SELECT status, created_at FROM public_pre_registration_events WHERE pre_registration = $id ORDER BY created_at ASC',
    { id: registrationId },
  );
}

router.post('/tracking/verify', ah(async (req, res) => {
  const b = req.body || {};
  const reference = normalizeReference(b.reference);
  const phoneRaw = typeof b.phone_contact === 'string' ? b.phone_contact.trim() : '';
  if (!isTrackingReference(reference) || !phoneRaw || !isValidPhone(phoneRaw)) {
    throw new HttpError(400, 'Indique uma referência válida e um número de telefone angolano.');
  }
  const row = await loadPublicRegistration(reference);
  const providedHash = hashPhone(phoneRaw);
  // Resposta idêntica para referência inexistente ou telefone divergente (evita enumeração).
  if (!row || !safeHashEquals(row.phone_hash, providedHash)) {
    if (row) {
      await writeAudit(req, 'PUBLIC_TRACKING_VERIFY_FAILED', 'public_pre_registrations', idPart(row.id), { reference });
    } else {
      await writeAudit(req, 'PUBLIC_TRACKING_VERIFY_FAILED', 'public_pre_registrations', null, { reference });
    }
    throw new HttpError(401, 'Referência ou contacto telefónico inválido.');
  }
  const token = signTrackingToken(row.reference_code);
  const events = await loadEvents(row.id);
  await writeAudit(req, 'PUBLIC_TRACKING_VERIFY', 'public_pre_registrations', idPart(row.id), { reference });
  res.set('Cache-Control', 'no-store').json({
    success: true,
    tracking_token: token,
    token_type: 'Bearer',
    expires_in: TRACKING_TOKEN_TTL_SECONDS(),
    pre_registration: serializePublicStatus(row, events),
  });
}));

router.get('/tracking/:reference', ah(async (req, res) => {
  const reference = normalizeReference(req.params.reference);
  if (!isTrackingReference(reference)) throw new HttpError(400, 'Referência inválida.');
  const header = String(req.headers.authorization || '');
  if (!header.startsWith('Bearer ')) throw new HttpError(401, 'Verificação de acompanhamento necessária.');
  const token = header.slice(7).trim();
  if (!verifyTrackingToken(token, reference)) {
    throw new HttpError(401, 'Sessão de acompanhamento inválida ou expirada.');
  }
  const row = await loadPublicRegistration(reference);
  if (!row) throw new HttpError(404, 'Pré-registo não encontrado.');
  const events = await loadEvents(row.id);
  await writeAudit(req, 'PUBLIC_TRACKING_VIEW', 'public_pre_registrations', idPart(row.id), { reference });
  res.set('Cache-Control', 'no-store').json({
    success: true,
    pre_registration: serializePublicStatus(row, events),
  });
}));

module.exports = router;
