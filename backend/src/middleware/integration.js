const crypto = require('crypto');
const config = require('../config');
const { HttpError } = require('../utils/helpers');

function sha256(value) {
  return crypto.createHash('sha256').update(String(value || ''), 'utf8').digest();
}

/**
 * Autenticação servidor-servidor da camada de integração pública.
 * A chave NUNCA deve chegar ao navegador; é enviada apenas pelo gateway
 * no cabeçalho X-Integration-Key.
 */
function requireIntegrationKey(req, _res, next) {
  try {
    const provided = String(req.headers['x-integration-key'] || '');
    const expected = String(config.publicPortal.integrationKey || '');
    if (!provided || !expected) {
      throw new HttpError(401, 'Autenticação de integração necessária.');
    }
    const a = sha256(provided);
    const b = sha256(expected);
    if (!crypto.timingSafeEqual(a, b)) {
      throw new HttpError(401, 'Chave de integração inválida.');
    }
    // Identidade de serviço para efeitos de auditoria (não é um utilizador da BD).
    req.user = {
      id: null,
      email: 'portal-publico',
      full_name: 'Gateway Público SIRABI',
      role: 'integration',
      recordId: undefined,
    };
    req.permissions = [];
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { requireIntegrationKey };
