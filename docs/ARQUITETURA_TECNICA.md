# SIRABI — Arquitetura Técnica

> Documento atualizado em dezembro de 2026 com base no código e na configuração efetivamente existentes no repositório. Não descreve funcionalidades planeadas como se estivessem implementadas; o que está pendente encontra-se nas secções 12 e 13 e em `docs/ROADMAP_DESENVOLVIMENTO.md`.

## 1. Visão geral e âmbito

O **SIRABI** (Sistema de Registo e Acompanhamento de Adultos sem Bilhete de Identidade) é uma aplicação web full-stack, em português de Angola, para:

- registar cidadãos **adultos (18 anos ou mais)** sem Bilhete de Identidade (BI) em Angola;
- sinalizar possíveis duplicados sem bloquear nem eliminar automaticamente;
- acompanhar processos de regularização documental em 8 estados, com atividades de acompanhamento;
- gerir geografia hierárquica (província → município → comuna → bairro) e agentes de registo;
- gerir utilizadores com controlo de acesso baseado em papéis (RBAC);
- apresentar estatísticas reais, exportar relatórios (CSV/Excel), imprimir um relatório resumo e consultar auditoria;
- funcionar como PWA instalável, com o shell da aplicação disponível offline.

**Fora do âmbito:** dados biométricos, integração com sistemas externos (ex.: serviços de identificação), emissão de BI, multitenancy, aplicação móvel nativa.

Arquitetura em três camadas, com separação estrita entre SPA, API REST e base de dados:

```
Navegador (SPA React + Service Worker)
        │  HTTPS/JSON + JWT (Bearer)
        ▼
API REST (Node.js + Express, porta 3001)
        │  SurrealDB SDK (WebSocket/HTTP)
        ▼
SurrealDB 4.x (porta 8000) — namespace sirabi / base sirabi
```

A API é a única entidade que fala com o SurrealDB; o browser nunca contacta a base de dados diretamente.

## 2. Stack tecnológica real

| Camada | Tecnologias (versões verificadas no ambiente) |
|---|---|
| Frontend | React 19.3.1, TypeScript 7.1.2, Vite 8.4.5, CSS próprio (`src/index.css`), Oxlint 1.99.0 |
| Backend | Node.js 26.13.1, Express 4.22.3, `surrealdb` SDK JS 2.2.2, jsonwebtoken 9, bcryptjs 2.4.3, helmet 7, cors 2.8.5, express-rate-limit 7, dotenv 16, uuid 9 |
| Base de dados | SurrealDB 4.0.1 (`surreal`), namespace/base `sirabi` em desenvolvimento |
| Testes | Jest 29.7.0, Supertest 7.3.2, script smoke E2E próprio |

Decisões relevantes:

- **Sem router no frontend**: a navegação é feita por estado (`PageKey` em `App.tsx`), sem React Router.
- **Sem biblioteca de gráficos nem Tailwind**: gráficos em CSS/SVG e estilos em CSS próprio.
- **Sem Axios nem React Hook Form**: `fetch` nativo encapsulado em `src/api.ts` e formulários React controlados.
- **Sem geração de PDF no servidor**: o PDF é obtido pela impressão do relatório resumo no browser (`window.print()`).
- **Sem `express-validator`**: a validação é feita no servidor com utilitários próprios (`src/utils/helpers.js`) e verificações nas rotas.

### Estrutura de pastas

```
SIRABI/
├── backend/
│   ├── src/
│   │   ├── server.js              # app Express, segurança, rotas, erros, start/stop, export { app, start, stop }
│   │   ├── config.js              # carrega backend/.env via dotenv e expõe config
│   │   ├── db.js                  # singleton do Surreal SDK; connect/close/query/queryAll/queryOne
│   │   ├── migrate.js             # aplicador de migrações versionadas (regista em system_settings)
│   │   ├── seed.js                # cria o superadministrador inicial (idempotente)
│   │   ├── middleware/auth.js     # authenticate, requirePermission, loadPermissions, signToken, writeAudit
│   │   ├── routes/                # auth, users, citizens, processes, dashboard, geography, audit, reports
│   │   └── utils/                 # helpers.js (validação, datas, RecordId), serializers.js, queries.js
│   ├── scripts/smoke-test.js      # 45 verificações E2E contra a API em execução
│   ├── tests/                     # Jest: test-env, global-setup/teardown, helpers.test, integration.test
│   ├── jest.config.cjs
│   ├── .env.example
│   └── package.json
├── frontend/myapp/
│   ├── src/
│   │   ├── main.tsx               # render + registo do service worker apenas em PROD
│   │   ├── App.tsx                # LoginScreen, Shell, navegação filtrada por permissões, pill offline
│   │   ├── auth.tsx               # AuthProvider/useAuth (login, logout, restauro de sessão, can())
│   │   ├── api.ts                 # fetch tipado, ApiError, downloadReport (blob autenticado)
│   │   ├── types.ts, constants.ts # tipos e listas de opções/rótulos
│   │   ├── geo.ts                 # utilitários de geografia e mensagens de erro
│   │   ├── index.css              # estilos (tema escuro, responsivo, regras de impressão)
│   │   ├── components/            # ui.tsx, GeoPicker, ProcessPanel, CitizenFormModal, CitizenDetailModal
│   │   └── pages/                 # Dashboard, Citizens, Search, Processes, Geography, Users, Audit, Reports
│   ├── public/                    # manifest.webmanifest, sw.js, favicon.svg, icons.svg
│   └── dist/                      # build de produção
├── migrations/                    # 001_initial_schema.sql, 002_rbac.sql, 003_provinces_and_settings.sql
├── docs/
└── surdb/                         # pasta de apoio (vazia)
```

