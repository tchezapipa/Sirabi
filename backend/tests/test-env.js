/**
 * Ambiente dos testes Jest.
 * - NODE_ENV=test desativa o rate limit global da API (ver src/server.js).
 * - Usa sempre um namespace/base de dados de teste isolado (nunca a base real).
 * - Credenciais/JWT próprios de teste para não depender do backend/.env.
 *
 * Pode personalizar com SIRABI_TEST_NS / SIRABI_TEST_DB ou, em backend/.env,
 * SURREAL_TEST_NS / SURREAL_TEST_DB. Por omissão: sirabi_test / sirabi_test.
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const ns = process.env.SIRABI_TEST_NS || process.env.SURREAL_TEST_NS || 'sirabi_test';
const db = process.env.SIRABI_TEST_DB || process.env.SURREAL_TEST_DB || 'sirabi_test';

process.env.NODE_ENV = 'test';
process.env.SURREAL_URL = process.env.SURREAL_URL || 'http://127.0.0.1:8000';
process.env.SURREAL_USER = process.env.SURREAL_USER || 'root';
process.env.SURREAL_PASS = process.env.SURREAL_PASS || 'root';
process.env.SURREAL_NS = ns;
process.env.SURREAL_DB = db;
process.env.CORS_ORIGIN = 'http://localhost:3008';
process.env.ADMIN_EMAIL = 'admin.test@sirabi.ao';
process.env.ADMIN_FULL_NAME = 'Administrador de Teste';
process.env.ADMIN_PASSWORD = process.env.SIRABI_TEST_ADMIN_PASSWORD || 'SirabiTestAdmin2026!';
process.env.JWT_SECRET = 'jest-test-only-secret-sirabi-nao-usar-em-producao';
process.env.JWT_EXPIRES_IN = '1h';
process.env.BCRYPT_SALT_ROUNDS = '4'; // apenas para acelerar os testes
process.env.FRONTEND_URL = 'http://localhost:3008';
process.env.SMTP_HOST = '';
process.env.BACKUP_ENABLED = 'false';
process.env.BACKUP_DIR = path.join(require('os').tmpdir(), 'sirabi-jest-backups');
process.env.UPLOADS_DIR = path.join(require('os').tmpdir(), 'sirabi-jest-uploads');
