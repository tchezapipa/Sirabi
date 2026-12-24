const express = require('express');
const ExcelJS = require('exceljs');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const { queryAll, queryOne } = require('../db');
const {
  ah, HttpError, PROCESS_STATUSES, ensureEnum, toRecordId, idPart, parseDateOnly,
} = require('../utils/helpers');
const { authenticate, requirePermission, writeAudit } = require('../middleware/auth');
const { PROCESS_SELECT } = require('../utils/queries');

const router = express.Router();
router.use(authenticate);

const SEX_LABELS = { M: 'Masculino', F: 'Feminino' };
const MARITAL_LABELS = {
  solteiro: 'Solteiro(a)', casado: 'Casado(a)', divorciado: 'Divorciado(a)', viuvo: 'Viúvo(a)', uniao_facto: 'União de facto',
};
const SITUATION_LABELS = {
  never_had_bi: 'Nunca teve BI',
  lost_bi: 'Perdeu o BI',
  damaged_bi: 'BI danificado',
  expired_bi: 'BI expirado',
  never_requested: 'Nunca solicitou BI',
  other: 'Outra situação',
  bi_obtido: 'BI obtido',
};
const STATUS_LABELS = {
  sem_processo: 'Sem processo iniciado',
  necessita_orientacao: 'Necessita de orientação',
  documentacao_preparatoria: 'Documentação preparatória',
  processo_iniciado: 'Processo iniciado',
  em_acompanhamento: 'Em acompanhamento',
  bi_obtido: 'BI obtido',
  suspenso: 'Suspenso',
  encerrado: 'Encerrado',
};

function formatDatePt(v) {
  if (!v) return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getUTCFullYear()}`;
}

function formatDateTimePt(v) {
  if (!v) return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mi = String(d.getUTCMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${d.getUTCFullYear()} ${hh}:${mi}`;
}

function csvEscape(value) {
  if (value === null || value === undefined) return '""';
  return `"${String(value).replace(/"/g, '""')}"`;
}

