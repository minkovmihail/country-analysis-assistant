import type { GenerateRequest, StreamEvent } from '../../shared/types/api.js';
import type { LlmProvider } from '../../providers/llm.provider.js';
type SendEvent = <T>(type: StreamEvent['type'], payload: T) => Promise<boolean>;
export declare function runGeneration(request: GenerateRequest, provider: LlmProvider, send: SendEvent, signal: AbortSignal): Promise<void>;
export {};
