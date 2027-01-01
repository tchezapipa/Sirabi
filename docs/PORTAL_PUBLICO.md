# SIRABI — Portal Público e Camada de Integração Pública

Documento técnico da entrega do Portal Público do SIRABI. Estado: **implementado, validado e publicado** em `https://sirabi-public-portal.pages.dev` (Cloudflare Pages), com o gateway público disponível via HTTPS em `https://sirabi-public-gateway.guelchibro.workers.dev/api/public` (Cloudflare Worker + relay para o gateway Express local). A ligação a domínio próprio (`www.sirabi.ao` / `api.sirabi.ao`) depende apenas de DNS/decisão de infraestrutura (ver secção 7.5).

## 1. Arquitetura

```
Cidadão
  │  HTTPS (browser)
  ▼
Portal Público (React + Vite + TypeScript + Tailwind)
  │  Cloudflare Pages — apenas ficheiros estáticos; sem segredos
  │  fetch → VITE_API_BASE_URL (ex.: https://api.sirabi.ao/api/public)
  ▼
Camada de Integração Pública / Gateway (Node + Express + TypeScript)
  │  Validação Zod, rate limit, CORS, token de formulário, honeypot,
  │  Turnstile opcional, auditoria JSON, mapeamento de erros
  │  HTTPS + X-Integration-Key (servidor-para-servidor)
  ▼
API Privada SIRABI (backend Express existente, porta 3010)
  │  /api/integration/public/*  (apenas com chave de integração)
  │  /api/pre-registrations/*   (JWT + RBAC citizen:read/citizen:update)
  ▼
SurrealDB (nunca acessível pelo portal nem pelo browser)
```

Princípios aplicados:

- O browser **nunca** fala diretamente com a API privada nem com o SurrealDB; só conhece o URL público do gateway.
- A chave de integração, segredos de tokens e credenciais ficam **exclusivamente no servidor**.
- O portal público não tem login, gestão, aprovação, alteração de dados oficiais, utilizadores, agentes ou permissões.
- O gateway não duplica gestão privada: apenas expõe leitura pública, submissão de pré-registo e acompanhamento limitado.
- Nenhum pré-registo cria automaticamente cidadão, processo, aprovação ou alteração de registo oficial.

### Componentes e portas locais

| Componente | Pasta | Porta local | Observações |
|---|---|---:|---|
| SurrealDB | `surdb/` (dados) | 8001 | base `sirabi`, root/root em desenvolvimento |
| API privada | `backend/` | 3010 | health `GET /health` |
| Frontend privado | `frontend/myapp/` | 3008 | login/JWT; inclui página «Pré-registos públicos» |
| Gateway público | `sirabi-api-integration/` | 3020 | health `GET /health` |
| Portal público | `sirabi-public-portal/` | 5180 | Vite dev; build estático em `dist/` |

## 2. Endpoints públicos (gateway)

Base local: `http://127.0.0.1:3020/api/public`

| Método | Caminho | Descrição |
|---|---|---|
| GET | `/config` | Configuração pública (site key Turnstile, TTL do token de formulário). Sem segredos. |
| GET | `/form-token` | Emite token de formulário assinado (HMAC-SHA256), uso único, TTL 30 min, mínimo 3 s. |
| GET | `/provinces` | 21 províncias ativas com municípios e comunas aninhados (apenas ids/nomes). |
| GET | `/centers` | Centros de atendimento ativos; filtro opcional `province_id`. |
| GET | `/news` | Notícias publicadas; `limit` opcional (1–20). |
| GET | `/statistics` | Estatísticas agregadas (sem dados pessoais). |
| POST | `/pre-registrations` | Submeter pré-registo. Exige `X-Idempotency-Key` e `form_token`; honeypot `website`; Turnstile se configurado. |
| POST | `/tracking/verify` | Verifica `reference` + `phone_contact`; devolve token temporário e vista pública limitada. |
| GET | `/tracking/:reference` | Requer `Authorization: Bearer <tracking_token>`; devolve apenas referência, estado, província, datas e cronologia. |

Respostas de erro usam JSON `{ "success": false, "error": "..." }`; validações devolvem também `fields: [{ field, message }]`. Erros internos/indisponibilidade devolvem 503 genérico com `Retry-After`, sem stack traces, detalhes de rede ou segredos.

