# SIRABI — Entregas Realizadas

> Registo do que foi efetivamente entregue e como foi verificado. Itens não concluídos ou não testados estão identificados como tal. Documento atualizado em dezembro de 2026.

## 1. Backend (API REST)

- [x] `backend/src/server.js`: Express com `helmet`, CORS por lista (`CORS_ORIGIN`), `express.json` limitado a 100kb, rate limit global em `/api` (1200/15 min; desativado em `NODE_ENV=test`), health checks `/health` e `/api/health`, 404 JSON para `/api`, tratamento centralizado de erros, `GET /api/system/info` protegido, export `{ app, start, stop }`.
- [x] `backend/src/config.js`: carregamento de `backend/.env` via dotenv e valores por omissão seguros.
- [x] `backend/src/db.js`: singleton do Surreal SDK 2.2.2 com `connect`/`close`/`query`/`queryAll`/`queryOne`/`isConnected`.
- [x] `backend/src/migrate.js`: aplicador de migrações `.sql` com registo em `system_settings` (`applied_migrations`).
- [x] `backend/src/seed.js`: superadministrador idempotente a partir de `ADMIN_EMAIL`/`ADMIN_PASSWORD`/`ADMIN_FULL_NAME`.
- [x] `backend/src/middleware/auth.js`: `authenticate` (JWT + recarga do utilizador + bloqueio de contas inativas), `requirePermission`, `loadPermissions`, `permissionsFor`, `signToken`, `userOut`, `writeAudit`.
- [x] Rotas:
  - `auth`: login (com rate limit 20 falhas/15 min e auditoria de sucesso/falha), `me`, `logout` auditado.
  - `users`: listagem, criação, atualização, papéis/permissões; bloqueio de auto-alteração de papel/estado; validação de palavra-passe (8–128, letras e números).
  - `citizens`: listagem filtrada/paginada/ordenada, pesquisa avançada, verificação de duplicados, detalhe com processos/atividades/consentimentos, criação e atualização com regra de idade ≥18, eliminação em cascata (admin), registo de consentimentos.
  - `processes`: listagem paginada com filtros, criação com regra de processo ativo único, detalhe, atualização de estados (encerramento exige motivo; `bi_obtido` sincroniza o cidadão), atividades.
  - `dashboard`: estatísticas agregadas reais.
  - `geography`: leitura de províncias/municípios/comunas/bairros, criação de níveis, agentes (listar, criar com `AG-XXXXXX`, atualizar).
  - `audit`: consulta paginada com filtros por ação, recurso, utilizador e datas.
  - `reports`: cidadãos CSV/XLS com filtros, processos CSV/XLS, resumo agregado, auditoria de exportações, formato inválido → 400.
- [x] Utilitários: `helpers.js` (datas, idade, RecordId, validação, email, telefone angolano), `serializers.js`, `queries.js`.

## 2. Base de dados e RBAC

- [x] `migrations/001_initial_schema.sql`: 15 tabelas `SCHEMAFULL` com índices (incluindo únicos em email de utilizador, código/name de província, número de agente, `internal_id` de cidadão e compostos de geografia).
- [x] `migrations/002_rbac.sql`: 5 papéis, 16 permissões, 45 associações papel-permissão.
- [x] `migrations/003_provinces_and_settings.sql`: 18 províncias de Angola e definições iniciais.
- [x] `backend/.env.example` revisto (todas as variáveis, incluindo testes) e `backend/.env` de desenvolvimento funcional.
- [x] Sem dados fictícios: a base de desenvolvimento `sirabi` foi limpa e ficou apenas com o seed (confirmado por API: 18 províncias, 1 utilizador `admin@sirabi.ao` superadmin, 5 papéis com 16/12/11/6 permissões e `*`, 0 cidadãos, 0 processos).

## 3. Frontend (React + TypeScript + Vite)

- [x] `src/types.ts`, `src/constants.ts`, `src/api.ts` (fetch tipado, `ApiError`, `downloadReport` por blob autenticado), `src/auth.tsx` (contexto de autenticação e `can()`), `src/geo.ts`, `src/main.tsx` (registo do SW apenas em PROD), `src/App.tsx` (login, shell, sidebar filtrada por permissões, topbar, indicador offline, logout), `src/index.css` (tema escuro responsivo e regras de impressão).
- [x] Páginas: `Dashboard`, `Citizens`, `Search`, `Processes`, `Geography`, `Users`, `Audit`, `Reports`.
- [x] Componentes: `ui.tsx`, `GeoPicker`, `ProcessPanel`, `CitizenFormModal` (pré-visualização da idade, bloqueio local de menores, verificação de duplicados), `CitizenDetailModal`.
- [x] Listas de opções atualizadas para incluir `bi_obtido` na situação documental (consistente com a sincronização feita pela API).
- [x] PWA: `public/manifest.webmanifest`, `public/sw.js`, `public/favicon.svg`, `public/icons.svg`, `index.html` com manifest e `theme-color`.
- [x] `README.md` próprio do frontend (`frontend/myapp/README.md`) substituído por instruções SIRABI (o anterior era o texto genérico do template Vite).

