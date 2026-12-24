/**
 * SIRABI - Testes de integração da API (Jest + Supertest + SurrealDB).
 *
 * Executar com: npm test  (backend/)
 * Requer o SurrealDB local em http://127.0.0.1:8000 (root/root por omissão).
 * Os testes correm num namespace/base de dados isolado (sirabi_test), que é
 * recriado no início e removido no fim — a base de desenvolvimento não é tocada.
 */
const request = require('supertest');
const { app } = require('../src/server');
const { connect, close } = require('../src/db');
const { runMigrations } = require('../src/migrate');
const { seed } = require('../src/seed');
const { loadPermissions } = require('../src/middleware/auth');
const { calculateAge } = require('../src/utils/helpers');

const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

const auth = (token) => ({ Authorization: `Bearer ${token}` });

function bodyText(res) {
  if (typeof res.text === 'string' && res.text.length > 0) return res.text;
  if (Buffer.isBuffer(res.body)) return res.body.toString('utf8');
  if (res.body && Buffer.isBuffer(res.body.data)) return Buffer.from(res.body.data).toString('utf8');
  return '';
}

function isoDateYearsAgo(years, month = 4, day = 20) {
  const year = new Date().getFullYear() - years;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

const state = {};

beforeAll(async () => {
  await connect();
  await runMigrations({ silent: true });
  await seed();
  await loadPermissions();
});

afterAll(async () => {
  await close();
});

// ============================================================
describe('Infraestrutura, segurança e autenticação', () => {
  test('GET /health responde 200 com estado da base de dados', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('sirabi-api');
    expect(res.body.database).toBe('connected');
    expect(res.body.version).toBe('1.0.0');
  });

  test('GET /api/health responde 200', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.database).toBe('connected');
  });

  test('cabeçalhos de segurança, CORS e ausência de x-powered-by', async () => {
    const res = await request(app).get('/health').set('Origin', 'http://localhost:3008');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3008');
  });

  test('rota inexistente devolve 404 JSON', async () => {
    const res = await request(app).get('/api/rota-que-nao-existe');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(typeof res.body.error).toBe('string');
  });

  test('JSON inválido devolve 400', async () => {
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('login do administrador devolve token e permissões *', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user.role).toBe('superadmin');
    expect(res.body.permissions).toEqual(['*']);
    expect(res.body.user.password_hash).toBeUndefined();
    state.adminToken = res.body.token;
    state.adminId = res.body.user.id;
  });

  test('GET /api/auth/me devolve o utilizador autenticado e permissões *', async () => {
    const res = await request(app).get('/api/auth/me').set(auth(state.adminToken));
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('superadmin');
    expect(res.body.permissions).toEqual(['*']);
  });

  test('rotas protegidas sem token ou com token inválido devolvem 401', async () => {
    const semToken = await request(app).get('/api/auth/me');
    expect(semToken.status).toBe(401);
    const tokenInvalido = await request(app).get('/api/auth/me').set(auth('token.invalido.aqui'));
    expect(tokenInvalido.status).toBe(401);
    const semTokenCidadaos = await request(app).get('/api/citizens');
    expect(semTokenCidadaos.status).toBe(401);
  });

  test('login com email inexistente, password errada ou campos inválidos falha', async () => {
    const inexistente = await request(app).post('/api/auth/login').send({ email: 'ninguem@sirabi.ao', password: 'Qualquer2026x' });
    expect(inexistente.status).toBe(401);
    const errada = await request(app).post('/api/auth/login').send({ email: ADMIN_EMAIL, password: 'PasswordErrada1' });
    expect(errada.status).toBe(401);
    const formato = await request(app).post('/api/auth/login').send({ email: 'nao-e-email', password: 'Qualquer2026x' });
    expect(formato.status).toBe(400);
    const vazio = await request(app).post('/api/auth/login').send({});
    expect(vazio.status).toBe(400);
  });
});

// ============================================================
describe('Geografia e agentes de registo', () => {
  test('consulta de geografia exige autenticação', async () => {
    const res = await request(app).get('/api/geography/provinces');
    expect(res.status).toBe(401);
  });

  test('18 províncias de Angola estão semeadas pelas migrações', async () => {
    const res = await request(app).get('/api/geography/provinces').set(auth(state.adminToken));
    expect(res.status).toBe(200);
    expect(res.body.provinces).toHaveLength(18);
    const nomes = res.body.provinces.map((p) => p.name);
    expect(nomes).toEqual(expect.arrayContaining(['Bengo', 'Benguela', 'Luanda', 'Huíla', 'Cabinda']));
  });

  test('criar município, comuna e bairro e rejeitar duplicados', async () => {
    const muni = await request(app).post('/api/geography/municipalities').set(auth(state.adminToken))
      .send({ name: 'Luanda', province_id: 'luanda', code: 'LDA-01' });
    expect(muni.status).toBe(201);
    expect(muni.body.municipality.name).toBe('Luanda');
    expect(muni.body.municipality.province_id).toBe('luanda');
    state.muniId = muni.body.municipality.id;

    const dupMuni = await request(app).post('/api/geography/municipalities').set(auth(state.adminToken))
      .send({ name: 'luanda', province_id: 'luanda' });
    expect(dupMuni.status).toBe(409);

    const provInvalida = await request(app).post('/api/geography/municipalities').set(auth(state.adminToken))
      .send({ name: 'Outro', province_id: 'provincia-inexistente' });
    expect(provInvalida.status).toBe(400);

    const comuna = await request(app).post('/api/geography/communes').set(auth(state.adminToken))
      .send({ name: 'Ingombota', municipality_id: state.muniId });
    expect(comuna.status).toBe(201);
    expect(comuna.body.commune.municipality_id).toBe(state.muniId);
    state.comId = comuna.body.commune.id;

    const dupComuna = await request(app).post('/api/geography/communes').set(auth(state.adminToken))
      .send({ name: 'INGOMBOTA', municipality_id: state.muniId });
    expect(dupComuna.status).toBe(409);

    const bairro = await request(app).post('/api/geography/neighborhoods').set(auth(state.adminToken))
      .send({ name: 'Ilha de Luanda', commune_id: state.comId });
    expect(bairro.status).toBe(201);
    expect(bairro.body.neighborhood.commune_id).toBe(state.comId);
    state.neiId = bairro.body.neighborhood.id;

    const dupBairro = await request(app).post('/api/geography/neighborhoods').set(auth(state.adminToken))
      .send({ name: 'Ilha de Luanda', commune_id: state.comId });
    expect(dupBairro.status).toBe(409);
  });

  test('listagens geográficas filtram por nível superior', async () => {
    const munis = await request(app).get('/api/geography/municipalities?province_id=luanda').set(auth(state.adminToken));
    expect(munis.status).toBe(200);
    expect(munis.body.municipalities.some((m) => m.id === state.muniId)).toBe(true);

    const comunas = await request(app).get(`/api/geography/communes?municipality_id=${state.muniId}`).set(auth(state.adminToken));
    expect(comunas.status).toBe(200);
    expect(comunas.body.communes.some((c) => c.id === state.comId && c.name === 'Ingombota')).toBe(true);

    const bairros = await request(app).get(`/api/geography/neighborhoods?commune_id=${state.comId}`).set(auth(state.adminToken));
    expect(bairros.status).toBe(200);
    expect(bairros.body.neighborhoods.some((b) => b.id === state.neiId && b.name === 'Ilha de Luanda')).toBe(true);
  });

  test('criar agente de registo com número automático e atualizar', async () => {
    const res = await request(app).post('/api/geography/agents').set(auth(state.adminToken)).send({
      full_name: 'Agente de Campo',
      phone_contact: '923111222',
      province_id: 'luanda',
      municipality_id: state.muniId,
      commune_id: state.comId,
      neighborhood_id: state.neiId,
    });
    expect(res.status).toBe(201);
    expect(res.body.agent.registration_number).toMatch(/^AG-[0-9A-F]{6}$/);
    expect(res.body.agent.province).toBe('Luanda');
    expect(res.body.agent.municipality).toBe('Luanda');
    expect(res.body.agent.commune).toBe('Ingombota');
    expect(res.body.agent.neighborhood).toBe('Ilha de Luanda');
    expect(res.body.agent.is_active).toBe(true);
    state.agentId = res.body.agent.id;

    const upd = await request(app).put(`/api/geography/agents/${state.agentId}`).set(auth(state.adminToken))
      .send({ full_name: 'Agente de Campo Atualizado', is_active: false });
    expect(upd.status).toBe(200);
    expect(upd.body.agent.full_name).toBe('Agente de Campo Atualizado');
    expect(upd.body.agent.is_active).toBe(false);

    const reativar = await request(app).put(`/api/geography/agents/${state.agentId}`).set(auth(state.adminToken))
      .send({ is_active: true });
    expect(reativar.status).toBe(200);
    expect(reativar.body.agent.is_active).toBe(true);
  });

  test('não é possível criar agente com número de registo duplicado', async () => {
    const registo = await request(app).post('/api/geography/agents').set(auth(state.adminToken))
      .send({ full_name: 'Agente Duplicado', registration_number: 'AG-FIXO01' });
    expect(registo.status).toBe(201);
    const dup = await request(app).post('/api/geography/agents').set(auth(state.adminToken))
      .send({ full_name: 'Outro Agente', registration_number: 'AG-FIXO01' });
    expect(dup.status).toBe(409);
  });
});

