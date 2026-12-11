import { buildApp } from './app.js';
import { env } from './config/env.js';
import { OllamaProvider } from './providers/ollama.provider.js';
import { AzureOpenAIProvider } from './providers/azure-openai.provider.js';
import { JanasProvider } from './providers/janas.provider.js';

function createProvider() {
  if (env.LLM_PROVIDER === 'azure-openai') {
    return createAzureProvider();
  }

  if (env.LLM_PROVIDER === 'janas') {
    return new JanasProvider({
      baseUrl: env.JANAS_BASE_URL,
      apiKey: env.JANAS_API_KEY,
      model: env.JANAS_MODEL,
    });
  }

  return new OllamaProvider(env.OLLAMA_BASE_URL, env.OLLAMA_MODEL);
}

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

const app = buildApp({ llmProvider: createProvider() });

try {
  await app.listen({
    host: env.HOST,
    port: env.PORT,
  });
} catch (error) {
  app.log.error(error);
  process.exitCode = 1;
}