## 3. Modelo de dados

### 3.1 Migrações

As migrações são ficheiros `.sql` (SurrealQL) em `migrations/`, aplicados por ordem lexical por `backend/src/migrate.js`:

| Ficheiro | Conteúdo |
|---|---|
| `001_initial_schema.sql` | 15 tabelas (`SCHEMAFULL`), campos, defaults e índices únicos/secundários |
| `002_rbac.sql` | 5 papéis, 16 permissões e 45 associações `role_permissions` |
| `003_provinces_and_settings.sql` | 18 províncias de Angola e definições iniciais de `system_settings` |

- As migrações aplicadas ficam registadas em `system_settings` (`setting_key = 'applied_migrations'`, valor JSON com ficheiro e data). Uma migração já registada não é reaplicada.
- `runMigrations({ silent })` é chamado por `npm run migrate`, pelo `npm run seed`, por `start()` do servidor e pelos testes Jest.
- Não há rollback automático; para refazer do zero é necessário remover o namespace/base e reaplicar.
- O `seed` é idempotente: garante as migrações e cria o utilizador superadministrador a partir de `ADMIN_EMAIL`, `ADMIN_PASSWORD` (mínimo 10 caracteres, com letras e números) e `ADMIN_FULL_NAME`, apenas se o email ainda não existir.
- O seed **não** cria dados fictícios de cidadãos, municípios, comunas, bairros, agentes ou processos.

### 3.2 Tabelas (15)

| Tabela | Finalidade | Campos/relações principais | Índices relevantes |
|---|---|---|---|
| `users` | Utilizadores da API | `email` (único), `password_hash` (bcrypt), `full_name`, `role`, `is_active`, `last_login`, `created_at`, `updated_at` | único `email`; `role` |
| `roles` | Papéis | `name` (único), `description`, `is_system` | único `name` |
| `permissions` | Permissões atómicas | `code` (ex.: `citizen:create`), `resource`, `action`, `description` | único `code` |
| `role_permissions` | Mapa papel → permissão | `role` (string), `permission` (string) | único composto (`role`,`permission`) |
| `provinces` | Províncias (18 semeadas) | `name`, `code`, `is_active` | único `code`; único `name` |
| `municipalities` | Municípios | `name`, `code`, `province` → `provinces`, `is_active` | único (`province`,`name`); `province` |
| `communes` | Comunas | `name`, `code`, `municipality` → `municipalities`, `is_active` | único (`municipality`,`name`); `municipality` |
| `neighborhoods` | Bairros | `name`, `code`, `commune` → `communes`, `is_active` | único (`commune`,`name`); `commune` |
| `registration_agents` | Agentes de registo | `full_name`, `registration_number` (único, `AG-XXXXXX`), `user` → `users`, hierarquia geográfica opcional, `phone_contact`, `is_active` | único `registration_number`; `province` |
| `citizens` | Cidadãos registados | `internal_id` (`SIRABI-XXXXXXXX` único), `full_name`, `known_as`, `sex` (`M`/`F`), `date_of_birth`, `calculated_age`, `marital_status`, `nationality`, naturalidade, filiação, agregado, `current_province`/`current_municipality`/`current_commune`/`current_neighborhood` → tabelas geográficas, contactos, `documentary_situation`, `profession`, `education_level`, `vulnerability_status`, `administrative_notes`, `registration_date`, `registered_by` → `registration_agents`, `registered_by_user` → `users`, `is_duplicate_detected`, `duplicate_candidates` (array de `record<citizens>`) | único `internal_id`; `full_name`, `date_of_birth`, `calculated_age`, `sex`, `documentary_situation`, `current_province`, `is_duplicate_detected`, etc. |
| `document_processes` | Processos de regularização de BI | `citizen` → `citizens`, `status`, `start_date`, `start_agent` → `registration_agents`, `notes_text`, `current_step`, datas de marcos (`documentation_date`, `submission_date`, `bi_issued_date`, `completion_date`, `process_end_date`), `process_end_reason`, `bi_number`, `created_by`/`updated_by` → `users`, `created_at`, `updated_at` | por `citizen`, `status` |
| `follow_up_activities` | Atividades de acompanhamento de um processo | `process` → `document_processes`, `activity_type`, `description`, `activity_date`, `performed_by` → `users`, `performed_by_agent` → `registration_agents`, `result`, `created_at` | por `process` |
| `audit_logs` | Trilho de auditoria | `user` → `users`, `user_email`, `user_role`, `action`, `resource`, `resource_id`, `details` (JSON em texto, máx. 4000), `ip_address`, `timestamp` | por `timestamp`, `action`, `resource`, `user` |
| `consent_records` | Consentimentos | `citizen` → `citizens`, `consent_type`, `purpose`, `granted`, `granted_at`, `recorded_by` → `users`, `notes` | por `citizen` |
| `system_settings` | Configurações e controlo de migrações | `setting_key` (único), `setting_value`, `description`, `updated_at` | único `setting_key` |