### Endpoints privados usados pelo gateway

Base: `http://127.0.0.1:3010/api/integration/public` (exigem `X-Integration-Key`; sem chave ou chave errada → 401):

- `GET /geography`
- `GET /centers?province_id=…`
- `GET /news?limit=…`
- `GET /statistics`
- `POST /pre-registrations`
- `POST /tracking/verify`
- `GET /tracking/:reference` (Bearer token de acompanhamento)

O gateway **não** encaminha nenhum outro caminho: `/api/users`, `/api/auth/*`, `/api/citizens`, `/api/pre-registrations`, `/api/integration/*` e raiz devolvem 404 no gateway.

### Gestão privada dos pré-registos

- `GET /api/pre-registrations` — JWT + `citizen:read`; lista paginada com pesquisa por referência/nome/telefone e filtro por estado. Inclui dados pessoais apenas na plataforma privada.
- `PUT /api/pre-registrations/:id/status` — JWT + `citizen:update`; atualiza `status` e nota interna opcional. Cria evento em `public_pre_registration_events` e registo em `audit_logs`. Estados finais `concluido` e `rejeitado` não podem ser alterados.
- UI privada: menu **Registo → Pré-registos públicos** (`frontend/myapp/src/pages/PreRegistrations.tsx`). Avisa explicitamente que a atualização é só de acompanhamento e não cria cidadão nem processo.

Estados e etiquetas públicas: `recebido` → Recebido; `em_analise` → Em análise; `encaminhado` → Encaminhado para atendimento; `concluido` → Concluído; `rejeitado` → Rejeitado.

## 3. Modelo de dados (migração 005)

`migrations/005_public_portal.sql` cria:

- `public_pre_registrations` — dados do pré-registo, `reference_code` único (`SIR-` + 16 hex maiúsculos aleatórios), hashes de idempotência e telefone, estado, nota interna, consentimento, datas. **Não** tem relação com `citizens` nem `document_processes`.
- `public_pre_registration_events` — cronologia pública de estados (sem notas internas).
- `public_centers` — centros divulgados (seed: 1 centro de Luanda).
- `public_news` — notícias publicadas (seed: 2 notícias institucionais).

A migração é aplicada automaticamente no arranque do backend (ou `npm run migrate` na pasta `backend/`).

### Idempotência e referência

- A chave `X-Idempotency-Key` é validada no gateway e novamente na API privada (8–128 caracteres, `[A-Za-z0-9._:-]`).
- Guarda-se apenas `sha256` da chave; o payload é resumido em `request_hash`.
- Repetição com o mesmo payload devolve 200, `replayed: true`, a **mesma referência** e o mesmo `submitted_at`.
- Repetição da mesma chave com payload diferente devolve 409.
- A referência é aleatória (64 bits), não sequencial e não contém dados pessoais. A resposta pública de submissão contém apenas `reference`, `status`, `status_label`, `submitted_at` e `replayed`.

### Acompanhamento

1. `POST /tracking/verify` recebe referência + telefone. O telefone é normalizado para 9 dígitos e comparado por HMAC-SHA256 (`phone_hash`) com comparação em tempo constante. Referência inexistente e telefone errado devolvem a mesma mensagem genérica 401 (evita enumeração).
2. Em caso de sucesso é emitido um JWT temporário (emissor `sirabi-api`, `typ: public_tracking`, ligado à referência, TTL `PUBLIC_TRACKING_TTL_MINUTES`, por omissão 20 min) e devolvida a vista pública limitada.
3. `GET /tracking/:reference` exige o Bearer token; o token só é válido para a referência a que foi emitido. A vista pública nunca inclui nome, telefone, email, notas, `phone_hash`, `idempotency_key_hash` ou `request_hash`.
4. O token existe apenas em memória no browser (estado React); não é guardado em `localStorage` nem no URL. Ao expirar (401), o portal volta ao ecrã de verificação.

## 4. Proteções e auditoria

