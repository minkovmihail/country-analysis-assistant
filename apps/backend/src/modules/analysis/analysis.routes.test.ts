
import { afterAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../app.js';
import type { LlmProvider } from '../../providers/llm.provider.js';

const mockProvider: LlmProvider = {
  async *streamChat() {
    return {
      completionTokens: 0,
      generationDurationMs: 0,
    };
  },
};

describe('POST /api/analyze', () => {
  const app = buildApp({ llmProvider: mockProvider });

  afterAll(async () => {
    await app.close();
  });

  it('returns 400 when the briefing is missing', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: {
        runId: 'test-run-1',
      },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toHaveProperty(
      'error',
      'Invalid analysis request',
    );
    expect(response.headers['content-type']).not.toContain(
      'text/event-stream',
    );
  });
});
