import Fastify from 'fastify';
import { analysisRoutes } from './modules/analysis/analysis.routes.js';
import { generationRoutes } from './modules/generation/generation.routes.js';
export function buildApp({ llmProvider }) {
    const app = Fastify({ logger: true });
    app.register(analysisRoutes, { llmProvider });
    app.register(generationRoutes, { llmProvider });
    return app;
}
//# sourceMappingURL=app.js.map