## 4. Testes automatizados e verificações

| Verificação | Comando | Resultado registado |
|---|---|---|
| Testes Jest (unitários + integração) | `cd backend && npm test` | **2 suites, 51 testes aprovados** (41 integração + 10 unitários); namespace `sirabi_test` removido no final |
| Teste smoke E2E | `cd backend && npm run test:smoke` | **45/45 verificações** (contra API em 3001; executado antes da limpeza final da base de desenvolvimento) |
| Build do frontend | `cd frontend/myapp && npm run build` | `tsc -b` + `vite build` sem erros (33 módulos; ~18 kB CSS / ~328 kB JS) |
| Lint do frontend | `cd frontend/myapp && npm run lint` | Sem erros; avisos `set-state-in-effect`, `purity` e `immutability` |

Cobertura dos testes Jest (detalhe em `docs/ARQUITETURA_TECNICA.md`, secção 9):

- `tests/integration.test.js` (41 testes): saúde/headers/CORS/404/JSON inválido; login, `me`, token inválido, logins falhados; geografia (18 províncias, criação de município/comuna/bairro, duplicados 409, filtros hierárquicos); agentes (número automático, atualização, duplicado); utilizadores (criação, duplicados, validação, papéis/permissões, auto-alteração bloqueada, desativação/reativação, mudança de password); RBAC de agente e auditor (403 onde não têm permissão); cidadãos (menor bloqueado na criação e atualização com `AGE_UNDER_18`, data futura, campos em falta, telefone e província inválidos, criação com idade calculada dinamicamente, duplicados detetados/sinalizados sem bloqueio, listagem com filtros/pesquisa/ordenação/paginação, consentimentos, pesquisa avançada); processos (criação, processo ativo único 409, estado inválido, atividades, encerramento sem/com motivo, `bi_obtido` sincroniza cidadão, filtros e detalhe); dashboard; relatórios CSV (BOM, `;`, conteúdo) e XLS (XML), formato inválido, resumo; auditoria (filtros, paginação, ausência de segredos, agente 403); `/api/system/info`; eliminação (agente 403, admin em cascata com auditoria); logout.
- `tests/helpers.test.js` (10 testes): `calculateAge` na fronteira 17/18 anos, `parseDateOnly`, `toIso`/`toDateOnly`, `toRecordId`/`toRecordIds`/`idPart`/`ridString`, `cleanString`, `ensureEnum`/`ensureInt`/`ensureBool`, email, telefone angolano e `cleanObject`.
- Isolamento: `tests/test-env.js` (setupFiles), `tests/global-setup.js` (remove/recria o namespace de teste) e `tests/global-teardown.js` (remove o namespace). Confirmado por inspeção `INFO FOR ROOT` que os namespaces `sirabi_test`, `sirabi_probe` e `sirabi_restore_test` não ficaram criados.

## 5. Validação manual no browser

Realizada com o backend em 3001 e o frontend em 3008, sem erros de consola não esperados:

- **Administrador (`admin@sirabi.ao`)**: login/logout; dashboard; cidadãos (ficha e criação pela UI com cascata geográfica — ex. “UI Teste Cidadão” `SIRABI-A87CC9E1`; tentativa de menor de 14 anos bloqueada com botão desativado); processos (criação a partir da pesquisa de cidadão, mudança para `em_acompanhamento`, registo de atividade); geografia (Luanda → Luanda → Ingombota → Ilha de Luanda; criação de agente “Agente UI Teste” `AG-C604C2`); utilizadores (criação de auditor e edição de nome/estado com email não editável); auditoria (42 registos em 3 páginas; filtro `CREATE` → 20 registos, 1 página); relatórios (downloads de cidadãos/processos em CSV e XLS verificados por instrumentação de `URL.createObjectURL` e do clique no anchor: 1296/6887/813/3524 bytes; `window.print` invocado com stub); pesquisa avançada “Teste” com 3 resultados.
- **Agente**: menu sem Utilizadores/Auditoria; Geografia apenas em leitura (sem botões de adicionar/novo agente, com aviso de permissão); Relatórios visível com exportações.
- **PWA/offline (build de produção via `vite preview` em 127.0.0.1:3008)**: service worker ativo e a controlar a página (`scope http://127.0.0.1:3008/`), cache `sirabi-shell-v1` com `/`, `/index.html`, `/manifest.webmanifest`, `/favicon.svg` e assets do build; **com o servidor de preview parado, a navegação recarregou a aplicação a partir do cache do service worker** (shell e sessão restaurada pela API ainda ativa); o indicador “Sem ligação” apareceu ao disparar o evento `offline` e voltou a “Ligação ativa” com `online`. O manifest foi servido com `display: standalone`, `start_url: /` e 1 ícone SVG.
- **Após limpeza final da base de desenvolvimento**: login do administrador e dashboard confirmados com **0 cidadãos, 0 processos e 18 províncias**, sem erros de consola após o login (o único erro observado foi o 401 esperado de `/api/auth/me` com o token antigo invalidado pela recriação da base).

