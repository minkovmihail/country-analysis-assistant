import type { FastifyReply } from 'fastify';
import type { StreamEvent } from '../types/api.js';
export declare function createSseWriter(reply: FastifyReply, runId: string): {
    send: <T>(type: StreamEvent["type"], payload: T) => Promise<boolean>;
    signal: AbortSignal;
};
