const express = require('express');
const crypto = require('crypto');
const { queryAll, queryOne } = require('../db');
const {
  ah, HttpError, SEXES, MARITAL_STATUSES, DOCUMENTARY_SITUATIONS,
  toRecordId, idPart, parseDateOnly, calculateAge, birthDateFromIso, cleanString, ensureEnum, ensureInt, ensureBool, normalizePhone,
} = require('../utils/helpers');
const { authenticate, requirePermission, writeAudit } = require('../middleware/auth');
const { serializeCitizenBase, serializeCitizenDetail, serializeProcess, serializeConsent } = require('../utils/serializers');
const { CITIZEN_SELECT, PROCESS_SELECT, CONSENT_SELECT } = require('../utils/queries');

const router = express.Router();
router.use(authenticate);

const SORTABLE = {
  full_name: 'full_name',
  registration_date: 'registration_date',
  calculated_age: 'calculated_age',
  internal_id: 'internal_id',
  created_at: 'created_at',
};

const OPTIONAL_TEXT_FIELDS = {
  known_as: { max: 100, label: 'Nome conhecido' },
  naturality: { max: 100, label: 'Naturalidade' },
  father_name: { max: 150, label: 'Nome do pai' },
  mother_name: { max: 150, label: 'Nome da mãe' },
  spouse_name: { max: 150, label: 'Nome do cônjuge' },
  street_address: { max: 250, label: 'Endereço' },
  location_reference: { max: 250, label: 'Referência de localização' },
  residence_type: { max: 100, label: 'Tipo de residência' },
  profession: { max: 100, label: 'Profissão' },
  education_level: { max: 100, label: 'Escolaridade' },
  administrative_notes: { max: 1000, label: 'Observações administrativas' },
};

function parsePositiveInt(value, fallback, max = 100) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) return fallback;
  return Math.min(n, max);
}

function parseIntParam(value, field, { min = 0, max = 130 } = {}) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new HttpError(400, `${field} deve ser um número inteiro entre ${min} e ${max}.`);
  }
  return n;
}

async function getCitizen(id) {
  const rows = await queryAll(`${CITIZEN_SELECT} WHERE id = type::record('citizens', $id) LIMIT 1`, { id });
  return rows[0] || null;
}

async function findDuplicates({ fullName, dobDate, phone, excludeId }) {
  const params = { name: fullName.toLowerCase(), dob: dobDate };
  let cond = '(string::lowercase(full_name) = $name AND date_of_birth = $dob)';
  if (phone) {
    cond += ' OR (phone_contact != NONE AND phone_contact = $phone)';
    params.phone = phone;
  }
  if (excludeId) {
    cond = `id != type::record('citizens', $excludeId) AND (${cond})`;
    params.excludeId = excludeId;
  }
  return queryAll(
    `SELECT id, internal_id, full_name, date_of_birth, calculated_age, phone_contact, documentary_situation, registration_date
     FROM citizens WHERE ${cond} ORDER BY registration_date DESC LIMIT 20`,
    params,
  );
}

/** Valida a hierarquia geográfica; devolve RecordIds. Campos vazios são ignorados. */
async function resolveGeoHierarchy(geo, label) {
  const out = {};
  const prov = geo.province_id ? toRecordId('provinces', geo.province_id) : null;
  const muni = geo.municipality_id ? toRecordId('municipalities', geo.municipality_id) : null;
  const com = geo.commune_id ? toRecordId('communes', geo.commune_id) : null;
  const neigh = geo.neighborhood_id ? toRecordId('neighborhoods', geo.neighborhood_id) : null;

  if (muni && !prov) throw new HttpError(400, `${label}: indique a província antes do município.`);
  if (com && !muni) throw new HttpError(400, `${label}: indique o município antes da comuna.`);
  if (neigh && !com) throw new HttpError(400, `${label}: indique a comuna antes do bairro.`);

  if (prov) {
    const p = await queryOne('SELECT id FROM type::record("provinces", $id)', { id: idPart(prov) });
    if (!p) throw new HttpError(400, `${label}: província não encontrada.`);
    out.province = prov;
  }
  if (muni) {
    const m = await queryOne('SELECT id, province FROM type::record("municipalities", $id)', { id: idPart(muni) });
    if (!m) throw new HttpError(400, `${label}: município não encontrado.`);
    if (idPart(m.province) !== idPart(prov)) throw new HttpError(400, `${label}: o município não pertence à província selecionada.`);
    out.municipality = muni;
  }
  if (com) {
    const c = await queryOne('SELECT id, municipality FROM type::record("communes", $id)', { id: idPart(com) });
    if (!c) throw new HttpError(400, `${label}: comuna não encontrada.`);
    if (idPart(c.municipality) !== idPart(muni)) throw new HttpError(400, `${label}: a comuna não pertence ao município selecionado.`);
    out.commune = com;
  }
  if (neigh) {
    const n = await queryOne('SELECT id, commune FROM type::record("neighborhoods", $id)', { id: idPart(neigh) });
    if (!n) throw new HttpError(400, `${label}: bairro não encontrado.`);
    if (idPart(n.commune) !== idPart(com)) throw new HttpError(400, `${label}: o bairro não pertence à comuna selecionada.`);
    out.neighborhood = neigh;
  }
  return out;
}

