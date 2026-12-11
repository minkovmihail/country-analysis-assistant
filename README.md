# Country Analysis Assistant

An AI-powered country and regional analysis assistant that turns a business briefing into a structured set of analytical priorities and AI-generated recommendations.

The application demonstrates a streaming LLM integration, a clear separation between frontend and backend responsibilities, and a provider-independent backend architecture.

## 1. Project overview

The application follows a three-stage workflow:

1. **Briefing:** The user provides a country or regional business briefing.
2. **Analysis and priorities:** The backend analyzes the briefing and proposes analytical priorities. The user can review, edit, and remove priorities before approving them.
3. **Recommendations:** The backend generates a recommendation report based on the briefing and approved priorities. Results stream progressively into the interface.

The application is designed as a small, focused project rather than a full enterprise platform.

## 2. Technology stack

| Area                    | Technology                          |
| ----------------------- | ----------------------------------- |
| Frontend                | Angular 22, TypeScript 6, Signals   |
| Backend                 | Fastify, TypeScript, Zod            |
| API validation          | Zod                                 |
| LLM integration         | Ollama                              |
| Local model             | `glm-4.7-flash:latest`              |
| Optional LLM adapter    | Azure OpenAI                        |
| LLM SDK                 | Official OpenAI Node.js SDK         |
| Streaming               | Server-Sent Events (SSE)            |
| Frontend streaming      | Native Fetch API and ReadableStream |
| Markdown rendering      | Marked                              |
| HTML sanitization       | DOMPurify                           |
| Testing                 | Vitest                              |
| Development environment | Node.js, npm                        |

## 3. Architecture

The project uses an npm workspaces monorepo with two independently structured applications.

```text
country-analysis-assistant/
├── apps/
│   ├── frontend/
│   │   └── src/
│   │       └── app/
│   │           ├── core/
│   │           │   ├── models/
│   │           │   ├── pipes/
│   │           │   └── services/
│   │           └── features/
│   │               └── analysis/
│   │                   ├── analysis.facade.ts
│   │                   ├── analysis.models.ts
│   │                   ├── analysis-page/
│   │                   ├── briefing-editor/
│   │                   └── priorities-review/
│   │
│   └── backend/
│       └── src/
│           ├── app.ts
│           ├── server.ts
│           ├── config/
│           ├── modules/
│           │   ├── analysis/
│           │   └── generation/
│           ├── providers/
│           └── shared/
│               ├── sse/
│               └── types/
│
├── package.json
└── README.md
```

### Frontend

The frontend is organized around a single analysis feature.

- **AnalysisPage:** Main workflow page and composition point for the UI.
- **AnalysisFacade:** Coordinates the workflow and owns the application state.
- **SseClientService:** Handles HTTP requests and incremental SSE parsing.
- **Briefing editor:** Captures the initial user input.
- **Priorities review:** Allows users to edit, remove, and approve proposed priorities.
- **Markdown pipe:** Converts generated Markdown into HTML and sanitizes the result before rendering.

The frontend has a single route: `''` renders `AnalysisPage`, and any unknown path redirects to it.

Angular Signals provide lightweight reactive state management without introducing a separate state-management library.

### Backend

The backend follows a modular monolith approach.

- **Routes:** Define the two API endpoints and handle request validation and streaming responses.
- **Services:** Implement analysis and recommendation-generation workflows.
- **Providers:** Encapsulate LLM-specific communication.
- **Shared SSE utility:** Provides a reusable mechanism for sending correctly formatted events.
- **Configuration:** Centralizes environment variables and validation.

The backend entry point is `apps/backend/src/server.ts`, which selects the configured provider and starts the Fastify server. The frontend entry point is `apps/frontend/src/main.ts`.

The backend is intentionally kept in one deployable application. Separate services or microservices would add operational complexity without providing meaningful benefits for the scope of this project.

## 4. API design

The application exposes exactly two API endpoints.

### `POST /api/analyze`

Accepts a briefing and starts the analysis workflow.

Request:

```json
{
  "runId": "unique-request-id",
  "briefing": "Analyze the business environment and opportunities in..."
}
```

The response uses `text/event-stream`.

The analysis workflow emits:

- `step.started`
- `step.completed`
- `priorities.proposed`
- `run.completed`

The proposed priorities are returned to the frontend for user review and approval.

### `POST /api/generate`

