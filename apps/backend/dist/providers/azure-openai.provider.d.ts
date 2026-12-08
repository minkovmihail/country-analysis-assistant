import type { LlmGenerationStats, LlmMessage, LlmProvider } from './llm.provider.js';
interface AzureOpenAIProviderOptions {
    endpoint: string;
    apiKey: string;
    apiVersion: string;
    deployment: string;
}
export declare class AzureOpenAIProvider implements LlmProvider {
    private readonly client;
    private readonly deployment;
    constructor(options: AzureOpenAIProviderOptions);
    streamChat(messages: LlmMessage[], signal: AbortSignal): AsyncGenerator<string, LlmGenerationStats, void>;
}
export {};