- **Validação**: Zod no gateway (schemas estritos; campos desconhecidos rejeitados) + validação e regras de negócio na API privada (idade ≥ 18, telefone angolano, hierarquia província→município→comuna, consentimento obrigatório).
- **Anti-bot**: token de formulário assinado (HMAC-SHA256, TTL, tempo mínimo, uso único em memória), campo honeypot `website` oculto, rate limit por IP e Cloudflare Turnstile opcional. O portal renova o token após cada tentativa de submissão.
- **Rate limits** (por IP, configuráveis): público 600/15 min; pré-registo 20/hora; verificação de acompanhamento 40/15 min; consulta de acompanhamento 40/15 min; token de formulário 60/15 min.
- **CORS**: apenas origens explícitas em `CORS_ORIGINS`; `*` é rejeitado no arranque. Origens não autorizadas recebem 403 em pedidos com `Origin`. Sem `Origin` (servidor) é permitido, mas as rotas continuam protegidas pelos restantes controlos.
- **Cabeçalhos**: `helmet`, `x-powered-by` desativado, `X-Request-Id` por pedido, `Cache-Control: no-store` em respostas com dados de pré-registo/acompanhamento.
- **Limites de corpo**: JSON do gateway limitado a 32 kB; pedidos inválidos → 400/413 sem stack trace.
- **Auditoria na API privada** (`audit_logs`): `CREATE`, `PUBLIC_IDEMPOTENT_REPLAY`, `PUBLIC_TRACKING_VERIFY`, `PUBLIC_TRACKING_VERIFY_FAILED`, `PUBLIC_TRACKING_VIEW`, `UPDATE` (estado) com utilizador `portal-publico` / papel `integration` nas operações do gateway, e o utilizador administrativo real nas atualizações privadas.
- **Auditoria no gateway** (JSON lines em stdout): `GATEWAY_STARTED`, `HTTP_REQUEST`, `PUBLIC_FORM_TOKEN_ISSUED`, `PUBLIC_PREREGISTRATION_CREATED`, `PUBLIC_PREREGISTRATION_REPLAYED`, `PUBLIC_PREREGISTRATION_REJECTED`, `PUBLIC_HONEYPOT_TRIGGERED`, `PUBLIC_TRACKING_VERIFIED`, `PUBLIC_TRACKING_VERIFY_FAILED`, `PUBLIC_TRACKING_VIEWED`, `PUBLIC_TRACKING_ACCESS_DENIED`, `PUBLIC_API_UNAVAILABLE`. IPs e referências são registados apenas como HMAC truncado; não são registados nomes, telefones, emails nem o valor da chave de integração.
- **Indisponibilidade**: falha/timeout/5xx da API privada é convertido em 503 genérico («Serviço temporariamente indisponível… Nenhum dado foi perdido.»). O gateway não escreve dados diretamente; uma falha não altera registos. O portal mostra mensagem de erro e permite repetir com a mesma chave de idempotência enquanto o payload não mudar.
- **Segredos em produção**: o backend privado recusa arrancar em produção com segredos em falta, demasiado curtos ou de desenvolvimento; o gateway recusa segredos < 32 caracteres e, em produção, valores de exemplo (`troque…`, `change-me`, `sirabi-local`, `dev-public`).

## 5. Variáveis de ambiente

### Backend privado (`backend/.env`)

| Variável | Descrição |
|---|---|
| `PUBLIC_INTEGRATION_KEY` | Chave servidor-para-servidor partilhada com o gateway (≥ 32 caracteres; obrigatória em produção). |
| `PUBLIC_TRACKING_SECRET` | Segredo HMAC do `phone_hash` e assinatura dos tokens de acompanhamento (≥ 32 caracteres; obrigatório em produção). |
| `PUBLIC_TRACKING_TTL_MINUTES` | Validade do token de acompanhamento (por omissão 20). |
| `CORS_ORIGIN` | Origens do frontend privado (gestão), não do portal público. |
| `NODE_ENV=production` | Ativa as validações de arranque de produção. |

### Gateway (`sirabi-api-integration/.env`)