Notas de modelação:

- O SDK `surrealdb@2.x` devolve `RecordId` como objeto `{ table, id }`; os utilitários `toRecordId`, `idPart` e `ridString` normalizam RecordId, strings `"tabela:id"` e formatos `⟨id⟩`. As respostas da API expõem sempre IDs em string simples (ex.: `abc123`), nunca `password_hash`.
- Gravações de `datetime` usam objetos `Date` do JavaScript; projeções com relações usam `FETCH`/travessia após `LIMIT`/`START` (requisitos do SurrealQL 4).
- `documentary_situation` aceita `never_had_bi`, `lost_bi`, `damaged_bi`, `expired_bi`, `never_requested`, `other` e `bi_obtido` (este último atribuído automaticamente quando um processo passa a `bi_obtido`).
- Os estados de processo (`document_processes.status`) são: `sem_processo`, `necessita_orientacao`, `documentacao_preparatoria`, `processo_iniciado`, `em_acompanhamento`, `bi_obtido`, `suspenso`, `encerrado`. Os estados terminais são `bi_obtido` e `encerrado`; um cidadão pode ter vários processos, mas apenas **um** não terminal (novo processo ativo devolve 409).

## 4. Autenticação, autorização e RBAC

### 4.1 Fluxo de autenticação

1. `POST /api/auth/login` valida formato do email, procura o utilizador (email em minúsculas), compara a palavra-passe com bcrypt (`BCRYPT_SALT_ROUNDS`, 12 por omissão), recusa contas inativas (403) e devolve `{ token, user, permissions }`. Falhas registam auditoria `LOGIN_FAILED` com o email (sem palavra-passe).
2. O token JWT (HS256, `JWT_SECRET`, `JWT_EXPIRES_IN` = `8h` por omissão) contém `sub` (id do utilizador), `email` e `role`.
3. O middleware `authenticate` valida o `Bearer` token, recarrega o utilizador na base (garante que contas eliminadas/desativadas perdem acesso) e anexa `req.user` e `req.permissions`. `requirePermission('x:y')` devolve 403 se o papel não tiver a permissão.
4. O frontend guarda o token em `localStorage` (`sirabi_token`) e restaura a sessão com `GET /api/auth/me`. Um 401 dispara `sirabi:unauthorized`, que limpa a sessão local.
5. `POST /api/auth/logout` exige autenticação, regista auditoria `LOGOUT` e devolve sucesso; o token em si não é revogado no servidor (JWT stateless; ver limitações).

### 4.2 Papéis e permissões

`loadPermissions()` carrega `role_permissions` para memória no arranque; `superadmin` tem sempre `['*']`. Matriz efetiva (16 permissões):

| Permissão | superadmin | admin | supervisor | agent | auditor |
|---|:---:|:---:|:---:|:---:|:---:|
| `dashboard:read` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `citizen:read` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `citizen:create` | ✓ | ✓ | ✓ | ✓ | — |
| `citizen:update` | ✓ | ✓ | ✓ | ✓ | — |
| `citizen:delete` | ✓ | ✓ | — | — | — |
| `citizen:export` | ✓ | ✓ | ✓ | ✓ | — |
| `citizen:consent` | ✓ | ✓ | ✓ | ✓ | — |
| `process:read` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `process:create` | ✓ | ✓ | ✓ | ✓ | — |
| `process:update` | ✓ | ✓ | ✓ | ✓ | — |
| `geography:read` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `geography:manage` | ✓ | ✓ | — | — | — |
| `user:read` | ✓ | ✓ | — | — | — |
| `user:manage` | ✓ | ✓ | — | — | — |
| `audit:read` | ✓ | ✓ | ✓ | — | ✓ |
| `report:read` | ✓ | ✓ | ✓ | ✓ | ✓ |

- `admin` = 16 permissões; `supervisor` = 12; `agent` = 11; `auditor` = 6 (apenas leitura); `superadmin` = `*` (todas, incluindo `citizen:delete`, `user:manage`, `geography:manage`).
- A UI esconde módulos e botões sem permissão, mas **todas as decisões são revalidadas na API**; chamadas diretas sem permissão recebem 403 (coberto pelos testes).

## 5. Segurança

