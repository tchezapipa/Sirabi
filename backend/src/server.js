#!/usr/bin/env node
/**
 * SIRABI - API REST (Node.js + Express + SurrealDB)
 * Arranque: node src/server.js  (ou npm start)
 */
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

const config = require('./config');
const { connect, close, isConnected, queryOne } = require('./db');
const { runMigrations } = require('./migrate');
const { loadPermissions, authenticate, requirePermission, writeAudit } = require('./middleware/auth');
const { HttpError } = require('./utils/helpers');
const { runBackup, startBackupScheduler, stopBackupScheduler, getBackupStatus } = require('./backup');
const pkg = require('../package.json');

const app = express();
app.disable('x-powered-by');

// ------------------------------------------------------------
// Proxy reverso (nginx, etc.): TRUST_PROXY = nº de saltos (ex.: 1) ou
// lista de IPs/sub-redes. Vazio = não confiar em cabeçalhos X-Forwarded-*.
// ------------------------------------------------------------
if (config.trustProxy) {
  const raw = String(config.trustProxy).trim();
  const numeric = /^\d+$/.test(raw) ? Number(raw) : raw;
  app.set('trust proxy', numeric);
}

// ------------------------------------------------------------
// Segurança base
// ------------------------------------------------------------
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

const corsOrigins = String(config.corsOrigin).split(',').map((o) => o.trim()).filter(Boolean);
app.use(cors({
  origin: corsOrigins.length === 1 && corsOrigins[0] === '*' ? true : corsOrigins,
  credentials: true,
}));

if (config.env !== 'test') {
  app.use('/api', rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 1200,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, error: 'Limite de pedidos excedido. Tente novamente mais tarde.' },
  }));
}

app.use(express.json({ limit: '100kb' }));

app.use((req, _res, next) => {
  req.startedAt = Date.now();
  next();
});

// ------------------------------------------------------------
// Health checks
// ------------------------------------------------------------
function healthPayload() {
  return {
    status: isConnected() ? 'ok' : 'degraded',
    service: 'sirabi-api',
    version: pkg.version,
    database: isConnected() ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  };
}
app.get('/health', (_req, res) => {
  const payload = healthPayload();
  res.status(payload.database === 'connected' ? 200 : 503).json(payload);
});
app.get('/api/health', (_req, res) => {
  const payload = healthPayload();
  res.status(payload.database === 'connected' ? 200 : 503).json(payload);
});
app.get('/', (_req, res) => {
  res.json({ service: 'sirabi-api', version: pkg.version, docs: '/api/health' });
});

// ------------------------------------------------------------
// Rotas da API
// ------------------------------------------------------------
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/citizens', require('./routes/citizens'));
app.use('/api/processes', require('./routes/processes'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/geography', require('./routes/geography'));
app.use('/api/audit', require('./routes/audit'));
app.use('/api/reports', require('./routes/reports'));

// Portal Publico SIRABI:
//  - /api/integration/public/*  -> servidor-servidor (X-Integration-Key), consumido pelo gateway
//  - /api/pre-registrations     -> plataforma privada (JWT + permissoes RBAC)
// O portal publico nunca acede diretamente ao SurrealDB nem a estas rotas privadas.
if (config.env !== 'test') {
  app.use('/api/integration', rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 900,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, error: 'Limite de pedidos de integracao excedido.' },
  }));
}
app.use('/api/integration/public', require('./routes/publicIntegration'));
app.use('/api/pre-registrations', require('./routes/preRegistrations'));

// Rotas de sistema (apenas superadmin / user:manage)
app.get('/api/system/info', authenticate, requirePermission('user:manage'), async (_req, res, next) => {
  try {
    const counts = {
      citizens: (await queryOne('SELECT count() AS total FROM citizens GROUP ALL'))?.total ?? 0,
      processes: (await queryOne('SELECT count() AS total FROM document_processes GROUP ALL'))?.total ?? 0,
      users: (await queryOne('SELECT count() AS total FROM users GROUP ALL'))?.total ?? 0,
    };
    res.json({ success: true, namespace: config.surreal.namespace, database: config.surreal.database, counts });
  } catch (err) {
    next(err);
  }
});

app.get('/api/system/backup', authenticate, requirePermission('user:manage'), (_req, res) => {
  res.json({ success: true, backup: getBackupStatus() });
});

app.post('/api/system/backup', authenticate, requirePermission('user:manage'), async (req, res, next) => {
  try {
    const result = await runBackup();
    await writeAudit(req, 'BACKUP', 'system', null, { file: result.file, size_bytes: result.size_bytes, pruned: result.pruned });
    res.status(201).json({ success: true, backup: result });
  } catch (err) {
    next(err);
  }
});

// 404 para API
app.use('/api', (req, res) => {
  res.status(404).json({ success: false, error: `Rota não encontrada: ${req.method} ${req.originalUrl}` });
});

