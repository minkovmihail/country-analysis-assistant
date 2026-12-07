import type { StreamEvent } from '../../shared/types/api.js';
type SendEvent = <T>(type: StreamEvent['type'], payload: T) => Promise<boolean>;
export declare function runMockAnalysis(send: SendEvent, signal: AbortSignal): Promise<void>;
export {};
