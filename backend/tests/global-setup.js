/**
 * Jest globalSetup: recria o namespace/base de dados de teste no SurrealDB.
 * Requer o SurrealDB local a correr (por omissão em http://127.0.0.1:8000).
 */
require('./test-env');
const { Surreal } = require('surrealdb');

const IDENT_RE = /^[A-Za-z0-9_]+$/;

module.exports = async () => {
  const ns = process.env.SURREAL_NS;
  const dbName = process.env.SURREAL_DB;
  if (!IDENT_RE.test(ns) || !IDENT_RE.test(dbName)) {
    throw new Error('SIRABI_TEST_NS/SIRABI_TEST_DB inválidos (use apenas letras, números e _).');
  }

  const db = new Surreal();
  try {
    await db.connect(process.env.SURREAL_URL);
    await db.signin({ username: process.env.SURREAL_USER, password: process.env.SURREAL_PASS });
    await db.query(`REMOVE NAMESPACE IF EXISTS ${ns}`);
    await db.query(`DEFINE NAMESPACE ${ns}`);
    await db.query(`USE NS ${ns}; DEFINE DATABASE ${dbName}`);
  } catch (err) {
    throw new Error(
      `Não foi possível preparar o SurrealDB de testes em ${process.env.SURREAL_URL}: ${err && err.message ? err.message : err}. `
      + 'Confirme que o SurrealDB está a correr (ver README).',
    );
  } finally {
    try { await db.close(); } catch { /* ignorar */ }
  }
};
