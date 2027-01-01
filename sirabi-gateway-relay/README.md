# SIRABI — Relay HTTPS do Gateway Público

Publica o gateway Express local (`127.0.0.1:3020`) através de HTTPS usando um **Cloudflare Worker + Durable Object** (`sirabi-public-gateway`) e um **agente local** (`agent.mjs`) que mantém um WebSocket persistente com o Worker.

```
Browser → https://sirabi-public-gateway.guelchibro.workers.dev/api/public/*
             ↓ WebSocket persistente (Durable Object Relay)
         agent.mjs (PC local)
             ↓ HTTP local
         Gateway Express 127.0.0.1:3020 → API privada 127.0.0.1:3010
```

O Worker é apenas um túnel de transporte; **toda** a lógica de segurança (CORS, validação Zod, rate limit, token de formulário, honeypot, Turnstile, auditoria, mapeamento de erros e segredos) continua no gateway Express. O gateway escuta apenas em `127.0.0.1`.

## Estado publicado (1 de janeiro de 2027)

- Worker: `https://sirabi-public-gateway.guelchibro.workers.dev`
- Health do relay: `GET /relay-status` → `{ "agent_connected": true }`
- API pública usada pelo portal: `https://sirabi-public-gateway.guelchibro.workers.dev/api/public`
- Portal: `https://sirabi-public-portal.pages.dev`

## Ficheiros

- `worker.js` — Worker + Durable Object `Relay`: aceita apenas `GET /relay-status`, `GET /tunnel` (WebSocket autenticado) e pedidos públicos reencaminhados para o agente; aplica CORS de borda por `ALLOWED_ORIGINS`, limite de corpo 64 kB e timeout de 15 s.
- `wrangler.jsonc` — configuração do Worker e da migração do Durable Object.
- `agent.mjs` — agente local: liga a `RELAY_WS_URL` com `Authorization: Bearer <RELAY_TOKEN>`, reencaminha pedidos para `LOCAL_GATEWAY_URL` e regista auditoria mínima sem dados pessoais.
- `.env.example` — modelo de configuração do agente (copiar para `.env`, nunca versionar).
- `package.json` — dependência `ws` e script `npm run agent`.

## Configuração e arranque

1. Gerar token: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
2. Definir o segredo no Worker: `npx wrangler secret put TUNNEL_TOKEN` (colar o token).
3. Copiar `.env.example` para `.env` e preencher `RELAY_TOKEN` com o mesmo valor; opcionalmente ajustar `LOCAL_GATEWAY_URL`.
4. Iniciar o gateway Express (`cd ../sirabi-api-integration && npm run build && npm start`).
5. Iniciar o agente (`npm install && npm run agent`) — o script `start-sirabi.ps1` na raiz já arranca o gateway e o agente automaticamente, se ausentes.
6. Validar: `GET https://sirabi-public-gateway.guelchibro.workers.dev/relay-status` deve devolver `agent_connected: true`.

## Publicação/redeploy do Worker

```powershell
npx wrangler deploy
```

`ALLOWED_ORIGINS` está em `wrangler.jsonc` (lista separada por vírgulas, sem `*`); incluir o domínio final do portal (`https://www.sirabi.ao` quando existir).

## Segurança e limitações

- O endpoint `/tunnel` exige `Authorization: Bearer <TUNNEL_TOKEN>`; sem token válido devolve 401. O token não é exposto ao browser nem ao portal.
- O agente remove cabeçalhos de proxy do cliente e injeta `X-Forwarded-For` com o IP de borda da Cloudflare (`cf-connecting-ip`) e `X-Forwarded-Proto: https`. O gateway usa `TRUST_PROXY=1`.
- O túnel depende de o PC local estar ligado, com o backend, o gateway e o agente em execução. Se o agente/gateway estiver indisponível, o Worker devolve **503 genérico** com `Retry-After` e a mensagem de indisponibilidade, sem revelar detalhes internos.
- **Estado em memória**: como o relay termina sempre no mesmo processo Express local, mantêm-se as garantias de uso único de tokens de formulário e rate limits; não há várias instâncias. Para escalar, migrar o gateway para alojamento Node persistente com HTTPS e armazenamento partilhado.
- O Worker não tem lógica de negócio nem acesso ao SurrealDB; não expõe rotas privadas (o gateway responde 404 a tudo fora de `/api/public/*` e `/health`).
