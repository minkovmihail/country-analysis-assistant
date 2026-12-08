import type { FastifyInstance } from 'fastify';
import type { LlmProvider } from '../../providers/llm.provider.js';
interface AnalysisRouteOptions {
    llmProvider: LlmProvider;
}
export declare function analysisRoutes(app: FastifyInstance, _options: AnalysisRouteOptions): Promise<void>;
export {};