function toCsv(headers, rows) {
  const lines = [headers.map(csvEscape).join(';')];
  for (const row of rows) lines.push(row.map(csvEscape).join(';'));
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

function xmlEscape(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toExcelXml(sheetName, headers, rows) {
  const headerCells = headers.map((h) => `<Cell ss:StyleID="header"><Data ss:Type="String">${xmlEscape(h)}</Data></Cell>`).join('');
  const bodyRows = rows.map((r) => `<Row>${r.map((v) => `<Cell><Data ss:Type="String">${xmlEscape(v)}</Data></Cell>`).join('')}</Row>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<?mso-application progid="Excel.Sheet"?>\n<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="header"><Font ss:Bold="1"/></Style></Styles><Worksheet ss:Name="${xmlEscape(sheetName)}"><Table><Row>${headerCells}</Row>${bodyRows}</Table></Worksheet></Workbook>`;
}

async function toXlsx(sheetName, headers, rows) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'SIRABI';
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(sheetName.slice(0, 31));
  sheet.addRow(headers);
  sheet.getRow(1).font = { bold: true };
  for (const row of rows) sheet.addRow(row.map((v) => (v === null || v === undefined ? '' : v)));
  sheet.columns.forEach((col, idx) => {
    const header = String(headers[idx] ?? '');
    let width = Math.min(50, Math.max(12, header.length + 2));
    for (const row of rows.slice(0, 200)) {
      const len = String(row[idx] ?? '').length + 2;
      if (len > width) width = Math.min(50, len);
    }
    col.width = width;
  });
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
}

function wrapPdfText(text, font, size, maxWidth) {
  const lines = [];
  const paragraphs = String(text ?? '').split(/\r?\n/);
  for (const paragraph of paragraphs) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    lines.push(current);
  }
  return lines.length > 0 ? lines : [''];
}

async function toPdfSummary(summary) {
  const doc = await PDFDocument.create();
  doc.setTitle('SIRABI - Resumo');
  doc.setAuthor('SIRABI');
  doc.setSubject('Resumo de registos SIRABI');
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const MARGIN = 50;
  const MAX_W = PAGE_W - MARGIN * 2;
  const ink = rgb(0.06, 0.09, 0.16);
  const muted = rgb(0.35, 0.4, 0.48);
  const brand = rgb(0.06, 0.24, 0.36);

  let page = doc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - MARGIN;

  const newPage = () => {
    page = doc.addPage([PAGE_W, PAGE_H]);
    y = PAGE_H - MARGIN;
  };
  const ensure = (h) => { if (y - h < MARGIN) newPage(); };
  const write = (text, { size = 10, useBold = false, color = ink, lineGap = 4, x = MARGIN, width = MAX_W } = {}) => {
    const f = useBold ? bold : font;
    const lines = wrapPdfText(text, f, size, width);
    for (const line of lines) {
      ensure(size + lineGap);
      page.drawText(line, { x, y: y - size, size, font: f, color });
      y -= size + lineGap;
    }
    return lines.length;
  };
  const heading = (text, size = 12) => {
    y -= 8;
    ensure(size + 10);
    write(text, { size, useBold: true, color: brand, lineGap: 6 });
  };
  const table = (title, items, labelKey) => {
    heading(title, 12);
    if (items.length === 0) {
      write('Sem dados.', { size: 10, color: muted });
      return;
    }
    for (const item of items) {
      ensure(16);
      const label = String(item[labelKey] ?? item.code ?? '');
      const count = String(item.count ?? 0);
      const lineCount = write(label, { size: 10, width: MAX_W - 100 });
      // O contador fica alinhado com a primeira linha do rótulo
      const firstBaseline = y + lineCount * (10 + 4) - 10;
      page.drawText(count, { x: PAGE_W - MARGIN - 70, y: firstBaseline, size: 10, font: bold, color: ink, width: 70, align: 'right' });
    }
  };

  write('SIRABI - Resumo de registos', { size: 20, useBold: true, color: brand, lineGap: 6 });
  write('Sistema de Registo e Acompanhamento de Adultos sem Bilhete de Identidade', { size: 9, color: muted });
  write(`Gerado em: ${formatDateTimePt(summary.generated_at)}`, { size: 9, color: muted, lineGap: 8 });
  write(`Total de cidadãos: ${summary.total_citizens}     Total de processos: ${summary.total_processes}`, { size: 12, useBold: true, lineGap: 6 });
  if (summary.filters && Object.keys(summary.filters).length > 0) {
    write(`Filtros aplicados: ${Object.entries(summary.filters).map(([k, v]) => `${k}=${v}`).join(' · ')}`, { size: 9, color: muted });
  }
  table('Cidadãos por província', summary.by_province, 'name');
  table('Cidadãos por situação documental', summary.by_situation, 'label');
  table('Processos por estado', summary.by_status, 'label');

  y -= 14;
  ensure(24);
  write('Documento gerado automaticamente pelo SIRABI. Os dados são pessoais e devem ser protegidos.', { size: 8, color: muted });
  const bytes = await doc.save();
  return Buffer.from(bytes);
}

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

async function sendReport(res, { baseName, format, sheetName, headers, rows }) {
  if (format !== 'csv' && format !== 'xls' && format !== 'xlsx') {
    throw new HttpError(400, 'Formato inválido. Utilize format=csv, format=xls ou format=xlsx.');
  }
  const filename = `${baseName}-${stamp()}.${format}`;
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  if (format === 'csv') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.send(Buffer.from(toCsv(headers, rows), 'utf8'));
  } else if (format === 'xls') {
    res.setHeader('Content-Type', 'application/vnd.ms-excel; charset=utf-8');
    res.send(Buffer.from(toExcelXml(sheetName, headers, rows), 'utf8'));
  } else {
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(await toXlsx(sheetName, headers, rows));
  }
}

function parseDateFilters(query) {
  const params = {};
  const cond = [];
  if (query.date_from) {
    cond.push('registration_date >= $date_from');
    params.date_from = parseDateOnly(String(query.date_from), 'Data inicial');
  }
  if (query.date_to) {
    cond.push('registration_date < $date_to');
    const end = parseDateOnly(String(query.date_to), 'Data final');
    end.setUTCDate(end.getUTCDate() + 1);
    params.date_to = end;
  }
  return { cond, params };
}

