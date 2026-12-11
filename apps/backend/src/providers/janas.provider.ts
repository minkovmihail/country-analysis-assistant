import OpenAI from 'openai';
import type {
  LlmGenerationStats,
  LlmMessage,
  LlmProvider,
} from './llm.provider.js';

interface JanasProviderOptions {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export class JanasProvider implements LlmProvider {
  private readonly client: OpenAI;
  private readonly model: string;

  constructor(options: JanasProviderOptions) {
    this.model = options.model;

    this.client = new OpenAI({
      baseURL: options.baseUrl,
      apiKey: options.apiKey,
    });
  }

  async *streamChat(
    messages: LlmMessage[],
    signal: AbortSignal,
  ): AsyncGenerator<string, LlmGenerationStats, void> {
    const startTime = performance.now();

    const stream = await this.client.chat.completions.create(
      {
        model: this.model,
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

    // Janas may or may not report token usage. When it does not, we still
    // return valid stats (with zero completion tokens) so the run can
    // complete rather than failing the whole stream.
    if (!receivedUsage) {
      completionTokens = 0;
    }

    return {
      completionTokens,
      generationDurationMs: performance.now() - startTime,
    };
  }
}