| Controlo | Implementação |
|---|---|
| Hash de palavras-passe | bcryptjs (`config.bcryptSaltRounds`, 12 em produção; 4 apenas nos testes Jest). `password_hash` nunca sai da API. |
| JWT | Segredo em `JWT_SECRET`; o arranque em `NODE_ENV=production` recusa segredos com prefixo `dev-only`; expiração configurável (`JWT_EXPIRES_IN`, 8h). |
| Headers | `helmet` (nosniff, etc.) e `x-powered-by` desativado. `crossOriginResourcePolicy: cross-origin`. |
| CORS | Lista explícita em `CORS_ORIGIN` (separada por vírgulas); `*` só se configurado explicitamente. |
| Rate limiting | Global em `/api`: 1200 pedidos/15 min por IP (desativado em `NODE_ENV=test`). Login: 20 tentativas falhadas/15 min (`skipSuccessfulRequests: true`). |
| Tamanho do corpo | `express.json({ limit: '100kb' })`; JSON inválido → 400, demasiado grande → 413. |
| Validação | Sempre no servidor: strings limpas/limitadas (`cleanString`), enums, inteiros, booleanos, email, telefone angolano (`9` dígitos, com ou sem `+244`), datas `AAAA-MM-DD` reais, obrigatoriedade de nome, sexo, data de nascimento, situação documental e província; coerência da hierarquia geográfica. |
| Regra de idade | `calculateAge` no servidor; menores de 18 anos são rejeitados na criação e na atualização (400, `details.code = 'AGE_UNDER_18'`, mensagem com a idade calculada). Datas futuras são rejeitadas. |
| Erros | Handler central: `HttpError` → status/mensagem; duplicados de índice → 409; restantes → 500 genérico (`Erro interno do servidor.`), com detalhe apenas no log do servidor. Rotas `/api` inexistentes → 404 JSON. |
| Auditoria | `writeAudit` grava utilizador, email, papel, ação, recurso, id, detalhes (JSON truncado), IP e timestamp. Nunca grava palavras-passe, hashes ou tokens; os testes verificam a ausência de segredos nos registos. |
| Dados sensíveis | Sem dados biométricos. O acesso a exportações e relatórios exige permissão. `GET /api/system/info` (contagens + namespace/base) exige `user:manage`. |
| Segredos | `backend/.env` não deve ser versionado; `backend/.env.example` documenta as variáveis. |
| Proteção de contas | Administrador não pode alterar o próprio papel nem desativar a própria conta (400). Contas desativadas não fazem login (403) e tokens existentes deixam de ser aceites por `authenticate`. |

## 6. API REST

Base: `http://localhost:3001`. Todas as rotas `/api/*` (exceto login e health) exigem `Authorization: Bearer <token>`. Respostas de erro: `{ "success": false, "error": "..." }` (com `details` quando aplicável).

### Públicas

| Método | Rota | Descrição |
|---|---|---|
| GET | `/`, `/health`, `/api/health` | Identificação e health check (200 se ligado à BD, 503 se degradado) |
| POST | `/api/auth/login` | Login; devolve `token`, `user`, `permissions` |

### Autenticadas