// ============================================================
// Relatório de cidadãos (CSV / XLS / XLSX)
// ============================================================
router.get('/citizens', requirePermission('citizen:export'), ah(async (req, res) => {
  const format = String(req.query.format || 'csv').toLowerCase();
  const { buildCitizenFilter, CITIZEN_SELECT } = require('./citizens');
  const params = {};
  const where = buildCitizenFilter(req.query, params);
  const rows = await queryAll(`${CITIZEN_SELECT} ${where} ORDER BY registration_date DESC LIMIT 20000`, params);

  const headers = [
    'Nº Interno', 'Nome Completo', 'Sexo', 'Data de Nascimento', 'Idade', 'Estado Civil', 'Situação Documental',
    'Telefone', 'Província', 'Município', 'Comuna', 'Bairro', 'Profissão', 'Vulnerável', 'Possível Duplicado',
    'Data de Registo', 'Registado por (utilizador)', 'Nome do Pai', 'Nome da Mãe', 'Endereço',
  ];
  const data = rows.map((c) => [
    c.internal_id,
    c.full_name,
    SEX_LABELS[c.sex] || c.sex,
    formatDatePt(c.date_of_birth),
    c.calculated_age,
    MARITAL_LABELS[c.marital_status] || c.marital_status,
    SITUATION_LABELS[c.documentary_situation] || c.documentary_situation,
    c.phone_contact || '',
    c.current_province_name || '',
    c.current_municipality_name || '',
    c.current_commune_name || '',
    c.current_neighborhood_name || '',
    c.profession || '',
    c.vulnerability_status ? 'Sim' : 'Não',
    c.is_duplicate_detected ? 'Sim' : 'Não',
    formatDatePt(c.registration_date),
    c.registered_by_user_name || '',
    c.father_name || '',
    c.mother_name || '',
    c.street_address || '',
  ]);

  await writeAudit(req, 'EXPORT', 'citizens', null, { format, count: data.length });
  await sendReport(res, { baseName: 'sirabi-cidadaos', format, sheetName: 'Cidadãos', headers, rows: data });
}));

// ============================================================
// Relatório de processos de BI (CSV / XLS / XLSX, com filtros)
// Filtros: status, citizen_id, date_from, date_to (data de início)
// ============================================================
router.get('/processes', requirePermission('report:read'), ah(async (req, res) => {
  const format = String(req.query.format || 'csv').toLowerCase();
  const cond = [];
  const params = {};
  if (req.query.status) {
    cond.push('status = $status');
    params.status = ensureEnum(String(req.query.status), PROCESS_STATUSES, 'Estado do processo');
  }
  if (req.query.citizen_id) {
    cond.push('citizen = $citizen');
    params.citizen = toRecordId('citizens', req.query.citizen_id);
  }
  if (req.query.date_from) {
    cond.push('start_date >= $date_from');
    params.date_from = parseDateOnly(String(req.query.date_from), 'Data inicial');
  }
  if (req.query.date_to) {
    cond.push('start_date < $date_to');
    const end = parseDateOnly(String(req.query.date_to), 'Data final');
    end.setUTCDate(end.getUTCDate() + 1);
    params.date_to = end;
  }
  const where = cond.length > 0 ? `WHERE ${cond.join(' AND ')}` : '';
  const rows = await queryAll(`${PROCESS_SELECT} ${where} ORDER BY start_date DESC LIMIT 20000`, params);

  const headers = [
    'ID do Processo', 'Nº Interno do Cidadão', 'Cidadão', 'Estado', 'Etapa Atual', 'Data de Início', 'Agente Responsável',
    'Data de Conclusão', 'Data de Emissão do BI', 'Data de Encerramento', 'Motivo de Encerramento', 'Notas', 'Diligências',
  ];
  const data = rows.map((p) => [
    p.id ? String(p.id) : '',
    p.citizen_internal_id || '',
    p.citizen_name || '',
    STATUS_LABELS[p.status] || p.status,
    p.current_step || p.status,
    formatDatePt(p.start_date),
    p.start_agent_name || '',
    formatDatePt(p.completion_date),
    formatDatePt(p.bi_issued_date),
    formatDatePt(p.process_end_date),
    p.process_end_reason || '',
    p.notes_text || '',
    p.diligences_text || '',
  ]);

  await writeAudit(req, 'EXPORT', 'document_processes', null, {
    format,
    count: data.length,
    filters: { status: req.query.status || null, citizen_id: req.query.citizen_id || null, date_from: req.query.date_from || null, date_to: req.query.date_to || null },
  });
  await sendReport(res, { baseName: 'sirabi-processos', format, sheetName: 'Processos', headers, rows: data });
}));

