/**
 * SKILL 2: EXPORTAÇÃO CENTRALIZADA
 * Ponto de entrada para a Skill PDF
 */

export { PDFProcessor, pdfProcessor } from './pdf-processor';
export {
  validateOCRQuality,
  validateField,
  validateExtractedData,
  normalizeFieldValue,
  generateValidationReport
} from './pdf-validator';
export {
  cachePDFResult,
  getCachedPDFResult,
  deleteCachedPDFResult,
  listCachedPDFs,
  clearExpiredCache,
  getCacheStatistics
} from './pdf-cache';
export {
  calculateChecksum,
  normalizeText,
  extractProcessNumber,
  extractCurrencyValue,
  formatCurrency,
  extractDate,
  daysBetween,
  yearsBetween,
  isValidISO8601Date,
  sanitizeText,
  getTextLines,
  findLineWithPattern,
  countWords,
  generateCacheId,
  blobToArrayBuffer,
  formatDuration
} from './utils';
export {
  logAuditEvent,
  getAuditLogs,
  filterAuditLogsByDate,
  filterAuditLogsByOperation,
  generateAuditReport,
  cleanupOldAuditLogs,
  exportAuditLogsAsJSON,
  exportAuditLogsAsCSV
} from './audit-logger';
export type {
  PDFMetadata,
  PDFPage,
  ExtractedField,
  ProcessDataExtracted,
  PDFProcessingResult,
  PDFProcessingError,
  OCRResult,
  OCRTextBlock,
  PDFCacheEntry,
  PDFValidationRule,
  TimelineMarker
} from './types';
