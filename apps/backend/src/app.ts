import Fastify from 'fastify';
import { analysisRoutes } from './modules/analysis/analysis.routes.js';
import { generationRoutes } from './modules/generation/generation.routes.js';
import type { LlmProvider } from './providers/llm.provider.js';

interface AppOptions {
  llmProvider: LlmProvider;
}

export function buildApp({ llmProvider }: AppOptions) {
  const app = Fastify({ logger: true });

  app.register(analysisRoutes, { llmProvider });
  app.register(generationRoutes, { llmProvider });

  return app;
}