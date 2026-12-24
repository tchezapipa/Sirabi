# SIRABI — Frontend

SPA do SIRABI (Sistema de Registo e Acompanhamento de Adultos sem Bilhete de Identidade — Angola), construída com **React 19 + TypeScript + Vite 8**, sem router (navegação por estado) e com CSS próprio.

## Desenvolvimento

```powershell
npm install
npm run dev
```

- Servidor de desenvolvimento: `http://localhost:3008` (`strictPort`).
- A API é consumida em `http://localhost:3001/api` por omissão; pode ser alterada com a variável `VITE_API_URL` no momento do build (ex.: `$env:VITE_API_URL="https://api.exemplo.ao/api"; npm run build`).
- Em desenvolvimento **não** há service worker (PWA apenas no build de produção).

## Produção

```powershell
npm run build
npm run preview -- --port 3008 --strictPort --host 127.0.0.1
```

- `npm run build` executa `tsc -b` e `vite build`, gerando `dist/`.
- O service worker (`public/sw.js`) é registado apenas em produção (`import.meta.env.PROD`): guarda em cache o shell da aplicação (nunca `/api`) e usa `/index.html` como fallback de navegação offline.
- Offline = apenas shell estático; autenticação, consultas e gravações exigem a API disponível.

## Estrutura

- `src/App.tsx` — login, shell, sidebar filtrada por permissões, indicador offline, logout.
- `src/auth.tsx` — contexto de autenticação (`login`, `logout`, `can`).
- `src/api.ts` — cliente `fetch` tipado, `ApiError`, `downloadReport` (CSV/XLS por blob autenticado).
- `src/pages/` — `Dashboard`, `Citizens`, `Search`, `Processes`, `Geography`, `Users`, `Audit`, `Reports`.
- `src/components/` — `ui.tsx`, `GeoPicker`, `ProcessPanel`, `CitizenFormModal`, `CitizenDetailModal`.
- `public/` — `manifest.webmanifest`, `sw.js`, `favicon.svg`, `icons.svg`.

Documentação completa do sistema em [`../../README.md`](../../README.md) e [`../../docs/ARQUITETURA_TECNICA.md`](../../docs/ARQUITETURA_TECNICA.md).

## Lint

```powershell
npm run lint
```

Existem avisos do Oxlint (`set-state-in-effect`, `purity`, `immutability`), sem erros; o build de produção passa.
