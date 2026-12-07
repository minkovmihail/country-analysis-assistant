import { z } from 'zod';
export const generateRequestSchema = z.object({
    runId: z.string().min(1),
    briefing: z.string().trim().min(1),
    priorities: z.array(z.object({
        id: z.string().min(1),
        text: z.string().trim().min(1),
    })),
    messages: z.array(z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1),
    })),
});
//# sourceMappingURL=generation.schemas.js.map