| Método | Rota | Permissão | Descrição |
|---|---|---|---|
| GET | `/api/auth/me` | autenticado | Utilizador atual e permissões |
| POST | `/api/auth/logout` | autenticado | Registo de auditoria de logout |
| GET | `/api/users` | `user:read` | Lista utilizadores (sem hashes) |
| POST | `/api/users` | `user:manage` | Cria utilizador (email único, papel válido, palavra-passe com 8–128 caracteres, letras e números) |
| PUT | `/api/users/:id` | `user:manage` | Atualiza nome, papel, estado, password; bloqueia auto-alteração de papel/estado |
| GET | `/api/users/meta/roles` | `user:read` | Papéis existentes e respetivas permissões |
| GET | `/api/citizens` | `citizen:read` | Lista paginada; filtros `search`, `sex`, `documentary_situation`, `province`, `duplicate`, `age_min`, `age_max`, `date_from`, `date_to`; `sort_by`, `sort_dir`, `page`, `limit` |
| POST | `/api/citizens/search` | `citizen:read` | Pesquisa avançada (exige pelo menos um critério; devolve `results`, `total`) |
| POST | `/api/citizens/check-duplicates` | `citizen:read` | Verificação de duplicados (`full_name`+`date_of_birth` ou `phone_contact`; `exclude_id` opcional) |
| GET | `/api/citizens/:id` | `citizen:read` | Ficha completa com `processes` (com atividades) e `consents` |
| POST | `/api/citizens` | `citizen:create` | Registo de cidadão adulto; sinaliza duplicados (201 com `duplicate_warning`) |
| PUT | `/api/citizens/:id` | `citizen:update` | Atualização; revalida idade ≥18 se a data de nascimento mudar |
| DELETE | `/api/citizens/:id` | `citizen:delete` | Elimina cidadão, processos e atividades associados; audita com contagem |
| POST | `/api/citizens/:id/consents` | `citizen:consent` | Registo de consentimento |
| GET | `/api/processes` | `process:read` | Lista processos paginada (`page`, `limit`); filtros `status`, `citizen_id` |
| POST | `/api/processes` | `process:create` | Cria processo; recusa (409) se já existir processo ativo para o cidadão |
| GET | `/api/processes/:id` | `process:read` | Detalhe com atividades e nomes de cidadão/agente |
| PUT | `/api/processes/:id` | `process:update` | Atualiza estado/notas/datas; `encerrado` exige `process_end_reason`; `bi_obtido` preenche datas e sincroniza o cidadão |
| POST | `/api/processes/:id/activities` | `process:update` | Regista atividade de acompanhamento |
| GET | `/api/dashboard/stats` | `dashboard:read` | Estatísticas agregadas reais + recentes |
| GET | `/api/geography/provinces` | autenticado | 18 províncias |
| GET | `/api/geography/municipalities?province_id=` | autenticado | Municípios (filtro opcional) |
| GET | `/api/geography/communes?municipality_id=` | autenticado | Comunas (filtro opcional) |
| GET | `/api/geography/neighborhoods?commune_id=` | autenticado | Bairros (filtro opcional) |
| POST | `/api/geography/provinces` | `geography:manage` | Cria província (duplicados → 409) |
| POST | `/api/geography/municipalities` | `geography:manage` | Cria município (valida província; duplicado → 409) |
| POST | `/api/geography/communes` | `geography:manage` | Cria comuna (valida município; duplicado → 409) |
| POST | `/api/geography/neighborhoods` | `geography:manage` | Cria bairro (valida comuna; duplicado → 409) |
| GET | `/api/geography/agents` | `geography:read` | Lista agentes com nomes de geografia |
| POST | `/api/geography/agents` | `geography:manage` | Cria agente; número automático `AG-XXXXXX` ou fornecido (único) |
| PUT | `/api/geography/agents/:id` | `geography:manage` | Atualiza agente (inclui ativar/desativar) |
| GET | `/api/audit` | `audit:read` | Auditoria paginada; filtros `action`, `resource`, `user_id`, `date_from`, `date_to`, `page`, `limit` |
| GET | `/api/reports/citizens?format=csv\|xls` | `citizen:export` | Exportação de cidadãos com filtros de listagem (máx. 20 000) |
| GET | `/api/reports/processes?format=csv\|xls` | `report:read` | Exportação de processos (máx. 20 000; sem filtros) |
| GET | `/api/reports/summary` | `report:read` | Resumo agregado para impressão (toda a base; sem filtros) |
| GET | `/api/system/info` | `user:manage` | Diagnóstico protegido: namespace, base e contagens |

Notas: `format` inválido nos relatórios → 400. Os relatórios geram CSV com `;`, BOM UTF-8 e CRLF, e Excel SpreadsheetML (`.xls`, XML) com cabeçalhos em negrito. Cada exportação regista auditoria.

## 7. Regras de negócio

### 7.1 Cidadãos e idade

- Campos obrigatórios: `full_name`, `sex` (`M`/`F`), `date_of_birth` (`AAAA-MM-DD`), `documentary_situation`, `current_province`.
- `calculated_age` é sempre calculado no servidor (`calculateAge`) e armazenado; nunca é aceite do cliente. Idade < 18 → HTTP 400 com mensagem `Registo bloqueado: idade calculada de X anos. Apenas cidadãos com 18 anos ou mais podem ser registados.` e `details.code = 'AGE_UNDER_18'`.
- Na atualização (`PUT`), se `date_of_birth` for alterada, a idade é recalculada e o bloqueio de menor aplica-se igualmente.
- `internal_id` é gerado no servidor no formato `SIRABI-XXXXXXXX` (8 hexadecimais maiúsculos) e é único.
- Morada atual: `current_province` é validada; se forem indicados `current_municipality`, `current_commune` ou `current_neighborhood`, a hierarquia é validada (pertencem ao nível superior indicado). O mesmo se aplica à naturalidade quando fornecida.
- `phone_contact`/`alt_phone_contact` são validados (9 dígitos, opcionalmente com prefixo `+244`, tolerando espaços, hífenes e parênteses) e armazenados como introduzidos, após remoção de espaços nas extremidades.
- Consentimentos: `consent_type` validado contra a lista permitida; registo associado ao cidadão e ao utilizador.

### 7.2 Duplicados

- `findDuplicates` procura correspondência exata por `full_name` normalizado em minúsculas + `date_of_birth`, ou por `phone_contact` exato, excluindo opcionalmente o próprio registo (`exclude_id`).
- Na criação, se existirem candidatos, o registo é **criado na mesma** com `is_duplicate_detected = true`, `duplicate_candidates` preenchido e a resposta inclui `duplicate_warning`. Não há bloqueio nem eliminação automática; a resolução é humana (auditoria/administração).

### 7.3 Processos de BI