// ============================================================
// Resumo (JSON por omissão; CSV/XLS/XLSX/PDF)
// Filtros: date_from, date_to (data de registo/início), province_id
// ============================================================
async function buildSummary(query) {
  const filters = {};
  const cCond = [];
  const pCond = [];
  const params = {};

  if (query.date_from) {
    filters.date_from = String(query.date_from);
    const from = parseDateOnly(filters.date_from, 'Data inicial');
    cCond.push('registration_date >= $date_from');
    pCond.push('start_date >= $date_from');
    params.date_from = from;
  }
  if (query.date_to) {
    filters.date_to = String(query.date_to);
    const to = parseDateOnly(filters.date_to, 'Data final');
    to.setUTCDate(to.getUTCDate() + 1);
    cCond.push('registration_date < $date_to');
    pCond.push('start_date < $date_to');
    params.date_to = to;
  }
  let provinceRid = null;
  if (query.province_id) {
    filters.province_id = String(query.province_id);
    provinceRid = toRecordId('provinces', query.province_id);
    const prov = await queryOne('SELECT id FROM type::record("provinces", $id)', { id: idPart(provinceRid) });
    if (!prov) throw new HttpError(400, 'Província indicada não existe.');
    cCond.push('current_province = $province');
    pCond.push('citizen.current_province = $province');
    params.province = provinceRid;
  }
  const cWhere = cCond.length ? `WHERE ${cCond.join(' AND ')}` : '';
  const pWhere = pCond.length ? `WHERE ${pCond.join(' AND ')}` : '';
  const [citizens, processes] = await Promise.all([
    queryAll(`SELECT sex, calculated_age, documentary_situation, current_province.name AS province_name FROM citizens ${cWhere}`, params),
    queryAll(`SELECT status FROM document_processes ${pWhere}`, params),
  ]);
  const byProvince = new Map();
  const bySituation = {};
  for (const c of citizens) {
    const p = c.province_name || 'Não especificada';
    byProvince.set(p, (byProvince.get(p) || 0) + 1);
    bySituation[c.documentary_situation] = (bySituation[c.documentary_situation] || 0) + 1;
  }
  const byStatus = {};
  for (const p of processes) byStatus[p.status] = (byStatus[p.status] || 0) + 1;
  return {
    generated_at: new Date().toISOString(),
    filters,
    total_citizens: citizens.length,
    total_processes: processes.length,
    by_province: Array.from(byProvince.entries()).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    by_situation: Object.entries(bySituation).map(([code, count]) => ({ code, label: SITUATION_LABELS[code] || code, count })),
    by_status: Object.entries(byStatus).map(([code, count]) => ({ code, label: STATUS_LABELS[code] || code, count })),
  };
}

router.get('/summary', requirePermission('report:read'), ah(async (req, res) => {
  const format = String(req.query.format || 'json').toLowerCase();
  const summary = await buildSummary(req.query);
  if (format === 'json') {
    return res.json({ success: true, summary });
  }
  if (format === 'pdf') {
    const buffer = await toPdfSummary(summary);
    await writeAudit(req, 'EXPORT', 'reports', null, { format: 'pdf', report: 'summary', filters: summary.filters });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="sirabi-resumo-${stamp()}.pdf"`);
    return res.send(buffer);
  }
  if (format === 'csv' || format === 'xls' || format === 'xlsx') {
    const headers = ['Categoria', 'Rótulo', 'Total'];
    const rows = [
      ['Totais', 'Cidadãos', summary.total_citizens],
      ['Totais', 'Processos', summary.total_processes],
      ...summary.by_province.map((r) => ['Província', r.name, r.count]),
      ...summary.by_situation.map((r) => ['Situação documental', r.label, r.count]),
      ...summary.by_status.map((r) => ['Estado do processo', r.label, r.count]),
    ];
    await writeAudit(req, 'EXPORT', 'reports', null, { format, report: 'summary', filters: summary.filters });
    return sendReport(res, { baseName: 'sirabi-resumo', format, sheetName: 'Resumo', headers, rows });
  }
  throw new HttpError(400, 'Formato inválido. Utilize format=json, format=csv, format=xls, format=xlsx ou format=pdf.');
}));

module.exports = router;
