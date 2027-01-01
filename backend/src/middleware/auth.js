const jwt = require('jsonwebtoken');
const config = require('../config');
const { queryAll, queryOne } = require('../db');
const { HttpError, toRecordId, idPart, toIso } = require('../utils/helpers');

// Mapa role -> Set de permissões, carregado da tabela role_permissions
let permissionMap = new Map();

async function loadPermissions() {
  try {
    const rows = await queryAll('SELECT role, permission FROM role_permissions');
    const map = new Map();
    for (const row of rows) {
      if (!map.has(row.role)) map.set(row.role, new Set());
      map.get(row.role).add(row.permission);
    }
    permissionMap = map;
  } catch (err) {
    console.error('Aviso: não foi possível carregar permissões:', err && err.message);
  }
}

function permissionsFor(role) {
  if (role === 'superadmin') return ['*'];
  const set = permissionMap.get(role);
  return set ? Array.from(set).sort() : [];
}

function hasPermission(role, permission) {
  if (role === 'superadmin') return true;
  const set = permissionMap.get(role);
  return Boolean(set && set.has(permission));
}

function tokenVersionOf(user) {
  return Number(user && user.token_version ? user.token_version : 0) || 0;
}

function signToken(user) {
  return jwt.sign(
    { sub: idPart(user.id), email: user.email, role: user.role, tv: tokenVersionOf(user) },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn },
  );
}

/** Incrementa a versão de sessão do utilizador: invalida todos os tokens emitidos antes. */
async function bumpTokenVersion(userId) {
  const row = await queryOne('SELECT token_version FROM type::record("users", $id)', { id: userId });
  if (!row) return null;
  const next = tokenVersionOf(row) + 1;
  await queryAll('UPDATE type::record("users", $id) SET token_version = $v, updated_at = $now', {
    id: userId,
    v: next,
    now: new Date(),
  });
  return next;
}

function userOut(user) {
  return {
    id: idPart(user.id),
    email: user.email,
    full_name: user.full_name,
    role: user.role,
    is_active: user.is_active,
    last_login: toIso(user.last_login),
    created_at: toIso(user.created_at),
    updated_at: toIso(user.updated_at),
  };
}

async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      throw new HttpError(401, 'Autenticação necessária.');
    }
    const token = header.slice(7).trim();
    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret);
    } catch {
      throw new HttpError(401, 'Sessão inválida ou expirada. Inicie sessão novamente.');
    }
    const user = await queryOne('SELECT * FROM type::record("users", $id)', { id: String(payload.sub) });
    if (!user) throw new HttpError(401, 'Utilizador não encontrado.');
    if (!user.is_active) throw new HttpError(403, 'Conta desativada. Contacte o administrador.');
    if (Number(payload.tv || 0) !== tokenVersionOf(user)) {
      throw new HttpError(401, 'Sessão revogada. Inicie sessão novamente.');
    }

    req.user = {
      id: idPart(user.id),
      email: user.email,
      full_name: user.full_name,
      role: user.role,
      recordId: toRecordId('users', idPart(user.id)),
    };
    req.permissions = permissionsFor(user.role);
    return next();
  } catch (err) {
    return next(err);
  }
}

function requirePermission(permission) {
  return (req, _res, next) => {
    if (!req.user) return next(new HttpError(401, 'Autenticação necessária.'));
    if (!hasPermission(req.user.role, permission)) {
      return next(new HttpError(403, 'Sem permissão para realizar esta operação.'));
    }
    return next();
  };
}

async function writeAudit(req, action, resource, resourceId, details) {
  try {
    const user = req.user || null;
    await queryAll(
      `CREATE audit_logs CONTENT $data`,
      {
        data: {
          user: user && user.recordId ? user.recordId : undefined,
          user_email: user ? user.email : 'sistema',
          user_role: user ? user.role : 'sistema',
          action: String(action).slice(0, 60),
          resource: String(resource).slice(0, 60),
          resource_id: resourceId ? String(resourceId).slice(0, 120) : undefined,
          details: details ? JSON.stringify(details).slice(0, 4000) : undefined,
          ip_address: String(req.ip || req.socket?.remoteAddress || 'desconhecido').slice(0, 80),
          timestamp: new Date(),
        },
      },
    );
  } catch (err) {
    console.error('Aviso: falha ao registar auditoria:', err && err.message);
  }
}

module.exports = {
  loadPermissions,
  permissionsFor,
  hasPermission,
  signToken,
  tokenVersionOf,
  bumpTokenVersion,
  userOut,
  authenticate,
  requirePermission,
  writeAudit,
};