| Variável | Obrigatória | Descrição |
|---|---|---|
| `NODE_ENV` | não | `development` (por omissão) ou `production`. |
| `PORT` | não | Porta HTTP (3020 por omissão). |
| `PRIVATE_API_URL` | não | URL interno da API privada (sem `/api`), ex.: `http://127.0.0.1:3010`. |
| `PRIVATE_API_TIMEOUT_MS` | não | Timeout para a API privada (8000 ms). |
| `PUBLIC_INTEGRATION_KEY` | sim | Igual ao valor do backend. Nunca vai para o browser. |
| `CORS_ORIGINS` | sim (prod) | Origens exatas separadas por vírgula, ex.: `https://www.sirabi.ao,https://sirabi.ao`. |
| `TRUST_PROXY` | prod atrás de proxy | `1` (número de proxies) ou valor aceite pelo Express; vazio em local. |
| `FORM_TOKEN_SECRET` | sim | Segredo HMAC do token de formulário (≥ 32 caracteres). |
| `FORM_TOKEN_TTL_SECONDS` | não | 1800 s por omissão. |
| `FORM_TOKEN_MIN_SUBMIT_SECONDS` | não | 3 s por omissão. |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | não | Ativam o Turnstile quando ambos definidos (recomendado em produção). |
| `TURNSTILE_VERIFY_URL` | não | URL de verificação (por omissão o endpoint oficial Cloudflare). |
| `PUBLIC_RATE_LIMIT_WINDOW_MS` / `PUBLIC_RATE_LIMIT_MAX` | não | 900000 / 600. |
| `PRE_REG_RATE_LIMIT_WINDOW_MS` / `PRE_REG_RATE_LIMIT_MAX` | não | 3600000 / 20. |
| `TRACKING_RATE_LIMIT_WINDOW_MS` / `TRACKING_RATE_LIMIT_MAX` | não | 900000 / 40. |
| `FORM_TOKEN_RATE_LIMIT_WINDOW_MS` / `FORM_TOKEN_RATE_LIMIT_MAX` | não | 900000 / 60. |

### Portal público (`sirabi-public-portal/.env.*`)

| Variável | Descrição |
|---|---|
| `VITE_API_BASE_URL` | URL público do gateway + `/api/public`. Local: `http://127.0.0.1:3020/api/public`. Produção (exemplo): `https://api.sirabi.ao/api/public`. |

> Todas as variáveis `VITE_*` são incorporadas no bundle e visíveis no browser. **Nunca** colocar segredos, chaves de integração, credenciais SurrealDB ou JWT secrets aqui.

## 6. Execução local

Pré-requisitos: Node.js 22+ (validado com v26), SurrealDB 4.0.1 em `127.0.0.1:8001` (base `sirabi`), dependências instaladas em `backend/`, `sirabi-api-integration/` e `sirabi-public-portal/`.

```powershell
# 1) Backend privado (porta 3010) — aplica migrações automaticamente
cd backend
npm start

# 2) Gateway público (porta 3020) — ler .env desta pasta
cd ..\sirabi-api-integration
npm run build
npm start

# 3) Portal público (porta 5180)
cd ..\sirabi-public-portal
npm run dev   # configurado para 127.0.0.1:5180

# 4) Frontend privado (porta 3008) — para gerir pré-registos
cd ..\frontend\myapp
npm run dev
```

Verificações rápidas:

```powershell
Invoke-RestMethod http://127.0.0.1:3010/health
Invoke-RestMethod http://127.0.0.1:3020/health
Invoke-RestMethod http://127.0.0.1:3020/api/public/provinces
```

O portal local está em `http://127.0.0.1:5180` (origens CORS locais: `http://localhost:5180` e `http://127.0.0.1:5180`). O frontend privado local está em `http://localhost:3008` e usa `VITE_API_URL=http://127.0.0.1:3010/api`.

## 7. Publicação em produção

### 7.1 Ordem recomendada