// ------------------------------------------------------------
// Tratamento centralizado de erros
// ------------------------------------------------------------
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  if (res.headersSent) return;

  if (err instanceof HttpError) {
    return res.status(err.status).json({ success: false, error: err.message, ...(err.details ? { details: err.details } : {}) });
  }
  if (err && err.name === 'MulterError') {
    const msg = err.code === 'LIMIT_FILE_SIZE'
      ? `Ficheiro demasiado grande (máximo ${Math.round(config.maxUploadBytes / (1024 * 1024))} MB).`
      : 'Falha no carregamento do ficheiro.';
    return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ success: false, error: msg });
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, error: 'Corpo JSON inválido.' });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ success: false, error: 'Pedido demasiado grande.' });
  }
  const msg = String(err && err.message ? err.message : err);
  if (/already exists|already contains|index.*unique/i.test(msg)) {
    return res.status(409).json({ success: false, error: 'Já existe um registo com estes dados únicos.' });
  }
  console.error('❌ Erro não tratado:', msg, err.stack);
  if (req.path && req.path.startsWith('/api/auth') && req.user) {
    writeAudit(req, 'ERROR', 'api', null, { path: req.path, message: msg.slice(0, 200) }).catch(() => {});
  }
  return res.status(500).json({ success: false, error: 'Erro interno do servidor.' });
});

// ------------------------------------------------------------
// Validação de configuração de produção (falha cedo e com mensagem clara)
// ------------------------------------------------------------
function assertProductionConfig() {
  if (config.env !== 'production') return;
  const problems = [];
  if (!process.env.JWT_SECRET || String(config.jwtSecret).startsWith('dev-only') || String(config.jwtSecret).length < 32) {
    problems.push('JWT_SECRET deve ser definido com pelo menos 32 caracteres (e não o valor de desenvolvimento).');
  }
  if (corsOrigins.length === 0 || corsOrigins.includes('*')) {
    problems.push('CORS_ORIGIN deve listar os domínios explícitos do frontend (não é permitido «*»).');
  }
  if (!process.env.SURREAL_USER || String(config.surreal.user) === 'root' || String(config.surreal.pass) === 'root') {
    problems.push('SURREAL_USER/SURREAL_PASS não podem usar as credenciais «root/root» em produção.');
  }
  if (!config.jwtSecret || config.jwtSecret.length < 32) {
    if (!problems.some((p) => p.startsWith('JWT_SECRET'))) problems.push('JWT_SECRET demasiado curto.');
  }
  if (!process.env.PUBLIC_INTEGRATION_KEY || String(config.publicPortal.integrationKey).startsWith('dev-public') || String(config.publicPortal.integrationKey).length < 32) {
    problems.push('PUBLIC_INTEGRATION_KEY deve ser definido com pelo menos 32 caracteres (e não o valor de desenvolvimento).');
  }
  if (!process.env.PUBLIC_TRACKING_SECRET || String(config.publicPortal.trackingSecret).startsWith('dev-public') || String(config.publicPortal.trackingSecret).length < 32) {
    problems.push('PUBLIC_TRACKING_SECRET deve ser definido com pelo menos 32 caracteres (e não o valor de desenvolvimento).');
  }
  if (problems.length > 0) {
    throw new Error(`Configuração de produção inválida:\n - ${problems.join('\n - ')}`);
  }
}

// ------------------------------------------------------------
// Arranque
// ------------------------------------------------------------
async function start(port = config.port) {
  assertProductionConfig();
  await connect();
  await runMigrations({ silent: true });
  await loadPermissions();
  startBackupScheduler();
  return new Promise((resolve, reject) => {
    const server = app.listen(port, () => resolve(server));
    server.on('error', reject);
  });
}

async function stop(server) {
  stopBackupScheduler();
  await new Promise((resolve) => (server ? server.close(() => resolve()) : resolve()));
  await close();
}

if (require.main === module) {
  start()
    .then((server) => {
      const addr = server.address();
      const p = addr && typeof addr === 'object' ? addr.port : config.port;
      console.log(`🚀 SIRABI API em http://localhost:${p} (${config.env})`);
      console.log(`❤️  Health check: http://localhost:${p}/health`);
      if (String(config.jwtSecret).startsWith('dev-only')) {
        console.warn('⚠️  JWT_SECRET padrão em uso — configure um segredo forte no backend/.env');
      }
    })
    .catch((err) => {
      console.error('❌ Falha ao iniciar o servidor:', err && (err.message || err));
      process.exit(1);
    });

  process.on('SIGINT', async () => { await stop(); process.exit(0); });
  process.on('SIGTERM', async () => { await stop(); process.exit(0); });
}

module.exports = { app, start, stop, assertProductionConfig };
