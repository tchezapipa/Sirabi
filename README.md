# SIRABI

**Sistema de Registo e Acompanhamento de Adultos sem Bilhete de Identidade — República de Angola.**

Aplicação web full-stack para registar e acompanhar cidadãos adultos (18 anos ou mais) sem Bilhete de Identidade (BI): ficha do cidadão, deteção de duplicados, processos de regularização documental com 8 estados, geografia hierárquica (província → município → comuna → bairro) e agentes de registo, utilizadores com RBAC, relatórios exportáveis (CSV/Excel), auditoria e PWA (shell offline).

Inclui também o **Portal Público SIRABI** (portal institucional + pré-registo + acompanhamento) e a respetiva **camada de integração pública** (gateway Express), que fala com a API privada apenas servidor-para-servidor. Ver [`docs/PORTAL_PUBLICO.md`](docs/PORTAL_PUBLICO.md).

> Estado: **funcional em desenvolvimento**, com testes automatizados (Jest + Supertest), teste smoke E2E e validação manual no browser. O Portal Público está **publicado** em [`https://sirabi-public-portal.pages.dev`](https://sirabi-public-portal.pages.dev), com a API pública via HTTPS em `https://sirabi-public-gateway.guelchibro.workers.dev/api/public` (Worker + relay para o gateway Express local) e testes em produção: 88 verificações de API, 37/37 E2E público e 18/18 E2E privado. O domínio próprio (`www.sirabi.ao` / `api.sirabi.ao`) e o alojamento persistente do backend/gateway continuam pendentes; limitações em [`docs/ARQUITETURA_TECNICA.md`](docs/ARQUITETURA_TECNICA.md) e [`docs/PORTAL_PUBLICO.md`](docs/PORTAL_PUBLICO.md).

## Estrutura do repositório

```
SIRABI/
├── backend/                  # API REST Node.js + Express + SurrealDB
│   ├── src/                  # server, config, db, migrate, seed, rotas, middlewares, utilitários
│   ├── scripts/smoke-test.js # teste E2E contra a API em execução
│   ├── tests/                # testes Jest (unitários + integração)
│   ├── jest.config.cjs
│   ├── .env.example          # modelo de configuração (copiar para .env)
│   └── package.json
├── frontend/myapp/           # SPA privada React + TypeScript + Vite (porta 3008)
│   ├── src/                  # App, páginas (inclui Pré-registos públicos), componentes, api, auth, tipos, estilos
│   ├── public/               # manifest.webmanifest, sw.js, favicon.svg, icons.svg
│   └── dist/                 # build de produção (gerado por npm run build)
├── sirabi-api-integration/   # Gateway público Express + TypeScript (porta 3020)
│   ├── src/                  # config, app, rotas públicas, validação Zod, segurança, rate limits, upstream, auditoria
│   └── .env.example          # modelo de configuração do gateway (copiar para .env)
├── sirabi-public-portal/     # Portal Público React + Vite + TypeScript + Tailwind (porta 5180; Cloudflare Pages)
│   ├── src/                  # páginas institucionais, pré-registo, acompanhamento, componentes
│   ├── public/               # _redirects (SPA), robots.txt, favicon.svg
│   └── dist/                 # build estático para Cloudflare Pages
├── sirabi-gateway-relay/     # Relay HTTPS Cloudflare Worker + agente local (publica o gateway 3020)
│   ├── worker.js             # Worker + Durable Object (WebSocket para o agente)
│   ├── agent.mjs             # Agente local: Worker → gateway Express 127.0.0.1:3020
│   ├── wrangler.jsonc        # Configuração do Worker e ALLOWED_ORIGINS
│   └── .env.example          # Modelo de configuração (copiar para .env)
├── migrations/               # migrações SurrealQL versionadas (001 a 005)
├── docs/                     # arquitetura técnica, roadmap, entregas e portal público
└── surdb/                    # pasta de apoio ao SurrealDB (vazia neste momento)
```

### Portal Público (resumo)

| Componente | Porta local | Arranque |
|---|---:|---|
| API privada (`backend/`) | 3010 | `cd backend && npm start` |
| Gateway público (`sirabi-api-integration/`) | 3020 | `cd sirabi-api-integration && npm run build && npm start` |
| Portal público (`sirabi-public-portal/`) | 5180 | `cd sirabi-public-portal && npm run dev` |
| Frontend privado (`frontend/myapp/`) | 3008 | `cd frontend/myapp && npm run dev` |

O browser só contacta o gateway (`VITE_API_BASE_URL`, por omissão `http://127.0.0.1:3020/api/public` em desenvolvimento; em produção `https://sirabi-public-gateway.guelchibro.workers.dev/api/public`). A chave de integração e os segredos ficam no servidor. O gateway escuta apenas em `127.0.0.1:3020` e é publicado via HTTPS pelo Worker `sirabi-public-gateway` + agente local (`sirabi-gateway-relay/`). `.\start-sirabi.ps1` arranca SurrealDB, backend, gateway e agente de forma idempotente.

**Publicação atual:** portal em [`https://sirabi-public-portal.pages.dev`](https://sirabi-public-portal.pages.dev) (Cloudflare Pages); API pública em `https://sirabi-public-gateway.guelchibro.workers.dev/api/public`; frontend privado em `https://sirabi.guelchibro.workers.dev`. O domínio próprio (`www.sirabi.ao`/`api.sirabi.ao`) e o alojamento persistente do backend/gateway estão pendentes — ver [`docs/PORTAL_PUBLICO.md`](docs/PORTAL_PUBLICO.md) (secções 7 e 9) e [`sirabi-gateway-relay/README.md`](sirabi-gateway-relay/README.md). Arquitetura, endpoints, variáveis de ambiente, Turnstile e checklist de testes em [`docs/PORTAL_PUBLICO.md`](docs/PORTAL_PUBLICO.md).

## Requisitos

- **Node.js** 22 LTS ou mais recente (validado com Node.js v26.13.1) e npm.
- **SurrealDB** 4.0.1 (validado com `surrealdb-4.0.1`; comando `surreal` no PATH).
- **Navegador** moderno (Chrome/Edge/Firefox atuais).

## Arranque rápido (desenvolvimento)

### 1. SurrealDB

```powershell
surreal start --user root --pass root
```

Fica disponível em `http://127.0.0.1:8000`. **Atenção:** sem caminho de armazenamento o SurrealDB 4 arranca em memória e os dados perdem-se quando o processo para. Para persistência, ver [SurrealDB persistente e backup](#surrealdb-persistente-e-backup).

### 2. Backend (API na porta 3010)

```powershell
cd backend
npm install
Copy-Item .env.example .env    # edite segredos/credenciais
npm run setup                  # aplica migrações 001–005 e cria o superadministrador
npm start                      # http://localhost:3010  (ou: npm run dev, com nodemon)
```

- O arranque do servidor também aplica automaticamente migrações em falta e carrega as permissões RBAC.
- Credenciais de desenvolvimento presentes no `backend/.env` atual: `admin@sirabi.ao` / `SirabiAdmin2026!`. **São apenas de desenvolvimento — altere-as em qualquer ambiente real.**
- Health check: `GET http://localhost:3010/health`.

### 3. Frontend (porta 3008)

```powershell
cd frontend/myapp
npm install
npm run dev                    # http://localhost:3008
```

O frontend chama a API em `http://localhost:3010/api` (configurável com `VITE_API_URL` no momento do build).

**Build de produção / PWA:**

```powershell
npm run build
npm run preview -- --port 3008 --strictPort --host 127.0.0.1
```

O service worker (`public/sw.js`) só é registado no build de produção (`import.meta.env.PROD`). Em `npm run dev` não há PWA/offline.

## Scripts

| Onde | Comando | Efeito |
|---|---|---|
| `backend/` | `npm start` / `npm run dev` | Arranca a API (node / nodemon) na porta 3010 |
| `backend/` | `npm run migrate` | Aplica migrações SurrealQL em falta |
| `backend/` | `npm run seed` | Cria o superadministrador a partir de `ADMIN_EMAIL`/`ADMIN_PASSWORD` (idempotente) |
| `backend/` | `npm run setup` | `migrate` + `seed` |
| `backend/` | `npm test` | Testes Jest (unitários + integração) em namespace/base isolados |
| `backend/` | `npm run test:smoke` | Teste E2E contra a API em execução (cria registos na base configurada) |
| `frontend/myapp/` | `npm run dev` | Servidor Vite na porta 3008 |
| `frontend/myapp/` | `npm run build` | `tsc -b` + `vite build` para `dist/` |
| `frontend/myapp/` | `npm run preview` | Serve `dist/` (usar `-- --port 3008 --strictPort`) |
| `frontend/myapp/` | `npm run lint` | Oxlint (existem avisos; não há erros) |

## Testes

### Jest + Supertest (recomendado)

```powershell
cd backend
npm test
```

- Resultado verificado: **2 suites, 51 testes aprovados** (41 de integração + 10 unitários de utilitários).
- Requer o SurrealDB local em `http://127.0.0.1:8000` com `root`/`root`.
- Usa sempre um namespace/base **dedicados** (`sirabi_test`/`sirabi_test` por omissão), recriados no início e removidos no fim; a base de desenvolvimento (`sirabi`) não é tocada. Personalize com `SIRABI_TEST_NS`/`SIRABI_TEST_DB` ou `SURREAL_TEST_NS`/`SURREAL_TEST_DB` em `backend/.env`.
- Credenciais de teste próprias (`admin.test@sirabi.ao`), `NODE_ENV=test` (desativa o rate limit global), segredo JWT de teste e `BCRYPT_SALT_ROUNDS=4` apenas para acelerar.
- Cobertura: saúde/segurança/headers/404/JSON inválido, login/me/token inválido/logout, utilizadores e RBAC (agente, auditor, admin), bloqueio de auto-alteração, geografia + agentes, cidadãos (menor bloqueado em criação e atualização com `AGE_UNDER_18`, idade calculada dinamicamente, duplicados sinalizados sem bloqueio, filtros/pesquisa/paginação, consentimentos), processos de BI (estado único ativo → 409, atividades, encerramento exige motivo, `bi_obtido` sincroniza o cidadão), dashboard, relatórios CSV/XLS/resumo, auditoria (filtros, paginação, sem segredos), eliminação em cascata e logout auditado.

### Teste smoke E2E

```powershell
cd backend
npm run test:smoke
```

Executa 45 verificações contra a API em execução na porta 3010 usando as credenciais de `backend/.env`. **Cria registos** (cidadãos, processos, utilizadores, geografia) na base configurada — por isso foi executado na base de desenvolvimento antes da limpeza final desta entrega.

## Funcionalidades

- **Autenticação e sessão**: login por email/palavra-passe (bcrypt), JWT, restauro de sessão via `/api/auth/me`, logout auditado, bloqueio de contas desativadas.
- **RBAC**: 5 papéis (`superadmin`, `admin`, `supervisor`, `agent`, `auditor`), 16 permissões, 45 associações papel-permissão; `superadmin` tem `*` implícito; navegação e ações da UI filtradas por permissão (o servidor é a autoridade final).
- **Cidadãos**: criação/edição, idade calculada no servidor a partir da data de nascimento, bloqueio de menores de 18 anos na criação e atualização (HTTP 400, código `AGE_UNDER_18`, mensagem explicativa), validação de email/telefone angolano/geografia, listagem com pesquisa, filtros (sexo, situação documental, província, duplicados, faixa etária, datas), ordenação e paginação; ficha com processos, atividades e consentimentos; eliminação apenas com `citizen:delete` (admin) com cascata e auditoria.
- **Duplicados**: verificação por nome + data de nascimento ou telefone; o registo duplicado é **sinalizado** (`is_duplicate_detected`, `duplicate_candidates`, aviso), mas **não é bloqueado nem eliminado automaticamente**.
- **Processos de BI**: 8 estados (`sem_processo`, `necessita_orientacao`, `documentacao_preparatoria`, `processo_iniciado`, `em_acompanhamento`, `bi_obtido`, `suspenso`, `encerrado`), apenas um processo ativo por cidadão (novo processo ativo → 409), atividades de acompanhamento, encerramento exige `process_end_reason`; `bi_obtido` preenche datas e sincroniza a situação documental do cidadão para `bi_obtido`.
- **Geografia e agentes**: 18 províncias de Angola semeadas por migração; municípios, comunas e bairros geridos pela API/UI; agentes de registo com número automático `AG-XXXXXX`; validação da hierarquia ao registar cidadãos.
- **Dashboard estatístico**: totais reais calculados no servidor (cidadãos, com/sem BI, processos ativos/concluídos, distribuição por sexo, situação documental, província e estado de processo, registos recentes).
- **Relatórios**: exportação de cidadãos (com filtros) e de processos em **CSV** (`;`, UTF-8 com BOM, CRLF) e **Excel SpreadsheetML `.xls`**; relatório resumo com impressão pelo browser (`window.print()`, permite “Guardar como PDF”).
- **Auditoria**: registo de logins, logouts, falhas de login, criações/atualizações/eliminações e exportações; consulta paginada com filtros por ação, recurso, utilizador e datas, apenas para quem tem `audit:read`.
- **Utilizadores**: CRUD de contas, atribuição de papel, ativação/desativação, alteração de palavra-passe; administrador não pode alterar o próprio papel nem desativar a própria conta; tabela de papéis e permissões na UI.
- **PWA**: `manifest.webmanifest` (instalável, `display: standalone`), service worker que guarda o shell da aplicação (nunca `/api`), indicador offline na barra superior.

## Limitações conhecidas (honestas)

- **PDF**: não existe geração de PDF no servidor. O PDF é obtido pela impressão do relatório resumo no browser (Imprimir → Guardar como PDF).
- **Offline/PWA**: apenas o shell estático é colocado em cache. A API e os dados **não** são colocados em cache; sem rede não é possível autenticar-se nem consultar/guardar dados, e as operações mostram a mensagem de erro da API. O indicador offline depende dos eventos `online`/`offline` do browser.
- **Relatórios**: a exportação de cidadãos aceita filtros; a exportação de processos e o relatório resumo **não** têm filtros (abrangem toda a base). Cada exportação está limitada a 20 000 registos.
- **Processos**: os estados são validados contra a lista permitida, mas não existe uma máquina de transições rígida (qualquer estado válido pode ser escolhido); só o encerramento exige motivo e apenas um processo pode estar ativo por cidadão.
- **Logout/JWT**: o logout limpa o token no browser e regista auditoria, mas o JWT é stateless e continua válido até expirar (`JWT_EXPIRES_IN`, 8h por omissão). Não há refresh tokens nem lista de revogação.
- **Geografia**: agentes têm apenas `geography:read`; a gestão de geografia e agentes exige `geography:manage` (admin/superadmin). Não há eliminação de níveis geográficos pela API/UI.
- **SurrealDB**: a instância de desenvolvimento foi arrancada em memória (por omissão do SurrealDB 4); para persistir dados é necessário indicar um caminho de armazenamento e fazer backups.
- **Qualidade**: `npm run lint` no frontend termina com avisos do Oxlint (`set-state-in-effect`, `purity`, `immutability`), sem erros; o build de produção passa. Os ficheiros Excel `.xls` foram validados quanto ao conteúdo XML/headers, não foram abertos no Microsoft Excel neste ambiente.
- **Sem CI/CD, Docker ou testes E2E de browser automatizados** (a validação no browser foi manual).

## SurrealDB persistente e backup

**Persistência** (validado nesta versão: `surrealkv://` mantém os dados após parar e reiniciar o processo; `rocksdb://` também arranca):

```powershell
surreal start --user root --pass root --bind 127.0.0.1:8000 surrealkv://C:/sirabi/dados
```

**Backup lógico** (validado: exportação da base `sirabi` e importação para um namespace descartável com contagens coincidentes):

```powershell
surreal export --endpoint http://127.0.0.1:8000 --namespace sirabi --database sirabi --username root --password root C:\backups\sirabi-2026-12-24.surql
```

**Recuperação** (para uma base/namespace existente; o import aplica o script exportado):

```powershell
# criar previamente o namespace/base de destino (vazio) e depois:
surreal import --endpoint http://127.0.0.1:8000 --namespace sirabi --database sirabi --username root --password root C:\backups\sirabi-2026-12-24.surql
```

Procedimento completo, deploy e segurança em [`docs/ARQUITETURA_TECNICA.md`](docs/ARQUITETURA_TECNICA.md).

## Documentação

- [`docs/ARQUITETURA_TECNICA.md`](docs/ARQUITETURA_TECNICA.md) — arquitetura real, modelo de dados, RBAC, API, regras de negócio, frontend/PWA, testes, deploy, backup/recuperação e limitações.
- [`docs/ROADMAP_DESENVOLVIMENTO.md`](docs/ROADMAP_DESENVOLVIMENTO.md) — fases concluídas, estado real por módulo e próximos passos.
- [`docs/ENTREGAS_REALIZADAS.md`](docs/ENTREGAS_REALIZADAS.md) — checklist do que foi entregue e como foi verificado.
- `backend/.env.example` — todas as variáveis de ambiente do backend.