1. **Infraestrutura privada**: SurrealDB com armazenamento persistente e backups; API privada com HTTPS interno ou rede privada, `NODE_ENV=production`, segredos fortes e `CORS_ORIGIN` do domínio de gestão (ex.: `https://gestao.sirabi.ao`). Aplicar migração 005 antes de expor o gateway (o arranque do backend já a aplica).
2. **Gateway**: publicar num serviço Node 22+ com HTTPS (VPS/container atrás de reverse proxy, ou plataforma que suporte processo Node persistente). Expor apenas `https://api.sirabi.ao/api/public/*` e `/health`; limitar o acesso à API privada ao IP/rede do gateway. Definir `TRUST_PROXY` conforme o proxy.
3. **Portal**: criar projeto Cloudflare Pages e publicar `sirabi-public-portal/dist` com `VITE_API_BASE_URL` do gateway; associar `www.sirabi.ao` (e redirecionar o domínio apex se aplicável).
4. **Turnstile**: criar widget Cloudflare Turnstile para os domínios do portal, definir `TURNSTILE_SITE_KEY` e `TURNSTILE_SECRET_KEY` no gateway e reiniciar. O portal deteta automaticamente a site key via `/config` e renderiza o widget no formulário.
5. **Validação pós-publicação**: repetir o checklist da secção 8 contra os URLs públicos, incluindo CORS com o domínio final.

### 7.2 Cloudflare Pages (portal)

```powershell
cd sirabi-public-portal
npm ci
# .env.production deve conter:
# VITE_API_BASE_URL=https://api.sirabi.ao/api/public
npm run build

# primeira vez (cria o projeto):
npx wrangler pages project create sirabi-public-portal --production-branch main
npx wrangler pages deploy dist --project-name sirabi-public-portal
```

- Build command: `npm run build`; output: `dist`; Node 20+.
- `public/_redirects` contém `/* /index.html 200` para as rotas SPA (React Router).
- `public/robots.txt` desaconselha indexação de `/acompanhar`.
- A variável `VITE_API_BASE_URL` deve ser definida **no momento do build** (painel Pages ou `.env.production` versionado, que não contém segredos).
- Domínio personalizado: no projeto Pages → Custom domains → adicionar `www.sirabi.ao`; criar o registo DNS indicado. Adicionar também `https://www.sirabi.ao` (e `https://sirabi.ao`, se usado) a `CORS_ORIGINS` no gateway.

### 7.3 Gateway (Node + HTTPS)

Exemplo de operação com `systemd`/`pm2` atrás de Nginx/Caddy:

```powershell
cd sirabi-api-integration
npm ci
npm run build
# copiar .env.example para .env e preencher com segredos reais
npm start
```

- Gerar segredos aleatórios (exemplo): `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Usar valores diferentes para `PUBLIC_INTEGRATION_KEY`, `FORM_TOKEN_SECRET` e `PUBLIC_TRACKING_SECRET`; repetir o mesmo `PUBLIC_INTEGRATION_KEY` no backend.
- `CORS_ORIGINS` tem de listar exatamente as origens do browser (esquema + domínio, sem barra final). Incluir apenas os domínios realmente usados.
- Terminação TLS no reverse proxy (ex.: `https://api.sirabi.ao` → `127.0.0.1:3020`); definir `TRUST_PROXY=1` se houver exatamente um proxy à frente.
- **Estado em memória**: rate limits, tokens de formulário usados e nonces residem na memória do processo. Correr **uma instância** do gateway ou usar afinidade de sessão; para escalar horizontalmente é necessário mover esses estados para um armazenamento partilhado (ex.: Redis), o que não está implementado nesta entrega.
- Enviar stdout/stderr para o sistema de logs/observabilidade. Registos de auditoria do gateway são JSON lines e não contêm dados pessoais em texto simples.

### 7.4 DNS e domínios

| Nome | Destino |
|---|---|
| `www.sirabi.ao` | Projeto Cloudflare Pages do portal público |
| `sirabi.ao` (opcional) | Redirecionamento para `www.sirabi.ao` |
| `api.sirabi.ao` | Gateway público com HTTPS |
| `gestao.sirabi.ao` (privado) | Frontend privado + API privada conforme infraestrutura existente |

Os nomes são exemplos/configuração sugerida; a disponibilidade e o DNS reais devem ser confirmados antes do deploy. O portal não deve apontar para `127.0.0.1` em produção.

### 7.5 Publicação efetuada (1 de janeiro de 2027)

Como não existe ainda domínio próprio com DNS configurado nem servidor dedicado para o gateway, foi usada a infraestrutura Cloudflare já autenticada:

| Componente | Endereço publicado | Notas |
|---|---|---|
| Portal Público | `https://sirabi-public-portal.pages.dev` | Cloudflare Pages, projeto `sirabi-public-portal`, branch `main`, `public/_redirects` ativo (`/pre-registo`, `/acompanhar`, etc. devolvem 200). |
| Gateway público | `https://sirabi-public-gateway.guelchibro.workers.dev/api/public` | Worker `sirabi-public-gateway` com Durable Object que reencaminha por WebSocket para o agente local (`sirabi-gateway-relay/agent.mjs`) e deste para `http://127.0.0.1:3020`. |
| Plataforma privada | `https://sirabi.guelchibro.workers.dev` (frontend) | Worker `sirabi` restaurado com o build privado atual (inclui «Pré-registos públicos»). O acesso ao backend local a partir deste URL público é bloqueado pelo browser (Local Network Access); a gestão privada funciona em `http://localhost:3008` e o backend continua privado em `127.0.0.1:3010`. |
| Backend privado + SurrealDB | local (`127.0.0.1:3010` / `8001`) | Continuam na máquina de desenvolvimento; o relay só publica a camada de integração pública. |

Segredos de produção foram gerados aleatoriamente (64 hex cada) e colocados em `backend/.env`, `sirabi-api-integration/.env` (com `NODE_ENV=production`, `HOST=127.0.0.1`, `TRUST_PROXY=1`) e `sirabi-gateway-relay/.env` (token do túnel, também guardado como segredo do Worker). Os ficheiros `.env` não são versionados.

`start-sirabi.ps1` arranca automaticamente SurrealDB, backend, gateway (se `dist/app.js` existir) e agente do relay, de forma idempotente. O Worker e o agente mantêm a ligação WebSocket ativa; se o PC local ou o agente parar, o portal continua a carregar (estático) e a API pública responde 503 genérico até o agente regressar.

Passos para domínio próprio (quando decidido):

1. Adicionar `www.sirabi.ao` ao projeto Cloudflare Pages e criar o CNAME indicado.
2. Publicar o gateway num host Node persistente com HTTPS (`https://api.sirabi.ao/api/public`) **ou** apontar um domínio personalizado do Worker `sirabi-public-gateway` para `api.sirabi.ao`.
3. Atualizar `sirabi-public-portal/.env.production` (`VITE_API_BASE_URL`), `CORS_ORIGINS` em `sirabi-api-integration/.env`, `ALLOWED_ORIGINS` em `sirabi-gateway-relay/wrangler.jsonc` e reconstruir/republicar o portal e o Worker.
4. Ativar Turnstile com chaves de produção e repetir os testes da secção 8 contra os domínios finais.

## 8. Testes e critérios de aceitação

### 8.1 Testes executados localmente (resultado final)

| Teste | Resultado |
|---|---|
| Teste API do gateway + integração + isolamento + indisponibilidade + rate limit + segredos no bundle | **88/88 PASS** |
| E2E browser do portal público (desktop + mobile 390×844, formulário, referência, acompanhamento, validação, sem erros de consola) | **37/37 PASS** |
| E2E browser da plataforma privada (login, lista de pré-registos, atualização de estado, persistência, tracking atualizado, sem criação de cidadãos/processos) | **18/18 PASS** |
| Build do portal (`npm run build`) e do gateway (`npm run build`) | PASS |
| Arranque do gateway em `NODE_ENV=production` com segredos de exemplo | Rejeitado com erro explícito (comportamento esperado) |
| E2E browser contra produção (`https://sirabi-public-portal.pages.dev` + gateway via Worker) | **37/37 PASS** — inclui pré-registo real `SIR-3CE8385C7282E101`, acompanhamento, telefone errado, mobile e ausência de erros |
| E2E privado local com pré-registos criados em produção | **18/18 PASS** — estados `recebido → em_analise → encaminhado`, tracking público com 3 eventos (`SIR-69936446A0E52591`), auditoria e sem criação de cidadãos/processos |
| Verificação de segurança em produção (rotas privadas, CORS malicioso, bundle) | PASS — `/api/users`, `/api/pre-registrations`, `/api/integration/*`, `/api/citizens` → 404 no gateway; origem `https://evil.example` → 403; bundle do portal sem segredos e sem URL privada |

