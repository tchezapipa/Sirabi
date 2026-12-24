# SIRABI — Roadmap de Desenvolvimento

> Estado real em dezembro de 2026. “Concluído” significa implementado no repositório e verificado (testes automatizados, build e/ou validação manual no browser). “Parcial” e “Pendente” indicam limitações assumidas; nada aqui é apresentado como feito sem correspondência no código.

## Resumo por fase

| Fase | Âmbito | Estado |
|---|---|---|
| 1 | Arquitetura, estrutura do projeto e documentação | ✅ Concluída |
| 2 | Base de dados SurrealDB, migrações, RBAC e seed | ✅ Concluída |
| 3 | Autenticação, utilizadores e papéis | ✅ Concluída (sem recuperação de password/MFA) |
| 4 | Cidadãos: registo, idade ≥18, duplicados, pesquisa | ✅ Concluída |
| 5 | Processos de BI e atividades de acompanhamento | ✅ Concluída |
| 6 | Geografia hierárquica e agentes de registo | ✅ Concluída |
| 7 | Dashboard, relatórios e auditoria | ✅ Concluída (com limitações de filtros/PDF) |
| 8 | PWA e modo offline | 🟡 Parcial (apenas shell offline) |
| 9 | Testes automatizados e documentação final | ✅ Concluída |
| 10 | Endurecimento para produção e evolução | ⏳ Pendente / próximo ciclo |

## Fase 1 — Arquitetura e estrutura do projeto ✅

Entregue:
- Estrutura `backend/` (API Express + SurrealDB), `frontend/myapp/` (React + TypeScript + Vite), `migrations/`, `docs/`, `surdb/`.
- Documentação reescrita com base no estado real: `README.md`, `docs/ARQUITETURA_TECNICA.md`, `docs/ROADMAP_DESENVOLVIMENTO.md`, `docs/ENTREGAS_REALIZADAS.md`.
- Remoção do ficheiro obsoleto `history.txt` (fragmento de esquema SQL sem utilização).

## Fase 2 — Base de dados SurrealDB ✅

Entregue:
- `migrations/001_initial_schema.sql`: 15 tabelas `SCHEMAFULL` com campos, defaults e índices únicos/secundários (`users`, `roles`, `permissions`, `role_permissions`, `provinces`, `municipalities`, `communes`, `neighborhoods`, `registration_agents`, `citizens`, `document_processes`, `follow_up_activities`, `audit_logs`, `consent_records`, `system_settings`).
- `migrations/002_rbac.sql`: 5 papéis, 16 permissões e 45 associações `role_permissions`.
- `migrations/003_provinces_and_settings.sql`: 18 províncias de Angola e definições iniciais.
- `backend/src/migrate.js`: migrações versionadas com registo em `system_settings.applied_migrations`; `npm run migrate`.
- `backend/src/seed.js`: superadministrador idempotente a partir de `ADMIN_EMAIL`/`ADMIN_PASSWORD`; `npm run seed` / `npm run setup`.
- Sem dados fictícios: a base de desenvolvimento foi limpa e deixada apenas com o resultado do seed (18 províncias, 5 papéis, 16 permissões, 45 associações, 1 superadministrador, definições e metadados das migrações).

## Fase 3 — Autenticação, utilizadores e RBAC ✅

Entregue:
- Login (`POST /api/auth/login`) com bcrypt, JWT (8h por omissão) e bloqueio de contas inativas (403).
- `GET /api/auth/me`, `POST /api/auth/logout` (auditado), evento de sessão expirada no frontend.
- CRUD de utilizadores (`/api/users`) com validação de email único, palavra-passe (8–128 caracteres, letras e números), papel válido e proteção contra auto-alteração de papel/estado.
- Middleware `authenticate` + `requirePermission`; permissões carregadas de `role_permissions`; `superadmin` com `*` implícito.
- Rate limiting: global em `/api` (1200/15 min, desativado em testes) e login (20 falhas/15 min).
- UI de Utilizadores com tabela de papéis e permissões, filtragem de navegação e proteção de ações.

Limitações assumidas: sem recuperação de palavra-passe por email, sem MFA, sem revogação/refresh de JWT (logout é local + auditoria), sem UI para editar a matriz de permissões.

## Fase 4 — Cidadãos ✅

