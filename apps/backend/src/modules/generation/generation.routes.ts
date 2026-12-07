import type { FastifyInstance } from 'fastify';
import { generateRequestSchema } from './generation.schemas.js';
import { runGeneration } from './generation.service.js';
import type { LlmProvider } from '../../providers/llm.provider.js';
import { createSseWriter } from '../../shared/sse/sse-writer.js';

interface GenerationRouteOptions {
  llmProvider: LlmProvider;
}

export async function generationRoutes(
  app: FastifyInstance,
  options: GenerationRouteOptions,
) {
  app.post('/api/generate', async (request, reply) => {
    const result = generateRequestSchema.safeParse(request.body);

    if (!result.success) {
      return reply.code(400).send({
        error: 'Invalid generation request',
        details: result.error.flatten(),
      });
    }

    const { runId } = result.data;

    reply.hijack();

    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });

    const writer = createSseWriter(reply, runId);

    try {
      await runGeneration(
        result.data,
        options.llmProvider,
        writer.send,
        writer.signal,
      );
    } catch (error) {
      if (!writer.signal.aborted) {
        app.log.error(error);

        await writer.send('run.failed', {
          code: 'GENERATION_FAILED',
          message: 'The recommendations could not be generated.',
          retryable: true,
        });
      }
    } finally {
      if (!reply.raw.destroyed && !reply.raw.writableEnded) {
        reply.raw.end();
      }
    }
  });
}