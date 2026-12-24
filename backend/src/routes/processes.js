const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const config = require('../config');
const { queryAll, queryOne } = require('../db');
const {
  ah, HttpError, PROCESS_STATUSES, TERMINAL_PROCESS_STATUSES, PROCESS_TRANSITIONS,
  toRecordId, idPart, parseDateOnly, cleanString, ensureEnum,
} = require('../utils/helpers');
const { authenticate, requirePermission, writeAudit } = require('../middleware/auth');
const { serializeProcess, serializeActivity, serializeAttachment } = require('../utils/serializers');
const { PROCESS_SELECT, ACTIVITY_SELECT, ATTACHMENT_SELECT } = require('../utils/queries');

const router = express.Router();
router.use(authenticate);

const ACTIVITY_TYPES = ['contact_attempt', 'visit', 'document_guidance', 'bi_delivery', 'note', 'other'];

const ALLOWED_MIME = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME[file.mimetype]) {
      cb(new HttpError(400, 'Tipo de ficheiro não permitido. Envie PDF, JPG ou PNG.'));
      return;
    }
    cb(null, true);
  },
});

function parseDateValue(value, label, fallback = null) {
  if (value === undefined || value === null || value === '') return fallback;
  const str = String(value);
  return parseDateOnly(str.length > 10 ? str.slice(0, 10) : str, label);
}

function parsePositiveInt(value, fallback, max = 100) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) return fallback;
  return Math.min(n, max);
}

async function getProcessFull(id) {
  const rows = await queryAll(`${PROCESS_SELECT} WHERE id = type::record('document_processes', $id) LIMIT 1`, { id });
  return rows[0] || null;
}

async function assertAgent(agentId) {
  const rid = toRecordId('registration_agents', agentId);
  const agent = await queryOne('SELECT id FROM type::record("registration_agents", $id)', { id: idPart(rid) });
  if (!agent) throw new HttpError(400, 'Agente de registo indicado não existe.');
  return rid;
}

async function syncCitizenBi(citizenId) {
  await queryAll("UPDATE type::record('citizens', $id) SET documentary_situation = 'bi_obtido', updated_at = $now", {
    id: String(citizenId),
    now: new Date(),
  });
}

async function listAttachments(processId) {
  const rows = await queryAll(
    `${ATTACHMENT_SELECT} WHERE process = type::record('document_processes', $id) ORDER BY uploaded_at DESC`,
    { id: processId },
  );
  return rows.map(serializeAttachment);
}

async function findAttachment(processId, attachmentId) {
  const rows = await queryAll(
    `${ATTACHMENT_SELECT} WHERE id = type::record('process_attachments', $aid) AND process = type::record('document_processes', $id) LIMIT 1`,
    { aid: attachmentId, id: processId },
  );
  return rows[0] || null;
}

// ============================================================
// Listar processos
// ============================================================
router.get('/', requirePermission('process:read'), ah(async (req, res) => {
  const page = parsePositiveInt(req.query.page, 1, 100000);
  const limit = parsePositiveInt(req.query.limit, 25, 100);
  const offset = (page - 1) * limit;
  const cond = [];
  const params = { limit, offset };
  if (req.query.status) {
    cond.push('status = $status');
    params.status = ensureEnum(String(req.query.status), PROCESS_STATUSES, 'Estado do processo');
  }
  if (req.query.citizen_id) {
    cond.push('citizen = $citizen');
    params.citizen = toRecordId('citizens', req.query.citizen_id);
  }
  const where = cond.length > 0 ? `WHERE ${cond.join(' AND ')}` : '';
  const rows = await queryAll(`${PROCESS_SELECT} ${where} ORDER BY start_date DESC LIMIT $limit START $offset`, params);
  const countRows = await queryAll(`SELECT count() AS total FROM document_processes ${where} GROUP ALL`, params);
  const total = countRows[0]?.total ?? 0;
  res.json({
    success: true,
    processes: rows.map(serializeProcess),
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  });
}));

