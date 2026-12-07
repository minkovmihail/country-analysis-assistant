import { z } from 'zod';
export declare const analyzeRequestSchema: z.ZodObject<{
    runId: z.ZodString;
    briefing: z.ZodString;
}, z.core.$strip>;
