import type { StreamEvent } from '../models/api.models';
import { SseClientService } from './sse-client.service';

interface MockFetchOptions {
  ok?: boolean;
  status?: number;
  contentType?: string | null;
  chunks?: Uint8Array[];
  hasBody?: boolean;
}

describe('SseClientService', () => {
  let service: SseClientService;
  let fetchMock: ReturnType<typeof vi.fn>;
  let releaseLock: ReturnType<typeof vi.fn>;
  const controller = new AbortController();
  const encoder = new TextEncoder();

  function encodeFrames(...frames: string[]): Uint8Array[] {
    return frames.map((frame) => encoder.encode(frame));
  }

  function mockFetch(options: MockFetchOptions = {}) {
    const {
      ok = true,
      status = 200,
      contentType = 'text/event-stream',
      chunks = [],
      hasBody = true,
    } = options;

    releaseLock = vi.fn();
    let index = 0;
    const read = vi.fn(async () => {
      if (index < chunks.length) {
        return { value: chunks[index++], done: false };
      }
      return { value: undefined, done: true };
    });

    const body = hasBody
      ? { getReader: () => ({ read, releaseLock }) }
      : null;

    fetchMock = vi.fn(async () => ({
      ok,
      status,
      headers: {
        get: (name: string) =>
          name.toLowerCase() === 'content-type' ? contentType : null,
      },
      body,
    }));

    vi.stubGlobal('fetch', fetchMock);
    return { read };
  }

  async function collectEvents(): Promise<StreamEvent[]> {
    const events: StreamEvent[] = [];
    for await (const event of service.stream(
      '/api/analyze',
      { runId: 'run-1', briefing: 'brief' },
      controller.signal,
    )) {
      events.push(event);
    }
    return events;
  }

  beforeEach(() => {
    service = new SseClientService();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('request construction', () => {
    it('POSTs to the endpoint with JSON body, SSE headers, and the abort signal', async () => {
      mockFetch({
        chunks: encodeFrames(
          'data: {"runId":"run-1","seq":1,"type":"run.completed","payload":{}}\n\n',
        ),
      });

      await collectEvents();

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(url).toBe('/api/analyze');
      expect(init.method).toBe('POST');
      expect(init.headers).toEqual({
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      });
      expect(init.body).toBe(
        JSON.stringify({ runId: 'run-1', briefing: 'brief' }),
      );
      expect(init.signal).toBe(controller.signal);
    });
  });

  describe('event streaming', () => {
    it('yields parsed events in order until the terminal event', async () => {
      mockFetch({
        chunks: encodeFrames(
          ': keep-alive comment\n\n' +
            'data: {"runId":"run-1","seq":1,"type":"step.started","payload":{"step":"a"}}\n\n' +
            'data: {"runId":"run-1","seq":2,"type":"step.completed","payload":{}}\n\n' +
            'data: {"runId":"run-1","seq":3,"type":"run.completed","payload":{}}\n\n',
        ),
      });

      const events = await collectEvents();

      // The comment-only frame is skipped; all data events are yielded.
      expect(events).toEqual([
        { runId: 'run-1', seq: 1, type: 'step.started', payload: { step: 'a' } },
        { runId: 'run-1', seq: 2, type: 'step.completed', payload: {} },
        { runId: 'run-1', seq: 3, type: 'run.completed', payload: {} },
      ]);
    });

    it('handles a frame split across chunk boundaries', async () => {
      const frame = 'data: {"runId":"run-1","seq":1,"type":"run.completed","payload":{}}\n\n';
      const half = Math.floor(frame.length / 2);
      mockFetch({
        chunks: encodeFrames(frame.slice(0, half), frame.slice(half)),
      });

      const events = await collectEvents();

      expect(events).toHaveLength(1);
      expect(events[0].seq).toBe(1);
    });

    it('joins multi-line data payloads with newlines before parsing', async () => {
      mockFetch({
        chunks: encodeFrames(
          'data: {"runId":"run-1",\ndata: "seq":1,"type":"run.completed","payload":{}}\n\n',
        ),
      });

      const events = await collectEvents();

      expect(events).toEqual([
        { runId: 'run-1', seq: 1, type: 'run.completed', payload: {} },
      ]);
    });
  });

  describe('response validation', () => {
    it('throws when the response is not ok', async () => {
      mockFetch({ ok: false, status: 500, chunks: [] });

      await expect(collectEvents()).rejects.toThrow(
        'Request failed with HTTP 500',
      );
    });

    it('throws when the response content type is not text/event-stream', async () => {
      mockFetch({ contentType: 'application/json', chunks: [] });

      await expect(collectEvents()).rejects.toThrow(
        'The server did not return an SSE stream.',
      );
    });

    it('throws when the response has no body', async () => {
      mockFetch({ hasBody: false });

      await expect(collectEvents()).rejects.toThrow(
        'The server returned an empty response stream.',
      );
    });
  });

  describe('stream validation', () => {
    it('throws when a frame contains invalid JSON', async () => {
      mockFetch({ chunks: encodeFrames('data: {not-json}\n\n') });

      await expect(collectEvents()).rejects.toThrow(
        'The server sent invalid JSON in an SSE event.',
      );
    });

    it('throws when an event envelope fails field validation', async () => {
      const invalidEnvelopes = [
        '{"runId":"","seq":1,"type":"run.completed","payload":{}}',
        '{"seq":1,"type":"run.completed","payload":{}}',
        '{"runId":"run-1","seq":0,"type":"run.completed","payload":{}}',
        '{"runId":"run-1","seq":1,"type":"unknown.type","payload":{}}',
        '{"runId":"run-1","seq":1,"type":"run.completed","payload":null}',
      ];

      for (const envelope of invalidEnvelopes) {
        mockFetch({ chunks: encodeFrames(`data: ${envelope}\n\n`) });

        await expect(collectEvents()).rejects.toThrow(
          'The server sent an invalid SSE event envelope.',
        );
      }
    });

    it('throws when the parsed event is not an object (e.g. a JSON array)', async () => {
      mockFetch({ chunks: encodeFrames('data: ["not","an","object"]\n\n') });

      await expect(collectEvents()).rejects.toThrow(
        'The server sent an invalid SSE event.',
      );
    });

    it('throws when a seq number is out of order', async () => {
      mockFetch({
        chunks: encodeFrames(
          'data: {"runId":"run-1","seq":1,"type":"step.started","payload":{}}\n\n' +
            'data: {"runId":"run-1","seq":3,"type":"run.completed","payload":{}}\n\n',
        ),
      });

      await expect(collectEvents()).rejects.toThrow(
        'Received an event with an invalid sequence number.',
      );
    });

    it('throws when an event has an unexpected runId', async () => {
      mockFetch({
        chunks: encodeFrames(
          'data: {"runId":"run-1","seq":1,"type":"step.started","payload":{}}\n\n' +
            'data: {"runId":"run-2","seq":2,"type":"run.completed","payload":{}}\n\n',
        ),
      });

      await expect(collectEvents()).rejects.toThrow(
        'Received an event with an unexpected runId.',
      );
    });

    it('throws when the server sends an event after the terminal event', async () => {
      mockFetch({
        chunks: encodeFrames(
          'data: {"runId":"run-1","seq":1,"type":"run.completed","payload":{}}\n\n' +
            'data: {"runId":"run-1","seq":2,"type":"step.started","payload":{}}\n\n',
        ),
      });

      await expect(collectEvents()).rejects.toThrow(
        'The server sent an event after the terminal event.',
      );
    });

    it('throws when the stream ends without a terminal event', async () => {
      mockFetch({
        chunks: encodeFrames(
          'data: {"runId":"run-1","seq":1,"type":"step.started","payload":{}}\n\n',
        ),
      });

      await expect(collectEvents()).rejects.toThrow(
        'The stream ended before a terminal event was received.',
      );
    });

    it('throws when the stream ends with an incomplete frame', async () => {
      mockFetch({
        chunks: encodeFrames(
          'data: {"runId":"run-1","seq":1,"type":"run.completed","payload":{}}\n\n' +
            'data: {"runId":"run-1","seq":2,',
        ),
      });

      await expect(collectEvents()).rejects.toThrow(
        'The stream ended with an incomplete SSE frame.',
      );
    });
  });

  describe('cleanup', () => {
    it('releases the reader lock after a successful stream', async () => {
      mockFetch({
        chunks: encodeFrames(
          'data: {"runId":"run-1","seq":1,"type":"run.completed","payload":{}}\n\n',
        ),
      });

      await collectEvents();

      expect(releaseLock).toHaveBeenCalledTimes(1);
    });

    it('releases the reader lock when the stream fails', async () => {
      mockFetch({ chunks: encodeFrames('data: {not-json}\n\n') });

      await expect(collectEvents()).rejects.toThrow();

      expect(releaseLock).toHaveBeenCalledTimes(1);
    });
  });
});