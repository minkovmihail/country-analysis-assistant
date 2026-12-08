import type { LlmProvider } from '../../providers/llm.provider.js';
import type { AnalyzeRequest } from '../../shared/types/api.js';
import type { StreamEvent } from '../../shared/types/api.js';
type SendEvent = <T>(type: StreamEvent['type'], payload: T) => Promise<boolean>;
export declare function runMockAnalysis(send: SendEvent, signal: AbortSignal): Promise<void>;
export declare function runAnalysis(request: AnalyzeRequest, provider: LlmProvider, send: SendEvent, signal: AbortSignal): Promise<void>;
export {};