Generates recommendations using the original briefing, approved priorities, and conversation messages.

Request:

```json
{
  "runId": "unique-request-id",
  "briefing": "Analyze the business environment and opportunities in...",
  "priorities": [
    {
      "id": "market-growth",
      "text": "Evaluate market growth potential"
    }
  ],
  "messages": []
}
```

The response streams:

- `response.delta`
- `run.completed`

Either endpoint can emit `run.failed` when an error occurs.

### SSE event envelope

Every event follows the same structure:

```json
{
  "runId": "unique-request-id",
  "seq": 1,
  "type": "response.delta",
  "payload": {
    "text": "The market demonstrates..."
  }
}
```

The envelope provides:

- `runId`: Identifies the request and prevents events from different runs being mixed.
- `seq`: Sequential event numbering for detecting missing or out-of-order events.
- `type`: Identifies the event.
- `payload`: Contains event-specific data.

A request must finish with either `run.completed` or `run.failed`. No events should follow a terminal event.

The frontend treats a connection closing without a terminal event as an interrupted request, rather than assuming it completed successfully.

The `run.completed` payload of `/api/generate` also carries generation statistics: `completionTokens`, `generationDurationMs`, and `tokensPerSecond`, which the frontend displays after the report is complete.

## 5. Streaming implementation

Server-Sent Events were chosen because the application primarily needs one-way, incremental communication from the backend to the frontend.

The backend streams model output as it becomes available, allowing users to see recommendations progressively rather than waiting for the entire response.

The frontend uses the native Fetch API and `ReadableStream` instead of Angular HttpClient.

This choice is deliberate: Fetch exposes the response body as a readable stream, making incremental processing straightforward.

The SSE client implements buffering because network chunks do not necessarily align with event boundaries. It supports:

- Partial frames split across network chunks.
- Multiple events arriving in one chunk.
- LF and CRLF frame separators.
- JSON and event-envelope validation.
- Run ID and sequence validation.
- Terminal-event detection.
- Interrupted streams.
- Request cancellation.

An `AbortController` is used on the frontend. Its cancellation signal propagates through the backend SSE writer to the LLM provider, allowing unnecessary generation to stop when the user cancels a request or disconnects.

Automatic reconnection and exact stream resumption are intentionally not implemented.

## 6. LLM provider architecture

The backend uses a provider abstraction to avoid coupling business logic to a specific LLM vendor.

The shared `LlmProvider` interface exposes streaming chat generation and returns generation statistics when the stream completes.

### Ollama — active provider

Ollama is the current default provider.

The application connects to a locally running Ollama instance using the configured model:

`glm-4.7-flash:latest`

The adapter:

- Sends chat messages to Ollama.
- Processes streamed NDJSON responses.
- Extracts incremental text content.
- Handles incomplete response chunks.
- Propagates cancellation.
- Captures token usage and generation duration.

Generation statistics are included in the terminal event and displayed in the frontend.

### Azure OpenAI — optional adapter

An additional Azure OpenAI adapter implements the same provider interface using the official OpenAI Node.js SDK.

Provider selection is centralized in the backend entry point.

The default configuration remains Ollama. Azure OpenAI can be selected through environment configuration when a suitable Azure resource and deployment are available.

The Azure adapter has been implemented and type-checked, but a live Azure integration test requires valid Azure credentials and a deployed model.

### Why use an abstraction?

This approach provides several benefits:

- Business services do not depend on a particular LLM vendor.
- Providers can be replaced without changing frontend code.
- Provider-specific response parsing stays isolated.
- New providers can be added without changing the API contract.

The tradeoff is a small amount of additional abstraction. For a project supporting more than one provider, this is a reasonable cost.

## 7. Design decisions and tradeoffs

### Angular Signals instead of a larger state-management library

The workflow has a relatively small state model and a single main feature.

Angular Signals provide the required reactivity without the additional concepts and boilerplate of a more extensive state-management solution.

### Fastify instead of a larger backend framework

Fastify provides routing, request handling, and response control with a relatively small footprint.

It is sufficient for the two-endpoint API and gives direct access to the underlying response stream for SSE.

### Zod for request validation

Zod validates incoming request data at the API boundary.

This keeps invalid input from reaching business logic and makes request constraints explicit.

### Native Fetch instead of Angular HttpClient for SSE