Cobertura do teste API (88 verificações): health; 21 províncias e aninhamento; centros e filtro; notícias e limite; estatísticas agregadas; `/config` sem segredos; CORS permitido vs. origem maliciosa (preflight e pedido real); token de formulário obrigatório/uso único; honeypot; validação de telefone; idade mínima; província inválida; campos extra rejeitados (Zod estrito); criação 201 com referência opaca `SIR-[A-F0-9]{16}`; resposta sem dados pessoais; replay idempotente 200 com mesma referência; conflito 409; confirmação na base de que só foi criado um pré-registo, nenhum cidadão e nenhum processo; verificação de acompanhamento com telefone errado/referência inexistente (401 genérico e mensagem idêntica); telefone formatado `+244 ...` aceite; token emitido e usado; ausência de token/invalidado/token para outra referência/adulterado → 401; formato inválido → 400; vista pública sem dados pessoais; rotas privadas e raiz → 404 no gateway; `/api/integration/public/*` sem/má chave → 401 e com chave → 200; endpoints privados sem JWT → 401; API privada indisponível → 503 genérico com `Retry-After` e sem fuga de detalhes, sem alteração de dados; eventos de auditoria do gateway presentes e sem telefone/nome/referência/chave em texto simples; bundle do portal sem segredos e sem URL da API privada; limite de pré-registo → 429.

Cobertura do E2E público (37 verificações): abertura sem autenticação da home, sobre, serviços, centros, notícias (lista/detalhe/voltar), contactos, privacidade, termos e 404; dados reais da API na home (21 províncias, notícias); formulário de pré-registo com cascata província→município→comuna; submissão com referência e estado Recebido; acompanhamento com telefone correto (referência, estado, cronologia, sem dados pessoais), atualização com token e nova consulta; telefone errado mostra erro de verificação sem revelar dados; validação local de menor de idade e consentimento; mobile 390×844 sem overflow horizontal, menu móvel abre/fecha, botão de submissão visível e táctil; sem erros de consola, de página ou pedidos falhados.

Cobertura do E2E privado (18 verificações): login admin; menu «Pré-registos públicos»; listagem do pré-registo submetido pelo portal; dados pessoais visíveis apenas no privado; atualização de estado com nota interna; confirmação de sucesso; estado persistido após recarregar; confirmação de que não foram criados cidadãos nem processos; acompanhamento público a refletir o novo estado e a cronologia; dados pessoais continuam ocultos no público; auditoria `UPDATE` registada; sem erros de consola/página.

> Os testes acima foram executados com SurrealDB local em memória (`127.0.0.1:8001`), API privada em 3010, gateway em 3020 e portal em 5180, em 1 de janeiro de 2027. Foram criados registos de teste em `public_pre_registrations` e `audit_logs` na base de desenvolvimento.

### 8.2 Checklist obrigatório pré-publicação (mapeamento)

- [x] Portal abre sem autenticação — todas as páginas públicas testadas em browser.
- [x] Formulário submete pré-registo — E2E browser e teste API.
- [x] Plataforma privada recebe o pré-registo — listagem e detalhe na UI privada.
- [x] Nenhuma aprovação automática — estado permanece `recebido`; contagens de cidadãos/processos inalteradas.
- [x] Referência devolvida — `SIR-` + 16 hex, aleatória, resposta sem dados pessoais.
- [x] Acompanhamento exige verificação — referência + telefone; token temporário obrigatório no GET; 401 sem token.
- [x] Nenhum acesso a dados de terceiros — vista pública limitada; telefone errado/referência inexistente sem dados; token vinculado à referência.
- [x] Endpoints administrativos inacessíveis publicamente — 404 no gateway; 401 na API privada sem JWT; integração direta sem chave → 401.
- [x] Auditoria registada — `audit_logs` na API privada e logs JSON do gateway.
- [x] Indisponibilidade da API não compromete dados — 503 genérico, dados intactos, gateway continua operacional após recuperação.
- [x] Formulários móveis funcionais — viewport 390×844 sem overflow, botões acessíveis, menu móvel.
- [x] Sem credenciais privadas no browser — bundle inspecionado sem chaves/segredos/URL privada; apenas `VITE_API_BASE_URL` público.

## 9. Limitações e trabalhos futuros

