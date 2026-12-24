const express = require('express');
const { queryAll } = require('../db');
const { ah, PROCESS_STATUSES, TERMINAL_PROCESS_STATUSES, toIso } = require('../utils/helpers');
const { authenticate, requirePermission } = require('../middleware/auth');
const { serializeCitizenBase } = require('../utils/serializers');
const { CITIZEN_SELECT } = require('../utils/queries');

const router = express.Router();
router.use(authenticate);

function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

router.get('/stats', requirePermission('dashboard:read'), ah(async (_req, res) => {
  const [citizens, processes, recentRows] = await Promise.all([
    queryAll('SELECT sex, calculated_age, documentary_situation, vulnerability_status, registration_date, current_province.name AS province_name FROM citizens'),
    queryAll('SELECT status FROM document_processes'),
    queryAll(`${CITIZEN_SELECT} ORDER BY registration_date DESC LIMIT 5`),
  ]);

  const bySex = { M: 0, F: 0 };
  const byAgeGroup = { '18-25': 0, '26-40': 0, '41-60': 0, '60+': 0 };
  const bySituation = {};
  const provinceCounts = new Map();
  const monthly = new Map();
  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = monthKey(d);
    months.push(key);
    monthly.set(key, 0);
  }
  let vulnerabilityCount = 0;

  for (const c of citizens) {
    if (c.sex === 'M' || c.sex === 'F') bySex[c.sex] += 1;
    const age = Number(c.calculated_age);
    if (age >= 18 && age <= 25) byAgeGroup['18-25'] += 1;
    else if (age >= 26 && age <= 40) byAgeGroup['26-40'] += 1;
    else if (age >= 41 && age <= 60) byAgeGroup['41-60'] += 1;
    else if (age > 60) byAgeGroup['60+'] += 1;

    const sit = c.documentary_situation || 'desconhecido';
    bySituation[sit] = (bySituation[sit] || 0) + 1;

    const prov = c.province_name || 'Não especificada';
    provinceCounts.set(prov, (provinceCounts.get(prov) || 0) + 1);

    if (c.vulnerability_status) vulnerabilityCount += 1;

    if (c.registration_date) {
      const d = new Date(c.registration_date);
      const key = monthKey(d);
      if (monthly.has(key)) monthly.set(key, monthly.get(key) + 1);
    }
  }

  const byProcessStatus = {};
  for (const s of PROCESS_STATUSES) byProcessStatus[s] = 0;
  for (const p of processes) {
    if (p.status && byProcessStatus[p.status] !== undefined) byProcessStatus[p.status] += 1;
  }
  const processesTotal = processes.length;
  const completedProcesses = byProcessStatus.bi_obtido || 0;
  const activeProcesses = processes.filter((p) => !TERMINAL_PROCESS_STATUSES.includes(p.status)).length;
  const totalCitizens = citizens.length;
  const withBi = bySituation.bi_obtido || 0;

  const byProvince = Array.from(provinceCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  res.json({
    success: true,
    stats: {
      total_citizens: totalCitizens,
      citizens_with_bi: withBi,
      citizens_without_bi: totalCitizens - withBi,
      vulnerability_count: vulnerabilityCount,
      processes_total: processesTotal,
      active_processes: activeProcesses,
      completed_processes: completedProcesses,
      pending_processes: activeProcesses,
      by_sex: bySex,
      by_age_group: byAgeGroup,
      by_situation: bySituation,
      by_province: byProvince,
      by_process_status: byProcessStatus,
      recent_registrations: months.map((m) => ({ month: m, count: monthly.get(m) || 0 })),
      recent_citizens: recentRows.map(serializeCitizenBase),
      generated_at: toIso(new Date()),
    },
  });
}));

module.exports = router;
