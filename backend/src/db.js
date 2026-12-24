const { Surreal, RecordId } = require('surrealdb');
const config = require('./config');

const db = new Surreal();
let connected = false;
let connecting = null;

async function connect() {
  if (connected) return db;
  if (connecting) return connecting;
  connecting = (async () => {
    await db.connect(config.surreal.url);
    await db.signin({ username: config.surreal.user, password: config.surreal.pass });
    await db.use({ namespace: config.surreal.namespace, database: config.surreal.database });
    connected = true;
    return db;
  })();
  try {
    return await connecting;
  } finally {
    connecting = null;
  }
}

async function query(sql, params = {}) {
  if (!connected) await connect();
  return db.query(sql, params);
}

async function queryAll(sql, params = {}) {
  const result = await query(sql, params);
  const rows = Array.isArray(result) ? result[0] : result;
  return Array.isArray(rows) ? rows : [];
}

async function queryOne(sql, params = {}) {
  const rows = await queryAll(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

async function close() {
  try {
    await db.close();
  } catch {
    // ignore close errors
  }
  connected = false;
}

function isConnected() {
  return connected;
}

module.exports = { db, connect, query, queryAll, queryOne, close, isConnected, RecordId };