Angular HttpClient is convenient for conventional HTTP requests, but incremental response-body consumption is more straightforward with native Fetch.

The application therefore uses Fetch specifically for streaming requests.

### Markdown with HTML sanitization

LLM-generated recommendations are formatted as Markdown to support headings, lists, and other report structures.

Marked converts Markdown into HTML, while DOMPurify sanitizes the resulting HTML before it is rendered.

This is important because generated content must be treated as untrusted input.

### Mock analysis alongside real LLM generation

The current analysis endpoint uses deterministic mock analysis. The recommendation-generation endpoint uses the actual LLM provider.

Keeping the mock analysis implementation available allows the analysis workflow to be developed and demonstrated without requiring another model call.

A real LLM-based analysis implementation is also present as an alternative, but is not currently wired into the active route.

### No database or authentication

The current application is designed as a focused demonstration.

Persistent storage, user accounts, authentication, and multi-user collaboration are outside the current scope.

Adding these features would introduce additional infrastructure and complexity without being necessary to demonstrate the core workflow.

## 8. Running locally

### Prerequisites

- Node.js
- npm
- Ollama
- The configured Ollama model

Pull the model if it is not already available:

```bash
ollama pull glm-4.7-flash:latest
```

Ensure Ollama is running and accessible at:

```text
http://localhost:11434
```

### Install dependencies

From the repository root:

```bash
npm install
```

### Environment configuration

Configure the backend environment using the existing environment schema.

Example:

```dotenv
HOST=127.0.0.1
PORT=3000

OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=glm-4.7-flash:latest

LLM_PROVIDER=ollama
```

Optional Azure OpenAI configuration:

```dotenv
AZURE_OPENAI_ENDPOINT=
AZURE_OPENAI_API_KEY=
AZURE_OPENAI_API_VERSION=2024-10-21
AZURE_OPENAI_DEPLOYMENT=
```

Keep actual credentials in a local `.env` file and never commit secrets.

### Start the backend

```bash
npm run dev:backend
```

The backend listens on the configured host and port.

### Start the frontend

In another terminal:

```bash
npm run dev:frontend
```

The frontend development server runs on `http://localhost:4200` and proxies `/api` requests to the backend on port 3000.

## 9. Testing and quality checks

The project uses Vitest for automated testing.

Backend tests use Fastify's injection capabilities to test HTTP behavior without requiring a separately running server.

LLM providers should be mocked in automated tests so that tests remain deterministic and do not require external model services.

Frontend tests cover the streaming client, workflow state, and relevant component behavior.

Available root-level commands include:

```bash
npm run test:backend
npm run test:frontend

npm run typecheck:backend
npm run build:backend
npm run build:frontend
```

Test coverage and command results should be verified against the current repository state.

## 10. AI tools and development process

AI tools were used as development assistants, not as autonomous owners of the project.

### ChatGPT

Used for:

- Discussing architecture and implementation tradeoffs.
- Breaking the work into manageable development steps.
- Reviewing TypeScript and backend/frontend design decisions.
- Debugging streaming and cancellation behavior.
- Understanding the provider abstraction and SSE implementation.
- Preparing documentation and technical explanations.

### OpenCode

Used as an AI-assisted coding tool within the development environment.

It was introduced for bounded implementation tasks, particularly expanding automated test coverage across the frontend and backend.

Generated changes are reviewed and verified by running the project's tests, type checks, and builds.

### Development ownership

The project was developed incrementally, with implementation decisions and code reviewed throughout the process.

AI-generated suggestions and code are treated as proposals that require verification, rather than automatically accepted changes.

## 11. Current scope and possible future improvements

Potential future improvements include:

- Activating and integration-testing the Azure OpenAI provider.
- Replacing mock analysis with the real LLM-based analysis implementation.
- Persisting analysis runs and generated reports.
- Supporting additional LLM providers.
- Adding richer error and retry handling.
- Introducing authentication and user-specific workspaces.
- Adding integration and end-to-end browser tests.

These improvements are intentionally outside the current scope.

---

## Summary

Country Analysis Assistant demonstrates a compact, modular approach to building an LLM-powered application.

Its main technical focus is reliable streaming, separation of frontend and backend responsibilities, provider independence, input validation, cancellation handling, and a user-controlled analysis workflow.

The implementation favors understandable architecture and practical tradeoffs over unnecessary infrastructure or abstraction.