// ============================================================
// Criar processo
// ============================================================
router.post('/', requirePermission('process:create'), ah(async (req, res) => {
  const b = req.body || {};
  if (!b.citizen_id) throw new HttpError(400, 'Cidadão é obrigatório.');
  const citizenRid = toRecordId('citizens', b.citizen_id);
  const citizen = await queryOne('SELECT id, full_name FROM type::record("citizens", $id)', { id: idPart(citizenRid) });
  if (!citizen) throw new HttpError(404, 'Cidadão não encontrado.');

  const status = b.status === undefined || b.status === ''
    ? 'sem_processo'
    : ensureEnum(cleanString(b.status, { field: 'Estado', required: true }), PROCESS_STATUSES, 'Estado do processo');
  const currentStep = b.current_step
    ? cleanString(b.current_step, { max: 120, field: 'Etapa atual', required: true })
    : status;
  const startDate = parseDateValue(b.start_date, 'Data de início', new Date());
  const now = new Date();

  if (!TERMINAL_PROCESS_STATUSES.includes(status)) {
    const active = await queryOne(
      'SELECT id, status FROM document_processes WHERE citizen = $citizen AND status NOT IN $terminal LIMIT 1',
      { citizen: citizenRid, terminal: TERMINAL_PROCESS_STATUSES },
    );
    if (active) {
      throw new HttpError(409, 'Este cidadão já possui um processo ativo. Conclua ou encerre o processo existente antes de criar outro.', { active_process_id: idPart(active.id) });
    }
  }

  const data = {
    citizen: citizenRid,
    status,
    current_step: currentStep,
    start_date: startDate,
    created_by: toRecordId('users', req.user.id),
    updated_by: req.user.recordId,
    status_history: [{
      from: null,
      to: status,
      at: now,
      by_user_id: req.user.id,
      by_user_email: req.user.email,
    }],
    created_at: now,
    updated_at: now,
  };
  if (b.diligences_text !== undefined) data.diligences_text = cleanString(String(b.diligences_text), { max: 2000, field: 'Diligências' });
  if (b.notes_text !== undefined) data.notes_text = cleanString(String(b.notes_text), { max: 2000, field: 'Notas' });
  if (b.start_agent_id) data.start_agent = await assertAgent(b.start_agent_id);
  if (status === 'bi_obtido') {
    data.completion_date = parseDateValue(b.completion_date, 'Data de conclusão', now);
    data.bi_issued_date = parseDateValue(b.bi_issued_date, 'Data de emissão do BI', now);
  }
  if (status === 'encerrado') {
    const reason = cleanString(b.process_end_reason, { max: 500, field: 'Motivo de encerramento', required: true });
    data.process_end_reason = reason;
    data.process_end_date = parseDateValue(b.process_end_date, 'Data de encerramento', now);
  }

  const [created] = await queryAll('CREATE document_processes CONTENT $data', { data });
  if (status === 'bi_obtido') await syncCitizenBi(idPart(citizenRid));
  await writeAudit(req, 'CREATE', 'document_processes', idPart(created.id), {
    citizen_id: idPart(citizenRid),
    status,
    initial: true,
  });
  const full = await getProcessFull(idPart(created.id));
  res.status(201).json({ success: true, process: serializeProcess(full || created) });
}));

// ============================================================
// Detalhe do processo + atividades + anexos
// ============================================================
router.get('/:id', requirePermission('process:read'), ah(async (req, res) => {
  const { id } = req.params;
  toRecordId('document_processes', id);
  const proc = await getProcessFull(id);
  if (!proc) throw new HttpError(404, 'Processo não encontrado.');
  const [activities, attachments] = await Promise.all([
    queryAll(`${ACTIVITY_SELECT} WHERE process = type::record('document_processes', $id) ORDER BY activity_date DESC`, { id }),
    listAttachments(id),
  ]);
  res.json({
    success: true,
    process: {
      ...serializeProcess(proc),
      activities: activities.map(serializeActivity),
      attachments,
    },
  });
}));

