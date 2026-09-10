// Arquivo: src/skills/skill-prescricao/types.ts
// Tipos refatorados para o domínio de Tomada de Contas (SIACT)

export enum PrescriptionPhase {
  RECEIPT = 'RECEIPT',
  DOCUMENTATION = 'DOCUMENTATION',
  EXTRACTION = 'EXTRACTION',
  VALIDATION = 'VALIDATION',
  PRESCRIPTION = 'PRESCRIPTION',
  BAP_REVIEW = 'BAP_REVIEW',
  DECISION = 'DECISION'
}

export interface PrescriptionResult {
  id: string;
  processNumber: string;
  responsavelId: string;
  auditorId: string;
  valorDebito: number;
  status: PrescriptionPhase;
  validationErrors: string[];
  qualityScore: QualityScore;
  auditTrail: AuditTrail[];
  timeline: TimelineEvent[];
}

export interface TimelineEvent {
  date: Date;
  phase: PrescriptionPhase | string;
  description: string;
}

export interface AuditTrail {
  userId: string;
  action: string;
  timestamp: Date;
  details: string;
}

export interface QualityScore {
  overall: number;
  extractionAccuracy: number;
  validationCompleteness: number;
}
