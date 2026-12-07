
import { Injectable } from '@angular/core';
import type {
  StreamEvent,
  StreamEventType,
} from '../models/api.models';

const EVENT_TYPES: StreamEventType[] = [
  'step.started',
  'step.completed',
  'priorities.proposed',
  'response.delta',
  'run.completed',
  'run.failed',
];

@Injectable({
  providedIn: 'root',
})
export class SseClientService {
  async *stream<TRequest>(
    endpoint: '/api/analyze' | '/api/generate',
    body: TRequest,
    signal: AbortSignal,
  ): AsyncGenerator<StreamEvent> {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify(body),
      signal,
    });

    if (!response.ok) {
      throw new Error(`Request failed with HTTP ${response.status}`);
    }

    const contentType = response.headers.get('content-type') ?? '';

    if (!contentType.includes('text/event-stream')) {
      throw new Error('The server did not return an SSE stream.');
    }

    if (!response.body) {
      throw new Error('The server returned an empty response stream.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    let buffer = '';
    let expectedRunId: string | undefined;
    let lastSeq = 0;
    let terminalReceived = false;

    try {
      while (true) {
        const { value, done } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        let boundary = this.findFrameBoundary(buffer);

        while (boundary !== null) {
          const frame = buffer.slice(0, boundary.index);
          buffer = buffer.slice(boundary.index + boundary.length);

          const event = this.parseFrame(frame);

          if (event) {
            if (terminalReceived) {
              throw new Error('The server sent an event after the terminal event.');
            }

            if (!expectedRunId) {
              expectedRunId = event.runId;
            }

            if (event.runId !== expectedRunId) {
              throw new Error('Received an event with an unexpected runId.');
            }

            if (event.seq !== lastSeq + 1) {
              throw new Error('Received an event with an invalid sequence number.');
            }

            lastSeq = event.seq;

            if (
              event.type === 'run.completed' ||
              event.type === 'run.failed'
            ) {
              terminalReceived = true;
            }

            yield event;
          }

          boundary = this.findFrameBoundary(buffer);
        }
      }

      buffer += decoder.decode();

      if (buffer.trim().length > 0) {
        throw new Error('The stream ended with an incomplete SSE frame.');
      }

      if (!terminalReceived) {
        throw new Error('The stream ended before a terminal event was received.');
      }
    } finally {
      reader.releaseLock();
    }
  }

  private findFrameBoundary(
    buffer: string,
  ): { index: number; length: number } | null {
    const match = /\r\n\r\n|\n\n|\r\r/.exec(buffer);

    if (!match || match.index === undefined) {
      return null;
    }

    return {
      index: match.index,
      length: match[0].length,
    };
  }

  private parseFrame(frame: string): StreamEvent | null {
    const lines = frame.split(/\r\n|\n|\r/);
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith(':')) continue;

      if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).replace(/^ /, ''));
      }
    }

    if (dataLines.length === 0) return null;

    let parsed: unknown;

    try {
      parsed = JSON.parse(dataLines.join('\n'));
    } catch {
      throw new Error('The server sent invalid JSON in an SSE event.');
    }

    if (!this.isRecord(parsed)) {
      throw new Error('The server sent an invalid SSE event.');
    }

    const { runId, seq, type, payload } = parsed;

    if (
      typeof runId !== 'string' ||
      runId.length === 0 ||
      typeof seq !== 'number' ||
      !Number.isInteger(seq) ||
      seq < 1 ||
      typeof type !== 'string' ||
      !EVENT_TYPES.includes(type as StreamEventType) ||
      !this.isRecord(payload)
    ) {
      throw new Error('The server sent an invalid SSE event envelope.');
    }

    return {
      runId,
      seq,
      type: type as StreamEventType,
      payload,
    };
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }
}