// ============================================================
// Atualizar processo (transições permitidas + histórico)
// ============================================================
router.put('/:id', requirePermission('process:update'), ah(async (req, res) => {
  const { id } = req.params;
  toRecordId('document_processes', id);
  const existingRows = await queryAll('SELECT * FROM type::record("document_processes", $id)', { id });
  const existing = existingRows[0];
  if (!existing) throw new HttpError(404, 'Processo não encontrado.');
  const b = req.body || {};
  const now = new Date();
  const data = { updated_at: now, updated_by: req.user.recordId };
  const history = Array.isArray(existing.status_history) ? existing.status_history : [];

  let newStatus = existing.status;
  if (b.status !== undefined) {
    newStatus = ensureEnum(cleanString(b.status, { field: 'Estado', required: true }), PROCESS_STATUSES, 'Estado do processo');
    data.status = newStatus;
  }
  if (b.current_step !== undefined) data.current_step = cleanString(b.current_step, { max: 120, field: 'Etapa atual', required: true });
  if (b.notes_text !== undefined) data.notes_text = b.notes_text === null ? '' : cleanString(String(b.notes_text), { max: 2000, field: 'Notas' });
  if (b.diligences_text !== undefined) data.diligences_text = b.diligences_text === null ? '' : cleanString(String(b.diligences_text), { max: 2000, field: 'Diligências' });
  if (b.process_end_reason !== undefined) data.process_end_reason = b.process_end_reason === null ? '' : cleanString(String(b.process_end_reason), { max: 500, field: 'Motivo de encerramento' });
  if (b.start_agent_id !== undefined) {
    if (b.start_agent_id === null || b.start_agent_id === '') data.start_agent = undefined;
    else data.start_agent = await assertAgent(b.start_agent_id);
  }
  if (b.completion_date !== undefined) data.completion_date = parseDateValue(b.completion_date, 'Data de conclusão');
  if (b.bi_issued_date !== undefined) data.bi_issued_date = parseDateValue(b.bi_issued_date, 'Data de emissão do BI');

  if (newStatus !== existing.status) {
    if (TERMINAL_PROCESS_STATUSES.includes(existing.status)) {
      throw new HttpError(400, `O processo está no estado terminal «${existing.status}» e não pode transitar para «${newStatus}».`, {
        code: 'PROCESS_TERMINAL',
        from: existing.status,
        to: newStatus,
      });
    }
    const allowed = PROCESS_TRANSITIONS[existing.status] || [];
    if (!allowed.includes(newStatus)) {
      throw new HttpError(400, `Transição de estado não permitida: de «${existing.status}» para «${newStatus}».`, {
        code: 'INVALID_TRANSITION',
        from: existing.status,
        to: newStatus,
        allowed,
      });
    }
    data.status_history = [...history, {
      from: existing.status,
      to: newStatus,
      at: now,
      by_user_id: req.user.id,
      by_user_email: req.user.email,
    }];
  }

  const reasonFinal = data.process_end_reason !== undefined ? data.process_end_reason : existing.process_end_reason;
  if (newStatus === 'encerrado' && !reasonFinal) {
    throw new HttpError(400, 'Indique o motivo de encerramento do processo.');
  }
  if (newStatus === 'bi_obtido') {
    if (b.completion_date === undefined && !existing.completion_date) data.completion_date = now;
    if (b.bi_issued_date === undefined && !existing.bi_issued_date) data.bi_issued_date = now;
  }
  if (newStatus === 'encerrado' && !existing.process_end_date) data.process_end_date = now;

  for (const k of Object.keys(data)) if (data[k] === undefined) delete data[k];
  const meaningful = Object.keys(data).filter((k) => k !== 'updated_at' && k !== 'updated_by');
  if (meaningful.length === 0) throw new HttpError(400, 'Nenhum campo válido para atualizar.');

  await queryAll('UPDATE type::record("document_processes", $id) MERGE $data', { id, data });
  if (newStatus === 'bi_obtido') await syncCitizenBi(idPart(existing.citizen));

  await writeAudit(req, 'UPDATE', 'document_processes', id, {
    from_status: existing.status,
    to_status: newStatus,
    status_changed: newStatus !== existing.status,
    fields: meaningful,
  });
  const full = await getProcessFull(id);
  res.json({ success: true, process: serializeProcess(full) });
}));

// ============================================================
// Registar atividade de acompanhamento
// ============================================================
router.post('/:id/activities', requirePermission('process:update'), ah(async (req, res) => {
  const { id } = req.params;
  toRecordId('document_processes', id);
  const proc = await queryOne('SELECT id FROM type::record("document_processes", $id)', { id });
  if (!proc) throw new HttpError(404, 'Processo não encontrado.');
  const b = req.body || {};
  const activityType = ensureEnum(
    cleanString(b.activity_type, { max: 40, field: 'Tipo de atividade', required: true }),
    ACTIVITY_TYPES,
    'Tipo de atividade',
  );
  const description = cleanString(b.description, { max: 2000, field: 'Descrição', required: true });
  const activityDate = parseDateValue(b.activity_date, 'Data da atividade', new Date());
  const now = new Date();
  const data = {
    process: toRecordId('document_processes', id),
    activity_type: activityType,
    description,
    activity_date: activityDate,
    created_by: toRecordId('users', req.user.id),
    created_at: now,
  };
  if (b.agent_id) data.agent = await assertAgent(b.agent_id);
  const [created] = await queryAll('CREATE follow_up_activities CONTENT $data', { data });
  await writeAudit(req, 'CREATE', 'follow_up_activities', idPart(created.id), { process_id: id, activity_type: activityType });
  const rows = await queryAll(`${ACTIVITY_SELECT} WHERE id = type::record('follow_up_activities', $aid)`, { aid: idPart(created.id) });
  res.status(201).json({ success: true, activity: serializeActivity(rows[0] || created) });
}));

