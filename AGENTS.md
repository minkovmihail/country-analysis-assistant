# AGENTS.md

> **What this is**: An instruction file for AI agents working on this repository.
>
> **Scope**: High-signal guidance to help agents avoid mistakes, understand architecture, and deliver working changes quickly.

## Project Overview

**Country Analysis Assistant** — An AI-powered application that transforms business briefings into structured analytical priorities and AI-generated recommendations. Uses streaming LLM integration with provider abstraction.

**Key Workflow**:
1. **Briefing** — User provides country/regional business briefing
2. **Analysis & Priorities** — Backend analyzes and proposes priorities (review/edit/approve)
3. **Recommendations** — Backend generates recommendation report (streamed)

**Architecture**: Monorepo with frontend (Angular) and backend (Fastify). Separate concerns, provider-independent backend.

## Technology Stack

| Area | Technology |
|------|-----------|
| Frontend | Angular 22.2.3, TypeScript 6.0.2, Signals |
| Backend | Fastify, TypeScript, Zod |
| LLM | Ollama (`glm-4.7-flash:latest`), optional Azure OpenAI |
| Streaming | SSE (server-sent events) on backend, Fetch API + ReadableStream on frontend |
| Testing | Vitest (unit tests) |
| Styling | SCSS, global styles in `src/styles.scss` |

## Package Manager

**npm@11.20.0** — Always use `npm install`, never `yarn` or `pnpm`.

## Project Structure

```
country-analysis-assistant/
├── apps/
│   ├── frontend/          # Angular SPA (runs at localhost:4200)
│   │   └── src/app/
│   │       ├── app.html
│   │       ├── app.scss
│   │       ├── app.ts
│   │       ├── app.routes.ts
│   │       ├── app.config.ts
│   │       ├── index.html
│   │       ├── main.ts
│   │       └── styles.scss
│   │
│   └── backend/           # Fastify API (runs at localhost:3000)
│       └── src/
│           ├── app.ts
│           ├── server.ts
│           ├── config/
│           │   └── env.ts
│           ├── modules/
│           │   ├── analysis/    # POST /api/analysis (mock + real LLM)
│           │   └── generation/  # POST /api/generation (real LLM)
│           ├── providers/
│           │   ├── llm.provider.ts  # Provider interface
│           │   ├── ollama.provider.ts
│           │   └── azure-openai.provider.ts
│           └── shared/
│               ├── sse/
│               │   └── sse-writer.ts
│               └── types/api.ts
│
├── package.json           # Root workspace scripts
├── apps/backend/package.json
└── apps/frontend/package.json
```

## Development Commands

From **root**:

```bash
npm install                          # Install all dependencies

# Backend
npm run dev:backend                  # Start Fastify server (localhost:3000)
npm run build:backend
npm run start:backend
npm run typecheck:backend
npm run test:backend

# Frontend
npm run dev:frontend                 # Start Angular dev server (localhost:4200, proxies to backend)
npm run build:frontend
npm run test:frontend
```

**Backend entry point**: `apps/backend/src/server.ts`
**Frontend entry point**: `apps/frontend/src/main.ts`

## Key Architecture Notes

### Frontend (Angular 22.2.3)

- **SPA** with client-side routing
- Uses **Signals** for state (not external state library)
- Single main feature: `src/app/features/analysis/`
  - `analysis-page.ts/html` — Main page with all workflows
  - `briefing-editor.ts/html` — Briefing input
  - `priorities-review.ts/html` — Priority list (edit/approve)
  - `analysis.facade.ts` — Central state management
- Uses **native Fetch** for SSE (not Angular HttpClient)
- **Markdown pipe** with DOMPurify sanitization for LLM output
- Global styles: `apps/frontend/src/styles.scss`

### Backend (Fastify)

- **Two endpoints**:
  - `POST /api/analysis` — Mock analysis (deterministic), real LLM alternative exists
  - `POST /api/generation` — Real LLM (Ollama or Azure)
- **Provider abstraction** (`LLMProvider` interface) — Allows switching between Ollama and Azure
- Uses **SSE** for streaming responses
- **Zod validation** at API boundary
- Environment config in `apps/backend/src/config/env.ts`

### Streaming Architecture

- Backend: Fastify response stream → SSE
- Frontend: `SseClientService` (native Fetch) → streams from API
- **Cancellation**: Frontend abort controller → backend cancellation handling
- **Mock data**: Analysis endpoint uses deterministic mock to avoid model calls during dev

### Environment Variables

Backend uses `.env` file (see `env.ts` schema):

```env
HOST=127.0.0.1
PORT=3000
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=glm-4.7-flash:latest
LLM_PROVIDER=ollama
AZURE_OPENAI_ENDPOINT=
AZURE_OPENAI_API_KEY=
AZURE_OPENAI_API_VERSION=2024-10-21
AZURE_OPENAI_DEPLOYMENT=
```

**No database, no auth** — this is a focused demo/prototype. No user accounts or persistent storage.

## Important Patterns & Conventions

### Angular (Frontend)

- Use **Signals** for component state and reactive UI
- Use `npm run dev:frontend` → proxies `/api` to backend
- Test files: `*.spec.ts` in same directory as source
- Component structure: `filename.ts/html/scss`

### TypeScript (Backend)

- **ES2022 + NodeNext** module system (`"type": "module"`)
- Strict TypeScript config in `apps/backend/tsconfig.json`
- Use `tsx watch` for dev (`npm run dev:backend`)

### Testing

- **Backend**: Fastify's injection API (no separate server needed)
- **Frontend**: Vitest with `vitest/globals` types
- Mock LLM providers in tests for determinism (no external model calls)

## What's Inside Scope vs Outside

**In scope**:
- Building the core streaming workflow
- Mock vs real LLM implementations
- Provider abstraction (Ollama, Azure)
- Analysis & generation endpoints
- Frontend streaming client with cancellation

**Outside scope**:
- Persistent storage / databases
- User authentication / accounts
- Multi-user collaboration
- Azure OpenAI live integration testing
- Additional LLM providers beyond Ollama/Azure
- E2E browser tests (no Cypress/Playwright)
- Richer error/retry handling

## AI Agent Guidelines

1. **Review the README** (`README.md`) for full architectural decisions and tradeoffs
2. **Use `npm install`** when adding new dependencies
3. **Follow existing patterns**:
   - Angular: Signals, single feature, native Fetch for SSE
   - Backend: Fastify + Zod + provider abstraction
4. **Test changes** before committing (backend: `npm run test:backend`, frontend: `npm run test:frontend`)
5. **Mock external services** (LLM, APIs) in tests for determinism
6. **Streaming changes** must handle cancellation on both ends (frontend abort, backend stream cancellation)
7. **No secrets** — environment variables go in `.env`, never committed

## Quick Start for AI

```bash
# From root
npm install

# Backend (port 3000)
npm run dev:backend

# Frontend (port 4200, proxies to backend)
npm run dev:frontend

# Tests
npm run test:backend
npm run test:frontend
```

**Backend entry**: `apps/backend/src/server.ts`
**Frontend entry**: `apps/frontend/src/main.ts`
**API routes**: `apps/backend/src/modules/{analysis,generation}/routes.ts`