function buildCitizenFilter(query, params) {
  const cond = [];
  const search = cleanString(query.search, { max: 100, field: 'Pesquisa' });
  if (search) {
    cond.push('(string::lowercase(full_name) CONTAINS $search OR string::lowercase(internal_id) CONTAINS $search OR (phone_contact != NONE AND phone_contact CONTAINS $search))');
    params.search = search.toLowerCase();
  }
  if (query.sex) {
    cond.push('sex = $sex');
    params.sex = ensureEnum(String(query.sex), SEXES, 'Sexo');
  }
  if (query.documentary_situation) {
    cond.push('documentary_situation = $documentary_situation');
    params.documentary_situation = ensureEnum(String(query.documentary_situation), DOCUMENTARY_SITUATIONS, 'Situação documental');
  }
  if (query.age_min !== undefined && query.age_min !== '') {
    cond.push('calculated_age >= $age_min');
    params.age_min = parseIntParam(query.age_min, 'Idade mínima');
  }
  if (query.age_max !== undefined && query.age_max !== '') {
    cond.push('calculated_age <= $age_max');
    params.age_max = parseIntParam(query.age_max, 'Idade máxima');
  }
  if (query.province) {
    cond.push('current_province = $province');
    params.province = toRecordId('provinces', query.province);
  }
  if (query.municipality) {
    cond.push('current_municipality = $municipality');
    params.municipality = toRecordId('municipalities', query.municipality);
  }
  if (query.commune) {
    cond.push('current_commune = $commune');
    params.commune = toRecordId('communes', query.commune);
  }
  if (query.vulnerability === 'true' || query.vulnerability === '1') cond.push('vulnerability_status = true');
  if (query.duplicate === 'true' || query.duplicate === '1') cond.push('is_duplicate_detected = true');
  if (query.duplicate === 'false' || query.duplicate === '0') cond.push('is_duplicate_detected = false');
  if (query.date_from) {
    cond.push('registration_date >= $date_from');
    params.date_from = parseDateOnly(String(query.date_from), 'Data inicial');
  }
  if (query.date_to) {
    cond.push('registration_date < $date_to');
    const end = parseDateOnly(String(query.date_to), 'Data final');
    end.setUTCDate(end.getUTCDate() + 1);
    params.date_to = end;
  }
  return cond.length > 0 ? `WHERE ${cond.join(' AND ')}` : '';
}

// ============================================================
// Listagem com filtros e paginação
// ============================================================
router.get('/', requirePermission('citizen:read'), ah(async (req, res) => {
  const page = parsePositiveInt(req.query.page, 1, 100000);
  const limit = parsePositiveInt(req.query.limit, 25, 100);
  const offset = (page - 1) * limit;
  const params = { limit, offset };
  const where = buildCitizenFilter(req.query, params);
  const sortBy = SORTABLE[req.query.sort_by] || 'registration_date';
  const sortDir = String(req.query.sort_dir).toLowerCase() === 'asc' ? 'ASC' : 'DESC';

  const rows = await queryAll(`${CITIZEN_SELECT} ${where} ORDER BY ${sortBy} ${sortDir} LIMIT $limit START $offset`, params);
  const countRows = await queryAll(`SELECT count() AS total FROM citizens ${where} GROUP ALL`, params);
  const total = countRows[0]?.total ?? 0;

  res.json({
    success: true,
    citizens: rows.map(serializeCitizenBase),
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  });
}));

