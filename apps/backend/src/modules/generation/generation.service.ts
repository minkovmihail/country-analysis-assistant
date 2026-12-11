
import type {
  GenerateRequest,
  StreamEvent,
} from '../../shared/types/api.js';
import type {
  LlmProvider,
  LlmMessage,
} from '../../providers/llm.provider.js';

type SendEvent = <T>(
  type: StreamEvent['type'],
  payload: T,
) => Promise<boolean>;

export async function runGeneration(
  request: GenerateRequest,
  provider: LlmProvider,
  send: SendEvent,
  signal: AbortSignal,
): Promise<void> {
  const systemMessage: LlmMessage = {
    role: 'system',
    content: `
You are a country and regional analysis assistant.

Prepare a clear, structured, evidence-conscious analysis based on the user's briefing and approved priorities.

Requirements:
- Address each approved priority.
- Use clear Markdown headings and concise explanations.
- Do not invent facts, statistics, citations, or sources.
- Clearly identify assumptions, uncertainties, and information gaps.
- Focus on practical implications and actionable recommendations.
`,
  };

  const userMessage: LlmMessage = {
    role: 'user',
    content: `
Briefing:
${request.briefing}

Approved priorities:
${request.priorities.map((priority) => `- ${priority.text}`).join('\n')}
`,
  };

  const messages: LlmMessage[] = [
    systemMessage,
    userMessage,
    ...request.messages,
  ];

  const iterator = provider.streamChat(messages, signal);

  let hasContent = false;
  let hasNonWhitespaceContent = false;
  let generationStats;

  while (true) {
    const result = await iterator.next();

    if (signal.aborted) return;

    if (result.done) {
      generationStats = result.value;
      break;
    }

    const chunk = result.value;

    if (!chunk) continue;

    hasContent = true;

    if (chunk.trim()) {
      hasNonWhitespaceContent = true;
    }

    const sent = await send('response.delta', { text: chunk });

    if (!sent) return;
  }

  if (signal.aborted) return;

  if (!hasContent || !hasNonWhitespaceContent) {
    throw new Error('The model returned an empty response.');
  }

  const tokensPerSecond =
    generationStats.completionTokens /
    (generationStats.generationDurationMs / 1000);

  await send('run.completed', {
    completionTokens: generationStats.completionTokens,
    generationDurationMs: generationStats.generationDurationMs,
    tokensPerSecond: Number(tokensPerSecond.toFixed(1)),
  });
}
