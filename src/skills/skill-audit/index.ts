/**
 * SKILL 4: EXPORTAÇÃO CENTRALIZADA
 * Ponto de entrada para a Skill Auditoria
 */

export { AuditManager, auditManager } from './audit-core';
export {
  validateAgainstRule,
  executeCompleteComplianceCheck,
  generateComplianceSummary
} from './compliance-validator';
export {
  IN_TCU_98_2024,
  RESOLUCAO_TCU_344_2022,
  PORTARIA_121_2025,
  ALL_NORMATIVES,
  getNormativeByReference,
  getNormativesByPhase,
  getAllComplianceRules
} from './normatives';
export {
  generateComplianceReportPDF,
  downloadComplianceReportPDF,
  generateComplianceReportHTML
} from './report-generator';
export type {
  ComplianceStatus,
  AuditSeverity,
  NormativeType,
  Normative,
  ComplianceRule,
  AuditCheckpoint,
  AuditCheckpointResult,
  AuditEvidence,
  AuditLog,
  AuditAction,
  AuditFinding,
  ComplianceReport,
  ComplianceCheckResult,
  AuditTrailEntry,
  ComplianceMetrics
} from './types';
