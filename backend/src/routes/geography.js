const express = require('express');
const crypto = require('crypto');
const { queryAll, queryOne } = require('../db');
const {
  ah, HttpError, toRecordId, idPart, cleanString, ensureBool, normalizePhone, isValidPhone,
} = require('../utils/helpers');
const { authenticate, requirePermission, writeAudit } = require('../middleware/auth');
const { serializeAgent } = require('../utils/serializers');

const router = express.Router();
router.use(authenticate);

function mapGeo(row) {
  return {
    id: idPart(row.id),
    name: row.name,
    code: row.code || null,
    is_active: Boolean(row.is_active),
    province_id: idPart(row.province),
    municipality_id: idPart(row.municipality),
    commune_id: idPart(row.commune),
  };
}

async function ensureExists(table, id, label) {
  const rid = toRecordId(table, id);
  const row = await queryOne(`SELECT id FROM type::record('${table}', $id)`, { id: idPart(rid) });
  if (!row) throw new HttpError(400, `${label} não encontrado(a).`);
  return rid;
}

// ============================================================
// Consulta geográfica (todos os utilizadores autenticados)
// ============================================================
router.get('/provinces', ah(async (_req, res) => {
  const rows = await queryAll('SELECT * FROM provinces ORDER BY name ASC');
  res.json({ success: true, provinces: rows.map(mapGeo) });
}));

router.get('/municipalities', ah(async (req, res) => {
  let rows;
  if (req.query.province_id) {
    rows = await queryAll('SELECT * FROM municipalities WHERE province = $p ORDER BY name ASC', { p: toRecordId('provinces', req.query.province_id) });
  } else {
    rows = await queryAll('SELECT * FROM municipalities ORDER BY name ASC');
  }
  res.json({ success: true, municipalities: rows.map(mapGeo) });
}));

router.get('/communes', ah(async (req, res) => {
  let rows;
  if (req.query.municipality_id) {
    rows = await queryAll('SELECT * FROM communes WHERE municipality = $m ORDER BY name ASC', { m: toRecordId('municipalities', req.query.municipality_id) });
  } else {
    rows = await queryAll('SELECT * FROM communes ORDER BY name ASC');
  }
  res.json({ success: true, communes: rows.map(mapGeo) });
}));

router.get('/neighborhoods', ah(async (req, res) => {
  let rows;
  if (req.query.commune_id) {
    rows = await queryAll('SELECT * FROM neighborhoods WHERE commune = $c ORDER BY name ASC', { c: toRecordId('communes', req.query.commune_id) });
  } else {
    rows = await queryAll('SELECT * FROM neighborhoods ORDER BY name ASC');
  }
  res.json({ success: true, neighborhoods: rows.map(mapGeo) });
}));

// ============================================================
// Gestão geográfica (geography:manage)
// ============================================================
router.post('/provinces', requirePermission('geography:manage'), ah(async (req, res) => {
  const b = req.body || {};
  const name = cleanString(b.name, { max: 100, field: 'Nome da província', required: true });
  let code = cleanString(b.code, { max: 10, field: 'Código', required: true }).toUpperCase();
  if (!/^[A-Z0-9]{2,6}$/.test(code)) throw new HttpError(400, 'Código da província inválido (2 a 6 caracteres alfanuméricos).');
  const now = new Date();
  const [created] = await queryAll('CREATE provinces CONTENT $data', {
    data: { name, code, is_active: true, created_at: now, updated_at: now },
  });
  await writeAudit(req, 'CREATE', 'provinces', idPart(created.id), { name, code });
  res.status(201).json({ success: true, province: mapGeo(created) });
}));