// ============================================================
describe('Utilizadores, papéis e RBAC', () => {
  test('administrador cria utilizador agente e rejeita duplicados/inválidos', async () => {
    const res = await request(app).post('/api/users').set(auth(state.adminToken)).send({
      email: 'agente.teste@sirabi.ao', password: 'Agente2026x', full_name: 'Agente de Teste', role: 'agent',
    });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('agent');
    expect(res.body.user.email).toBe('agente.teste@sirabi.ao');
    expect(res.body.user.password_hash).toBeUndefined();
    state.agentUserId = res.body.user.id;

    const dup = await request(app).post('/api/users').set(auth(state.adminToken)).send({
      email: 'agente.teste@sirabi.ao', password: 'Agente2026x', full_name: 'Duplicado', role: 'agent',
    });
    expect(dup.status).toBe(409);

    const fraca = await request(app).post('/api/users').set(auth(state.adminToken)).send({
      email: 'fraco@sirabi.ao', password: 'curta', full_name: 'Password Fraca', role: 'agent',
    });
    expect(fraca.status).toBe(400);

    const papelInvalido = await request(app).post('/api/users').set(auth(state.adminToken)).send({
      email: 'papel@sirabi.ao', password: 'Valida2026x', full_name: 'Papel Inválido', role: 'hacker',
    });
    expect(papelInvalido.status).toBe(400);

    const emailInvalido = await request(app).post('/api/users').set(auth(state.adminToken)).send({
      email: 'invalido', password: 'Valida2026x', full_name: 'Email Inválido', role: 'agent',
    });
    expect(emailInvalido.status).toBe(400);
  });

  test('agente autentica-se e fica limitado às suas permissões (403 onde não tem acesso)', async () => {
    const login = await request(app).post('/api/auth/login').send({ email: 'agente.teste@sirabi.ao', password: 'Agente2026x' });
    expect(login.status).toBe(200);
    expect(login.body.user.role).toBe('agent');
    expect(login.body.permissions).toEqual(expect.arrayContaining(['citizen:create', 'citizen:read', 'process:create', 'geography:read']));
    expect(login.body.permissions).not.toContain('user:manage');
    expect(login.body.permissions).not.toContain('geography:manage');
    state.agentToken = login.body.token;

    expect((await request(app).get('/api/users').set(auth(state.agentToken))).status).toBe(403);
    expect((await request(app).post('/api/users').set(auth(state.agentToken)).send({ email: 'x@sirabi.ao', password: 'Teste2026x', full_name: 'X Y Z', role: 'agent' })).status).toBe(403);
    expect((await request(app).get('/api/users/meta/roles').set(auth(state.agentToken))).status).toBe(403);
    expect((await request(app).post('/api/geography/municipalities').set(auth(state.agentToken)).send({ name: 'X', province_id: 'luanda' })).status).toBe(403);
    expect((await request(app).post('/api/geography/agents').set(auth(state.agentToken)).send({ full_name: 'Sem Permissão' })).status).toBe(403);

    const agentes = await request(app).get('/api/geography/agents').set(auth(state.agentToken));
    expect(agentes.status).toBe(200);
    expect(agentes.body.agents.some((a) => a.id === state.agentId)).toBe(true);
  });

  test('listar utilizadores e papéis/permissões (5 papéis, superadmin *)', async () => {
    const users = await request(app).get('/api/users').set(auth(state.adminToken));
    expect(users.status).toBe(200);
    const emails = users.body.users.map((u) => u.email);
    expect(emails).toEqual(expect.arrayContaining([ADMIN_EMAIL, 'agente.teste@sirabi.ao']));
    expect(users.body.users.some((u) => 'password_hash' in u)).toBe(false);

    const roles = await request(app).get('/api/users/meta/roles').set(auth(state.adminToken));
    expect(roles.status).toBe(200);
    expect(roles.body.roles).toHaveLength(5);
    const superadmin = roles.body.roles.find((r) => r.name === 'superadmin');
    const admin = roles.body.roles.find((r) => r.name === 'admin');
    const agent = roles.body.roles.find((r) => r.name === 'agent');
    expect(superadmin.permissions).toEqual(['*']);
    expect(admin.permissions).toEqual(expect.arrayContaining(['user:manage', 'geography:manage', 'audit:read']));
    expect(agent.permissions).not.toContain('user:read');
    expect(agent.permissions).not.toContain('audit:read');
    expect(agent.permissions).not.toContain('geography:manage');
  });

  test('administrador não pode alterar o seu próprio papel nem desativar a própria conta', async () => {
    const papel = await request(app).put(`/api/users/${state.adminId}`).set(auth(state.adminToken)).send({ role: 'admin' });
    expect(papel.status).toBe(400);
    const desativar = await request(app).put(`/api/users/${state.adminId}`).set(auth(state.adminToken)).send({ is_active: false });
    expect(desativar.status).toBe(400);
  });

  test('atualizar utilizador, desativar conta e impedir login de conta inativa', async () => {
    const upd = await request(app).put(`/api/users/${state.agentUserId}`).set(auth(state.adminToken)).send({ full_name: 'Agente de Teste Atualizado' });
    expect(upd.status).toBe(200);
    expect(upd.body.user.full_name).toBe('Agente de Teste Atualizado');

    const criar = await request(app).post('/api/users').set(auth(state.adminToken)).send({
      email: 'inativo.teste@sirabi.ao', password: 'Inativo2026x', full_name: 'Utilizador Inativo', role: 'agent',
    });
    expect(criar.status).toBe(201);
    state.inativoId = criar.body.user.id;
    expect((await request(app).post('/api/auth/login').send({ email: 'inativo.teste@sirabi.ao', password: 'Inativo2026x' })).status).toBe(200);

    const desativar = await request(app).put(`/api/users/${state.inativoId}`).set(auth(state.adminToken)).send({ is_active: false });
    expect(desativar.status).toBe(200);
    const loginInativo = await request(app).post('/api/auth/login').send({ email: 'inativo.teste@sirabi.ao', password: 'Inativo2026x' });
    expect(loginInativo.status).toBe(403);

    const reativar = await request(app).put(`/api/users/${state.inativoId}`).set(auth(state.adminToken)).send({ is_active: true });
    expect(reativar.status).toBe(200);
    expect((await request(app).post('/api/auth/login').send({ email: 'inativo.teste@sirabi.ao', password: 'Inativo2026x' })).status).toBe(200);
  });

  test('alteração de palavra-passe passa a exigir a nova palavra-passe', async () => {
    const criar = await request(app).post('/api/users').set(auth(state.adminToken)).send({
      email: 'mudanca.teste@sirabi.ao', password: 'Mudanca2026x', full_name: 'Utilizador Mudança', role: 'auditor',
    });
    expect(criar.status).toBe(201);
    const id = criar.body.user.id;
    const alterar = await request(app).put(`/api/users/${id}`).set(auth(state.adminToken)).send({ password: 'NovaSenha2026x' });
    expect(alterar.status).toBe(200);
    expect((await request(app).post('/api/auth/login').send({ email: 'mudanca.teste@sirabi.ao', password: 'Mudanca2026x' })).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: 'mudanca.teste@sirabi.ao', password: 'NovaSenha2026x' })).status).toBe(200);
  });

  test('auditor: apenas leitura (cidadãos, processos, geografia, relatórios, auditoria)', async () => {
    const criar = await request(app).post('/api/users').set(auth(state.adminToken)).send({
      email: 'auditor.teste@sirabi.ao', password: 'Auditor2026x', full_name: 'Auditor de Teste', role: 'auditor',
    });
    expect(criar.status).toBe(201);
    const login = await request(app).post('/api/auth/login').send({ email: 'auditor.teste@sirabi.ao', password: 'Auditor2026x' });
    expect(login.status).toBe(200);
    state.auditorToken = login.body.token;

    expect((await request(app).get('/api/citizens').set(auth(state.auditorToken))).status).toBe(200);
    expect((await request(app).get('/api/processes').set(auth(state.auditorToken))).status).toBe(200);
    expect((await request(app).get('/api/dashboard/stats').set(auth(state.auditorToken))).status).toBe(200);
    expect((await request(app).get('/api/geography/provinces').set(auth(state.auditorToken))).status).toBe(200);
    expect((await request(app).get('/api/reports/summary').set(auth(state.auditorToken))).status).toBe(200);
    expect((await request(app).get('/api/audit?limit=5').set(auth(state.auditorToken))).status).toBe(200);

    const criarCidadao = await request(app).post('/api/citizens').set(auth(state.auditorToken)).send({
      full_name: 'Bloqueado Auditor', sex: 'M', date_of_birth: isoDateYearsAgo(30), documentary_situation: 'never_had_bi', current_province: 'luanda',
    });
    expect(criarCidadao.status).toBe(403);
    expect((await request(app).get('/api/reports/citizens?format=csv').set(auth(state.auditorToken))).status).toBe(403);
    expect((await request(app).get('/api/users').set(auth(state.auditorToken))).status).toBe(403);
    expect((await request(app).post('/api/geography/municipalities').set(auth(state.auditorToken)).send({ name: 'Y', province_id: 'luanda' })).status).toBe(403);
  });
});

