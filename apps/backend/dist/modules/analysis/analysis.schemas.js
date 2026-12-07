import { z } from 'zod';
export const analyzeRequestSchema = z.object({
    runId: z.string().min(1),
    briefing: z.string().trim().min(1),
});
//# sourceMappingURL=analysis.schemas.js.map