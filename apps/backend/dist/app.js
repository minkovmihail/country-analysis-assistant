import Fastify from 'fastify';
import { analysisRoutes } from './modules/analysis/analysis.routes.js';
export function buildApp() {
    const app = Fastify({
        logger: true,
    });
    app.register(analysisRoutes);
    return app;
}
//# sourceMappingURL=app.js.map