router.post('/municipalities', requirePermission('geography:manage'), ah(async (req, res) => {
  const b = req.body || {};
  const name = cleanString(b.name, { max: 100, field: 'Nome do município', required: true });
  if (!b.province_id) throw new HttpError(400, 'Província é obrigatória.');
  const province = await ensureExists('provinces', b.province_id, 'Província');
  const dup = await queryOne('SELECT id FROM municipalities WHERE province = $p AND string::lowercase(name) = $n', { p: province, n: name.toLowerCase() });
  if (dup) throw new HttpError(409, 'Já existe um município com este nome nesta província.');
  const now = new Date();
  const data = { name, province, is_active: true, created_at: now, updated_at: now };
  if (b.code) data.code = cleanString(b.code, { max: 20, field: 'Código' });
  const [created] = await queryAll('CREATE municipalities CONTENT $data', { data });
  await writeAudit(req, 'CREATE', 'municipalities', idPart(created.id), { name, province_id: idPart(province) });
  res.status(201).json({ success: true, municipality: mapGeo(created) });
}));

router.post('/communes', requirePermission('geography:manage'), ah(async (req, res) => {
  const b = req.body || {};
  const name = cleanString(b.name, { max: 100, field: 'Nome da comuna', required: true });
  if (!b.municipality_id) throw new HttpError(400, 'Município é obrigatório.');
  const municipality = await ensureExists('municipalities', b.municipality_id, 'Município');
  const dup = await queryOne('SELECT id FROM communes WHERE municipality = $m AND string::lowercase(name) = $n', { m: municipality, n: name.toLowerCase() });
  if (dup) throw new HttpError(409, 'Já existe uma comuna com este nome neste município.');
  const now = new Date();
  const data = { name, municipality, is_active: true, created_at: now, updated_at: now };
  if (b.code) data.code = cleanString(b.code, { max: 20, field: 'Código' });
  const [created] = await queryAll('CREATE communes CONTENT $data', { data });
  await writeAudit(req, 'CREATE', 'communes', idPart(created.id), { name, municipality_id: idPart(municipality) });
  res.status(201).json({ success: true, commune: mapGeo(created) });
}));

router.post('/neighborhoods', requirePermission('geography:manage'), ah(async (req, res) => {
  const b = req.body || {};
  const name = cleanString(b.name, { max: 100, field: 'Nome do bairro', required: true });
  if (!b.commune_id) throw new HttpError(400, 'Comuna é obrigatória.');
  const commune = await ensureExists('communes', b.commune_id, 'Comuna');
  const dup = await queryOne('SELECT id FROM neighborhoods WHERE commune = $c AND string::lowercase(name) = $n', { c: commune, n: name.toLowerCase() });
  if (dup) throw new HttpError(409, 'Já existe um bairro com este nome nesta comuna.');
  const now = new Date();
  const data = { name, commune, is_active: true, created_at: now, updated_at: now };
  if (b.code) data.code = cleanString(b.code, { max: 20, field: 'Código' });
  const [created] = await queryAll('CREATE neighborhoods CONTENT $data', { data });
  await writeAudit(req, 'CREATE', 'neighborhoods', idPart(created.id), { name, commune_id: idPart(commune) });
  res.status(201).json({ success: true, neighborhood: mapGeo(created) });
}));

// ============================================================
// Atualização de divisões geográficas (nome, código, estado ativo)
// ============================================================
function buildGeoUpdate(b, { allowName = true, allowCode = true } = {}) {
  const data = {};
  if (b.name !== undefined && allowName) data.name = cleanString(b.name, { max: 100, field: 'Nome', required: true });
  if (b.code !== undefined && allowCode) {
    const code = cleanString(b.code, { max: 20, field: 'Código' });
    if (code === '') {
      data.code = null;
    } else {
      data.code = code;
    }
  }
  if (b.is_active !== undefined) data.is_active = ensureBool(b.is_active, 'is_active');
  return data;
}

