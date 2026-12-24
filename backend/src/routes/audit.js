const express = require('express');
const { queryAll } = require('../db');
const { ah, parseDateOnly, toRecordId } = require('../utils/helpers');
const { authenticate, requirePermission } = require('../middleware/auth');
const { serializeAudit } = require('../utils/serializers');

const router = express.Router();
router.use(authenticate);

function parsePositiveInt(value, fallback, max = 100) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) return fallback;
  return Math.min(n, max);
}

router.get('/', requirePermission('audit:read'), ah(async (req, res) => {
  const page = parsePositiveInt(req.query.page, 1, 100000);
  const limit = parsePositiveInt(req.query.limit, 25, 100);
  const offset = (page - 1) * limit;
  const cond = [];
  const params = { limit, offset };
  if (req.query.action) {
    cond.push('action = $action');
    params.action = String(req.query.action).toUpperCase().slice(0, 60);
  }
  if (req.query.resource) {
    cond.push('resource = $resource');
    params.resource = String(req.query.resource).slice(0, 60);
  }
  if (req.query.user_id) {
    cond.push('user = $user');
    params.user = toRecordId('users', req.query.user_id);
  }
  if (req.query.date_from) {
    cond.push('timestamp >= $date_from');
    params.date_from = parseDateOnly(String(req.query.date_from), 'Data inicial');
  }
  if (req.query.date_to) {
    cond.push('timestamp < $date_to');
    const end = parseDateOnly(String(req.query.date_to), 'Data final');
    end.setUTCDate(end.getUTCDate() + 1);
    params.date_to = end;
  }
  const where = cond.length > 0 ? `WHERE ${cond.join(' AND ')}` : '';
  const rows = await queryAll(`SELECT * FROM audit_logs ${where} ORDER BY timestamp DESC LIMIT $limit START $offset`, params);
  const countRows = await queryAll(`SELECT count() AS total FROM audit_logs ${where} GROUP ALL`, params);
  const total = countRows[0]?.total ?? 0;
  res.json({
    success: true,
    logs: rows.map(serializeAudit),
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  });
}));

module.exports = router;
