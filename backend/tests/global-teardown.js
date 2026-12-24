/**
 * Jest globalTeardown: remove o namespace de testes para não deixar dados.
 */
require('./test-env');
const { Surreal } = require('surrealdb');

module.exports = async () => {
  const ns = process.env.SURREAL_NS;
  if (!/^[A-Za-z0-9_]+$/.test(ns)) return;
  const db = new Surreal();
  try {
    await db.connect(process.env.SURREAL_URL);
    await db.signin({ username: process.env.SURREAL_USER, password: process.env.SURREAL_PASS });
    await db.query(`REMOVE NAMESPACE IF EXISTS ${ns}`);
  } catch (err) {
    console.warn('Aviso: não foi possível remover o namespace de testes:', err && err.message ? err.message : err);
  } finally {
    try { await db.close(); } catch { /* ignorar */ }
  }
};
