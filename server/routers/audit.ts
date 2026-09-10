/**
 * Router tRPC para persistência da trilha de auditoria institucional.
 * Consumido por AuditManager (client/src/skills/skill-audit/audit-core.ts)
 * -- fecha a lacuna do CLAUDE.md em que a trilha vivia só em memória do
 * navegador, perdida a cada reload.
 */

import { z } from 'zod';
import { protectedProcedure, router } from '../_core/trpc';
import { TRPCError } from '@trpc/server';
import { createAuditLog, getAuditTrailByProcess } from '../db/auditLogs';

const AUDIT_ACTIONS = [
  'ANALYSIS_STARTED',
  'PHASE_COMPLETED',
  'COMPLIANCE_CHECK',
  'EVIDENCE_COLLECTED',
  'FINDING_LOGGED',
  'DEVIATION_DETECTED',
  'CORRECTION_APPLIED',
  'ANALYSIS_FINALIZED',
] as const;

const AUDIT_SEVERITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'] as const;

export const auditRouter = router({
  logEvent: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        auditorId: z.string(),
        action: z.enum(AUDIT_ACTIONS),
        processNumber: z.string(),
        targetPhase: z.string(),
        details: z.record(z.string(), z.any()).optional(),
        severity: z.enum(AUDIT_SEVERITIES),
        isReversible: z.boolean().default(true),
        reversalLogId: z.string().optional(),
      })
    )
    .mutation(async ({ input }) => {
      try {
        await createAuditLog({
          id: input.id,
          auditorId: input.auditorId,
          action: input.action,
          processNumber: input.processNumber,
          targetPhase: input.targetPhase,
          details: input.details ? JSON.stringify(input.details) : null,
          severity: input.severity,
          isReversible: input.isReversible ? 1 : 0,
          reversalLogId: input.reversalLogId,
        });
        return { success: true };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Erro ao persistir evento de auditoria',
          cause: error,
        });
      }
    }),

  getTrail: protectedProcedure
    .input(z.object({ processNumber: z.string() }))
    .query(async ({ input }) => {
      try {
        const rows = await getAuditTrailByProcess(input.processNumber);
        return rows.map((row) => ({
          ...row,
          details: row.details ? JSON.parse(row.details) : null,
          isReversible: row.isReversible === 1,
        }));
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Erro ao buscar trilha de auditoria',
          cause: error,
        });
      }
    }),
});

export type AuditRouter = typeof auditRouter;