// ============================================================
describe('Cidadãos: idade ≥ 18, duplicados, pesquisa e consentimentos', () => {
  beforeAll(() => {
    state.adultDob = isoDateYearsAgo(30);
    state.expectedAge = calculateAge(new Date(`${state.adultDob}T00:00:00.000Z`));
    state.citizenName = `Cidadão Teste ${Date.now()}`;
  });

  test('bloqueia o registo de menores de 18 anos com mensagem explicativa', async () => {
    const res = await request(app).post('/api/citizens').set(auth(state.agentToken)).send({
      full_name: 'Menor de Idade', sex: 'M', date_of_birth: isoDateYearsAgo(10), documentary_situation: 'never_had_bi', current_province: 'luanda',
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/18/);
    expect(res.body.details && res.body.details.code).toBe('AGE_UNDER_18');
  });

  test('rejeita data de nascimento futura e dados obrigatórios inválidos', async () => {
    const futureYear = new Date().getFullYear() + 1;
    const futura = await request(app).post('/api/citizens').set(auth(state.agentToken)).send({
      full_name: 'Data Futura', sex: 'M', date_of_birth: `${futureYear}-01-01`, documentary_situation: 'never_had_bi', current_province: 'luanda',
    });
    expect(futura.status).toBe(400);

    const semNome = await request(app).post('/api/citizens').set(auth(state.agentToken)).send({
      sex: 'M', date_of_birth: state.adultDob, documentary_situation: 'never_had_bi', current_province: 'luanda',
    });
    expect(semNome.status).toBe(400);

    const telefoneInvalido = await request(app).post('/api/citizens').set(auth(state.agentToken)).send({
      full_name: 'Telefone Inválido', sex: 'M', date_of_birth: state.adultDob, documentary_situation: 'never_had_bi',
      current_province: 'luanda', phone_contact: '123',
    });
    expect(telefoneInvalido.status).toBe(400);

    const provinciaInvalida = await request(app).post('/api/citizens').set(auth(state.agentToken)).send({
      full_name: 'Província Inválida', sex: 'M', date_of_birth: state.adultDob, documentary_situation: 'never_had_bi',
      current_province: 'provincia-que-nao-existe',
    });
    expect(provinciaInvalida.status).toBe(400);
  });

  test('regista adulto com idade calculada no servidor e hierarquia geográfica validada', async () => {
    const res = await request(app).post('/api/citizens').set(auth(state.agentToken)).send({
      full_name: state.citizenName,
      sex: 'M',
      date_of_birth: state.adultDob,
      marital_status: 'solteiro',
      documentary_situation: 'never_had_bi',
      phone_contact: '923456789',
      current_province: 'luanda',
      current_municipality: state.muniId,
      current_commune: state.comId,
      current_neighborhood: state.neiId,
      dependents_count: '',
      vulnerability_status: false,
      registered_by: state.agentId,
    });
    expect(res.status).toBe(201);
    const c = res.body.citizen;
    expect(c.internal_id).toMatch(/^SIRABI-[0-9A-F]{8}$/);
    expect(c.full_name).toBe(state.citizenName);
    expect(c.calculated_age).toBe(state.expectedAge);
    expect(c.date_of_birth).toBe(state.adultDob);
    expect(c.current_province).toBe('Luanda');
    expect(c.current_municipality).toBe('Luanda');
    expect(c.current_commune).toBe('Ingombota');
    expect(c.current_neighborhood).toBe('Ilha de Luanda');
    expect(c.registered_by).toContain('Agente de Campo');
    expect(c.is_duplicate_detected).toBe(false);
    expect(c.duplicate_candidates).toEqual([]);
    state.citizenId = c.id;

    const detalheInicial = await request(app).get(`/api/citizens/${c.id}`).set(auth(state.adminToken));
    expect(detalheInicial.status).toBe(200);
    expect(detalheInicial.body.citizen.processes).toEqual([]);
    expect(detalheInicial.body.citizen.consents).toEqual([]);
  });

  test('check-duplicates deteta coincidência e ignora o próprio registo com exclude_id', async () => {
    const deteta = await request(app).post('/api/citizens/check-duplicates').set(auth(state.agentToken))
      .send({ full_name: state.citizenName, date_of_birth: state.adultDob });
    expect(deteta.status).toBe(200);
    expect(deteta.body.has_duplicates).toBe(true);
    expect(deteta.body.duplicates.some((d) => d.id === state.citizenId)).toBe(true);

    const exclui = await request(app).post('/api/citizens/check-duplicates').set(auth(state.agentToken))
      .send({ full_name: state.citizenName, date_of_birth: state.adultDob, exclude_id: state.citizenId });
    expect(exclui.status).toBe(200);
    expect(exclui.body.has_duplicates).toBe(false);

    const porTelefone = await request(app).post('/api/citizens/check-duplicates').set(auth(state.agentToken))
      .send({ full_name: 'Nome Diferente', date_of_birth: isoDateYearsAgo(31), phone_contact: '923456789' });
    expect(porTelefone.status).toBe(200);
    expect(porTelefone.body.has_duplicates).toBe(true);
  });

  test('duplicado é sinalizado mas não bloqueado nem eliminado automaticamente', async () => {
    const res = await request(app).post('/api/citizens').set(auth(state.agentToken)).send({
      full_name: state.citizenName, sex: 'M', date_of_birth: state.adultDob, marital_status: 'solteiro',
      documentary_situation: 'lost_bi', current_province: 'luanda',
    });
    expect(res.status).toBe(201);
    expect(res.body.citizen.is_duplicate_detected).toBe(true);
    expect(res.body.citizen.duplicate_candidates).toEqual(expect.arrayContaining([state.citizenId]));
    expect(typeof res.body.duplicate_warning).toBe('string');
    expect(res.body.duplicate_warning.length).toBeGreaterThan(0);
    expect(res.body.citizen.calculated_age).toBe(state.expectedAge);
    state.dupId = res.body.citizen.id;

    const original = await request(app).get(`/api/citizens/${state.citizenId}`).set(auth(state.adminToken));
    expect(original.status).toBe(200);
    expect(original.body.citizen.id).toBe(state.citizenId);
  });

  test('listagem com pesquisa, filtros e paginação', async () => {
    const busca = await request(app).get(`/api/citizens?search=${encodeURIComponent(state.citizenName)}&limit=10`).set(auth(state.adminToken));
    expect(busca.status).toBe(200);
    expect(busca.body.citizens.length).toBeGreaterThanOrEqual(2);
    expect(busca.body.pagination.total).toBeGreaterThanOrEqual(2);
    expect(busca.body.pagination.page).toBe(1);

    const filtro = await request(app).get(`/api/citizens?sex=M&province=luanda&duplicate=true&age_min=18&age_max=120`).set(auth(state.adminToken));
    expect(filtro.status).toBe(200);
    expect(filtro.body.citizens.some((c) => c.id === state.dupId)).toBe(true);
    expect(filtro.body.citizens.every((c) => c.is_duplicate_detected === true)).toBe(true);

    const paginado = await request(app).get('/api/citizens?limit=1&page=2&sort_by=full_name&sort_dir=asc').set(auth(state.adminToken));
    expect(paginado.status).toBe(200);
    expect(paginado.body.citizens).toHaveLength(1);
    expect(paginado.body.pagination.pages).toBeGreaterThanOrEqual(2);

    const paramInvalido = await request(app).get('/api/citizens?sex=X').set(auth(state.adminToken));
    expect(paramInvalido.status).toBe(400);
  });

  test('detalhe, atualização, bloqueio de atualização para menor e consentimento', async () => {
    const detalhe = await request(app).get(`/api/citizens/${state.citizenId}`).set(auth(state.adminToken));
    expect(detalhe.status).toBe(200);
    expect(detalhe.body.citizen.full_name).toBe(state.citizenName);
    expect(detalhe.body.citizen.registered_by_user).toBeTruthy();

    const atualizar = await request(app).put(`/api/citizens/${state.citizenId}`).set(auth(state.agentToken))
      .send({ phone_contact: '924456789', administrative_notes: 'Nota de teste' });
    expect(atualizar.status).toBe(200);
    expect(atualizar.body.citizen.phone_contact).toBe('924456789');
    expect(atualizar.body.citizen.administrative_notes).toBe('Nota de teste');

    const paraMenor = await request(app).put(`/api/citizens/${state.citizenId}`).set(auth(state.agentToken))
      .send({ date_of_birth: isoDateYearsAgo(12) });
    expect(paraMenor.status).toBe(400);
    expect(paraMenor.body.error).toMatch(/18/);
    expect(paraMenor.body.details && paraMenor.body.details.code).toBe('AGE_UNDER_18');

    const inexistente = await request(app).get('/api/citizens/nao-existe').set(auth(state.adminToken));
    expect(inexistente.status).toBe(404);

    const consentimento = await request(app).post(`/api/citizens/${state.citizenId}/consents`).set(auth(state.agentToken))
      .send({ consent_type: 'data_processing', purpose: 'Registo e acompanhamento SIRABI' });
    expect(consentimento.status).toBe(201);
    expect(consentimento.body.consent.consent_type).toBe('data_processing');
    expect(consentimento.body.consent.citizen_id).toBe(state.citizenId);

    const consentimentoInvalido = await request(app).post(`/api/citizens/${state.citizenId}/consents`).set(auth(state.agentToken))
      .send({ consent_type: 'invalido', purpose: 'Teste' });
    expect(consentimentoInvalido.status).toBe(400);
  });

  test('pesquisa avançada exige pelo menos um critério e devolve resultados', async () => {
    const vazia = await request(app).post('/api/citizens/search').set(auth(state.adminToken)).send({});
    expect(vazia.status).toBe(400);

    const res = await request(app).post('/api/citizens/search').set(auth(state.adminToken))
      .send({ name: state.citizenName, province_id: 'luanda' });
    expect(res.status).toBe(200);
    expect(res.body.total).toBeGreaterThanOrEqual(2);
    expect(res.body.results.every((c) => c.current_province === 'Luanda')).toBe(true);
  });
});

// ============================================================
describe('Processos de BI e atividades de acompanhamento', () => {
  test('criar processo, impedir segundo processo ativo e validar estados', async () => {
    const invalido = await request(app).post('/api/processes').set(auth(state.agentToken)).send({ citizen_id: 'nao-existe' });
    expect(invalido.status).toBe(404);
    const semCidadao = await request(app).post('/api/processes').set(auth(state.agentToken)).send({});
    expect(semCidadao.status).toBe(400);

    const res = await request(app).post('/api/processes').set(auth(state.agentToken))
      .send({ citizen_id: state.citizenId, status: 'necessita_orientacao', notes_text: 'Primeiro contacto', start_agent_id: state.agentId });
    expect(res.status).toBe(201);
    expect(res.body.process.status).toBe('necessita_orientacao');
    expect(res.body.process.citizen_id).toBe(state.citizenId);
    expect(res.body.process.citizen_name).toBe(state.citizenName);
    state.procId = res.body.process.id;

    const segundoAtivo = await request(app).post('/api/processes').set(auth(state.agentToken))
      .send({ citizen_id: state.citizenId, status: 'processo_iniciado' });
    expect(segundoAtivo.status).toBe(409);
  });

  test('atualizar estado, registar atividade, encerrar com motivo e concluir com bi_obtido', async () => {
    const estadoInvalido = await request(app).put(`/api/processes/${state.procId}`).set(auth(state.agentToken)).send({ status: 'estado-desconhecido' });
    expect(estadoInvalido.status).toBe(400);

    const atualizar = await request(app).put(`/api/processes/${state.procId}`).set(auth(state.agentToken))
      .send({ status: 'em_acompanhamento', notes_text: 'Em acompanhamento', current_step: 'Recolha de documentos' });
    expect(atualizar.status).toBe(200);
    expect(atualizar.body.process.status).toBe('em_acompanhamento');
    expect(atualizar.body.process.notes_text).toBe('Em acompanhamento');

    const atividade = await request(app).post(`/api/processes/${state.procId}/activities`).set(auth(state.agentToken))
      .send({ activity_type: 'contact_attempt', description: 'Contacto telefónico realizado' });
    expect(atividade.status).toBe(201);
    expect(atividade.body.activity.activity_type).toBe('contact_attempt');
    expect(atividade.body.activity.process_id).toBe(state.procId);

    const atividadeInvalida = await request(app).post(`/api/processes/${state.procId}/activities`).set(auth(state.agentToken))
      .send({ activity_type: 'invalido', description: 'X' });
    expect(atividadeInvalida.status).toBe(400);

    const atividadeSemProcesso = await request(app).post('/api/processes/nao-existe/activities').set(auth(state.agentToken))
      .send({ activity_type: 'note', description: 'X' });
    expect(atividadeSemProcesso.status).toBe(404);

    const encerrarSemMotivo = await request(app).put(`/api/processes/${state.procId}`).set(auth(state.agentToken)).send({ status: 'encerrado' });
    expect(encerrarSemMotivo.status).toBe(400);

    const encerrar = await request(app).put(`/api/processes/${state.procId}`).set(auth(state.agentToken))
      .send({ status: 'encerrado', process_end_reason: 'Desistência do cidadão' });
    expect(encerrar.status).toBe(200);
    expect(encerrar.body.process.status).toBe('encerrado');
    expect(encerrar.body.process.process_end_date).toBeTruthy();
    expect(encerrar.body.process.process_end_reason).toBe('Desistência do cidadão');

    // Após estado terminal é possível abrir novo processo
    const novo = await request(app).post('/api/processes').set(auth(state.agentToken))
      .send({ citizen_id: state.citizenId, status: 'documentacao_preparatoria' });
    expect(novo.status).toBe(201);
    expect(novo.body.process.status_history).toHaveLength(1);
    expect(novo.body.process.status_history[0]).toMatchObject({ from: null, to: 'documentacao_preparatoria' });
    state.proc2Id = novo.body.process.id;

    // Transição inválida é recusada com código INVALID_TRANSITION
    const transicaoInvalida = await request(app).put(`/api/processes/${state.proc2Id}`).set(auth(state.agentToken))
      .send({ status: 'necessita_orientacao' });
    expect(transicaoInvalida.status).toBe(400);
    expect(transicaoInvalida.body.details && transicaoInvalida.body.details.code).toBe('INVALID_TRANSITION');

    // Caminho válido: documentacao_preparatoria -> processo_iniciado -> bi_obtido
    const iniciar = await request(app).put(`/api/processes/${state.proc2Id}`).set(auth(state.agentToken))
      .send({ status: 'processo_iniciado', current_step: 'Processo entregue ao serviço' });
    expect(iniciar.status).toBe(200);
    expect(iniciar.body.process.status).toBe('processo_iniciado');

    const concluir = await request(app).put(`/api/processes/${state.proc2Id}`).set(auth(state.agentToken))
      .send({ status: 'bi_obtido' });
    expect(concluir.status).toBe(200);
    expect(concluir.body.process.status).toBe('bi_obtido');
    expect(concluir.body.process.completion_date).toBeTruthy();
    expect(concluir.body.process.bi_issued_date).toBeTruthy();
    expect(concluir.body.process.status_history).toHaveLength(3);
    expect(concluir.body.process.status_history.map((h) => h.to)).toEqual(['documentacao_preparatoria', 'processo_iniciado', 'bi_obtido']);
    expect(concluir.body.process.status_history[2]).toMatchObject({ from: 'processo_iniciado', to: 'bi_obtido', by_user_email: 'agente.teste@sirabi.ao' });
    expect(concluir.body.process.updated_by).toBe('Agente de Teste Atualizado');

    // Estado terminal não permite novas transições
    const posTerminal = await request(app).put(`/api/processes/${state.proc2Id}`).set(auth(state.agentToken))
      .send({ status: 'em_acompanhamento' });
    expect(posTerminal.status).toBe(400);
    expect(posTerminal.body.details && posTerminal.body.details.code).toBe('PROCESS_TERMINAL');
  });

  test('bi_obtido sincroniza a situação documental do cidadão e listagens refletem processos', async () => {
    const cidadao = await request(app).get(`/api/citizens/${state.citizenId}`).set(auth(state.adminToken));
    expect(cidadao.status).toBe(200);
    expect(cidadao.body.citizen.documentary_situation).toBe('bi_obtido');
    expect(cidadao.body.citizen.processes).toHaveLength(2);
    expect(cidadao.body.citizen.consents).toHaveLength(1);

    const porEstado = await request(app).get('/api/processes?status=bi_obtido').set(auth(state.adminToken));
    expect(porEstado.status).toBe(200);
    expect(porEstado.body.processes.some((p) => p.id === state.proc2Id)).toBe(true);
    expect(porEstado.body.processes.every((p) => p.status === 'bi_obtido')).toBe(true);

    const detalhe = await request(app).get(`/api/processes/${state.procId}`).set(auth(state.adminToken));
    expect(detalhe.status).toBe(200);
    expect(detalhe.body.process.activities).toHaveLength(1);
    expect(detalhe.body.process.activities[0].description).toBe('Contacto telefónico realizado');
    expect(detalhe.body.process.start_agent).toContain('Agente de Campo');

    const porCidadao = await request(app).get(`/api/processes?citizen_id=${state.citizenId}`).set(auth(state.adminToken));
    expect(porCidadao.status).toBe(200);
    expect(porCidadao.body.processes).toHaveLength(2);

    const porSituacao = await request(app).get('/api/citizens?documentary_situation=bi_obtido').set(auth(state.adminToken));
    expect(porSituacao.status).toBe(200);
    expect(porSituacao.body.citizens.some((c) => c.id === state.citizenId)).toBe(true);
  });
});

// ============================================================
describe('Dashboard, relatórios, auditoria e eliminação', () => {
  test('dashboard estatístico reflete os dados reais', async () => {
    const res = await request(app).get('/api/dashboard/stats').set(auth(state.adminToken));
    expect(res.status).toBe(200);
    const s = res.body.stats;
    expect(s.total_citizens).toBe(2);
    expect(s.citizens_with_bi).toBe(1);
    expect(s.citizens_without_bi).toBe(1);
    expect(s.processes_total).toBe(2);
    expect(s.completed_processes).toBe(1);
    expect(s.active_processes).toBe(0);
    expect(s.by_sex.M).toBe(2);
    expect(s.by_situation.bi_obtido).toBe(1);
    expect(s.by_situation.lost_bi).toBe(1);
    expect(s.by_province).toEqual(expect.arrayContaining([{ name: 'Luanda', count: 2 }]));
    expect(s.by_process_status.bi_obtido).toBe(1);
    expect(s.by_process_status.encerrado).toBe(1);
    expect(s.recent_registrations).toHaveLength(6);
    expect(s.recent_citizens.length).toBeGreaterThanOrEqual(2);
    expect(s.generated_at).toBeTruthy();
  });

  test('relatórios CSV e Excel de cidadãos e processos, e formato inválido', async () => {
    const csv = await request(app)
      .get(`/api/reports/citizens?format=csv&search=${encodeURIComponent(state.citizenName)}`)
      .set(auth(state.adminToken));
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.headers['content-disposition']).toMatch(/attachment; filename="sirabi-cidadaos-.*\.csv"/);
    const csvBody = bodyText(csv);
    expect(csvBody.charCodeAt(0)).toBe(0xfeff);
    expect(csvBody).toContain('Nº Interno');
    expect(csvBody).toContain(state.citizenName);
    expect(csvBody).toContain('BI obtido');
    expect(csvBody).toContain('Perdeu o BI');
    expect(csvBody).toContain(';');

    const xls = await request(app).get('/api/reports/citizens?format=xls').set(auth(state.adminToken));
    expect(xls.status).toBe(200);
    expect(xls.headers['content-type']).toMatch(/application\/vnd\.ms-excel/);
    expect(bodyText(xls)).toContain('<Workbook');
    expect(bodyText(xls)).toContain(state.citizenName);

    const procCsv = await request(app).get('/api/reports/processes?format=csv').set(auth(state.adminToken));
    expect(procCsv.status).toBe(200);
    const procBody = bodyText(procCsv);
    expect(procBody).toContain('Nº Interno do Cidadão');
    expect(procBody).toContain('BI obtido');
    expect(procBody).toContain(state.citizenName);

    const procXls = await request(app).get('/api/reports/processes?format=xls').set(auth(state.adminToken));
    expect(procXls.status).toBe(200);
    expect(bodyText(procXls)).toContain('<Workbook');

    const invalido = await request(app).get('/api/reports/citizens?format=pdf').set(auth(state.adminToken));
    expect(invalido.status).toBe(400);
  });

  test('relatório resumo coincide com os totais reais', async () => {
    const res = await request(app).get('/api/reports/summary').set(auth(state.adminToken));
    expect(res.status).toBe(200);
    const s = res.body.summary;
    expect(s.total_citizens).toBe(2);
    expect(s.total_processes).toBe(2);
    expect(s.by_province).toEqual([{ name: 'Luanda', count: 2 }]);
    expect(s.by_status).toEqual(expect.arrayContaining([
      { code: 'bi_obtido', label: 'BI obtido', count: 1 },
      { code: 'encerrado', label: 'Encerrado', count: 1 },
    ]));
    expect(s.by_situation).toEqual(expect.arrayContaining([
      { code: 'bi_obtido', label: 'BI obtido', count: 1 },
      { code: 'lost_bi', label: 'Perdeu o BI', count: 1 },
    ]));
    expect(s.generated_at).toBeTruthy();
  });

  test('agente e auditor acedem a relatórios conforme permissões', async () => {
    expect((await request(app).get('/api/reports/citizens?format=csv').set(auth(state.agentToken))).status).toBe(200);
    expect((await request(app).get('/api/reports/processes?format=csv').set(auth(state.agentToken))).status).toBe(200);
    expect((await request(app).get('/api/reports/summary').set(auth(state.agentToken))).status).toBe(200);
  });

  test('auditoria registada, filtros, paginação e sem segredos nos detalhes', async () => {
    const res = await request(app).get('/api/audit?limit=100').set(auth(state.adminToken));
    expect(res.status).toBe(200);
    expect(res.body.logs.length).toBeGreaterThan(10);
    expect(res.body.pagination.total).toBeGreaterThan(10);
    const serialized = JSON.stringify(res.body.logs);
    expect(serialized).not.toContain('password_hash');
    expect(serialized).not.toContain('bcrypt');
    expect(serialized).not.toContain(ADMIN_PASSWORD);
    expect(res.body.logs.some((l) => l.action === 'LOGIN' && l.resource === 'auth')).toBe(true);

    const filtro = await request(app).get('/api/audit?action=CREATE&resource=citizens&limit=100').set(auth(state.adminToken));
    expect(filtro.status).toBe(200);
    expect(filtro.body.logs.length).toBeGreaterThanOrEqual(2);
    expect(filtro.body.logs.every((l) => l.action === 'CREATE' && l.resource === 'citizens')).toBe(true);

    const pag1 = await request(app).get('/api/audit?limit=2&page=1').set(auth(state.adminToken));
    const pag2 = await request(app).get('/api/audit?limit=2&page=2').set(auth(state.adminToken));
    expect(pag1.body.logs).toHaveLength(2);
    expect(pag2.body.logs).toHaveLength(2);
    expect(pag2.body.pagination.page).toBe(2);
    expect(pag1.body.logs[0].id).not.toBe(pag2.body.logs[0].id);

    const dataInvalida = await request(app).get('/api/audit?date_from=invalida').set(auth(state.adminToken));
    expect(dataInvalida.status).toBe(400);

    expect((await request(app).get('/api/audit').set(auth(state.agentToken))).status).toBe(403);
  });

  test('rota de diagnóstico protegida (apenas user:manage)', async () => {
    const admin = await request(app).get('/api/system/info').set(auth(state.adminToken));
    expect(admin.status).toBe(200);
    expect(admin.body.namespace).toBe(process.env.SURREAL_NS);
    expect(admin.body.database).toBe(process.env.SURREAL_DB);
    expect(admin.body.counts.citizens).toBe(2);
    expect(admin.body.counts.processes).toBe(2);
    expect((await request(app).get('/api/system/info').set(auth(state.agentToken))).status).toBe(403);
  });

  test('agente não pode eliminar cidadão (403); administrador elimina e cascata é registada', async () => {
    const negado = await request(app).delete(`/api/citizens/${state.dupId}`).set(auth(state.agentToken));
    expect(negado.status).toBe(403);

    const eliminarDup = await request(app).delete(`/api/citizens/${state.dupId}`).set(auth(state.adminToken));
    expect(eliminarDup.status).toBe(200);
    expect((await request(app).get(`/api/citizens/${state.dupId}`).set(auth(state.adminToken))).status).toBe(404);

    const eliminarPrincipal = await request(app).delete(`/api/citizens/${state.citizenId}`).set(auth(state.adminToken));
    expect(eliminarPrincipal.status).toBe(200);
    expect((await request(app).get(`/api/citizens/${state.citizenId}`).set(auth(state.adminToken))).status).toBe(404);
    expect((await request(app).get(`/api/processes/${state.procId}`).set(auth(state.adminToken))).status).toBe(404);
    expect((await request(app).get(`/api/processes/${state.proc2Id}`).set(auth(state.adminToken))).status).toBe(404);

    const stats = await request(app).get('/api/dashboard/stats').set(auth(state.adminToken));
    expect(stats.body.stats.total_citizens).toBe(0);
    expect(stats.body.stats.processes_total).toBe(0);

    const auditoria = await request(app).get('/api/audit?action=DELETE&resource=citizens&limit=20').set(auth(state.adminToken));
    expect(auditoria.status).toBe(200);
    expect(auditoria.body.logs.length).toBeGreaterThanOrEqual(2);
    expect(auditoria.body.logs.some((l) => l.resource_id === state.citizenId && l.details && l.details.processes_removed === 2)).toBe(true);
  });

  test('logout regista auditoria', async () => {
    const res = await request(app).post('/api/auth/logout').set(auth(state.agentToken));
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

// ============================================================
// Sessões revogáveis, perfil e recuperação de palavra-passe
// ============================================================
const fsTest = require('fs');
const pathTest = require('path');
const cryptoTest = require('crypto');
const { queryAll: dbQueryAll } = require('../src/db');

function binaryResponse(req) {
  return req.buffer(true).parse((res, cb) => {
    const chunks = [];
    res.on('data', (c) => chunks.push(Buffer.from(c)));
    res.on('end', () => cb(null, Buffer.concat(chunks)));
  });
}

describe('Sessões revogáveis, perfil e recuperação de palavra-passe', () => {
  beforeAll(() => {
    state.tempEmail = `sessao.${Date.now()}@sirabi.ao`;
    state.tempPassword = 'SessaoInicial2026!';
  });

  test('cria utilizador de teste, edita o próprio perfil e revoga sessões ao alterar a palavra-passe', async () => {
    const criar = await request(app).post('/api/users').set(auth(state.adminToken)).send({
      email: state.tempEmail, password: state.tempPassword, full_name: 'Utilizador Sessão', role: 'agent',
    });
    expect(criar.status).toBe(201);
    state.tempUserId = criar.body.user.id;

    const login1 = await request(app).post('/api/auth/login').send({ email: state.tempEmail, password: state.tempPassword });
    expect(login1.status).toBe(200);
    const token1 = login1.body.token;
    const login2 = await request(app).post('/api/auth/login').send({ email: state.tempEmail, password: state.tempPassword });
    expect(login2.status).toBe(200);
    const token2 = login2.body.token;

    const perfil = await request(app).put('/api/auth/me').set(auth(token1)).send({ full_name: 'Utilizador Sessão Atualizado' });
    expect(perfil.status).toBe(200);
    expect(perfil.body.user.full_name).toBe('Utilizador Sessão Atualizado');

    const perfilVazio = await request(app).put('/api/auth/me').set(auth(token1)).send({ full_name: '  ' });
    expect(perfilVazio.status).toBe(400);

    const errada = await request(app).put('/api/auth/password').set(auth(token1)).send({
      current_password: 'PalavraErrada2026!', new_password: 'SessaoNova2026!',
    });
    expect(errada.status).toBe(400);

    const fraca = await request(app).put('/api/auth/password').set(auth(token1)).send({
      current_password: state.tempPassword, new_password: 'curta',
    });
    expect(fraca.status).toBe(400);

    const igual = await request(app).put('/api/auth/password').set(auth(token1)).send({
      current_password: state.tempPassword, new_password: state.tempPassword,
    });
    expect(igual.status).toBe(400);

    const alterada = await request(app).put('/api/auth/password').set(auth(token1)).send({
      current_password: state.tempPassword, new_password: 'SessaoNova2026!',
    });
    expect(alterada.status).toBe(200);
    expect(alterada.body.success).toBe(true);

    // Ambas as sessões anteriores ficam revogadas
    for (const token of [token1, token2]) {
      const me = await request(app).get('/api/auth/me').set(auth(token));
      expect(me.status).toBe(401);
      expect(me.body.error).toMatch(/revogada/i);
    }
    const antiga = await request(app).post('/api/auth/login').send({ email: state.tempEmail, password: state.tempPassword });
    expect(antiga.status).toBe(401);
    const nova = await request(app).post('/api/auth/login').send({ email: state.tempEmail, password: 'SessaoNova2026!' });
    expect(nova.status).toBe(200);
    state.tempPassword = 'SessaoNova2026!';
    state.tempUserToken = nova.body.token;
  });

  test('recuperação de palavra-passe: email genérico, token de uso único, expiração e revogação', async () => {
    const invalido = await request(app).post('/api/auth/forgot-password').send({ email: 'nao-e-email' });
    expect(invalido.status).toBe(400);

    const desconhecido = await request(app).post('/api/auth/forgot-password').send({ email: 'desconhecido@sirabi.ao' });
    expect(desconhecido.status).toBe(200);
    expect(desconhecido.body.success).toBe(true);
    expect(desconhecido.body.dev_reset_token).toBeUndefined();

    const pedido = await request(app).post('/api/auth/forgot-password').send({ email: state.tempEmail });
    expect(pedido.status).toBe(200);
    expect(typeof pedido.body.dev_reset_token).toBe('string');
    expect(pedido.body.dev_reset_token).toMatch(/^[a-f0-9]{64}$/);
    const tokenReset = pedido.body.dev_reset_token;

    // Apenas o hash SHA-256 fica guardado na base de dados
    const guardados = await dbQueryAll('SELECT token_hash FROM password_reset_tokens WHERE user = type::record("users", $id)', { id: state.tempUserId });
    expect(guardados).toHaveLength(1);
    expect(guardados[0].token_hash).toBe(cryptoTest.createHash('sha256').update(tokenReset).digest('hex'));
    expect(guardados[0].token_hash).not.toBe(tokenReset);

    const tokenInvalido = await request(app).post('/api/auth/reset-password').send({ token: 'a'.repeat(64), password: 'OutraSenha2027!' });
    expect(tokenInvalido.status).toBe(400);

    const passwordFraca = await request(app).post('/api/auth/reset-password').send({ token: tokenReset, password: 'semnumero' });
    expect(passwordFraca.status).toBe(400);

    const redefinir = await request(app).post('/api/auth/reset-password').send({ token: tokenReset, password: 'RepostaSenha2027!' });
    expect(redefinir.status).toBe(200);
    expect(redefinir.body.success).toBe(true);

    const repetido = await request(app).post('/api/auth/reset-password').send({ token: tokenReset, password: 'OutraMais2028!' });
    expect(repetido.status).toBe(400);

    // A sessão emitida antes da reposição fica revogada
    const antigo = await request(app).get('/api/auth/me').set(auth(state.tempUserToken));
    expect(antigo.status).toBe(401);

    const loginAntigo = await request(app).post('/api/auth/login').send({ email: state.tempEmail, password: state.tempPassword });
    expect(loginAntigo.status).toBe(401);
    const loginNovo = await request(app).post('/api/auth/login').send({ email: state.tempEmail, password: 'RepostaSenha2027!' });
    expect(loginNovo.status).toBe(200);
    state.tempPassword = 'RepostaSenha2027!';
    state.tempUserToken = loginNovo.body.token;

    // Token expirado é recusado
    const pedido2 = await request(app).post('/api/auth/forgot-password').send({ email: state.tempEmail });
    expect(pedido2.status).toBe(200);
    const expiradoToken = pedido2.body.dev_reset_token;
    await dbQueryAll('UPDATE password_reset_tokens SET expires_at = $past WHERE token_hash = $hash', {
      past: new Date(Date.now() - 60 * 1000),
      hash: cryptoTest.createHash('sha256').update(expiradoToken).digest('hex'),
    });
    const expirado = await request(app).post('/api/auth/reset-password').send({ token: expiradoToken, password: 'NaoDevePassar2028!' });
    expect(expirado.status).toBe(400);
  });

  test('alteração de papel, desativação e logout revogam sessões existentes', async () => {
    const login = await request(app).post('/api/auth/login').send({ email: state.tempEmail, password: state.tempPassword });
    expect(login.status).toBe(200);
    let token = login.body.token;

    const papel = await request(app).put(`/api/users/${state.tempUserId}`).set(auth(state.adminToken)).send({ role: 'supervisor' });
    expect(papel.status).toBe(200);
    expect(papel.body.user.role).toBe('supervisor');
    expect((await request(app).get('/api/auth/me').set(auth(token))).status).toBe(401);

    token = (await request(app).post('/api/auth/login').send({ email: state.tempEmail, password: state.tempPassword })).body.token;
    const desativar = await request(app).put(`/api/users/${state.tempUserId}`).set(auth(state.adminToken)).send({ is_active: false });
    expect(desativar.status).toBe(200);
    expect((await request(app).get('/api/auth/me').set(auth(token))).status).toBe(403);
    expect((await request(app).post('/api/auth/login').send({ email: state.tempEmail, password: state.tempPassword })).status).toBe(403);

    const reativar = await request(app).put(`/api/users/${state.tempUserId}`).set(auth(state.adminToken)).send({ is_active: true, role: 'agent' });
    expect(reativar.status).toBe(200);
    token = (await request(app).post('/api/auth/login').send({ email: state.tempEmail, password: state.tempPassword })).body.token;
    expect((await request(app).get('/api/auth/me').set(auth(token))).status).toBe(200);

    const logout = await request(app).post('/api/auth/logout').set(auth(token));
    expect(logout.status).toBe(200);
    expect((await request(app).get('/api/auth/me').set(auth(token))).status).toBe(401);

    // Nova sessão para testes seguintes (utilizador sem permissões de administração)
    const final = await request(app).post('/api/auth/login').send({ email: state.tempEmail, password: state.tempPassword });
    expect(final.status).toBe(200);
    state.tempUserToken = final.body.token;
  });
});

// ============================================================
// Backups lógicos
// ============================================================
describe('Backups lógicos do SurrealDB', () => {
  test('endpoint de backup é restrito e cria ficheiro com retenção aplicada', async () => {
    const negado = await request(app).post('/api/system/backup').set(auth(state.tempUserToken));
    expect(negado.status).toBe(403);
    expect((await request(app).get('/api/system/backup').set(auth(state.tempUserToken))).status).toBe(403);

    const dir = process.env.BACKUP_DIR;
    fsTest.mkdirSync(dir, { recursive: true });
    const antigo = 'sirabi-20200101-000000.surql';
    const antigoPath = pathTest.join(dir, antigo);
    fsTest.writeFileSync(antigoPath, '-- backup antigo\n');
    const velho = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
    fsTest.utimesSync(antigoPath, velho, velho);

    const res = await request(app).post('/api/system/backup').set(auth(state.adminToken));
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.backup.file).toMatch(/^sirabi-\d{8}-\d{6}\.surql$/);
    expect(res.body.backup.size_bytes).toBeGreaterThan(0);
    expect(res.body.backup.pruned).toContain(antigo);
    const criado = pathTest.join(dir, res.body.backup.file);
    expect(fsTest.existsSync(criado)).toBe(true);
    expect(fsTest.existsSync(antigoPath)).toBe(false);
    const conteudo = fsTest.readFileSync(criado, 'utf8');
    expect(conteudo).toContain('users');
    expect(conteudo).toContain('citizens');

    const estado = await request(app).get('/api/system/backup').set(auth(state.adminToken));
    expect(estado.status).toBe(200);
    expect(estado.body.backup.dir).toBe(dir);
    expect(estado.body.backup.retention_days).toBeGreaterThanOrEqual(1);
    expect(estado.body.backup.last_backup.file).toBe(res.body.backup.file);
  });
});

// ============================================================
// Relatórios: filtros, XLSX e PDF
// ============================================================
describe('Relatórios: filtros, XLSX e PDF', () => {
  beforeAll(async () => {
    const hoje = new Date().toISOString().slice(0, 10);
    state.rptToday = hoje;
    state.rptName = `Cidadã Relatório ${Date.now()}`;
    const cid = await request(app).post('/api/citizens').set(auth(state.adminToken)).send({
      full_name: state.rptName, sex: 'F', date_of_birth: isoDateYearsAgo(29), documentary_situation: 'never_had_bi', current_province: 'luanda',
    });
    expect(cid.status).toBe(201);
    state.rptCitizenId = cid.body.citizen.id;

    const proc = await request(app).post('/api/processes').set(auth(state.adminToken)).send({
      citizen_id: state.rptCitizenId, status: 'necessita_orientacao',
    });
    expect(proc.status).toBe(201);
    state.rptProcId = proc.body.process.id;
  });

  test('relatório de processos aplica filtros e devolve XLSX real (assinatura PK)', async () => {
    const filtrado = await binaryResponse(request(app)
      .get(`/api/reports/processes?citizen_id=${state.rptCitizenId}&status=necessita_orientacao&date_from=${state.rptToday}&date_to=${state.rptToday}&format=xlsx`)
      .set(auth(state.adminToken)));
    expect(filtrado.status).toBe(200);
    expect(filtrado.headers['content-type']).toContain('spreadsheetml.sheet');
    expect(filtrado.headers['content-disposition']).toMatch(/sirabi-processos-.*\.xlsx/);
    expect(Buffer.isBuffer(filtrado.body)).toBe(true);
    expect(filtrado.body.slice(0, 2).toString()).toBe('PK');
    expect(filtrado.body.length).toBeGreaterThan(1000);

    const porOutroEstado = await request(app)
      .get(`/api/reports/processes?citizen_id=${state.rptCitizenId}&status=bi_obtido&format=csv`)
      .set(auth(state.adminToken));
    expect(porOutroEstado.status).toBe(200);
    expect(bodyText(porOutroEstado)).not.toContain(state.rptName);

    const porDataFutura = await request(app)
      .get(`/api/reports/processes?date_from=2099-01-01&format=csv`)
      .set(auth(state.adminToken));
    expect(porDataFutura.status).toBe(200);
    expect(bodyText(porDataFutura)).not.toContain(state.rptName);

    const estadoInvalido = await request(app).get('/api/reports/processes?status=inventado').set(auth(state.adminToken));
    expect(estadoInvalido.status).toBe(400);
    const dataInvalida = await request(app).get('/api/reports/processes?date_from=31-12-2026').set(auth(state.adminToken));
    expect(dataInvalida.status).toBe(400);

    const formatoInvalido = await request(app).get('/api/reports/processes?format=pdf').set(auth(state.adminToken));
    expect(formatoInvalido.status).toBe(400);

    const cidXlsx = await binaryResponse(request(app).get('/api/reports/citizens?format=xlsx').set(auth(state.adminToken)));
    expect(cidXlsx.status).toBe(200);
    expect(cidXlsx.body.slice(0, 2).toString()).toBe('PK');
  });

  test('resumo respeita filtros, gera PDF real e mantém PDF de cidadãos bloqueado', async () => {
    const json = await request(app).get(`/api/reports/summary?province_id=luanda`).set(auth(state.adminToken));
    expect(json.status).toBe(200);
    expect(json.body.summary.total_citizens).toBe(1);
    expect(json.body.summary.total_processes).toBe(1);
    expect(json.body.summary.filters).toMatchObject({ province_id: 'luanda' });
    expect(json.body.summary.by_status).toEqual([{ code: 'necessita_orientacao', label: 'Necessita de orientação', count: 1 }]);

    const vazio = await request(app).get('/api/reports/summary?province_id=benguela').set(auth(state.adminToken));
    expect(vazio.status).toBe(200);
    expect(vazio.body.summary.total_citizens).toBe(0);
    expect(vazio.body.summary.total_processes).toBe(0);

    const datas = await request(app)
      .get(`/api/reports/summary?date_from=${state.rptToday}&date_to=${state.rptToday}&province_id=luanda`)
      .set(auth(state.adminToken));
    expect(datas.status).toBe(200);
    expect(datas.body.summary.total_citizens).toBe(1);

    const semDatas = await request(app).get('/api/reports/summary?date_from=2099-01-01').set(auth(state.adminToken));
    expect(semDatas.status).toBe(200);
    expect(semDatas.body.summary.total_citizens).toBe(0);
    expect(semDatas.body.summary.total_processes).toBe(0);

    const pdf = await binaryResponse(request(app)
      .get(`/api/reports/summary?format=pdf&province_id=luanda`)
      .set(auth(state.adminToken)));
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    expect(pdf.headers['content-disposition']).toMatch(/sirabi-resumo-.*\.pdf/);
    expect(pdf.body.slice(0, 5).toString()).toBe('%PDF-');
    expect(pdf.body.length).toBeGreaterThan(1000);

    const resumoXlsx = await binaryResponse(request(app).get('/api/reports/summary?format=xlsx').set(auth(state.adminToken)));
    expect(resumoXlsx.status).toBe(200);
    expect(resumoXlsx.body.slice(0, 2).toString()).toBe('PK');

    const pdfCidadaos = await request(app).get('/api/reports/citizens?format=pdf').set(auth(state.adminToken));
    expect(pdfCidadaos.status).toBe(400);

    const formatoResumoInvalido = await request(app).get('/api/reports/summary?format=docx').set(auth(state.adminToken));
    expect(formatoResumoInvalido.status).toBe(400);

    const provinciaInvalida = await request(app).get('/api/reports/summary?province_id=nao-existe').set(auth(state.adminToken));
    expect(provinciaInvalida.status).toBe(400);
  });
});

// ============================================================
// Processos: histórico de estados e anexos
// ============================================================
describe('Processos: histórico de estados e anexos', () => {
  test('transições válidas, inválidas e terminais ficam registadas no histórico', async () => {
    const paraPrep = await request(app).put(`/api/processes/${state.rptProcId}`).set(auth(state.adminToken))
      .send({ status: 'documentacao_preparatoria', current_step: 'Reunir documentos' });
    expect(paraPrep.status).toBe(200);
    expect(paraPrep.body.process.status_history.map((h) => `${h.from || 'inicio'}->${h.to}`))
      .toEqual(['inicio->necessita_orientacao', 'necessita_orientacao->documentacao_preparatoria']);
    expect(paraPrep.body.process.status_history[1].by_user_email).toBe(ADMIN_EMAIL);
    expect(paraPrep.body.process.status_history[1].by_user_id).toBe(state.adminId);
    expect(typeof paraPrep.body.process.status_history[1].at).toBe('string');
    expect(paraPrep.body.process.updated_by).toBe('Administrador de Teste');

    const invalida = await request(app).put(`/api/processes/${state.rptProcId}`).set(auth(state.adminToken))
      .send({ status: 'necessita_orientacao' });
    expect(invalida.status).toBe(400);
    expect(invalida.body.details).toMatchObject({ code: 'INVALID_TRANSITION', from: 'documentacao_preparatoria', to: 'necessita_orientacao' });

    // Atualizar sem mudar de estado não acrescenta entradas ao histórico
    const notas = await request(app).put(`/api/processes/${state.rptProcId}`).set(auth(state.adminToken))
      .send({ notes_text: 'Notas adicionais', status: 'documentacao_preparatoria' });
    expect(notas.status).toBe(200);
    expect(notas.body.process.status_history).toHaveLength(2);
    expect(notas.body.process.notes_text).toBe('Notas adicionais');

    const iniciado = await request(app).put(`/api/processes/${state.rptProcId}`).set(auth(state.adminToken)).send({ status: 'processo_iniciado' });
    expect(iniciado.status).toBe(200);
    const obtido = await request(app).put(`/api/processes/${state.rptProcId}`).set(auth(state.adminToken)).send({ status: 'bi_obtido' });
    expect(obtido.status).toBe(200);
    expect(obtido.body.process.status_history).toHaveLength(4);
    expect(obtido.body.process.status_history[3]).toMatchObject({ from: 'processo_iniciado', to: 'bi_obtido' });

    const terminal = await request(app).put(`/api/processes/${state.rptProcId}`).set(auth(state.adminToken)).send({ status: 'em_acompanhamento' });
    expect(terminal.status).toBe(400);
    expect(terminal.body.details).toMatchObject({ code: 'PROCESS_TERMINAL', from: 'bi_obtido', to: 'em_acompanhamento' });

    const actividadeDepois = await request(app).get(`/api/processes/${state.rptProcId}`).set(auth(state.adminToken));
    expect(actividadeDepois.status).toBe(200);
    expect(actividadeDepois.body.process.status_history).toHaveLength(4);
  });

  test('anexos: carregar, listar, descarregar, validar tipo/tamanho e remover', async () => {
    const url = `/api/processes/${state.rptProcId}/attachments`;
    const pdfBytes = Buffer.from('%PDF-1.4\n% SIRABI teste de anexo\n%%EOF\n');

    const semFicheiro = await request(app).post(url).set(auth(state.adminToken));
    expect(semFicheiro.status).toBe(400);

    const tipoInvalido = await request(app).post(url).set(auth(state.adminToken))
      .attach('file', Buffer.from('texto simples'), { filename: 'nota.txt', contentType: 'text/plain' });
    expect(tipoInvalido.status).toBe(400);

    const grande = await request(app).post(url).set(auth(state.adminToken))
      .attach('file', Buffer.alloc(5 * 1024 * 1024 + 50, 1), { filename: 'grande.pdf', contentType: 'application/pdf' });
    expect(grande.status).toBe(413);

    const processoInexistente = await request(app).post('/api/processes/nao-existe/attachments').set(auth(state.adminToken))
      .attach('file', pdfBytes, { filename: 'x.pdf', contentType: 'application/pdf' });
    expect(processoInexistente.status).toBe(404);

    const upload = await request(app).post(url).set(auth(state.adminToken))
      .attach('file', pdfBytes, { filename: 'comprovativo.pdf', contentType: 'application/pdf' });
    expect(upload.status).toBe(201);
    expect(upload.body.attachment.original_name).toBe('comprovativo.pdf');
    expect(upload.body.attachment.mime_type).toBe('application/pdf');
    expect(upload.body.attachment.size_bytes).toBe(pdfBytes.length);
    expect(upload.body.attachment.uploaded_by).toBe('Administrador de Teste');
    const attId = upload.body.attachment.id;

    const png = await request(app).post(url).set(auth(state.adminToken))
      .attach('file', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]), { filename: 'foto.png', contentType: 'image/png' });
    expect(png.status).toBe(201);

    const lista = await request(app).get(url).set(auth(state.adminToken));
    expect(lista.status).toBe(200);
    expect(lista.body.attachments).toHaveLength(2);

    const detalhe = await request(app).get(`/api/processes/${state.rptProcId}`).set(auth(state.adminToken));
    expect(detalhe.status).toBe(200);
    expect(detalhe.body.process.attachments).toHaveLength(2);

    const download = await binaryResponse(request(app)
      .get(`${url}/${attId}/download`).set(auth(state.adminToken)));
    expect(download.status).toBe(200);
    expect(download.headers['content-type']).toContain('application/pdf');
    expect(download.headers['content-disposition']).toContain('attachment');
    expect(download.headers['content-disposition']).toContain('comprovativo.pdf');
    expect(Buffer.compare(download.body, pdfBytes)).toBe(0);

    const inexistente = await request(app).get(`${url}/nao-existe/download`).set(auth(state.adminToken));
    expect(inexistente.status).toBe(404);

    const negadoSemAuth = await request(app).get(`${url}/${attId}/download`);
    expect(negadoSemAuth.status).toBe(401);

    const remover = await request(app).delete(`${url}/${attId}`).set(auth(state.adminToken));
    expect(remover.status).toBe(200);
    expect((await request(app).get(`${url}/${attId}/download`).set(auth(state.adminToken))).status).toBe(404);
    expect((await request(app).get(url).set(auth(state.adminToken))).body.attachments).toHaveLength(1);

    const auditoria = await request(app).get('/api/audit?resource=process_attachments&limit=20').set(auth(state.adminToken));
    expect(auditoria.status).toBe(200);
    expect(auditoria.body.logs.length).toBeGreaterThanOrEqual(3);
    expect(auditoria.body.logs.some((l) => l.action === 'DELETE' && l.resource_id === attId)).toBe(true);
  });
});

// ============================================================
// Geografia: edição, ativação e agentes ligados a utilizadores
// ============================================================
describe('Geografia: edição, estado ativo e agentes ligados a utilizadores', () => {
  test('cria, edita, valida duplicados e alterna is_active nas divisões geográficas', async () => {
    const criar = await request(app).post('/api/geography/provinces').set(auth(state.adminToken))
      .send({ name: 'Província Teste', code: 'tst' });
    expect(criar.status).toBe(201);
    const provId = criar.body.province.id;
    expect(criar.body.province.code).toBe('TST');

    const codigoDuplicado = await request(app).post('/api/geography/provinces').set(auth(state.adminToken))
      .send({ name: 'Outra Província', code: 'TST' });
    expect(codigoDuplicado.status).toBe(409);

    const codigoInvalido = await request(app).put(`/api/geography/provinces/${provId}`).set(auth(state.adminToken)).send({ code: 'x' });
    expect(codigoInvalido.status).toBe(400);

    const renomear = await request(app).put(`/api/geography/provinces/${provId}`).set(auth(state.adminToken))
      .send({ name: 'Província Teste Renomeada', is_active: false });
    expect(renomear.status).toBe(200);
    expect(renomear.body.province).toMatchObject({ name: 'Província Teste Renomeada', is_active: false, code: 'TST' });

    const naoExiste = await request(app).put('/api/geography/provinces/nao-existe').set(auth(state.adminToken)).send({ name: 'X' });
    expect(naoExiste.status).toBe(404);
    const vazio = await request(app).put(`/api/geography/provinces/${provId}`).set(auth(state.adminToken)).send({});
    expect(vazio.status).toBe(400);

    const m1 = await request(app).post('/api/geography/municipalities').set(auth(state.adminToken))
      .send({ name: 'Município Um', province_id: provId });
    expect(m1.status).toBe(201);
    const m2 = await request(app).post('/api/geography/municipalities').set(auth(state.adminToken))
      .send({ name: 'Município Dois', province_id: provId });
    expect(m2.status).toBe(201);
    expect(m2.body.municipality.province_id).toBe(provId);

    const dupMuni = await request(app).put(`/api/geography/municipalities/${m2.body.municipality.id}`).set(auth(state.adminToken))
      .send({ name: 'município um' });
    expect(dupMuni.status).toBe(409);

    const muniEdit = await request(app).put(`/api/geography/municipalities/${m2.body.municipality.id}`).set(auth(state.adminToken))
      .send({ name: 'Município Dois Editado', code: 'M2', is_active: false });
    expect(muniEdit.status).toBe(200);
    expect(muniEdit.body.municipality).toMatchObject({ name: 'Município Dois Editado', code: 'M2', is_active: false });

    const c1 = await request(app).post('/api/geography/communes').set(auth(state.adminToken))
      .send({ name: 'Comuna Um', municipality_id: m1.body.municipality.id });
    expect(c1.status).toBe(201);
    const c1Edit = await request(app).put(`/api/geography/communes/${c1.body.commune.id}`).set(auth(state.adminToken))
      .send({ is_active: false, name: 'Comuna Um Editada' });
    expect(c1Edit.status).toBe(200);
    expect(c1Edit.body.commune).toMatchObject({ name: 'Comuna Um Editada', is_active: false });

    const n1 = await request(app).post('/api/geography/neighborhoods').set(auth(state.adminToken))
      .send({ name: 'Bairro Um', commune_id: c1.body.commune.id });
    expect(n1.status).toBe(201);
    const n1Edit = await request(app).put(`/api/geography/neighborhoods/${n1.body.neighborhood.id}`).set(auth(state.adminToken))
      .send({ name: 'Bairro Um Editado', code: 'B1' });
    expect(n1Edit.status).toBe(200);
    expect(n1Edit.body.neighborhood).toMatchObject({ name: 'Bairro Um Editado', code: 'B1', is_active: true });

    const negado = await request(app).put(`/api/geography/provinces/${provId}`).set(auth(state.tempUserToken)).send({ name: 'Sem Permissão' });
    expect(negado.status).toBe(403);
  });

  test('agente pode ser associado a um utilizador e listado com o respetivo email', async () => {
    const criar = await request(app).post('/api/geography/agents').set(auth(state.adminToken))
      .send({ full_name: 'Agente Ligado', user_id: state.tempUserId, province_id: 'luanda' });
    expect(criar.status).toBe(201);
    expect(criar.body.agent.user_id).toBe(state.tempUserId);
    expect(criar.body.agent.user_email).toBe(state.tempEmail);
    const agentId = criar.body.agent.id;

    const lista = await request(app).get('/api/geography/agents').set(auth(state.adminToken));
    expect(lista.status).toBe(200);
    const encontrado = lista.body.agents.find((a) => a.id === agentId);
    expect(encontrado.user_email).toBe(state.tempEmail);

    const desligar = await request(app).put(`/api/geography/agents/${agentId}`).set(auth(state.adminToken)).send({ user_id: '' });
    expect(desligar.status).toBe(200);
    expect(desligar.body.agent.user_id).toBeNull();
    expect(desligar.body.agent.user_email).toBeNull();

    const utilizadorInexistente = await request(app).post('/api/geography/agents').set(auth(state.adminToken))
      .send({ full_name: 'Agente Inválido', user_id: 'nao-existe' });
    expect(utilizadorInexistente.status).toBe(400);
  });
});
