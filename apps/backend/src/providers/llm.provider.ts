export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LlmProvider {
  streamChat(
    messages: LlmMessage[],
    signal: AbortSignal,
  ): AsyncIterable<string>;
}