async function updateGeoLevel(req, res, { table, label, parentField, parentTable, nameField = 'name' }) {
  const { id } = req.params;
  toRecordId(table, id);
  const existing = await queryOne(`SELECT * FROM type::record('${table}', $id)`, { id: idPart(id) });
  if (!existing) throw new HttpError(404, `${label} não encontrado(a).`);

  const data = buildGeoUpdate(req.body || {});
  if (Object.keys(data).length === 0) throw new HttpError(400, 'Nenhum campo válido para atualizar.');

  if (data.name !== undefined && parentField) {
    const parentRid = existing[parentField];
    const dup = await queryOne(
      `SELECT id FROM ${table} WHERE ${parentField} = $parent AND string::lowercase(${nameField}) = $n AND id != type::record('${table}', $id) LIMIT 1`,
      { parent: parentRid, n: data.name.toLowerCase(), id: idPart(id) },
    );
    if (dup) throw new HttpError(409, `Já existe ${label.toLowerCase()} com este nome neste contexto.`);
  }
  if (data.code !== undefined) {
    if (table === 'provinces') {
      if (data.code === null) throw new HttpError(400, 'Código da província é obrigatório.');
      const code = String(data.code).toUpperCase();
      if (!/^[A-Z0-9]{2,6}$/.test(code)) throw new HttpError(400, 'Código da província inválido (2 a 6 caracteres alfanuméricos).');
      data.code = code;
      const dup = await queryOne(
        "SELECT id FROM provinces WHERE code = $c AND id != type::record('provinces', $id) LIMIT 1",
        { c: code, id: idPart(id) },
      );
      if (dup) throw new HttpError(409, 'Já existe uma província com este código.');
    } else if (data.code === null) {
      delete data.code;
    }
  }
  data.updated_at = new Date();
  await queryAll(`UPDATE type::record('${table}', $id) MERGE $data`, { id: idPart(id), data });
  await writeAudit(req, 'UPDATE', table, idPart(id), { fields: Object.keys(data).filter((k) => k !== 'updated_at') });
  const updated = await queryOne(`SELECT * FROM type::record('${table}', $id)`, { id: idPart(id) });
  const key = { provinces: 'province', municipalities: 'municipality', communes: 'commune', neighborhoods: 'neighborhood' }[table];
  res.json({ success: true, [key]: mapGeo(updated) });
}

router.put('/provinces/:id', requirePermission('geography:manage'), ah((req, res) => updateGeoLevel(req, res, {
  table: 'provinces', label: 'Província', parentField: null, parentTable: null,
})));

router.put('/municipalities/:id', requirePermission('geography:manage'), ah((req, res) => updateGeoLevel(req, res, {
  table: 'municipalities', label: 'Município', parentField: 'province', parentTable: 'provinces',
})));

router.put('/communes/:id', requirePermission('geography:manage'), ah((req, res) => updateGeoLevel(req, res, {
  table: 'communes', label: 'Comuna', parentField: 'municipality', parentTable: 'municipalities',
})));

router.put('/neighborhoods/:id', requirePermission('geography:manage'), ah((req, res) => updateGeoLevel(req, res, {
  table: 'neighborhoods', label: 'Bairro', parentField: 'commune', parentTable: 'communes',
})));

// ============================================================
// Agentes de registo
// ============================================================
const AGENT_SELECT = `SELECT *,
  province.name AS province_name,
  municipality.name AS municipality_name,
  commune.name AS commune_name,
  neighborhood.name AS neighborhood_name,
  user.email AS user_email
FROM registration_agents`;

router.get('/agents', requirePermission('geography:read'), ah(async (_req, res) => {
  const rows = await queryAll(`${AGENT_SELECT} ORDER BY full_name ASC`);
  res.json({ success: true, agents: rows.map(serializeAgent) });
}));

