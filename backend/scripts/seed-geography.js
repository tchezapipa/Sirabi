#!/usr/bin/env node
/**
 * SIRABI - Semente da nova divisão político-administrativa de Angola
 * (21 províncias, reforma de 2024/2025 - fonte: "Novo mapa de ANGOLA").
 *
 * Idempotente: usa IDs determinísticos (ex.: provinces:luanda), pelo que
 * pode ser executado várias vezes sem duplicar registos.
 *
 * Uso: node scripts/seed-geography.js
 */
const { connect, query, close } = require('../src/db');

const PROVINCES = [
  { id: 'cabinda', name: 'Cabinda', code: 'CA' },
  { id: 'zaire', name: 'Zaire', code: 'ZE' },
  { id: 'uige', name: 'Uíge', code: 'UE' },
  { id: 'bengo', name: 'Bengo', code: 'BO' },
  { id: 'luanda', name: 'Luanda', code: 'LA' },
  { id: 'icolo_e_bengo', name: 'Icolo e Bengo', code: 'IB' },
  { id: 'cuanza_norte', name: 'Cuanza Norte', code: 'CN' },
  { id: 'cuanza_sul', name: 'Cuanza Sul', code: 'KS' },
  { id: 'malanje', name: 'Malanje', code: 'ME' },
  { id: 'lunda_norte', name: 'Lunda Norte', code: 'LN' },
  { id: 'lunda_sul', name: 'Lunda Sul', code: 'LS' },
  { id: 'moxico', name: 'Moxico', code: 'MO' },
  { id: 'moxico_leste', name: 'Moxico Leste', code: 'ML' },
  { id: 'bie', name: 'Bié', code: 'BE' },
  { id: 'huambo', name: 'Huambo', code: 'HO' },
  { id: 'benguela', name: 'Benguela', code: 'BA' },
  { id: 'namibe', name: 'Namibe', code: 'NE' },
  { id: 'huila', name: 'Huíla', code: 'HA' },
  { id: 'cunene', name: 'Cunene', code: 'CE' },
  { id: 'cubango', name: 'Cubango', code: 'CO' },
  { id: 'cuando', name: 'Cuando', code: 'CU' },
];

async function seedGeography() {
  await connect();
  const now = new Date();
  for (const p of PROVINCES) {
    await query(
      `UPSERT type::record('provinces', $id) CONTENT $data`,
      {
        id: p.id,
        data: {
          name: p.name,
          code: p.code,
          is_active: true,
          created_at: now,
          updated_at: now,
        },
      },
    );
  }
  // Remove o registo legado da migração 003 (divisão antiga "Cuando Cubango"),
  // substituído pelas províncias separadas de Cubango e Cuando.
  await query(`DELETE type::record('provinces', 'cuando_cubango')`);

  // Divisão base de Luanda (município de Luanda e comuna da Ingombota) para
  // permitir testar o registo de cidadãos numa instalação nova.
  await query(
    `UPSERT type::record('municipalities', 'luanda') CONTENT {
      name: 'Luanda',
      province: type::record('provinces', 'luanda'),
      is_active: true,
      created_at: time::now(),
      updated_at: time::now()
    }`,
  );
  await query(
    `UPSERT type::record('communes', 'ingombota') CONTENT {
      name: 'Ingombota',
      municipality: type::record('municipalities', 'luanda'),
      is_active: true,
      created_at: time::now(),
      updated_at: time::now()
    }`,
  );

  const [rows] = await query('SELECT count() AS total FROM provinces GROUP ALL');
  const total = rows && rows[0] ? rows[0].total : 0;
  console.log(`SIRABI: ${PROVINCES.length} províncias semeadas (total na BD: ${total}).`);
}

if (require.main === module) {
  seedGeography()
    .then(async () => { await close(); process.exit(0); })
    .catch(async (err) => {
      console.error('Erro ao semear geografia:', err && (err.message || err));
      try { await close(); } catch { /* ignore */ }
      process.exit(1);
    });
}

module.exports = { PROVINCES, seedGeography };
