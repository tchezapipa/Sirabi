#!/usr/bin/env node
/**
 * SIRABI - Aplicador de migrações SurrealQL (versionado)
 * Uso: npm run migrate
 * Regista as migrações aplicadas em system_settings (setting_key = 'applied_migrations').
 */
const fs = require('fs');
const path = require('path');
const { connect, queryAll, queryOne, close } = require('./db');
const config = require('./config');

const MIGRATIONS_DIR = path.resolve(__dirname, '..', '..', 'migrations');

async function getApplied() {
  try {
    const row = await queryOne("SELECT setting_value FROM system_settings WHERE setting_key = 'applied_migrations'");
    if (!row || !row.setting_value) return [];
    const parsed = JSON.parse(row.setting_value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    // Tabela ainda não existe: nenhuma migração aplicada.
    return [];
  }
}

async function saveApplied(applied) {
  const now = new Date();
  await queryAll(
    `UPSERT type::record('system_settings', 'applied_migrations') CONTENT $data`,
    {
      data: {
        setting_key: 'applied_migrations',
        setting_value: JSON.stringify(applied),
        description: 'Migrações aplicadas (ficheiro, data)',
        updated_at: now,
      },
    },
  );
}

async function runMigrations({ silent = false } = {}) {
  const log = (...args) => { if (!silent) console.log(...args); };
  await connect();
  const applied = await getApplied();
  const appliedNames = new Set(applied.map((m) => m.file));

  const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    if (appliedNames.has(file)) {
      log(`  = ${file} (já aplicada)`);
      continue;
    }
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    log(`  > A aplicar: ${file}`);
    await queryAll(sql);
    applied.push({ file, applied_at: new Date().toISOString() });
    await saveApplied(applied);
    appliedNames.add(file);
    log(`  ✓ ${file}`);
  }
  log(`✅ Migrações em dia (${applied.length} aplicadas) — ${config.surreal.namespace}/${config.surreal.database}`);
  return applied;
}

if (require.main === module) {
  runMigrations()
    .then(async () => { await close(); process.exit(0); })
    .catch(async (err) => {
      console.error('❌ Erro nas migrações:', err && (err.message || err));
      await close();
      process.exit(1);
    });
}

module.exports = { runMigrations };