- **Publicação atual depende do PC local**: o portal público está publicado em Cloudflare Pages e o gateway em HTTPS via Worker + relay, mas o backend/SurrealDB e o próprio gateway Express continuam a correr na máquina de desenvolvimento (o SurrealDB de desenvolvimento está em memória). Para disponibilidade contínua, migrar backend e gateway para alojamento persistente com armazenamento/backups e domínio próprio (`www.sirabi.ao` / `api.sirabi.ao`), conforme secção 7.5.
- **Domínio personalizado pendente**: `sirabi.ao` ainda não tem DNS configurado; o portal usa `sirabi-public-portal.pages.dev` e a API pública `sirabi-public-gateway.guelchibro.workers.dev`. O `.env.production` mantém comentada a alternativa `https://api.sirabi.ao/api/public`.
- **Estado em memória no gateway**: rate limiting, tokens de formulário e nonces não são partilhados entre instâncias. Para várias réplicas é necessário armazenamento partilhado (ex.: Redis) e ajuste do rate limiter.
- **Turnstile opcional em desenvolvimento**: sem chaves, ficam ativos token de formulário, honeypot e rate limits; em produção recomenda-se ativar Turnstile.
- **Conteúdo institucional mínimo**: apenas 1 centro e 2 notícias semeados por migração; não existe ainda UI privada para gerir centros/notícias (podem ser adicionados por migração/seed ou evolução futura).
- **Geografia**: 21 províncias semeadas, mas apenas 1 município (`luanda`) e 1 comuna (`ingombota`) disponíveis para seleção; o conjunto completo de municípios/comunas ainda não foi carregado.
- **Logs do gateway**: gravados em stdout; em produção devem ser recolhidos por um agregador de logs com retenção adequada. A auditoria persistente das operações está em `audit_logs` na base privada.
- **Notificações**: não há envio de SMS/email de confirmação; a referência é apresentada imediatamente no ecrã e o cidadão deve guardá-la.
- **Testes**: os testes E2E/API desta entrega foram executados com scripts externos ao repositório; não foram adicionados testes Jest dedicados às novas rotas. O script de teste API pode ser repetido contra os serviços locais; os testes E2E de browser requerem Playwright.
- **SurrealDB local**: a instância de desenvolvimento está em memória; para produção é obrigatório armazenamento persistente e backups testados.

## 10. Ficheiros relevantes

- `migrations/005_public_portal.sql` — tabelas e seed do portal público.
- `backend/src/utils/publicPortal.js` — estados, normalização de telefone, HMAC, referência, serializers.
- `backend/src/middleware/integration.js` — autenticação `X-Integration-Key`.
- `backend/src/routes/publicIntegration.js` — endpoints públicos servidor-para-servidor.
- `backend/src/routes/preRegistrations.js` — gestão privada de pré-registos.
- `backend/src/config.js`, `backend/src/server.js`, `backend/.env.example` — configuração, montagem e validações de produção.
- `frontend/myapp/src/pages/PreRegistrations.tsx`, `frontend/myapp/src/App.tsx`, `frontend/myapp/src/types.ts` — UI privada de pré-registos.
- `sirabi-api-integration/src/config.ts` — configuração e validações do gateway.
- `sirabi-api-integration/src/app.ts` — app Express, CORS, helmet, auditoria, tratamento de erros.
- `sirabi-api-integration/src/routes/public.ts` — rotas públicas do gateway.
- `sirabi-api-integration/src/security.ts` — token de formulário e Turnstile.
- `sirabi-api-integration/src/validation.ts`, `src/rateLimits.ts`, `src/upstream.ts`, `src/audit.ts` — validação, limites, cliente da API privada e auditoria.
- `sirabi-public-portal/src/` — portal React; páginas `PreRegistrationPage.tsx` e `TrackingPage.tsx` concentram os fluxos críticos.
- `sirabi-public-portal/public/_redirects`, `public/robots.txt` — configuração de SPA e indexação.
- `sirabi-gateway-relay/worker.js`, `wrangler.jsonc`, `agent.mjs`, `.env.example` — Worker Cloudflare + Durable Object e agente local que publicam o gateway Express via HTTPS sem IP público dedicado.
- `start-sirabi.ps1` — arranque automático local de SurrealDB, backend, gateway e agente do relay.
