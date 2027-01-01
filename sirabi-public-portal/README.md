# SIRABI — Portal Público

Portal institucional público do SIRABI em React + Vite + TypeScript + Tailwind CSS. Consome apenas a camada de integração pública (gateway) através de `VITE_API_BASE_URL`; não contém segredos nem fala diretamente com a API privada ou o SurrealDB.

Documentação completa: [`../docs/PORTAL_PUBLICO.md`](../docs/PORTAL_PUBLICO.md).

## Páginas

- `/` — início com estatísticas públicas e últimas notícias
- `/sobre`, `/servicos`, `/centros`, `/noticias`, `/contactos`, `/privacidade`, `/termos`
- `/pre-registo` — formulário de pré-registo (validação local, cascata geográfica, consentimento, token de formulário, honeypot, Turnstile quando configurado, chave de idempotência)
- `/acompanhar` — verificação em dois passos (referência + telefone) e consulta do estado com cronologia

## Desenvolvimento local

Requer o gateway em `http://127.0.0.1:3020` (ver `../sirabi-api-integration`).

```powershell
npm install
npm run dev        # http://127.0.0.1:5180
```

`.env.development` aponta para `http://127.0.0.1:3020/api/public`.

## Estado publicado (1 de janeiro de 2027)

- Portal: **https://sirabi-public-portal.pages.dev** (projeto Cloudflare Pages `sirabi-public-portal`, branch `main`).
- API pública em produção: `https://sirabi-public-gateway.guelchibro.workers.dev/api/public` (Worker + relay HTTPS para o gateway Express local; ver `../sirabi-gateway-relay/`).
- `.env.production` aponta para esse URL; a alternativa de domínio próprio (`https://api.sirabi.ao/api/public`) fica comentada até existir DNS configurado.

## Build e publicação (Cloudflare Pages)

```powershell
npm run build      # gera dist/
# projeto já criado; nos próximos deploys:
npx wrangler pages deploy dist --project-name sirabi-public-portal --branch main
# primeira vez (já executado):
# npx wrangler pages project create sirabi-public-portal --production-branch main
```

- Configurar `VITE_API_BASE_URL` **no momento do build** (`.env.production`: atualmente `https://sirabi-public-gateway.guelchibro.workers.dev/api/public`). Quando existir domínio próprio, substituir por `https://api.sirabi.ao/api/public`.
- `public/_redirects` garante o fallback SPA (`/* /index.html 200`).
- `public/robots.txt` desaconselha indexação de `/acompanhar`.
- Adicionar o domínio final (ex.: `https://www.sirabi.ao`) a `CORS_ORIGINS` no gateway e a `ALLOWED_ORIGINS` no Worker do relay.
- Nunca colocar segredos em variáveis `VITE_*`: todas ficam visíveis no bundle do browser.

## Testes

O portal foi validado com Playwright (desktop 1366×900 e mobile 390×844): todas as páginas públicas sem autenticação, submissão de pré-registo, referência, acompanhamento, telefone errado, validação de menor/consentimento, menu móvel e ausência de erros de consola/pedidos falhados — **37/37 PASS** localmente e **37/37 PASS** contra `https://sirabi-public-portal.pages.dev` com o gateway publicado. Detalhes em `../docs/PORTAL_PUBLICO.md`.