// ============================================================
// Pesquisa avançada
// ============================================================
router.post('/search', requirePermission('citizen:read'), ah(async (req, res) => {
  const b = req.body || {};
  const cond = [];
  const params = {};
  if (b.name) {
    cond.push('string::lowercase(full_name) CONTAINS $name');
    params.name = cleanString(b.name, { max: 100, field: 'Nome' }).toLowerCase();
  }
  if (b.internal_id) {
    cond.push('string::lowercase(internal_id) CONTAINS $internal_id');
    params.internal_id = cleanString(b.internal_id, { max: 60, field: 'Nº interno' }).toLowerCase();
  }
  if (b.date_of_birth) {
    cond.push('date_of_birth = $dob');
    params.dob = parseDateOnly(b.date_of_birth, 'Data de nascimento');
  }
  if (b.phone) {
    cond.push('((phone_contact != NONE AND phone_contact CONTAINS $phone) OR (alt_phone_contact != NONE AND alt_phone_contact CONTAINS $phone))');
    params.phone = cleanString(b.phone, { max: 30, field: 'Telefone' });
  }
  if (b.province_id) {
    cond.push('current_province = $province');
    params.province = toRecordId('provinces', b.province_id);
  }
  if (b.municipality_id) {
    cond.push('current_municipality = $municipality');
    params.municipality = toRecordId('municipalities', b.municipality_id);
  }
  if (b.commune_id) {
    cond.push('current_commune = $commune');
    params.commune = toRecordId('communes', b.commune_id);
  }
  if (b.documentary_situation) {
    cond.push('documentary_situation = $situation');
    params.situation = ensureEnum(b.documentary_situation, DOCUMENTARY_SITUATIONS, 'Situação documental');
  }
  if (cond.length === 0) throw new HttpError(400, 'Indique pelo menos um critério de pesquisa.');

  const rows = await queryAll(
    `${CITIZEN_SELECT} WHERE ${cond.join(' AND ')} ORDER BY registration_date DESC LIMIT 100`,
    params,
  );
  await writeAudit(req, 'SEARCH', 'citizens', null, { criteria: Object.keys(b).filter((k) => b[k]), results: rows.length });
  res.json({ success: true, total: rows.length, results: rows.map(serializeCitizenBase) });
}));

// ============================================================
// Verificação de duplicados (não elimina nem bloqueia automaticamente)
// ============================================================
router.post('/check-duplicates', requirePermission('citizen:read'), ah(async (req, res) => {
  const b = req.body || {};
  const fullName = cleanString(b.full_name, { max: 150, field: 'Nome completo', required: true });
  const dobDate = parseDateOnly(b.date_of_birth, 'Data de nascimento');
  const phone = normalizePhone(b.phone_contact) || null;
  const excludeId = b.exclude_id ? String(b.exclude_id) : null;
  if (excludeId) toRecordId('citizens', excludeId);

  const duplicates = await findDuplicates({ fullName, dobDate, phone, excludeId });
  res.json({
    success: true,
    has_duplicates: duplicates.length > 0,
    total: duplicates.length,
    duplicates: duplicates.map((d) => ({
      id: idPart(d.id),
      internal_id: d.internal_id,
      full_name: d.full_name,
      date_of_birth: String(d.date_of_birth || '').slice(0, 10),
      calculated_age: d.calculated_age,
      phone_contact: d.phone_contact || null,
      documentary_situation: d.documentary_situation,
    })),
  });
}));