Entregue:
- Registo e atualização com validação completa no servidor; `internal_id` `SIRABI-XXXXXXXX`.
- Regra de idade: `calculateAge` no servidor, bloqueio de menores de 18 anos na criação e na atualização (400, `AGE_UNDER_18`, mensagem explicativa), rejeição de datas futuras; o frontend mostra a idade calculada e desativa o botão de gravar para menores.
- Geografia atual e naturalidade validadas contra a hierarquia; telefone angolano validado; consentimentos registados.
- Duplicados: verificação antes de gravar (nome + data de nascimento ou telefone), sinalização no registo (`is_duplicate_detected`, `duplicate_candidates`, `duplicate_warning`) sem bloqueio nem eliminação automática.
- Listagem com pesquisa, filtros (sexo, situação documental, província, duplicados, idades, datas), ordenação e paginação; pesquisa avançada; ficha com processos, atividades e consentimentos.
- Eliminação apenas para `citizen:delete` (admin/superadmin), com remoção em cascata de processos/atividades e auditoria.

Limitações assumidas: sem histórico de alterações do cidadão além da auditoria; sem exportação individual da ficha.

## Fase 5 — Processos de BI ✅

Entregue:
- Estados: `sem_processo`, `necessita_orientacao`, `documentacao_preparatoria`, `processo_iniciado`, `em_acompanhamento`, `bi_obtido`, `suspenso`, `encerrado` (8).
- Regra de processo ativo único por cidadão (409); novo processo permitido após estado terminal.
- Atualização de estado/notas/datas; encerramento exige motivo; `bi_obtido` preenche datas de conclusão/emissão e sincroniza `documentary_situation` do cidadão.
- Atividades de acompanhamento com tipo validado; listagem paginada com filtros por estado e cidadão; painel de processo na UI com criação, mudança de estado e registo de atividades.

Limitações assumidas: sem máquina de transições rígida entre estados intermédios; sem endpoint de eliminação de processos; sem anexos/documentos.

## Fase 6 — Geografia e agentes de registo ✅

Entregue:
- 18 províncias semeadas; CRUD de criação para municípios, comunas e bairros (e criação de províncias) com validação do nível superior e rejeição de duplicados (409).
- Listagens filtradas por nível superior; cascata na UI (`GeoPicker` e página Geografia).
- Agentes de registo: número automático `AG-XXXXXX` (ou fornecido, único), geografia opcional, ativação/desativação; UI de criação/edição.
- Agentes têm apenas leitura de geografia (`geography:read`); gestão exige `geography:manage` (admin/superadmin).

Limitações assumidas: sem edição/eliminação de níveis geográficos; sem associação de agentes a utilizadores pela UI (campo `user` existe no esquema).

## Fase 7 — Dashboard, relatórios e auditoria ✅

Entregue:
- Dashboard com indicadores reais calculados no servidor: total de cidadãos, com BI obtido, sem BI, processos ativos/concluídos, distribuição por sexo, situação documental, província e estado de processo, registos recentes; gráficos em CSS/SVG.
- Relatórios: exportação de cidadãos com filtros e de processos em CSV (`;`, UTF-8 com BOM, CRLF) e Excel SpreadsheetML (`.xls`); relatório resumo imprimível; exportações auditadas (`EXPORT`); limite de 20 000 linhas.
- Auditoria: registo de login/logout/falhas, criações, atualizações, eliminações, exportações e erros de API autenticados; consulta paginada com filtros por ação, recurso, utilizador e datas, apenas com `audit:read`; detalhes sem segredos.
- Rota de diagnóstico `/api/system/info` protegida por `user:manage`.

Limitações assumidas: sem PDF gerado no servidor (impressão do browser); exportação de processos e resumo sem filtros; `.xls` não validado no Microsoft Excel; sem exportação da auditoria.

## Fase 8 — PWA e modo offline 🟡 Parcial

Entregue:
- `manifest.webmanifest` com `display: standalone`, `start_url`, cores e ícone; `theme-color` no `index.html`.
- Service worker (`public/sw.js`) registado apenas no build de produção: pré-cache do shell (`/`, `/index.html`, `/manifest.webmanifest`, `/favicon.svg`), cache dos estáticos pedidos, navegação rede-primeiro com fallback `/index.html`; nunca coloca `/api` nem outros domínios em cache.
- Indicador offline na topbar (`● Sem ligação`) e rodapé da sidebar, reagindo a eventos `online`/`offline`.
- Validado no browser: SW ativo e a controlar a página, cache `sirabi-shell-v1` com o shell e os assets do build, carregamento do shell com o servidor estático parado (o fallback em cache serviu a aplicação), indicador offline ao disparar o evento `offline` e regresso a “Ligação ativa” com `online`.