// ============================================================
// Anexos documentais do processo (PDF, JPG, PNG; metadados na BD, ficheiro em disco)
// ============================================================
router.get('/:id/attachments', requirePermission('process:read'), ah(async (req, res) => {
  const { id } = req.params;
  toRecordId('document_processes', id);
  const proc = await queryOne('SELECT id FROM type::record("document_processes", $id)', { id });
  if (!proc) throw new HttpError(404, 'Processo não encontrado.');
  res.json({ success: true, attachments: await listAttachments(id) });
}));

router.post('/:id/attachments', requirePermission('process:update'), upload.single('file'), ah(async (req, res) => {
  const { id } = req.params;
  toRecordId('document_processes', id);
  const proc = await queryOne('SELECT id FROM type::record("document_processes", $id)', { id });
  if (!proc) throw new HttpError(404, 'Processo não encontrado.');
  if (!req.file) throw new HttpError(400, 'Selecione um ficheiro para anexar (campo «file»).');

  const ext = ALLOWED_MIME[req.file.mimetype];
  const storedName = `${crypto.randomBytes(16).toString('hex')}${ext}`;
  const originalName = path.basename(String(req.file.originalname || 'anexo'))
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .slice(0, 200) || 'anexo';

  try {
    fs.mkdirSync(config.uploadsDir, { recursive: true });
    fs.writeFileSync(path.join(config.uploadsDir, storedName), req.file.buffer);
  } catch (err) {
    throw new HttpError(500, 'Não foi possível guardar o ficheiro do anexo.');
  }

  const now = new Date();
  const [created] = await queryAll('CREATE process_attachments CONTENT $data', {
    data: {
      process: toRecordId('document_processes', id),
      original_name: originalName,
      stored_name: storedName,
      mime_type: req.file.mimetype,
      size_bytes: req.file.size,
      uploaded_by: req.user.recordId,
      uploaded_at: now,
    },
  });
  await writeAudit(req, 'CREATE', 'process_attachments', idPart(created.id), {
    process_id: id,
    original_name: originalName,
    mime_type: req.file.mimetype,
    size_bytes: req.file.size,
  });
  const row = await findAttachment(id, idPart(created.id));
  res.status(201).json({ success: true, attachment: serializeAttachment(row || created) });
}));

router.get('/:id/attachments/:attachmentId/download', requirePermission('process:read'), ah(async (req, res) => {
  const { id, attachmentId } = req.params;
  toRecordId('document_processes', id);
  toRecordId('process_attachments', attachmentId);
  const att = await findAttachment(id, attachmentId);
  if (!att) throw new HttpError(404, 'Anexo não encontrado.');
  const storedName = String(att.stored_name || '');
  if (!/^[a-f0-9]{32}\.(pdf|jpg|png)$/.test(storedName)) {
    throw new HttpError(404, 'Ficheiro do anexo não encontrado no servidor.');
  }
  const absPath = path.join(config.uploadsDir, storedName);
  if (!fs.existsSync(absPath)) throw new HttpError(404, 'Ficheiro do anexo não encontrado no servidor.');
  const original = String(att.original_name || 'anexo');
  const asciiName = original.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
  res.setHeader('Content-Type', att.mime_type || 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(original)}`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(absPath);
}));

router.delete('/:id/attachments/:attachmentId', requirePermission('process:update'), ah(async (req, res) => {
  const { id, attachmentId } = req.params;
  toRecordId('document_processes', id);
  toRecordId('process_attachments', attachmentId);
  const att = await findAttachment(id, attachmentId);
  if (!att) throw new HttpError(404, 'Anexo não encontrado.');
  await queryAll('DELETE type::record("process_attachments", $aid)', { aid: attachmentId });
  const storedName = String(att.stored_name || '');
  if (/^[a-f0-9]{32}\.(pdf|jpg|png)$/.test(storedName)) {
    try { fs.rmSync(path.join(config.uploadsDir, storedName), { force: true }); } catch { /* ignorar */ }
  }
  await writeAudit(req, 'DELETE', 'process_attachments', attachmentId, { process_id: id, original_name: att.original_name });
  res.json({ success: true, message: 'Anexo removido.' });
}));

module.exports = router;
