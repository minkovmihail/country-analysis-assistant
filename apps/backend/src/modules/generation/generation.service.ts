import type {
  GenerateRequest,
  StreamEvent,
} from '../../shared/types/api.js';
import type { LlmProvider, LlmMessage } from '../../providers/llm.provider.js';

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

Briefing:
${request.briefing}

Approved priorities:
${request.priorities.map((priority) => `- ${priority.text}`).join('\n')}

Requirements:
- Address each approved priority.
- Use clear Markdown headings and concise explanations.
- Do not invent facts, statistics, citations, or sources.
- Clearly identify assumptions, uncertainties, and information gaps.
- Focus on practical implications and actionable recommendations.
`,
  };

  const messages: LlmMessage[] = [
    systemMessage,
    ...request.messages,
  ];

  let hasContent = false;

  for await (const chunk of provider.streamChat(messages, signal)) {
    if (signal.aborted) return;

    if (!chunk) continue;

    hasContent = true;

    const sent = await send('response.delta', { text: chunk });

    if (!sent) return;
  }

  if (signal.aborted) return;

  if (!hasContent) {
    throw new Error('The model returned an empty response.');
  }

  await send('run.completed', {});
}