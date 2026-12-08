import { buildApp } from './app.js';
import { env } from './config/env.js';
import { OllamaProvider } from './providers/ollama.provider.js';
import { AzureOpenAIProvider } from './providers/azure-openai.provider.js';

const llmProvider =
  env.LLM_PROVIDER === 'azure-openai'
    ? createAzureProvider()
    : new OllamaProvider(
        env.OLLAMA_BASE_URL,
        env.OLLAMA_MODEL,
      );

function createAzureProvider(): AzureOpenAIProvider {
  const {
    AZURE_OPENAI_ENDPOINT,
    AZURE_OPENAI_API_KEY,
    AZURE_OPENAI_API_VERSION,
    AZURE_OPENAI_DEPLOYMENT,
  } = env;

  if (
    !AZURE_OPENAI_ENDPOINT ||
    !AZURE_OPENAI_API_KEY ||
    !AZURE_OPENAI_DEPLOYMENT
  ) {
    throw new Error(
      'Azure OpenAI is selected, but its endpoint, API key, or deployment is missing.',
    );
  }

  return new AzureOpenAIProvider({
    endpoint: AZURE_OPENAI_ENDPOINT,
    apiKey: AZURE_OPENAI_API_KEY,
    apiVersion: AZURE_OPENAI_API_VERSION,
    deployment: AZURE_OPENAI_DEPLOYMENT,
  });
}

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