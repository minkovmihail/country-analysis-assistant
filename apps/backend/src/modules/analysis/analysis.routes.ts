
import type { FastifyInstance } from 'fastify';
import { analyzeRequestSchema } from './analysis.schemas.js';
//import { runAnalysis } from './analysis.service.js';
import { runMockAnalysis } from './analysis.service.js';
import { createSseWriter } from '../../shared/sse/sse-writer.js';
import type { LlmProvider } from '../../providers/llm.provider.js';

interface AnalysisRouteOptions {
  llmProvider: LlmProvider;
}

export async function analysisRoutes(
  app: FastifyInstance,
  _options: AnalysisRouteOptions,
) {
  app.post('/api/analyze', async (request, reply) => {
    const result = analyzeRequestSchema.safeParse(request.body);

    if (!result.success) {
      return reply.code(400).send({
        error: 'Invalid analysis request',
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
      await runMockAnalysis(writer.send, writer.signal);
      // await runAnalysis(
      //   result.data,
      //   _options.llmProvider,
      //   writer.send,
      //   writer.signal,
      // );
    } catch (error) {
      if (!writer.signal.aborted) {
        app.log.error(error);

        await writer.send('run.failed', {
          code: 'ANALYSIS_FAILED',
          message: 'The analysis could not be completed.',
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
