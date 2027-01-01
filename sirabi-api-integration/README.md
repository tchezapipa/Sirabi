# SIRABI — Camada de Integração Pública (Gateway)

Gateway Express + TypeScript entre o Portal Público e a API privada SIRABI. O browser nunca acede à API privada nem ao SurrealDB; o gateway autentica-se servidor-para-servidor com `X-Integration-Key`.

Documentação completa: [`../docs/PORTAL_PUBLICO.md`](../docs/PORTAL_PUBLICO.md).

## Arranque local

```powershell
Copy-Item .env.example .env   # ajustar segredos e origens
npm install
npm run build
npm start                     # http://127.0.0.1:3020
```

Health check: `GET http://127.0.0.1:3020/health`.

## Endpoints públicos

Base: `/api/public`

- `GET /config`
- `GET /form-token`
- `GET /provinces`, `/centers`, `/news`, `/statistics`
- `POST /pre-registrations` (exige `X-Idempotency-Key`, `form_token`; honeypot `website`; Turnstile se configurado)
- `POST /tracking/verify`
- `GET /tracking/:reference` (exige `Authorization: Bearer <tracking_token>`)

Qualquer outra rota devolve 404; rotas privadas da plataforma não são expostas.

## Segurança

- Validação Zod estrita, rate limiting por IP, CORS por lista explícita (sem `*`), `helmet`, limite de corpo 32 kB.
- Token de formulário assinado (HMAC-SHA256), uso único, TTL e tempo mínimo de submissão; honeypot; Turnstile opcional.
- Auditoria JSON lines em stdout sem dados pessoais em texto simples (IP e referência apenas em hash).
- Erros da API privada/timeout → 503 genérico com `Retry-After`, sem stack traces nem segredos.
- Em `NODE_ENV=production`, segredos de exemplo/desenvolvimento são rejeitados no arranque.

## Limitações operacionais

- Rate limits, tokens de formulário usados e nonces residem em memória: correr uma instância ou usar armazenamento partilhado (não implementado).
- A API privada tem de estar acessível ao gateway (`PRIVATE_API_URL`), de preferência em rede privada.
- Atrás de reverse proxy, configurar `TRUST_PROXY` corretamente para que o rate limit e a auditoria usem o IP real do cliente.
