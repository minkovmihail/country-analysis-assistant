import type { LlmGenerationStats, LlmMessage, LlmProvider } from './llm.provider.js';
export declare class OllamaProvider implements LlmProvider {
    private readonly baseUrl;
    private readonly model;
    constructor(baseUrl: string, model: string);
    streamChat(messages: LlmMessage[], signal: AbortSignal): AsyncGenerator<string, LlmGenerationStats, void>;
}
