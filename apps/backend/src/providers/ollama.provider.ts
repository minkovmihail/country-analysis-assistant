
import type { LlmMessage, LlmProvider } from './llm.provider.js';

interface OllamaChatChunk {
  message?: {
    content?: string;
  };
  done?: boolean;
  error?: string;
}

export class OllamaProvider implements LlmProvider {
  constructor(
    private readonly baseUrl: string,
    private readonly model: string,
  ) {}

  async *streamChat(
    messages: LlmMessage[],
    signal: AbortSignal,
  ): AsyncIterable<string> {
    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        stream: true,
      }),
      signal,
    });

    if (!response.ok) {
      throw new Error(
        `Ollama request failed: HTTP ${response.status}`,
      );
    }

    if (!response.body) {
      throw new Error('Ollama returned an empty response stream.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    let buffer = '';
    let receivedDone = false;

    try {
      while (true) {
        const { value, done } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        let newlineIndex = buffer.indexOf('\n');

        while (newlineIndex !== -1) {
          const line = buffer.slice(0, newlineIndex).trim();
          buffer = buffer.slice(newlineIndex + 1);

          if (line) {
            const chunk = JSON.parse(line) as OllamaChatChunk;

            if (chunk.error) {
              throw new Error(chunk.error);
            }

            if (chunk.done) {
                receivedDone = true;
            }

            const content = chunk.message?.content;

            if (content) {
              yield content;
            }
          }

          newlineIndex = buffer.indexOf('\n');
        }
      }

      // Process a final line if the stream ended without a newline.
      buffer += decoder.decode();

      if (buffer.trim()) {
        const chunk = JSON.parse(buffer) as OllamaChatChunk;

        if (chunk.error) {
          throw new Error(chunk.error);
        }

        if (chunk.done) {
            receivedDone = true;
        }

        const content = chunk.message?.content;

        if (content) {
          yield content;
        }

        if (!receivedDone) {
            throw new Error('Ollama stream ended before completion.');
        }
      }
    } finally {
      reader.releaseLock();
    }
  }
}