- Um cidadão pode ter vários processos, mas apenas um com estado não terminal (`bi_obtido` e `encerrado` são terminais). Criar um segundo processo ativo → 409. Depois de um processo terminal é possível abrir novo processo.
- Estados aceites: os 8 listados na secção 3.2; qualquer outro → 400.
- Passar a `encerrado` exige `process_end_reason` (não vazio) e preenche `process_end_date`.
- Passar a `bi_obtido` preenche `completion_date`/`bi_issued_date` (quando em falta) e sincroniza o cidadão: `documentary_situation = 'bi_obtido'`.
- Atividades (`follow_up_activities`): tipo validado contra lista (`contact_attempt`, `visit`, `document_guidance`, entre outros definidos no servidor); processo inexistente → 404.
- Não existe máquina de transições rígida entre estados intermédios (qualquer estado válido é aceite).

### 7.4 Eliminação de cidadão

- Exige `citizen:delete` (apenas `admin` e `superadmin`). Remove o cidadão, os seus processos e as atividades desses processos; regista auditoria `DELETE`/`citizens` com o número de processos removidos. Agentes e supervisores recebem 403.

### 7.5 Geografia e agentes

- Leituras geográficas exigem apenas autenticação (`geography:read` está atribuída a todos os papéis; a UI usa a permissão para mostrar gestão).
- Criação de níveis exige `geography:manage`; nomes duplicados no mesmo nível superior devolvem 409 (comparação sem distinção de maiúsculas/minúsculas). Não há endpoint de eliminação de geografia.
- Agentes: `registration_number` automático `AG-` + 6 hexadecimais maiúsculos quando não fornecido; duplicado → 409; podem ser desativados/reativados via `PUT`.

## 8. Frontend e PWA

### 8.1 Organização

- `App.tsx`: `AuthProvider` → `LoginScreen` (se não autenticado) ou `Shell`. O `Shell` tem sidebar filtrada por permissões (`NAV_ITEMS` com permissões exigidas), topbar com utilizador/papel, botão de terminar sessão, indicador de ligação e menu móvel. A página ativa é mantida em estado (`PageKey`), sem alteração de URL.
- `auth.tsx`: contexto com `user`, `permissions`, `loading`, `login`, `logout`, `can(permission)` (`superadmin` => sempre verdadeiro).
- `api.ts`: `api.get/post/put/del`, tratamento de erros (`ApiError` com `status` e `message`), evento `sirabi:unauthorized` em 401 e `downloadReport` para descarregar CSV/XLS autenticados via `fetch` → `Blob` → `<a download>`.
- Páginas: `Dashboard` (indicadores, distribuição por província/sexo/situação/estado, registos recentes), `Citizens` (pesquisa, filtros, paginação, tabela, criar/editar, ficha), `Search` (pesquisa avançada + verificação de duplicados), `Processes` (lista filtrada por estado, criação com pesquisa de cidadão, painel de processo com estados, atividades e histórico), `Geography` (seleção em cascata, adicionar níveis, CRUD de agentes), `Users` (CRUD de utilizadores, papéis e permissões), `Audit` (filtros e paginação), `Reports` (exportações e resumo imprimível).
- Componentes: `ui.tsx` (Alert, Spinner, Empty, badges, SectionCard), `GeoPicker`, `ProcessPanel`, `CitizenFormModal` (pré-visualização da idade, bloqueio local de menores com botão desativado, verificação de duplicados antes de guardar), `CitizenDetailModal` (ficha, processos, consentimentos).
- Datas apresentadas em `DD/MM/AAAA`; interface integralmente em português.

### 8.2 Relatórios e PDF

- Exportação de cidadãos (com filtros de pesquisa/sexo/situação/província/idade/datas) e de processos em CSV e `.xls`; descarregamento autenticado por blob.
- Relatório resumo: carregado de `/api/reports/summary`, com botão **Imprimir** que chama `window.print()`; as regras CSS `.no-print` e `.report-print` escondem a navegação e formatam a impressão. O utilizador pode escolher “Guardar como PDF” na janela de impressão do browser. **Não existe geração de PDF no servidor.**

### 8.3 PWA e modo offline

- `public/manifest.webmanifest`: nome, `start_url`, `display: standalone`, cores e ícone SVG (`favicon.svg`). O `index.html` referencia o manifest e o tema.
- `public/sw.js` (`CACHE_NAME = 'sirabi-shell-v1'`):
  - **install**: pré-cacheia `/`, `/index.html`, `/manifest.webmanifest`, `/favicon.svg`.
  - **activate**: remove caches antigas e assume o controlo dos clientes.
  - **fetch**: ignora métodos não-GET, outros domínios e tudo o que comece por `/api`; navegações usam rede-primeiro com fallback para `/index.html` em cache; restantes estáticos usam cache-primeiro com atualização em segundo plano.
- Registo do SW apenas em produção (`import.meta.env.PROD`, ver `src/main.tsx`); em `npm run dev` não há service worker.
- A API e os dados **nunca** são colocados em cache. Sem rede, o shell carrega (se já tiver sido visitado com o SW ativo), mas login, restauro de sessão (`/api/auth/me`) e todas as operações falham com a mensagem `Não foi possível contactar o servidor. Verifique a ligação ou se a API está em execução.`
- O indicador offline (`● Sem ligação` na topbar e texto no rodapé da sidebar) reage aos eventos `online`/`offline` do browser; parte do pressuposto de que o browser reporta corretamente `navigator.onLine`.

