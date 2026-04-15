/**
 * SKILL 4: AUDITORIA & COMPLIANCE
 * Tipos e Interfaces para Auditoria Completa
 * Normativos: IN TCU 98/2024, Resolução 344/2022, Portaria 121/2025
 * Data: 2026-04-15
 */

export enum ComplianceStatus {
  COMPLIANT = 'COMPLIANT',
  NON_COMPLIANT = 'NON_COMPLIANT',
  PARTIAL_COMPLIANT = 'PARTIAL_COMPLIANT',
  REQUIRES_REVIEW = 'REQUIRES_REVIEW'
}

export enum AuditSeverity {
  CRITICAL = 'CRITICAL',      // Bloqueador de análise
  HIGH = 'HIGH',              // Risco importante
  MEDIUM = 'MEDIUM',          // Atenção necessária
  LOW = 'LOW',                // Informativo
  INFO = 'INFO'               // Apenas para registro
}

export enum NormativeType {
  IN_TCU = 'IN_TCU',           // Instrução Normativa TCU
  RESOLUCAO_TCU = 'RESOLUCAO_TCU',
  PORTARIA = 'PORTARIA',
  LEI_FEDERAL = 'LEI_FEDERAL',
  DECRETO = 'DECRETO'
}

export interface Normative {
  id: string;
  type: NormativeType;
  reference: string;          // Ex: "IN TCU 98/2024"
  title: string;
  description: string;
  effectiveDate: string;      // ISO 8601
  applicableTo: string[];     // Ex: ["CONTAS_PUBLICAS", "TRANSFERENCIAS"]
  rules: ComplianceRule[];
  auditCheckpoints: AuditCheckpoint[];
}

export interface ComplianceRule {
  id: string;
  normativeRef: string;
  ruleDescription: string;
  dataRequired: string[];
  validationLogic: (data: any) => boolean;
  errorMessage: string;
  severity: AuditSeverity;
  remediationSteps?: string[];
}

export interface AuditCheckpoint {
  id: string;
  phase: 'ADMISSIBILITY' | 'PRESCRIPTION' | 'BAP_ELIGIBILITY' | 'FINAL_VALIDATION';
  checkDescription: string;
  requiredDocuments: string[];
  validationRules: ComplianceRule[];
  timestamp?: string;
  result?: AuditCheckpointResult;
}

export interface AuditCheckpointResult {
  checkpointId: string;
  passed: boolean;
  failedRules: ComplianceRule[];
  evidenceCollected: AuditEvidence[];
  timestamp: string;
  auditorId: string;
  notes: string;
}

export interface AuditEvidence {
  id: string;
  type: 'DOCUMENT' | 'DATA_EXTRACTION' | 'CALCULATION' | 'MANUAL_VERIFICATION';
  source: string;              // Ex: "PDF Page 5" ou "OCR Field"
  description: string;
  value: any;
  confidence: number;          // 0-100
  normaliveReference?: string;
  timestamp: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;           // ISO 8601
  auditorId: string;
  action: AuditAction;
  processNumber: string;
  targetPhase: string;
  details: {
    oldValue?: any;
    newValue?: any;
    reason?: string;
    evidenceIds?: string[];
  };
  severity: AuditSeverity;
  isReversible: boolean;
  reversalLogId?: string;      // Se foi revertido
}

export enum AuditAction {
  ANALYSIS_STARTED = 'ANALYSIS_STARTED',
  PHASE_COMPLETED = 'PHASE_COMPLETED',
  COMPLIANCE_CHECK = 'COMPLIANCE_CHECK',
  EVIDENCE_COLLECTED = 'EVIDENCE_COLLECTED',
  FINDING_LOGGED = 'FINDING_LOGGED',
  DEVIATION_DETECTED = 'DEVIATION_DETECTED',
  CORRECTION_APPLIED = 'CORRECTION_APPLIED',
  ANALYSIS_FINALIZED = 'ANALYSIS_FINALIZED'
}

export interface AuditFinding {
  id: string;
  processNumber: string;
  findingType: 'DEVIATION' | 'RISK' | 'RECOMMENDATION' | 'OBSERVATION';
  severity: AuditSeverity;
  description: string;
  affectedPhase: string;
  normativeReference: string;
  evidence: AuditEvidence[];
  rootCause: string;
  remediationPlan: {
    steps: string[];
    timeline: string;
    responsible: string;
    deadline: string;            // ISO 8601
    status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  };
  timestamp: string;
  auditorId: string;
  classification: 'ADMINISTRATIVE' | 'FINANCIAL' | 'LEGAL' | 'PROCEDURAL';
}

export interface ComplianceReport {
  id: string;
  processNumber: string;
  generatedAt: string;         // ISO 8601
  generatedBy: string;         // Auditor ID
  analysisStartDate: string;
  analysisEndDate: string;
  overallStatus: ComplianceStatus;
  overallScore: number;        // 0-100
  summary: {
    totalCheckpoints: number;
    passedCheckpoints: number;
    failedCheckpoints: number;
    findings: AuditFinding[];
  };
  detailedFindings: {
    admissibility: ComplianceCheckResult;
    prescription: ComplianceCheckResult;
    bapEligibility: ComplianceCheckResult;
    finalValidation: ComplianceCheckResult;
  };
  auditTrail: AuditLog[];
  recommendations: string[];
  nextSteps: string[];
  signatureBlock: {
    auditorName: string;
    auditorRole: string;
    timestamp: string;
    digitalSignature?: string;  // Base64
  };
}

export interface ComplianceCheckResult {
  phase: string;
  status: ComplianceStatus;
  score: number;               // 0-100
  checkpointsResults: AuditCheckpointResult[];
  applicableRules: ComplianceRule[];
  failedRules: ComplianceRule[];
  evidence: AuditEvidence[];
}

export interface AuditTrailEntry {
  timestamp: string;
  action: string;
  actor: string;
  affectedFields: string[];
  changeDetails: {
    before: any;
    after: any;
  };
  justification: string;
}

export interface ComplianceMetrics {
  processNumber: string;
  totalRules: number;
  compliantRules: number;
  nonCompliantRules: number;
  compliancePercentage: number;
  riskScore: number;           // 0-100 (100 = máximo risco)
  timelineStatus: 'ON_TRACK' | 'AT_RISK' | 'DELAYED';
  lastAuditDate: string;
  nextReviewDate: string;
}
