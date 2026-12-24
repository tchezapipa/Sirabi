#!/usr/bin/env node
/**
 * SIRABI - Teste de fumo E2E contra um servidor em execução (API + SurrealDB).
 * Uso: node scripts/smoke-test.js   (servidor em http://127.0.0.1:3001, ADMIN_* do .env)
 * Cria dados de teste únicos; não apaga registos (use apenas em desenvolvimento/homologação).
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { calculateAge } = require('../src/utils/helpers');

const BASE = process.env.SMOKE_BASE_URL || 'http://127.0.0.1:3001';
const out = [];
const fail = [];

function check(name, cond, extra) {
  if (cond) out.push(`OK   ${name}`);
  else fail.push(`FAIL ${name}${extra ? ` :: ${JSON.stringify(extra).slice(0, 400)}` : ''}`);
}

async function req(method, urlPath, token, body) {
  const res = await fetch(BASE + urlPath, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('json') ? await res.json().catch(() => null) : await res.text();
  return { status: res.status, data, headers: res.headers };
}

(async () => {
  for (let i = 0; i < 20; i += 1) {
    try {
      const h = await fetch(`${BASE}/health`);
      if (h.ok) break;
    } catch { /* servidor a arrancar */ }
    await new Promise((r) => setTimeout(r, 500));
  }

  let r = await req('GET', '/health');
  check('health 200', r.status === 200 && r.data.status === 'ok', r);

  r = await req('POST', '/api/auth/login', null, { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
  check('login admin', r.status === 200 && r.data.token, r);
  const admin = r.data.token;
  r = await req('GET', '/api/auth/me', admin);
  check('me admin', r.status === 200 && r.data.user.role === 'superadmin' && r.data.permissions.includes('*'), r);
  r = await req('GET', '/api/auth/me', 'bad.token.here');
  check('token inválido 401', r.status === 401, r);
  r = await req('POST', '/api/auth/login', null, { email: process.env.ADMIN_EMAIL, password: 'errada' });
  check('login errado 401', r.status === 401, r);

  r = await req('GET', '/api/geography/provinces', admin);
  check('18 províncias', r.status === 200 && r.data.provinces.length === 18, r);
  r = await req('POST', '/api/geography/municipalities', admin, { name: 'Luanda', province_id: 'luanda' });
  check('município Luanda', [201, 409].includes(r.status), r);
  r = await req('GET', '/api/geography/municipalities?province_id=luanda', admin);
  const muni = r.data.municipalities && r.data.municipalities[0];
  check('listar municípios', r.status === 200 && muni && muni.name === 'Luanda', r.data);
  r = await req('POST', '/api/geography/communes', admin, { name: 'Ingombota', municipality_id: muni && muni.id });
  check('comuna Ingombota', [201, 409].includes(r.status), r);
  r = await req('GET', `/api/geography/communes?municipality_id=${muni && muni.id}`, admin);
  const com = r.data.communes && r.data.communes[0];
  check('listar comunas', r.status === 200 && com && com.name === 'Ingombota', r.data);
  r = await req('POST', '/api/geography/neighborhoods', admin, { name: 'Ilha de Luanda', commune_id: com && com.id });
  check('bairro Ilha de Luanda', [201, 409].includes(r.status), r);

  const agentEmail = `agente${Date.now()}@sirabi.ao`;
  r = await req('POST', '/api/users', admin, { email: agentEmail, password: 'Agente2026x', full_name: 'Agente de Teste', role: 'agent' });
  check('criar utilizador agente', r.status === 201 && r.data.user.role === 'agent', r);
  r = await req('POST', '/api/auth/login', null, { email: agentEmail, password: 'Agente2026x' });
  check('login agente', r.status === 200 && r.data.token, r);
  const agent = r.data.token;
  r = await req('GET', '/api/users', agent);
  check('agente sem acesso a utilizadores (403)', r.status === 403, r);
  r = await req('POST', '/api/users', admin, { email: agentEmail, password: 'Outra2026x', full_name: 'Duplicado', role: 'agent' });
  check('email duplicado 409', r.status === 409, r);

  r = await req('POST', '/api/citizens', agent, { full_name: 'Menor Teste', sex: 'M', date_of_birth: '2015-05-05', documentary_situation: 'never_had_bi', current_province: 'luanda' });
  check('menor de idade bloqueado (400)', r.status === 400 && /18/.test(r.data.error || ''), r);

  const stamp = Date.now();
  const dob = '1990-05-20';
  const name = `Teste Cidadão ${stamp}`;
  r = await req('POST', '/api/citizens', agent, {
    full_name: name, sex: 'M', date_of_birth: dob, marital_status: 'solteiro', documentary_situation: 'never_had_bi',
    phone_contact: '923456789', current_province: 'luanda', current_municipality: muni && muni.id,
    current_commune: com && com.id, dependents_count: '', vulnerability_status: false,
  });
  check('criar cidadão 201', r.status === 201 && r.data.citizen && r.data.citizen.internal_id && r.data.citizen.current_province === 'Luanda', r);
  const citizen = r.data.citizen;
  const expectedAge = calculateAge(new Date(`${dob}T00:00:00.000Z`));
  check(`idade calculada ${expectedAge}`, citizen && citizen.calculated_age === expectedAge, citizen && citizen.calculated_age);

  r = await req('POST', '/api/citizens/check-duplicates', agent, { full_name: name, date_of_birth: dob });
  check('check-duplicates deteta', r.status === 200 && r.data.has_duplicates === true, r);
  r = await req('POST', '/api/citizens', agent, { full_name: name, sex: 'M', date_of_birth: dob, marital_status: 'solteiro', documentary_situation: 'lost_bi', current_province: 'luanda' });
  check('duplicado sinalizado (não bloqueado)', r.status === 201 && r.data.citizen.is_duplicate_detected === true && r.data.duplicate_warning, r);
  const dupId = r.data.citizen && r.data.citizen.id;

  r = await req('GET', `/api/citizens?search=${encodeURIComponent(name)}&limit=10`, admin);
  check('listar cidadãos com pesquisa', r.status === 200 && r.data.citizens.length >= 2 && r.data.pagination.total >= 2, r);

  r = await req('GET', `/api/citizens/${citizen.id}`, admin);
  check('detalhe cidadão', r.status === 200 && r.data.citizen.full_name === name, r);
  r = await req('PUT', `/api/citizens/${citizen.id}`, agent, { phone_contact: '924456789', administrative_notes: 'Nota de teste' });
  check('atualizar cidadão', r.status === 200 && r.data.citizen.phone_contact === '924456789', r);
  r = await req('PUT', `/api/citizens/${citizen.id}`, agent, { date_of_birth: '2012-01-01' });
  check('atualizar para menor bloqueado', r.status === 400, r);
  r = await req('POST', '/api/citizens/search', admin, { name, province_id: 'luanda' });
  check('pesquisa avançada', r.status === 200 && r.data.total >= 2, r);
  r = await req('POST', `/api/citizens/${citizen.id}/consents`, agent, { consent_type: 'data_processing', purpose: 'Registo e acompanhamento SIRABI' });
  check('registo de consentimento', r.status === 201 && r.data.consent.consent_type === 'data_processing', r);

  r = await req('POST', '/api/processes', agent, { citizen_id: citizen.id, status: 'necessita_orientacao', notes_text: 'Primeiro contacto' });
  check('criar processo', r.status === 201 && r.data.process.status === 'necessita_orientacao', r);
  const procId = r.data.process && r.data.process.id;
  r = await req('POST', '/api/processes', agent, { citizen_id: citizen.id, status: 'processo_iniciado' });
  check('segundo processo ativo bloqueado (409)', r.status === 409, r);
  r = await req('PUT', `/api/processes/${procId}`, agent, { status: 'em_acompanhamento', notes_text: 'Em acompanhamento' });
  check('atualizar estado do processo', r.status === 200 && r.data.process.status === 'em_acompanhamento', r);
  r = await req('POST', `/api/processes/${procId}/activities`, agent, { activity_type: 'contact_attempt', description: 'Contacto telefónico realizado' });
  check('atividade de acompanhamento', r.status === 201 && r.data.activity.activity_type === 'contact_attempt', r);
  r = await req('PUT', `/api/processes/${procId}`, agent, { status: 'encerrado' });
  check('encerramento exige motivo', r.status === 400, r);
  r = await req('PUT', `/api/processes/${procId}`, agent, { status: 'bi_obtido' });
  check('processo bi_obtido', r.status === 200 && r.data.process.status === 'bi_obtido' && r.data.process.completion_date && r.data.process.bi_issued_date, r);
  r = await req('GET', `/api/citizens/${citizen.id}`, admin);
  check('cidadão sincronizado (bi_obtido)', r.status === 200 && r.data.citizen.documentary_situation === 'bi_obtido' && r.data.citizen.processes.length >= 1 && r.data.citizen.consents.length >= 1, r);
  r = await req('GET', '/api/processes?status=bi_obtido', admin);
  check('listar processos por estado', r.status === 200 && r.data.processes.some((p) => p.id === procId), r);
  r = await req('GET', `/api/processes/${procId}`, admin);
  check('detalhe do processo + atividades', r.status === 200 && r.data.process.activities.length >= 1, r);

  r = await req('GET', '/api/dashboard/stats', admin);
  const s = r.data.stats || {};
  check('estatísticas do dashboard', r.status === 200 && s.total_citizens >= 2 && s.by_sex && s.by_province && s.by_process_status && s.recent_citizens, { total: s.total_citizens, keys: Object.keys(s) });

  r = await req('GET', `/api/reports/citizens?format=csv&search=${encodeURIComponent(name)}`, admin);
  check('relatório cidadãos CSV', r.status === 200 && typeof r.data === 'string' && r.data.includes(name) && r.data.includes(';'), r.status);
  r = await req('GET', '/api/reports/citizens?format=xls', admin);
  check('relatório cidadãos Excel', r.status === 200 && typeof r.data === 'string' && r.data.includes('<Workbook'), r.status);
  r = await req('GET', '/api/reports/processes?format=csv', admin);
  check('relatório processos CSV', r.status === 200 && typeof r.data === 'string' && r.data.includes('Nº Interno do Cidadão'), r.status);
  r = await req('GET', '/api/reports/summary', admin);
  check('resumo de relatórios', r.status === 200 && r.data.summary.total_citizens >= 2, r);

  r = await req('GET', '/api/audit?limit=5', admin);
  check('registos de auditoria', r.status === 200 && r.data.logs.length > 0 && r.data.logs[0].action, r);
  r = await req('DELETE', `/api/citizens/${dupId}`, agent);
  check('agente não pode eliminar (403)', r.status === 403, r);
  r = await req('GET', '/api/audit', agent);
  check('agente sem acesso a auditoria (403)', r.status === 403, r);
  r = await req('GET', '/api/users/meta/roles', admin);
  check('papéis e permissões', r.status === 200 && r.data.roles.length === 5, r);
  r = await req('POST', '/api/geography/municipalities', agent, { name: 'X', province_id: 'luanda' });
  check('agente sem gestão geográfica (403)', r.status === 403, r);

  console.log(out.join('\n'));
  if (fail.length) {
    console.log(`\n--- FALHAS (${fail.length}) ---\n${fail.join('\n')}`);
    process.exit(1);
  }
  console.log(`\n✅ TODOS OS TESTES PASSARAM (${out.length})`);
})().catch((e) => { console.error('ERRO NO SCRIPT', e); process.exit(1); });
