// Arquivo: src/skills/skill-prescricao/index.ts

// Exportar todos os tipos e interfaces do módulo
export * from './types';
export type { ValidationResult } from './validation';
export type { ValidationResultExtended } from './validator';
export type { TimelineEventForUI } from './timeline';
export type { Analysis, AuditLog } from './local-storage';
export type { AuditEntry } from './audit';

// Exportar funções principais de cada arquivo
export {
  validatePrescription,
  calculatePrescriptionDeadline,
  checkPrescriptionStatus,
} from './validator';

export {
  validateProcessData,
  validateDateFormat,
  validateMonetaryValue,
  validateRequiredFields,
  calculateDataCompleteness,
  generateValidationFlags,
} from './validation';

export {
  generateTimelineForUI,
  calculateDaysBetween,
  calculateYearsBetween,
  formatDateBR,
  sortEventsByDate,
  addConfidenceScores,
} from './timeline';

export {
  initializeLocalDatabase,
  saveAnalysisLocally,
  getAnalysisFromLocal,
  getAllAnalyses,
  deleteAnalysis,
  clearOldAnalyses,
  getLocalDatabaseStats,
} from './local-storage';

export {
  logAuditEntry,
  generateAuditTrail,
  getAuditHistory,
  filterByNormative,
  generateAuditReport,
  exportAuditLog,
} from './audit';

/*
Exemplo de uso:

import { validatePrescription, generateTimelineForUI } from './src/skills/skill-prescricao';
import { ProcessData } from './src/types';

const dadosProcesso: ProcessData = { ... };
const resultado = validatePrescription(dadosProcesso);
const timeline = generateTimelineForUI(new Date(), [], new Date(), {});
console.log('Prescrição válida:', !resultado.isPrescribed);
console.log('Timeline:', timeline);
*/
