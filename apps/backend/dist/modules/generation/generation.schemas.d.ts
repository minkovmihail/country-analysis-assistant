import { z } from 'zod';
export declare const generateRequestSchema: z.ZodObject<{
    runId: z.ZodString;
    briefing: z.ZodString;
    priorities: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        text: z.ZodString;
    }, z.core.$strip>>;
    messages: z.ZodArray<z.ZodObject<{
        role: z.ZodEnum<{
            user: "user";
            assistant: "assistant";
        }>;
        content: z.ZodString;
    }, z.core.$strip>>;
}, z.core.$strip>;
