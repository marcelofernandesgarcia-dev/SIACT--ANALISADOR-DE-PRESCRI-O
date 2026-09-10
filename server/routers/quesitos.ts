/**
 * Router tRPC para Geração de Quesitos Técnicos via IA
 * Envolve GeminiQuesitoGenerator (server/skills/skill-quesitos/) num
 * procedure tRPC -- a chamada ao Gemini roda inteiramente no servidor,
 * GEMINI_API_KEY nunca chega ao bundle do cliente.
 */

import { z } from 'zod';
import { publicProcedure, router } from '../_core/trpc';
import { GeminiQuesitoGenerator } from '../skills/skill-quesitos/gemini-service';

const generator = new GeminiQuesitoGenerator();

const GenerateByPhaseInputSchema = z.object({
  processNumber: z.string(),
  phase: z.enum(['ADMISSIBILITY', 'PRESCRIPTION', 'BAP_ELIGIBILITY', 'FINAL_VALIDATION']),
  analysisResult: z.any().optional(),
  processData: z.any().optional(),
  findings: z.array(z.any()).optional(),
});

export const quesitosRouter = router({
  generateByPhase: publicProcedure
    .input(GenerateByPhaseInputSchema)
    .mutation(async ({ input }) => {
      return generator.generateByPhase(input.processNumber, input.phase, {
        analysisResult: input.analysisResult,
        processData: input.processData,
        findings: input.findings,
      });
    }),
}) as any;

export type QuesitosRouter = typeof quesitosRouter;
