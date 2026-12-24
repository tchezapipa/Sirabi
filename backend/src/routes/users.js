const express = require('express');
const bcrypt = require('bcryptjs');
const config = require('../config');
const { queryAll, queryOne } = require('../db');
const {
  ah, HttpError, cleanString, ensureBool, isValidEmail, validatePassword, idPart,
} = require('../utils/helpers');
const { authenticate, requirePermission, userOut, writeAudit, bumpTokenVersion } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

async function roleExists(role) {
  const row = await queryOne('SELECT id FROM roles WHERE name = $role', { role });
  return Boolean(row);
}

async function countActiveSuperadmins() {
  const rows = await queryAll("SELECT count() AS total FROM users WHERE role = 'superadmin' AND is_active = true GROUP ALL");
  return rows[0]?.total ?? 0;
}

router.get('/', requirePermission('user:read'), ah(async (_req, res) => {
  const users = await queryAll('SELECT * FROM users ORDER BY created_at DESC');
  res.json({ success: true, users: users.map(userOut) });
}));

router.post('/', requirePermission('user:manage'), ah(async (req, res) => {
  const body = req.body || {};
  const email = cleanString(body.email, { max: 150, field: 'Email', required: true }).toLowerCase();
  if (!isValidEmail(email)) throw new HttpError(400, 'Formato de email inválido.');
  const fullName = cleanString(body.full_name, { max: 150, field: 'Nome completo', required: true });
  const role = cleanString(body.role, { max: 30, field: 'Papel', required: true });
  if (!(await roleExists(role))) throw new HttpError(400, 'Papel inválido.');
  validatePassword(body.password);

  const existing = await queryOne('SELECT id FROM users WHERE email = $email', { email });
  if (existing) throw new HttpError(409, 'Já existe um utilizador com este email.');

  const now = new Date();
  const passwordHash = await bcrypt.hash(body.password, config.bcryptSaltRounds);
  const [created] = await queryAll(
    'CREATE users CONTENT $data',
    {
      data: {
        email,
        password_hash: passwordHash,
        full_name: fullName,
        role,
        is_active: true,
        token_version: 0,
        created_at: now,
        updated_at: now,
      },
    },
  );
  if (!created) throw new HttpError(500, 'Não foi possível criar o utilizador.');
  await writeAudit(req, 'CREATE', 'users', idPart(created.id), { email, full_name: fullName, role });
  res.status(201).json({ success: true, user: userOut(created) });
}));

router.put('/:id', requirePermission('user:manage'), ah(async (req, res) => {
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM type::record("users", $id)', { id });
  if (!existing) throw new HttpError(404, 'Utilizador não encontrado.');

  const body = req.body || {};
  const data = {};
  let revokeSessions = false;

  if (body.full_name !== undefined) {
    data.full_name = cleanString(body.full_name, { max: 150, field: 'Nome completo', required: true });
  }
  if (body.role !== undefined) {
    const role = cleanString(body.role, { max: 30, field: 'Papel', required: true });
    if (!(await roleExists(role))) throw new HttpError(400, 'Papel inválido.');
    if (role !== existing.role && id === req.user.id) {
      throw new HttpError(400, 'Não pode alterar o seu próprio papel.');
    }
    data.role = role;
    if (role !== existing.role) revokeSessions = true;
  }
  if (body.is_active !== undefined) {
    const active = ensureBool(body.is_active, 'is_active');
    if (!active && id === req.user.id) throw new HttpError(400, 'Não pode desativar a sua própria conta.');
    data.is_active = active;
    if (!active && existing.is_active) revokeSessions = true;
  }
  if (body.password !== undefined && body.password !== '') {
    validatePassword(body.password);
    data.password_hash = await bcrypt.hash(body.password, config.bcryptSaltRounds);
    revokeSessions = true;
  }

  if (Object.keys(data).length === 0) throw new HttpError(400, 'Nenhum campo válido para atualizar.');

  const wasSuperadmin = existing.role === 'superadmin' && existing.is_active;
  const willBeSuperadmin = (data.role ?? existing.role) === 'superadmin' && (data.is_active ?? existing.is_active);
  if (wasSuperadmin && !willBeSuperadmin) {
    const total = await countActiveSuperadmins();
    if (total <= 1) throw new HttpError(400, 'Deve existir pelo menos um superadministrador ativo.');
  }

  data.updated_at = new Date();
  const [updated] = await queryAll('UPDATE type::record("users", $id) MERGE $data', { id, data });
  if (!updated) throw new HttpError(404, 'Utilizador não encontrado.');
  if (revokeSessions) await bumpTokenVersion(id);
  await writeAudit(req, 'UPDATE', 'users', id, {
    fields: Object.keys(data).filter((k) => k !== 'password_hash' && k !== 'updated_at'),
    password_changed: Boolean(data.password_hash),
    sessions_revoked: revokeSessions,
  });
  res.json({ success: true, user: userOut(updated) });
}));

router.get('/meta/roles', requirePermission('user:read'), ah(async (_req, res) => {
  const roles = await queryAll('SELECT * FROM roles ORDER BY name');
  const mapping = await queryAll('SELECT role, permission FROM role_permissions');
  const byRole = {};
  for (const row of roles) {
    byRole[row.name] = row.name === 'superadmin' ? ['*'] : [];
  }
  for (const row of mapping) {
    if (byRole[row.role]) byRole[row.role].push(row.permission);
  }
  res.json({
    success: true,
    roles: roles.map((r) => ({
      id: idPart(r.id),
      name: r.name,
      description: r.description,
      is_system: Boolean(r.is_system),
      permissions: (byRole[r.name] || []).sort(),
    })),
  });
}));

module.exports = router;
