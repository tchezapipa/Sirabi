const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const config = require('../config');
const { queryOne, queryAll } = require('../db');
const {
  ah, HttpError, cleanString, isValidEmail, validatePassword, toRecordId, idPart,
} = require('../utils/helpers');
const {
  authenticate, signToken, userOut, permissionsFor, writeAudit, bumpTokenVersion,
} = require('../middleware/auth');
const { isMailConfigured, sendPasswordResetEmail } = require('../mailer');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { success: false, error: 'Demasiadas tentativas de login. Tente novamente dentro de 15 minutos.' },
});

const forgotLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, error: 'Demasiados pedidos de recuperação. Tente novamente dentro de 15 minutos.' },
});

const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, error: 'Demasiadas tentativas de reposição. Tente novamente dentro de 15 minutos.' },
});

function hashResetToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function auditActorFromUser(user) {
  return {
    id: idPart(user.id),
    email: user.email,
    full_name: user.full_name,
    role: user.role,
    recordId: toRecordId('users', idPart(user.id)),
  };
}

// ============================================================
// Login
// ============================================================
router.post('/login', loginLimiter, ah(async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    throw new HttpError(400, 'Email e palavra-passe são obrigatórios.');
  }
  if (!isValidEmail(email)) throw new HttpError(400, 'Formato de email inválido.');

  const user = await queryOne('SELECT * FROM users WHERE email = $email', { email: email.trim().toLowerCase() });
  if (!user) {
    await writeAudit(req, 'LOGIN_FAILED', 'auth', null, { email: email.trim().toLowerCase() });
    throw new HttpError(401, 'Credenciais inválidas.');
  }
  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    await writeAudit(req, 'LOGIN_FAILED', 'auth', idPart(user.id), { email: user.email });
    throw new HttpError(401, 'Credenciais inválidas.');
  }
  if (!user.is_active) {
    throw new HttpError(403, 'Conta desativada. Contacte o administrador.');
  }

  await queryAll('UPDATE type::record("users", $id) SET last_login = $now', {
    id: idPart(user.id),
    now: new Date(),
  });

  const token = signToken(user);
  req.user = auditActorFromUser(user);
  await writeAudit(req, 'LOGIN', 'auth', idPart(user.id), { email: user.email });

  res.json({
    success: true,
    token,
    user: userOut(user),
    permissions: permissionsFor(user.role),
  });
}));

// ============================================================
// Sessão atual / perfil / palavra-passe
// ============================================================
router.get('/me', authenticate, ah(async (req, res) => {
  const user = await queryOne('SELECT * FROM type::record("users", $id)', { id: req.user.id });
  if (!user) throw new HttpError(401, 'Utilizador não encontrado.');
  res.json({ success: true, user: userOut(user), permissions: req.permissions });
}));

router.put('/me', authenticate, ah(async (req, res) => {
  const body = req.body || {};
  const fullName = cleanString(body.full_name, { max: 150, field: 'Nome completo', required: true });
  const [updated] = await queryAll('UPDATE type::record("users", $id) SET full_name = $name, updated_at = $now', {
    id: req.user.id,
    name: fullName,
    now: new Date(),
  });
  if (!updated) throw new HttpError(404, 'Utilizador não encontrado.');
  await writeAudit(req, 'UPDATE_PROFILE', 'users', req.user.id, { fields: ['full_name'] });
  res.json({ success: true, user: userOut(updated), permissions: req.permissions });
}));

router.put('/password', authenticate, ah(async (req, res) => {
  const { current_password: currentPassword, new_password: newPassword } = req.body || {};
  if (typeof currentPassword !== 'string' || currentPassword.length === 0) {
    throw new HttpError(400, 'Indique a palavra-passe atual.');
  }
  validatePassword(newPassword, 'A nova palavra-passe');
  const user = await queryOne('SELECT * FROM type::record("users", $id)', { id: req.user.id });
  if (!user) throw new HttpError(401, 'Utilizador não encontrado.');
  const ok = await bcrypt.compare(currentPassword, user.password_hash);
  if (!ok) {
    await writeAudit(req, 'PASSWORD_CHANGE_FAILED', 'auth', req.user.id, null);
    throw new HttpError(400, 'Palavra-passe atual incorreta.');
  }
  if (await bcrypt.compare(newPassword, user.password_hash)) {
    throw new HttpError(400, 'A nova palavra-passe deve ser diferente da palavra-passe atual.');
  }
  const hash = await bcrypt.hash(newPassword, config.bcryptSaltRounds);
  await queryAll('UPDATE type::record("users", $id) SET password_hash = $hash, updated_at = $now', {
    id: req.user.id,
    hash,
    now: new Date(),
  });
  await bumpTokenVersion(req.user.id);
  await writeAudit(req, 'PASSWORD_CHANGE', 'users', req.user.id, { sessions_revoked: true });
  res.json({ success: true, message: 'Palavra-passe alterada. Inicie sessão novamente com a nova palavra-passe.' });
}));

