# rag-front-starter

Next.js starter UI for a deployed [hennrag](https://github.com/SachaHenneveux/rag) API:
chat with cited sources, document upload/indexing, runtime settings.

Per-client work is clone + rebrand, not rebuild.

## Run it

```bash
npm install
npm run dev
```

By default the app proxies API calls to `http://localhost:8000` through a
Next.js rewrite (no CORS setup needed). Point it elsewhere with either:

```bash
RAG_API_URL=https://rag.client.com npm run dev          # server-side proxy (recommended)
NEXT_PUBLIC_RAG_API_URL=https://rag.client.com npm run build   # direct calls from the browser
```

`NEXT_PUBLIC_RAG_API_URL` bypasses the proxy: the API must then allow CORS
from the app's origin.

## Rebrand for a client

Everything brand-related lives in one file plus the static assets:

1. **`src/lib/theme.ts`** — app name, description, welcome message, locale,
   brand colors (accent + soft accent).
2. **`public/`** — replace `logo.svg` (and favicon) with the client's assets.

Nothing else needs to change. The dark palette (backgrounds, text, borders)
is defined in `src/app/globals.css` if a deeper restyle is needed.

## Architecture

```
src/
├── lib/
│   ├── rag-client.ts      # typed API client — ALL API calls go through it
│   ├── types.ts           # mirrors the API's pydantic schemas (see header)
│   └── theme.ts           # per-client branding
├── components/
│   ├── chat/              # ChatMessages, MessageBubble, SourcesPanel, SourceCard, UsageBadge
│   ├── documents/         # UploadZone, SourceList
│   ├── settings/          # SettingsPanel, form fields
│   └── sidebar.tsx
└── app/                   # thin pages assembling the components
```

- `RagClient` covers the whole REST API: `health`, `ask`, `chat`, `search`,
  `indexPath`, `uploadDocument`, `deleteDocument`, `stats`, `getConfig`,
  `patchConfig`. Errors are raised as `ApiError` with the HTTP status and
  the server-provided message.
- Components contain no business logic and never call `fetch` directly.

## Customize per client

- **System prompt / retrieval settings**: server-side via `RAG_*` env vars,
  or live from the Settings page (in-memory until the server restarts).
- **Pages**: remove the Documents or Settings page for read-only deployments
  by deleting the route directory and its sidebar link in
  `src/components/sidebar.tsx`.
- **Welcome screen**: `welcomeTitle` / `welcomeSubtitle` in `theme.ts`.

## Checks

```bash
npm run build   # strict TypeScript, fails on any type error
```