## 9. Testes e qualidade

| Verificação | Como executar | Resultado verificado |
|---|---|---|
| Testes Jest (unitários + integração) | `cd backend && npm test` | 2 suites, **51 testes aprovados** (41 integração + 10 unitários); namespace `sirabi_test` removido no fim |
| Teste smoke E2E | `cd backend && npm run test:smoke` (API em execução) | **45/45 verificações** |
| Build do frontend | `cd frontend/myapp && npm run build` | `tsc -b` + `vite build` sem erros (33 módulos) |
| Lint do frontend | `cd frontend/myapp && npm run lint` | Sem erros; avisos `set-state-in-effect`, `purity` e `immutability` |

Detalhes dos testes Jest:

- `tests/test-env.js` (setupFiles): carrega `backend/.env` sem sobrepor variáveis já definidas e força `NODE_ENV=test`, `SURREAL_NS`/`SURREAL_DB` de teste (`sirabi_test` por omissão; configurável por `SIRABI_TEST_NS`/`SIRABI_TEST_DB` ou `SURREAL_TEST_NS`/`SURREAL_TEST_DB`), `ADMIN_EMAIL=admin.test@sirabi.ao`, password de teste, `JWT_SECRET` de teste, `BCRYPT_SALT_ROUNDS=4`, `CORS_ORIGIN=http://localhost:3008`.
- `tests/global-setup.js`: liga-se ao SurrealDB como root, valida identificadores (`[A-Za-z0-9_]+`), remove e recria o namespace de teste e define a base.
- `tests/global-teardown.js`: remove o namespace de teste.
- `tests/integration.test.js`: usa `app` exportado por `src/server.js` com Supertest; em `beforeAll` executa `connect`, `runMigrations`, `seed`, `loadPermissions`; em `afterAll` fecha a ligação. Cobre autenticação, segurança, RBAC, geografia/agentes, cidadãos, processos, dashboard, relatórios, auditoria e eliminação em cascata.
- `tests/helpers.test.js`: `calculateAge` (fronteira 17/18 anos), `parseDateOnly`, `toIso`/`toDateOnly`, `toRecordId`/`toRecordIds`/`idPart`/`ridString`, `cleanString`, `ensureEnum`/`ensureInt`/`ensureBool`, email, telefone angolano, `cleanObject`.
- `jest.config.cjs`: `testEnvironment: 'node'`, `roots: ['<rootDir>/tests']`, `setupFiles`, `globalSetup`, `globalTeardown`, `testTimeout: 30000`.

Validação manual no browser (registada em `docs/ENTREGAS_REALIZADAS.md`): login/logout de admin e agente, navegação filtrada por papel, criação/edição de cidadãos com cascata geográfica, bloqueio de menor, processos e atividades, geografia/agentes, utilizadores, auditoria com filtros/paginação, relatórios (downloads CSV/XLS verificados por instrumentação de `URL.createObjectURL` e `window.print`), pesquisa avançada, PWA (service worker ativo no build, cache do shell, carregamento do shell com o servidor estático parado) e indicador offline por eventos `offline`/`online`.

## 10. Configuração e variáveis de ambiente

Modelo completo em `backend/.env.example`. Principais variáveis:

| Variável | Omissão no código | Notas |
|---|---|---|
| `NODE_ENV` | `development` | `production` exige `JWT_SECRET` não-`dev-only`; `test` desativa rate limit global |
| `PORT` | `3001` | Porta da API |
| `CORS_ORIGIN` | `http://localhost:3008` | Lista separada por vírgulas |
| `SURREAL_URL` | `http://127.0.0.1:8000` | Endpoint do SurrealDB |
| `SURREAL_NS` / `SURREAL_DB` | `sirabi` / `sirabi` | Namespace e base |
| `SURREAL_USER` / `SURREAL_PASS` | `root` / `root` | Credenciais do SurrealDB |
| `JWT_SECRET` | segredo `dev-only-…` | Trocar em produção (obrigatório) |
| `JWT_EXPIRES_IN` | `8h` | Validade do token |
| `BCRYPT_SALT_ROUNDS` | `12` | 4 em testes |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_FULL_NAME` | vazios no código; definidos no `.env` de desenvolvimento | Usados apenas por `npm run seed` |
| `SURREAL_TEST_NS` / `SURREAL_TEST_DB` | `sirabi_test` / `sirabi_test` | Apenas testes Jest |
| `VITE_API_URL` (frontend) | `http://localhost:3001/api` | URL da API no build do frontend |

## 11. Implantação (deploy) recomendada

O repositório não inclui Dockerfile nem configuração de CI/CD; a implantação é manual. Recomendações:

1. **SurrealDB**: instalar a versão 4.0.1 (ou compatível), arrancar com armazenamento persistente e escutar apenas em loopback/rede interna:
   `surreal start --user <user> --pass <pass_forte> --bind 127.0.0.1:8000 surrealkv://<caminho-de-dados>`