> Nota: os registos criados durante a validação manual e o teste smoke foram removidos com a limpeza final da base; os números acima são os observados na altura dessas validações.

## 6. Backup, recuperação e persistência (SurrealDB 4.0.1)

- [x] **Exportação** validada: `surreal export --endpoint http://127.0.0.1:8000 --namespace sirabi --database sirabi --username root --password root <ficheiro>` gerou um ficheiro SurrealQL de 32 893 bytes.
- [x] **Importação** validada num namespace descartável criado para o efeito: `surreal import ...` terminou sem erros e as contagens coincidiram com a origem — 1 utilizador, 5 papéis, 16 permissões, 45 associações, 18 províncias, 0 cidadãos, 0 processos, 3 definições. O namespace de teste foi removido no fim.
- [x] **Persistência**: `surreal start --user root --pass root --bind 127.0.0.1:8012 surrealkv://<pasta>` foi testado com escrita, paragem do processo, reinício e leitura bem-sucedida do registo; `rocksdb://<pasta>` também arrancou. A instância de desenvolvimento em 8000 mantém-se em memória (arranque sem caminho), pelo que os dados não sobrevivem a um reinício dessa instância.
- [ ] Rotina automática de backup e teste de restauro sobre dados reais de produção — **não implementado** (procedimento manual documentado no README e na arquitetura).

## 7. Documentação

- [x] `README.md` na raiz: visão geral, estrutura, requisitos, arranque rápido, scripts, testes, funcionalidades, limitações honestas, backup e links.
- [x] `docs/ARQUITETURA_TECNICA.md` reescrito: stack real, pastas, modelo de dados, RBAC, segurança, API, regras de negócio, frontend/PWA, testes, configuração, deploy, backup/recuperação e limitações.
- [x] `docs/ROADMAP_DESENVOLVIMENTO.md` reescrito: fases concluídas/parciais/pendentes e próximos passos priorizados.
- [x] `docs/ENTREGAS_REALIZADAS.md` (este documento).
- [x] `frontend/myapp/README.md` atualizado com instruções do SIRABI.
- [x] Removido `history.txt` (fragmento obsoleto de SQL sem uso no projeto).

## 8. Não entregue / limitações (explícitas)

- PDF gerado no servidor — **não existe**; PDF apenas por impressão do browser.
- Offline com dados/sincronização — **não existe**; apenas o shell é servido em cache.
- Filtros na exportação de processos e no relatório resumo — **não existem**.
- Revogação de JWT/refresh tokens, recuperação de password, MFA — **não existem**.
- Máquina de estados rígida para processos — **não existe**.
- Docker, CI/CD, testes E2E de browser automatizados, backup automático — **não existem**.
- Avisos de lint no frontend — **existem** (sem erros; build passa).
- Ficheiros `.xls` — conteúdo e cabeçalhos verificados nos testes; abertura no Microsoft Excel **não foi testada**.

## 9. Estado do ambiente no final da entrega

- SurrealDB 4.0.1 em `127.0.0.1:8000` (root/root), base `sirabi` limpa com seed.
- API em `http://localhost:3001` (health 200, base de dados ligada).
- Frontend de produção (`vite preview --port 3008 --strictPort --host 127.0.0.1`) em `http://127.0.0.1:3008`; `http://localhost:3008` não é servido pelo preview (que escuta em 127.0.0.1).
- Credenciais de desenvolvimento: `admin@sirabi.ao` / `SirabiAdmin2026!` (definidas em `backend/.env`; alterar em qualquer ambiente real).

## 10. Como reproduzir as verificações

```powershell
# 1) SurrealDB (noutro terminal)
surreal start --user root --pass root

# 2) Backend
cd backend
npm install
Copy-Item .env.example .env   # ajustar credenciais/segredos
npm run setup
npm test                      # 51 testes Jest (namespace isolado sirabi_test)
npm start                     # API em http://localhost:3001

# 3) Teste smoke (noutro terminal, com a API a correr; cria registos na base configurada)
cd backend
npm run test:smoke            # 45 verificações

# 4) Frontend
cd frontend/myapp
npm install
npm run build                 # tsc -b + vite build
npm run lint                  # avisos esperados, sem erros
npm run preview -- --port 3008 --strictPort --host 127.0.0.1
```