Não entregue (limitações):
- Cache de dados da API, consulta offline, fila de operações/sincronização diferida.
- Sessão offline: o restauro de sessão depende de `/api/auth/me`; sem rede o utilizador volta ao ecrã de login.
- Ícones PNG maskable para instalação em todos os dispositivos (apenas SVG “any”).
- Estratégia de versionamento/atualização do SW além de `CACHE_NAME` fixo (`sirabi-shell-v1`).

## Fase 9 — Testes e documentação ✅

Entregue:
- Testes Jest + Supertest em `backend/tests/`: 2 suites, 51 testes aprovados (41 de integração + 10 unitários), em namespace/base isolados `sirabi_test`, recriados e removidos automaticamente.
- Script smoke E2E (`backend/scripts/smoke-test.js`): 45 verificações contra a API em execução, incluindo idade calculada dinamicamente (sem valores fixos).
- Scripts `npm test` e `npm run test:smoke` funcionais; `jest.config.cjs`; `tests/test-env.js` com configuração de teste independente do `.env` de desenvolvimento.
- Documentação reescrita e `.env.example` revisto; validação de backup/restauro e de persistência do SurrealDB registada em `docs/ARQUITETURA_TECNICA.md`.
- Verificação final: `npm run build` sem erros; `npm run lint` sem erros (com avisos).

## Fase 10 — Endurecimento para produção e evolução ⏳

Próximos passos sugeridos, por prioridade:

**P1 — Segurança e operação**
- Revogação de JWT (lista de revogação por `jti`/versão de sessão) ou tokens curtos com refresh; invalidar sessões ao alterar password/papel.
- Recuperação de palavra-passe e gestão do próprio perfil.
- Backups automáticos agendados com retenção e teste de restauro periódico documentado; armazenamento persistente do SurrealDB em produção.
- CI/CD (lint, build, testes Jest com SurrealDB em serviço, smoke test), dependabot/auditoria de dependências.
- Proxy reverso HTTPS, cabeçalhos adicionais no proxy, limite de pedidos por utilizador/IP atrás do proxy (`trust proxy`), política de palavras-passe mais forte.
- Remover/alterar credenciais de desenvolvimento e `ADMIN_PASSWORD` forte gerida fora do repositório.

**P2 — Funcionalidade**
- Relatórios: filtros na exportação de processos e no resumo; formato XLSX nativo; validação em Microsoft Excel/LibreOffice; geração de PDF no servidor (se necessário).
- Processos: máquina de estados configurável, histórico de transições, anexos documentais.
- Offline com dados: cache seguro por utilizador, fila de operações e sincronização (exige decisão sobre dados sensíveis em dispositivos).
- Geografia: edição/desativação de níveis; associação de agentes a utilizadores; paginação/pesquisa em listas grandes.
- UX: paginação/ordenação consistentes, estados vazios e acessibilidade (WCAG), ícones PNG maskable, versionamento do service worker.

**P3 — Qualidade**
- Resolver os avisos do Oxlint (`set-state-in-effect`, `purity`, `immutability`).
- Testes E2E de browser automatizados (Playwright/Cypress) incluindo PWA/offline.
- Testes de carga e de segurança (ex.: OWASP ZAP) e revisão de dependências.
- Auditoria de acessibilidade e revisão de textos/ortografia.

## Estado por módulo (resumo)

| Módulo | Estado | Observação |
|---|---|---|
| Autenticação | ✅ | JWT 8h, bcrypt, contas inativas bloqueadas; sem revogação/refresh |
| Utilizadores e papéis | ✅ | CRUD + tabela de papéis; sem UI de edição de permissões |
| Cidadãos | ✅ | Idade ≥18, duplicados sinalizados, filtros, ficha, consentimentos, eliminação admin |
| Processos de BI | ✅ | 8 estados, processo ativo único, atividades, sincronização `bi_obtido` |
| Geografia e agentes | ✅ | 18 províncias + CRUD de níveis e agentes |
| Dashboard | ✅ | Estatísticas reais + gráficos CSS/SVG |
| Relatórios | 🟡 | CSV/XLS cidadãos (filtros) e processos; PDF por impressão; resumo sem filtros |
| Auditoria | ✅ | Registo e consulta filtrada/paginada; sem exportação/retenção automática |
| PWA/offline | 🟡 | Shell em cache e indicador offline; dados exigem rede |
| Testes | ✅ | Jest 51/51 + smoke 45/45 + build; lint com avisos |
| Deploy/CI | ⏳ | Manual e documentado; sem Docker/CI incluídos |