2. **Backend**: Node.js 22 LTS+; `npm ci --omit=dev`; criar `.env` de produção com `NODE_ENV=production`, `JWT_SECRET` longo e aleatório, `ADMIN_PASSWORD` forte, credenciais SurrealDB dedicadas e `CORS_ORIGIN` com o domínio HTTPS do frontend. Executar `npm run setup` uma vez e manter o processo com um gestor (PM2, NSSM, systemd). Expor a API apenas atrás de proxy reverso com HTTPS.
3. **Frontend**: `npm ci && npm run build`; servir `dist/` com um servidor HTTP (Nginx, Caddy, IIS) em HTTPS. Como não há router, não são necessárias regras de reescrita para rotas; o service worker serve `/index.html` em cache como fallback de navegação. Configurar `VITE_API_URL` com o URL público da API antes do build.
4. **Rede e firewall**: 8000 (SurrealDB) nunca exposto à Internet; 3001 apenas atrás do proxy; 3008/443 para o frontend.
5. **PWA**: requer HTTPS (ou `localhost`) para o service worker.
6. **Monitorização**: usar `GET /health` para liveness/readiness e vigiar os logs da API.
7. **Contas**: após o primeiro acesso, alterar a palavra-passe do administrador e criar contas individuais por papel (evitar partilha de contas). Desativar contas de teste.

## 12. Backup e recuperação

Procedimento validado neste ambiente (SurrealDB 4.0.1, base `sirabi` limpa com seed):

**Backup lógico** (exporta o SurrealQL da base; guardar fora do servidor e com retenção):

```powershell
surreal export --endpoint http://127.0.0.1:8000 --namespace sirabi --database sirabi --username root --password root C:\backups\sirabi-AAAAMMDD-HHMM.surql
```

**Teste de restauro** (recomendado periodicamente): criar um namespace/base vazios (por exemplo com o SDK ou a CLI) e importar para lá; confirmar contagens de `users`, `roles`, `permissions`, `role_permissions`, `provinces`, `citizens`, `document_processes` e `system_settings`. O teste realizado exportou a base `sirabi` (32 893 bytes) e importou-a para um namespace descartável, com contagens coincidentes (1 utilizador, 5 papéis, 16 permissões, 45 associações, 18 províncias, 0 cidadãos, 0 processos, 3 definições).

**Recuperação em produção** (base existente, idealmente vazia):

```powershell
surreal import --endpoint http://127.0.0.1:8000 --namespace sirabi --database sirabi --username root --password root C:\backups\sirabi-AAAAMMDD-HHMM.surql
```

Notas:

- O `import` aplica o script exportado; para uma recuperação limpa, remover/recriar o namespace/base antes (operação destrutiva — confirmar que existe backup válido) e reiniciar a API para recarregar permissões (`loadPermissions`).
- Os ficheiros de dados do `surrealkv://`/`rocksdb://` podem ser copiados a frio (serviço parado) como salvaguarda adicional, mas o backup lógico `surreal export` é o método portável recomendado.
- **Não** foi implementada uma rotina automática de backup nem foi testado um restauro sobre uma base com dados reais em produção; o procedimento acima foi validado apenas com a base de seed.
- A instância de desenvolvimento usada nesta entrega foi arrancada sem caminho de armazenamento (em memória); a persistência com `surrealkv://` foi validada à parte (escrita, paragem, reinício e leitura do registo).

## 13. Limitações e decisões em aberto

1. **PDF**: apenas por impressão do browser; não há biblioteca de PDF nem endpoint de PDF.
2. **Offline**: só o shell; sem cache de API, sincronização diferida, fila de operações ou dados offline. Sem rede, `restore` de sessão falha e a UI volta ao ecrã de login.
3. **Relatórios**: exportação de processos e resumo sem filtros; limite de 20 000 linhas por exportação; `.xls` é SpreadsheetML (não XLSX); Excel real não foi testado.
4. **Processos**: sem máquina de estados rígida; sem endpoint de eliminação de processos.
5. **JWT**: sem revogação/refresh; logout é local + auditoria.
6. **Utilizadores**: sem recuperação de palavra-passe por email, sem MFA, sem histórico de alterações de papel além da auditoria.
7. **RBAC**: permissões são carregadas no arranque; alterações diretas em `role_permissions` exigem reinício da API; não há UI de edição de permissões por papel (apenas tabela informativa).
8. **Geografia**: sem eliminação/edição de níveis; agente só lê.
9. **Auditoria**: `writeAudit` falha silenciosamente (aviso no log) para não quebrar a operação; não há retenção/rotação automática de logs nem exportação da auditoria.
10. **Qualidade**: lint com avisos; sem CI, sem testes E2E de browser automatizados, sem testes de carga; dependências não auditadas automaticamente.
11. **Dados**: o `writeAudit` usa texto JSON para detalhes (não objeto) e limita a 4000 caracteres; `system_settings` não tem UI de gestão.
12. **Internacionalização**: apenas português (pt-AO), moeda/formatos PT; sem suporte multi-idioma.
