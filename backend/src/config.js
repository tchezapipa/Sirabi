require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });

const path = require('path');

function intEnv(name, fallback, { min = 0 } = {}) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n >= min ? Math.floor(n) : fallback;
}

function boolEnv(name, fallback = false) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  return /^(1|true|yes|on|sim)$/i.test(String(raw).trim());
}

const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 3001),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3008',
  trustProxy: process.env.TRUST_PROXY || '',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3008',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-change-me-sirabi',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  bcryptSaltRounds: intEnv('BCRYPT_SALT_ROUNDS', 12, { min: 4 }),
  resetTokenTtlMinutes: intEnv('RESET_TOKEN_TTL_MINUTES', 30, { min: 5 }),
  surreal: {
    url: process.env.SURREAL_URL || 'http://127.0.0.1:8000',
    namespace: process.env.SURREAL_NS || 'sirabi',
    database: process.env.SURREAL_DB || 'sirabi',
    user: process.env.SURREAL_USER || 'root',
    pass: process.env.SURREAL_PASS || 'root',
  },
  admin: {
    email: process.env.ADMIN_EMAIL || 'admin@sirabi.ao',
    password: process.env.ADMIN_PASSWORD || '',
    fullName: process.env.ADMIN_FULL_NAME || 'Administrador SIRABI',
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: intEnv('SMTP_PORT', 587, { min: 1 }),
    secure: boolEnv('SMTP_SECURE', false),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'SIRABI <no-reply@sirabi.ao>',
  },
  backup: {
    enabled: boolEnv('BACKUP_ENABLED', false),
    onStart: boolEnv('BACKUP_ON_START', false),
    dir: path.resolve(process.env.BACKUP_DIR || path.join(__dirname, '..', 'backups')),
    intervalHours: intEnv('BACKUP_INTERVAL_HOURS', 24, { min: 1 }),
    retentionDays: intEnv('BACKUP_RETENTION_DAYS', 14, { min: 1 }),
    surrealBin: process.env.SURREAL_BIN || 'surreal',
  },
  uploadsDir: path.resolve(process.env.UPLOADS_DIR || path.join(__dirname, '..', 'uploads')),
  maxUploadBytes: intEnv('MAX_UPLOAD_MB', 5, { min: 1 }) * 1024 * 1024,
  publicPortal: {
    integrationKey: process.env.PUBLIC_INTEGRATION_KEY || 'dev-public-integration-key-change-me',
    trackingSecret: process.env.PUBLIC_TRACKING_SECRET || 'dev-public-tracking-secret-change-me',
    trackingTtlMinutes: intEnv('PUBLIC_TRACKING_TTL_MINUTES', 20, { min: 1 }),
  },
};

config.smtpConfigured = Boolean(config.smtp.host);
config.isProduction = config.env === 'production';

module.exports = config;
