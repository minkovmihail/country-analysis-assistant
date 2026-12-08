import type { FastifyInstance } from 'fastify';
import type { LlmProvider } from '../../providers/llm.provider.js';
interface GenerationRouteOptions {
    llmProvider: LlmProvider;
}
export declare function generationRoutes(app: FastifyInstance, options: GenerationRouteOptions): Promise<void>;
export {};
