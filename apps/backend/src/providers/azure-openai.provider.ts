
import { AzureOpenAI } from 'openai';
import type {
  LlmGenerationStats,
  LlmMessage,
  LlmProvider,
} from './llm.provider.js';

interface AzureOpenAIProviderOptions {
  endpoint: string;
  apiKey: string;
  apiVersion: string;
  deployment: string;
}

export class AzureOpenAIProvider implements LlmProvider {
  private readonly client: AzureOpenAI;
  private readonly deployment: string;

  constructor(options: AzureOpenAIProviderOptions) {
    this.deployment = options.deployment;

    this.client = new AzureOpenAI({
      endpoint: options.endpoint,
      apiKey: options.apiKey,
      apiVersion: options.apiVersion,
      deployment: options.deployment,
    });
  }

  async *streamChat(
    messages: LlmMessage[],
    signal: AbortSignal,
  ): AsyncGenerator<string, LlmGenerationStats, void> {
    const startTime = performance.now();

    const stream = await this.client.chat.completions.create(
      {
        model: this.deployment,
        messages,
        stream: true,
        stream_options: {
          include_usage: true,
        },
      },
      { signal },
    );

    let completionTokens = 0;
    let receivedUsage = false;

    for await (const chunk of stream) {
      if (signal.aborted) {
        return {
          completionTokens: 0,
          generationDurationMs: 0,
        };
      }

      if (chunk.usage) {
        completionTokens = chunk.usage.completion_tokens;
        receivedUsage = true;
      }

      const content = chunk.choices[0]?.delta?.content;

      if (typeof content === 'string' && content.length > 0) {
        yield content;
      }
    }

    if (!receivedUsage) {
      throw new Error(
        'Azure OpenAI did not return token usage information.',
      );
    }

    return {
      completionTokens,
      generationDurationMs: performance.now() - startTime,
    };
  }
}