async function generateAgentNumber() {
  for (let i = 0; i < 6; i += 1) {
    const candidate = `AG-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const exists = await queryOne('SELECT id FROM registration_agents WHERE registration_number = $c', { c: candidate });
    if (!exists) return candidate;
  }
  throw new HttpError(500, 'Não foi possível gerar o número de agente.');
}

async function resolveAgentLinks(b, existing = null) {
  const data = {};
  if (b.user_id !== undefined) {
    if (!b.user_id) { data.user = null; } else data.user = await ensureExists('users', b.user_id, 'Utilizador');
  }
  const provId = b.province_id !== undefined ? b.province_id : (existing ? idPart(existing.province) : null);
  data.province = provId ? await ensureExists('provinces', provId, 'Província') : null;
  const muniId = b.municipality_id !== undefined ? b.municipality_id : (existing ? idPart(existing.municipality) : null);
  data.municipality = muniId ? await ensureExists('municipalities', muniId, 'Município') : null;
  const comId = b.commune_id !== undefined ? b.commune_id : (existing ? idPart(existing.commune) : null);
  data.commune = comId ? await ensureExists('communes', comId, 'Comuna') : null;
  const neighId = b.neighborhood_id !== undefined ? b.neighborhood_id : (existing ? idPart(existing.neighborhood) : null);
  data.neighborhood = neighId ? await ensureExists('neighborhoods', neighId, 'Bairro') : null;
  return data;
}

router.post('/agents', requirePermission('geography:manage'), ah(async (req, res) => {
  const b = req.body || {};
  const fullName = cleanString(b.full_name, { max: 150, field: 'Nome completo', required: true });
  let registrationNumber = cleanString(b.registration_number, { max: 40, field: 'Nº de registo' });
  if (!registrationNumber) registrationNumber = await generateAgentNumber();
  const dup = await queryOne('SELECT id FROM registration_agents WHERE registration_number = $n', { n: registrationNumber });
  if (dup) throw new HttpError(409, 'Já existe um agente com este número de registo.');
  if (b.phone_contact && !isValidPhone(String(b.phone_contact))) throw new HttpError(400, 'Contacto telefónico inválido.');
  const links = await resolveAgentLinks(b);
  const now = new Date();
  const data = {
    full_name: fullName,
    registration_number: registrationNumber,
    is_active: b.is_active === undefined ? true : ensureBool(b.is_active, 'is_active'),
    created_at: now,
    updated_at: now,
  };
  if (b.phone_contact) data.phone_contact = normalizePhone(b.phone_contact);
  for (const [k, v] of Object.entries(links)) if (v) data[k] = v;
  const [created] = await queryAll('CREATE registration_agents CONTENT $data', { data });
  await writeAudit(req, 'CREATE', 'registration_agents', idPart(created.id), { full_name: fullName, registration_number: registrationNumber });
  const rows = await queryAll(`${AGENT_SELECT} WHERE id = type::record('registration_agents', $id)`, { id: idPart(created.id) });
  res.status(201).json({ success: true, agent: serializeAgent(rows[0] || created) });
}));

router.put('/agents/:id', requirePermission('geography:manage'), ah(async (req, res) => {
  const { id } = req.params;
  toRecordId('registration_agents', id);
  const existingRows = await queryAll('SELECT * FROM type::record("registration_agents", $id)', { id });
  const existing = existingRows[0];
  if (!existing) throw new HttpError(404, 'Agente não encontrado.');
  const b = req.body || {};
  const data = {};
  const clear = [];
  if (b.full_name !== undefined) data.full_name = cleanString(b.full_name, { max: 150, field: 'Nome completo', required: true });
  if (b.is_active !== undefined) data.is_active = ensureBool(b.is_active, 'is_active');
  if (b.phone_contact !== undefined) {
    if (!b.phone_contact) clear.push('phone_contact');
    else data.phone_contact = normalizePhone(b.phone_contact);
  }
  const links = await resolveAgentLinks(b, existing);
  for (const [k, v] of Object.entries(links)) {
    if (v) data[k] = v;
    else if (['user', 'province', 'municipality', 'commune', 'neighborhood'].includes(k)) {
      // Só limpa quando o campo foi explicitamente enviado vazio
      const keyMap = { user: 'user_id', province: 'province_id', municipality: 'municipality_id', commune: 'commune_id', neighborhood: 'neighborhood_id' };
      if (keyMap[k] in b) clear.push(k);
    }
  }
  if (Object.keys(data).length === 0 && clear.length === 0) throw new HttpError(400, 'Nenhum campo válido para atualizar.');
  data.updated_at = new Date();
  await queryAll('UPDATE type::record("registration_agents", $id) MERGE $data', { id, data });
  for (const field of clear) await queryAll(`UPDATE type::record("registration_agents", $id) SET ${field} = NONE`, { id });
  await writeAudit(req, 'UPDATE', 'registration_agents', id, { fields: Object.keys(data).filter((k) => k !== 'updated_at') });
  const rows = await queryAll(`${AGENT_SELECT} WHERE id = type::record('registration_agents', $id)`, { id });
  res.json({ success: true, agent: serializeAgent(rows[0]) });
}));

module.exports = router;