// ============================================================
// Obter cidadão (detalhe + processos + consentimentos)
// ============================================================
router.get('/:id', requirePermission('citizen:read'), ah(async (req, res) => {
  const { id } = req.params;
  toRecordId('citizens', id);
  const row = await getCitizen(id);
  if (!row) throw new HttpError(404, 'Cidadão não encontrado.');

  const processes = await queryAll(`${PROCESS_SELECT} WHERE citizen = type::record('citizens', $id) ORDER BY start_date DESC`, { id });
  const consents = await queryAll(`${CONSENT_SELECT} WHERE citizen = type::record('citizens', $id) ORDER BY consent_date DESC`, { id });

  res.json({
    success: true,
    citizen: {
      ...serializeCitizenDetail(row),
      processes: processes.map(serializeProcess),
      consents: consents.map(serializeConsent),
    },
  });
}));

// ============================================================
// Registar cidadão (≥ 18 anos obrigatório)
// ============================================================
router.post('/', requirePermission('citizen:create'), ah(async (req, res) => {
  const b = req.body || {};

  const fullName = cleanString(b.full_name, { max: 150, field: 'Nome completo', required: true });
  if (fullName.length < 3) throw new HttpError(400, 'Nome completo demasiado curto.');
  const sex = ensureEnum(cleanString(b.sex, { field: 'Sexo', required: true }), SEXES, 'Sexo');
  const dobDate = parseDateOnly(b.date_of_birth, 'Data de nascimento');
  if (dobDate.getTime() > Date.now()) throw new HttpError(400, 'A data de nascimento não pode ser futura.');
  const age = calculateAge(dobDate);
  if (age === null) throw new HttpError(400, 'Data de nascimento inválida.');
  if (age < 18) {
    throw new HttpError(400, `Registo bloqueado: idade calculada de ${age} anos. Apenas cidadãos com 18 anos ou mais podem ser registados.`, { code: 'AGE_UNDER_18', age });
  }
  const maritalStatus = b.marital_status === undefined || b.marital_status === ''
    ? 'solteiro'
    : ensureEnum(cleanString(b.marital_status, { field: 'Estado civil', required: true }), MARITAL_STATUSES, 'Estado civil');
  const documentarySituation = ensureEnum(
    cleanString(b.documentary_situation, { field: 'Situação documental', required: true }),
    DOCUMENTARY_SITUATIONS,
    'Situação documental',
  );
  if (!b.current_province) throw new HttpError(400, 'Província de residência é obrigatória.');

  const data = {
    internal_id: await generateInternalId(),
    full_name: fullName,
    sex,
    date_of_birth: dobDate,
    calculated_age: age,
    marital_status: maritalStatus,
    documentary_situation: documentarySituation,
    nationality: b.nationality ? cleanString(b.nationality, { max: 80, field: 'Nacionalidade' }) : 'Angolana',
    dependents_count: b.dependents_count === undefined || b.dependents_count === '' ? 0 : ensureInt(b.dependents_count, { field: 'Nº de dependentes', min: 0, max: 30 }),
    vulnerability_status: b.vulnerability_status === undefined ? false : ensureBool(b.vulnerability_status, 'vulnerability_status'),
  };
  for (const [field, cfg] of Object.entries(OPTIONAL_TEXT_FIELDS)) {
    if (b[field] !== undefined && b[field] !== null) {
      data[field] = cleanString(String(b[field]), { max: cfg.max, field: cfg.label });
    }
  }
  if (b.phone_contact) data.phone_contact = normalizePhone(b.phone_contact);
  if (b.alt_phone_contact) data.alt_phone_contact = normalizePhone(b.alt_phone_contact);

  const currentGeo = await resolveGeoHierarchy({
    province_id: b.current_province,
    municipality_id: b.current_municipality,
    commune_id: b.current_commune,
    neighborhood_id: b.current_neighborhood,
  }, 'Residência atual');
  if (currentGeo.province) data.current_province = currentGeo.province;
  if (currentGeo.municipality) data.current_municipality = currentGeo.municipality;
  if (currentGeo.commune) data.current_commune = currentGeo.commune;
  if (currentGeo.neighborhood) data.current_neighborhood = currentGeo.neighborhood;

  const birthGeo = await resolveGeoHierarchy({
    province_id: b.birth_province,
    municipality_id: b.birth_municipality,
    commune_id: b.birth_commune,
  }, 'Local de nascimento');
  if (birthGeo.province) data.birth_province = birthGeo.province;
  if (birthGeo.municipality) data.birth_municipality = birthGeo.municipality;
  if (birthGeo.commune) data.birth_commune = birthGeo.commune;

  if (b.registered_by) {
    const agentId = toRecordId('registration_agents', b.registered_by);
    const agent = await queryOne('SELECT id FROM type::record("registration_agents", $id)', { id: idPart(agentId) });
    if (!agent) throw new HttpError(400, 'Agente de registo indicado não existe.');
    data.registered_by = agentId;
  }

  // Deteção de duplicados (sinaliza, nunca elimina automaticamente)
  const dupes = await findDuplicates({ fullName, dobDate, phone: data.phone_contact || null });
  const candidates = dupes.map((d) => toRecordId('citizens', idPart(d.id)));
  data.is_duplicate_detected = candidates.length > 0;
  data.duplicate_candidates = candidates;

  const now = new Date();
  data.registration_date = now;
  data.created_at = now;
  data.updated_at = now;
  data.registered_by_user = toRecordId('users', req.user.id);

  const [created] = await queryAll('CREATE citizens CONTENT $data', { data });
  if (!created) throw new HttpError(500, 'Não foi possível registar o cidadão.');
  const newId = idPart(created.id);
  await writeAudit(req, 'CREATE', 'citizens', newId, { internal_id: data.internal_id, full_name: fullName, duplicate_detected: candidates.length > 0 });
  const detail = await getCitizen(newId);

  res.status(201).json({
    success: true,
    citizen: serializeCitizenDetail(detail),
    duplicate_warning: candidates.length > 0 ? 'Possível duplicado detetado. O registo foi criado e sinalizado para verificação manual.' : null,
    duplicates: dupes.map((d) => ({ id: idPart(d.id), internal_id: d.internal_id, full_name: d.full_name })),
  });
}));

