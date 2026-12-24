#!/usr/bin/env node
/**
 * SIRABI - Semente inicial (idempotente)
 * - garante migrações aplicadas
 * - cria utilizador superadministrador a partir de ADMIN_EMAIL / ADMIN_PASSWORD
 * Uso: npm run seed
 */
const bcrypt = require('bcryptjs');
const config = require('./config');
const { connect, queryOne, queryAll, close } = require('./db');
const { runMigrations } = require('./migrate');
const { isValidEmail } = require('./utils/helpers');

async function seed() {
  await connect();
  await runMigrations({ silent: true });

  const email = String(config.admin.email || '').trim().toLowerCase();
  if (!isValidEmail(email)) throw new Error('ADMIN_EMAIL inválido.');
  const existing = await queryOne('SELECT id, email FROM users WHERE email = $email', { email });
  if (existing) {
    console.log(`ℹ️  Administrador já existe: ${email} (nada a fazer)`);
    return;
  }
  const password = config.admin.password;
  if (!password || password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new Error('Defina ADMIN_PASSWORD no backend/.env (mínimo 10 caracteres, com letras e números) antes de executar o seed.');
  }
  const now = new Date();
  const passwordHash = await bcrypt.hash(password, config.bcryptSaltRounds);
  const [created] = await queryAll('CREATE users CONTENT $data', {
    data: {
      email,
      password_hash: passwordHash,
      full_name: config.admin.fullName,
      role: 'superadmin',
      is_active: true,
      token_version: 0,
      created_at: now,
      updated_at: now,
    },
  });
  console.log(`✅ Superadministrador criado: ${email} (${created?.id ? 'users:' + String(created.id).split(':')[1] : 'ok'})`);
}

if (require.main === module) {
  seed()
    .then(async () => { await close(); process.exit(0); })
    .catch(async (err) => {
      console.error('❌ Erro no seed:', err && (err.message || err));
      await close();
      process.exit(1);
    });
}

module.exports = { seed };
