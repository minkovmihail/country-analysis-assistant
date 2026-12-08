export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LlmGenerationStats {
  completionTokens: number;
  generationDurationMs: number;
}

export interface LlmProvider {
  streamChat(
    messages: LlmMessage[],
    signal: AbortSignal,
  ): AsyncGenerator<string, LlmGenerationStats, void>;
}