async function generateInternalId() {
  for (let i = 0; i < 6; i += 1) {
    const candidate = `SIRABI-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const exists = await queryOne('SELECT id FROM citizens WHERE internal_id = $c', { c: candidate });
    if (!exists) return candidate;
  }
  throw new HttpError(500, 'Não foi possível gerar o número interno único.');
}

// ============================================================
// Atualizar cidadão
// ============================================================
router.put('/:id', requirePermission('citizen:update'), ah(async (req, res) => {
  const { id } = req.params;
  toRecordId('citizens', id);
  const existing = await getCitizen(id);
  if (!existing) throw new HttpError(404, 'Cidadão não encontrado.');
  const b = req.body || {};

  const data = {};
  const clearFields = [];

  if (b.full_name !== undefined) {
    const fullName = cleanString(b.full_name, { max: 150, field: 'Nome completo', required: true });
    if (fullName.length < 3) throw new HttpError(400, 'Nome completo demasiado curto.');
    data.full_name = fullName;
  }
  if (b.sex !== undefined) data.sex = ensureEnum(cleanString(b.sex, { field: 'Sexo', required: true }), SEXES, 'Sexo');
  if (b.date_of_birth !== undefined) {
    const dobDate = parseDateOnly(b.date_of_birth, 'Data de nascimento');
    if (dobDate.getTime() > Date.now()) throw new HttpError(400, 'A data de nascimento não pode ser futura.');
    const age = calculateAge(dobDate);
    if (age < 18) {
      throw new HttpError(400, `Atualização bloqueada: idade calculada de ${age} anos. Apenas cidadãos com 18 anos ou mais podem constar no sistema.`, { code: 'AGE_UNDER_18', age });
    }
    data.date_of_birth = dobDate;
    data.calculated_age = age;
  }
  if (b.marital_status !== undefined) data.marital_status = ensureEnum(b.marital_status, MARITAL_STATUSES, 'Estado civil');
  if (b.documentary_situation !== undefined) data.documentary_situation = ensureEnum(b.documentary_situation, DOCUMENTARY_SITUATIONS, 'Situação documental');
  if (b.nationality !== undefined) data.nationality = cleanString(b.nationality, { max: 80, field: 'Nacionalidade', required: true });
  if (b.dependents_count !== undefined) data.dependents_count = ensureInt(b.dependents_count, { field: 'Nº de dependentes', min: 0, max: 30 });
  if (b.vulnerability_status !== undefined) data.vulnerability_status = ensureBool(b.vulnerability_status, 'vulnerability_status');

  for (const [field, cfg] of Object.entries(OPTIONAL_TEXT_FIELDS)) {
    if (b[field] !== undefined) {
      if (b[field] === null || b[field] === '') data[field] = '';
      else data[field] = cleanString(String(b[field]), { max: cfg.max, field: cfg.label });
    }
  }
  if (b.phone_contact !== undefined) {
    if (b.phone_contact === null || b.phone_contact === '') clearFields.push('phone_contact');
    else data.phone_contact = normalizePhone(b.phone_contact);
  }
  if (b.alt_phone_contact !== undefined) {
    if (b.alt_phone_contact === null || b.alt_phone_contact === '') clearFields.push('alt_phone_contact');
    else data.alt_phone_contact = normalizePhone(b.alt_phone_contact);
  }

  // Geografia atual (se algum campo veio, validar o conjunto completo)
  const currentGeoKeys = ['current_province', 'current_municipality', 'current_commune', 'current_neighborhood'];
  if (currentGeoKeys.some((k) => k in b)) {
    if (!b.current_province) throw new HttpError(400, 'Província de residência é obrigatória.');
    const geo = await resolveGeoHierarchy({
      province_id: b.current_province,
      municipality_id: b.current_municipality,
      commune_id: b.current_commune,
      neighborhood_id: b.current_neighborhood,
    }, 'Residência atual');
    data.current_province = geo.province;
    if (geo.municipality) data.current_municipality = geo.municipality; else clearFields.push('current_municipality');
    if (geo.commune) data.current_commune = geo.commune; else clearFields.push('current_commune');
    if (geo.neighborhood) data.current_neighborhood = geo.neighborhood; else clearFields.push('current_neighborhood');
  }

  // Geografia de nascimento
  const birthKeys = ['birth_province', 'birth_municipality', 'birth_commune'];
  if (birthKeys.some((k) => k in b)) {
    const bProv = 'birth_province' in b ? b.birth_province : idPart(existing.birth_province);
    const bMuni = bProv ? ('birth_municipality' in b ? b.birth_municipality : idPart(existing.birth_municipality)) : null;
    const bCom = bMuni ? ('birth_commune' in b ? b.birth_commune : idPart(existing.birth_commune)) : null;
    const geo = await resolveGeoHierarchy({
      province_id: bProv,
      municipality_id: bMuni,
      commune_id: bCom,
    }, 'Local de nascimento');
    if (geo.province) data.birth_province = geo.province; else clearFields.push('birth_province');
    if (geo.municipality) data.birth_municipality = geo.municipality; else clearFields.push('birth_municipality');
    if (geo.commune) data.birth_commune = geo.commune; else clearFields.push('birth_commune');
  }

  if (b.registered_by !== undefined) {
    if (b.registered_by === null || b.registered_by === '') clearFields.push('registered_by');
    else {
      const agentId = toRecordId('registration_agents', b.registered_by);
      const agent = await queryOne('SELECT id FROM type::record("registration_agents", $id)', { id: idPart(agentId) });
      if (!agent) throw new HttpError(400, 'Agente de registo indicado não existe.');
      data.registered_by = agentId;
    }
  }

  if (Object.keys(data).length === 0 && clearFields.length === 0) {
    throw new HttpError(400, 'Nenhum campo válido para atualizar.');
  }

  // Reevaluate duplicates when identity fields change
  let dupeInfo = null;
  if (data.full_name !== undefined || data.date_of_birth !== undefined || data.phone_contact !== undefined) {
    const nameForCheck = data.full_name ?? existing.full_name;
    const dobForCheck = data.date_of_birth ?? birthDateFromIso(existing.date_of_birth);
    const phoneForCheck = data.phone_contact !== undefined ? data.phone_contact : existing.phone_contact;
    const dupes = await findDuplicates({ fullName: nameForCheck, dobDate: dobForCheck, phone: phoneForCheck || null, excludeId: id });
    data.is_duplicate_detected = dupes.length > 0;
    data.duplicate_candidates = dupes.map((d) => toRecordId('citizens', idPart(d.id)));
    dupeInfo = dupes;
  }

  data.updated_at = new Date();
  const [updated] = await queryAll('UPDATE type::record("citizens", $id) MERGE $data', { id, data });
  if (!updated) throw new HttpError(404, 'Cidadão não encontrado.');
  for (const field of clearFields) {
    await queryAll(`UPDATE type::record("citizens", $id) SET ${field} = NONE`, { id });
  }

  await writeAudit(req, 'UPDATE', 'citizens', id, { fields: Object.keys(data).filter((k) => k !== 'updated_at' && k !== 'duplicate_candidates') });
  const detail = await getCitizen(id);
  res.json({
    success: true,
    citizen: serializeCitizenDetail(detail),
    duplicate_warning: dupeInfo && dupeInfo.length > 0 ? 'Possível duplicado detetado para os dados atualizados.' : null,
    duplicates: dupeInfo ? dupeInfo.map((d) => ({ id: idPart(d.id), internal_id: d.internal_id, full_name: d.full_name })) : [],
  });
}));

// ============================================================
// Eliminar cidadão (apenas admin/superadmin; registado em auditoria)
// ============================================================
router.delete('/:id', requirePermission('citizen:delete'), ah(async (req, res) => {
  const { id } = req.params;
  toRecordId('citizens', id);
  const existing = await getCitizen(id);
  if (!existing) throw new HttpError(404, 'Cidadão não encontrado.');

  const processes = await queryAll('SELECT id FROM document_processes WHERE citizen = type::record("citizens", $id)', { id });
  for (const proc of processes) {
    const pid = idPart(proc.id);
    await queryAll('DELETE follow_up_activities WHERE process = type::record("document_processes", $id)', { id: pid });
  }
  await queryAll('DELETE document_processes WHERE citizen = type::record("citizens", $id)', { id });
  await queryAll('DELETE consent_records WHERE citizen = type::record("citizens", $id)', { id });
  await queryAll('DELETE type::record("citizens", $id)', { id });

  await writeAudit(req, 'DELETE', 'citizens', id, {
    internal_id: existing.internal_id,
    full_name: existing.full_name,
    processes_removed: processes.length,
  });
  res.json({ success: true, message: 'Cidadão e registos associados eliminados.' });
}));

// ============================================================
// Consentimentos (RGPD / Lei 22/11 de Proteção de Dados de Angola)
// ============================================================
router.post('/:id/consents', requirePermission('citizen:consent'), ah(async (req, res) => {
  const { id } = req.params;
  toRecordId('citizens', id);
  const citizen = await queryOne('SELECT id FROM type::record("citizens", $id)', { id });
  if (!citizen) throw new HttpError(404, 'Cidadão não encontrado.');

  const b = req.body || {};
  const consentType = ensureEnum(
    cleanString(b.consent_type, { max: 60, field: 'Tipo de consentimento', required: true }),
    ['data_processing', 'data_sharing', 'contact', 'image_use', 'other'],
    'Tipo de consentimento',
  );
  const purpose = cleanString(b.purpose, { max: 300, field: 'Finalidade', required: true });
  const now = new Date();
  const [created] = await queryAll('CREATE consent_records CONTENT $data', {
    data: {
      citizen: toRecordId('citizens', id),
      consent_type: consentType,
      purpose,
      consent_date: now,
      obtained_by: toRecordId('users', req.user.id),
      is_active: b.is_active === undefined ? true : ensureBool(b.is_active, 'is_active'),
      created_at: now,
    },
  });
  await writeAudit(req, 'CREATE', 'consent_records', idPart(created.id), { citizen_id: id, consent_type: consentType });
  const rows = await queryAll(`${CONSENT_SELECT} WHERE id = type::record('consent_records', $cid)`, { cid: idPart(created.id) });
  res.status(201).json({ success: true, consent: serializeConsent(rows[0] || created) });
}));

module.exports = router;
module.exports.SORTABLE = SORTABLE;
module.exports.buildCitizenFilter = buildCitizenFilter;
module.exports.CITIZEN_SELECT = CITIZEN_SELECT;
module.exports.getCitizen = getCitizen;
