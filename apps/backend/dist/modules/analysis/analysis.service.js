import { randomUUID } from 'node:crypto';
import { z } from 'zod';
function delay(ms, signal) {
    if (signal.aborted) {
        return Promise.resolve(false);
    }
    return new Promise((resolve) => {
        const timer = setTimeout(() => {
            cleanup();
            resolve(true);
        }, ms);
        const onAbort = () => {
            clearTimeout(timer);
            cleanup();
            resolve(false);
        };
        const cleanup = () => {
            signal.removeEventListener('abort', onAbort);
        };
        signal.addEventListener('abort', onAbort, { once: true });
        if (signal.aborted) {
            onAbort();
        }
    });
}
export async function runMockAnalysis(send, signal) {
    if (!(await send('step.started', {
        stepId: 'analyze',
        label: 'Analyzing country and regional context',
    })))
        return;
    if (!(await delay(800, signal)))
        return;
    if (!(await send('step.completed', {
        stepId: 'analyze',
        summary: 'Initial country analysis completed',
    })))
        return;
    if (!(await send('step.started', {
        stepId: 'references',
        label: 'Reviewing available reference information',
    })))
        return;
    if (!(await delay(800, signal)))
        return;
    if (!(await send('step.completed', {
        stepId: 'references',
        summary: 'Reference review completed',
    })))
        return;
    if (!(await send('priorities.proposed', {
        priorities: [
            {
                id: 'priority-1',
                text: 'Assess market size and growth potential',
            },
            {
                id: 'priority-2',
                text: 'Evaluate regulatory and political risks',
            },
            {
                id: 'priority-3',
                text: 'Identify competitive positioning opportunities',
            },
        ],
    })))
        return;
    await send('run.completed', {});
}
const analysisResultSchema = z.object({
    priorities: z.array(z.object({
        text: z.string().trim().min(1),
    })).min(3).max(5),
    referenceSummary: z.string().trim().min(1),
});
export async function runAnalysis(request, provider, send, signal) {
    if (!(await send('step.started', {
        stepId: 'analyze',
        label: 'Analyzing country and regional context',
    })))
        return;
    const messages = [
        {
            role: 'system',
            content: `
You are a country and regional analysis specialist.

Analyze the user's briefing and propose 3 to 5 focused priorities
that should guide a subsequent country or regional analysis.

Also identify the evidence, sources, and information that would
be needed to investigate the briefing properly.

Important:
- Base your priorities on the actual briefing.
- Avoid generic priorities that do not relate to the briefing.
- Do not invent statistics, facts, sources, or citations.
- Identify important uncertainties and information gaps.
- Return only valid JSON. Do not use Markdown or code fences.

Use exactly this JSON structure:
{
  "priorities": [
    { "text": "A focused analysis priority" }
  ],
  "referenceSummary": "A short summary of evidence and reference needs"
}
      `.trim(),
        },
        {
            role: 'user',
            content: request.briefing,
        },
    ];
    let modelResponse = '';
    for await (const chunk of provider.streamChat(messages, signal)) {
        if (signal.aborted)
            return;
        modelResponse += chunk;
    }
    if (signal.aborted)
        return;
    if (!modelResponse.trim()) {
        throw new Error('The model returned an empty analysis.');
    }
    let parsedResponse;
    try {
        parsedResponse = JSON.parse(modelResponse);
    }
    catch {
        throw new Error('The model returned invalid JSON during analysis.');
    }
    const result = analysisResultSchema.parse(parsedResponse);
    if (!(await send('step.completed', {
        stepId: 'analyze',
        summary: 'Country and regional analysis completed',
    })))
        return;
    if (!(await send('step.started', {
        stepId: 'references',
        label: 'Identifying evidence and reference needs',
    })))
        return;
    if (signal.aborted)
        return;
    if (!(await send('step.completed', {
        stepId: 'references',
        summary: result.referenceSummary,
    })))
        return;
    if (!(await send('priorities.proposed', {
        priorities: result.priorities.map((priority) => ({
            id: randomUUID(),
            text: priority.text,
        })),
    })))
        return;
    await send('run.completed', {});
}
//# sourceMappingURL=analysis.service.js.map