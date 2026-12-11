# AGENTS.md

Compact guidance for AI agents working in this repo. `README.md` holds the full architecture narrative; this file covers what an agent would otherwise get wrong.

## Repository shape

- npm workspaces monorepo (`workspaces: ["apps/*"]`), two independent apps:
  - `apps/frontend/` — Angular SPA, project name `frontend`, entry `src/main.ts`, dev server on `:4200`.
  - `apps/backend/` — Fastify API, ESM (`"type": "module"`), entry `src/server.ts`, listens on `127.0.0.1:3000`.
- Backend imports **must use the `.js` extension** (`import './app.js'`) — `moduleResolution: NodeNext` requires it.
- Frontend dev server proxies `/api` → `http://127.0.0.1:3000` via `apps/frontend/proxy.conf.json` (dev-server config only).
- **npm@11.20.0 only** — never `yarn`/`pnpm`.

## Commands (run from root)

```bash
npm install                # installs both workspaces
npm run dev:backend        # tsx watch src/server.ts (port 3000)
npm run dev:frontend       # ng serve (port 4200, proxies to backend)
npm run test:backend       # vitest run
npm run test:frontend      # ng test (Vitest via @angular/build unit-test builder)
npm run typecheck:backend  # tsc --noEmit (backend only; there is no frontend typecheck script — use ng build for full checking)
npm run build:backend / build:frontend
```

Focused test runs:
- Backend: `npx vitest run src/modules/analysis/analysis.routes.test.ts` (run from `apps/backend/`).
- Frontend: `ng test --include='**/analysis-page.spec.ts'` (run from `apps/frontend/`); `--watch` is on by default in a TTY — scripts are non-TTY, so add `--no-watch` when needed.

There is **no lint script and no ESLint config**. Frontend Prettier config exists (`apps/frontend/.prettierrc`: printWidth 100, single quotes) but there is no format script; backend has no formatter config.

## API endpoints (actual paths)

- `POST /api/analyze` — currently wired to **`runMockAnalysis`** (deterministic, no model call). The real LLM implementation (`runAnalysis`) exists in the same file but is **commented out in the route** — it is not dead code; flipping the route back to it activates it.
- `POST /api/generate` — real LLM via the configured provider.

Both are SSE (`text/event-stream`) using the shared `createSseWriter` (`apps/backend/src/shared/sse/sse-writer.ts`), which enforces: `runId` + monotonic `seq` on every event envelope, terminal events (`run.completed` / `run.failed`) never followed by more events, and aborting the writer when the client disconnects. The frontend `SseClientService` validates the same invariants; treat any change to event shapes as a change to both ends.

**Cancellation must stay bidirectional**: frontend `AbortController` → fetch signal → backend SSE writer abort → `AbortSignal` passed into `LlmProvider.streamChat`. Every loop in services/providers must check the signal and stop sending when `send()` returns false.

## Backend quirks

- Provider selection happens once in `src/server.ts` (`LLM_PROVIDER=ollama|azure-openai`, default `ollama`). `buildApp({ llmProvider })` takes the provider as an argument — tests build their own app with a mock provider, so **tests need no running Ollama**; never call a real provider from a test.
- `LlmProvider.streamChat` is an async generator whose **return value** (`AsyncGenerator`'s second type param) carries `LlmGenerationStats` — the final `run.completed` event and frontend stats display depend on it.
- Config is Zod-parsed in `src/config/env.ts` and fails fast at startup; `.env` is loaded via `dotenv/config` import there. Secrets go in a local `.env` only — the root `.gitignore` ignores `/.env` (root only; keep it that way).
- Backend `tsconfig.json` is strict plus `noUnusedLocals`/`noUnusedParameters`; `npm run typecheck:backend` must pass.

## Frontend quirks

- Angular Signals for all state; **no** state-management library. The single feature lives in `src/app/features/analysis/`; `AnalysisFacade` owns workflow state, components are thin. Single route (`''` → `AnalysisPage`, wildcard redirects to it).
- SSE uses **native Fetch + ReadableStream**, deliberately not HttpClient. Don't "fix" this.
- Tests are Vitest with `vitest/globals` types (from `tsconfig.spec.json`) — no imports of `describe`/`it`/`expect` needed. Spec files sit next to source and use `*.spec.ts`.
- LLM-generated markdown must always pass through the markdown pipe + DOMPurify before rendering (untrusted input).
- `@Injectable({ providedIn: 'root' })` is the DI pattern used here. Angular 22.3 exposes a `Service` decorator, but this repo does not use it — do not introduce it.
- Angular CLI scaffolding must be run from `apps/frontend/` (not root), where `angular.json` lives.

## Scope guardrails (deliberate, not missing features)

Out of scope per README: databases/persistence, auth, multi-user, E2E browser tests, extra LLM providers, richer retry handling, live Azure OpenAI integration testing. Don't add these or new dependencies without asking.

## Verification checklist before finishing

1. `npm run typecheck:backend && npm run test:backend`
2. `npm run test:frontend` (and `npm run build:frontend` if app code changed)
3. If you touched SSE/cancellation: test both ends, and remember the frontend treats a stream closing without a terminal event as an interrupted run, not success.
