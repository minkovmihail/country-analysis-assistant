import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().positive().default(3000),
  OLLAMA_BASE_URL: z.string().url().default('http://localhost:11434'),
  OLLAMA_MODEL: z.string().min(1).default('glm-4.7-flash:latest'),
  AZURE_OPENAI_ENDPOINT: z.string().url().optional(),
  AZURE_OPENAI_API_KEY: z.string().min(1).optional(),
  AZURE_OPENAI_API_VERSION: z.string().min(1).default('2024-10-21'),
  AZURE_OPENAI_DEPLOYMENT: z.string().min(1).optional(),
  JANAS_BASE_URL: z.string().url().default('http://127.0.0.1:8080/v1'),
  JANAS_API_KEY: z.string().min(1).default('not-needed'),
  JANAS_MODEL: z.string().min(1).default('qwen4-35b-a3b-gq4km'),
  LLM_PROVIDER: z
    .enum(['ollama', 'azure-openai', 'janas'])
    .default('janas'),
});

export const env = envSchema.parse(process.env);