// ============================================================
// Recuperação de palavra-passe (token de uso único, hash SHA-256)
// ============================================================
router.post('/forgot-password', forgotLimiter, ah(async (req, res) => {
  const emailRaw = req.body && req.body.email;
  if (typeof emailRaw !== 'string' || !isValidEmail(emailRaw)) {
    throw new HttpError(400, 'Formato de email inválido.');
  }
  const email = emailRaw.trim().toLowerCase();
  if (!isMailConfigured() && config.isProduction) {
    throw new HttpError(503, 'A recuperação de palavra-passe não está configurada neste servidor (SMTP). Contacte o administrador.');
  }

  const generic = {
    success: true,
    message: 'Se o email estiver associado a uma conta ativa, receberá instruções para redefinir a palavra-passe.',
  };
  const user = await queryOne('SELECT * FROM users WHERE email = $email', { email });
  if (!user || !user.is_active) {
    await writeAudit(req, 'PASSWORD_RESET_REQUESTED', 'auth', user ? idPart(user.id) : null, { email, delivered: false });
    return res.json(generic);
  }

  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + config.resetTokenTtlMinutes * 60 * 1000);
  // Apenas um pedido ativo por utilizador.
  await queryAll('DELETE password_reset_tokens WHERE user = $user', { user: toRecordId('users', idPart(user.id)) });
  await queryAll('CREATE password_reset_tokens CONTENT $data', {
    data: {
      user: toRecordId('users', idPart(user.id)),
      token_hash: hashResetToken(token),
      expires_at: expiresAt,
      requested_ip: String(req.ip || '').slice(0, 80),
      created_at: now,
    },
  });

  let delivery = 'email';
  try {
    if (isMailConfigured()) {
      await sendPasswordResetEmail(user.email, token, user.full_name);
    } else {
      delivery = 'dev';
      console.warn(`[SIRABI] SMTP não configurado: email de recuperação para ${email} não enviado (token emitido apenas em ambiente ${config.env}).`);
    }
  } catch (err) {
    console.error('Aviso: falha ao enviar email de recuperação:', err && err.message);
    await writeAudit(req, 'PASSWORD_RESET_REQUESTED', 'auth', idPart(user.id), { email, delivered: false, reason: 'mail_error' });
    if (config.isProduction) {
      await queryAll('DELETE password_reset_tokens WHERE user = $user', { user: toRecordId('users', idPart(user.id)) });
      throw new HttpError(502, 'Não foi possível enviar o email de recuperação. Tente novamente mais tarde.');
    }
    delivery = 'dev';
  }

  await writeAudit(req, 'PASSWORD_RESET_REQUESTED', 'auth', idPart(user.id), { email, delivery });
  if (delivery === 'dev') {
    return res.json({
      ...generic,
      dev_reset_token: token,
      dev_note: 'SMTP não configurado: código devolvido apenas em ambiente de desenvolvimento/teste.',
    });
  }
  return res.json(generic);
}));

router.post('/reset-password', resetLimiter, ah(async (req, res) => {
  const { token, password } = req.body || {};
  const invalidMessage = 'Código de recuperação inválido ou expirado. Peça um novo código.';
  if (typeof token !== 'string' || !/^[a-f0-9]{32,128}$/i.test(token)) throw new HttpError(400, invalidMessage);
  validatePassword(password);

  const row = await queryOne('SELECT * FROM password_reset_tokens WHERE token_hash = $hash LIMIT 1', {
    hash: hashResetToken(token),
  });
  const expires = row ? new Date(row.expires_at) : null;
  if (!row || row.used_at || !expires || Number.isNaN(expires.getTime()) || expires.getTime() <= Date.now()) {
    throw new HttpError(400, invalidMessage);
  }
  const userId = idPart(row.user);
  const user = await queryOne('SELECT * FROM type::record("users", $id)', { id: userId });
  if (!user || !user.is_active) throw new HttpError(400, invalidMessage);

  const passwordHash = await bcrypt.hash(password, config.bcryptSaltRounds);
  await queryAll('UPDATE type::record("users", $id) SET password_hash = $hash, updated_at = $now', {
    id: userId,
    hash: passwordHash,
    now: new Date(),
  });
  await bumpTokenVersion(userId);
  // Token de uso único e invalidação de quaisquer outros pedidos pendentes.
  await queryAll('DELETE password_reset_tokens WHERE user = $user', { user: toRecordId('users', userId) });
  req.user = auditActorFromUser(user);
  await writeAudit(req, 'PASSWORD_RESET', 'users', userId, { email: user.email, via: 'reset_token', sessions_revoked: true });
  res.json({ success: true, message: 'Palavra-passe redefinida. Inicie sessão com a nova palavra-passe.' });
}));

// ============================================================
// Logout (revoga todos os tokens do utilizador)
// ============================================================
router.post('/logout', authenticate, ah(async (req, res) => {
  await bumpTokenVersion(req.user.id);
  await writeAudit(req, 'LOGOUT', 'auth', req.user.id, { sessions_revoked: true });
  res.json({ success: true, message: 'Sessão terminada.' });
}));

module.exports = router;
