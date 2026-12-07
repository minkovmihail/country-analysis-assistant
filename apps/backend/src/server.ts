import { buildApp } from './app.js';
import { env } from './config/env.js';
import { OllamaProvider } from './providers/ollama.provider.js';

const llmProvider = new OllamaProvider(
  env.OLLAMA_BASE_URL,
  env.OLLAMA_MODEL,
);

const app = buildApp({ llmProvider });

try {
  await app.listen({
    host: env.HOST,
    port: env.PORT,
  });
} catch (error) {
  app.log.error(error);
  process.exitCode = 1;
}