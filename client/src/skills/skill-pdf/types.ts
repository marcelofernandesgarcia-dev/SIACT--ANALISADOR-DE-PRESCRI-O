/**
 * SKILL 2: PROCESSADOR PDF + OCR
 * Tipos e Interfaces para Processamento de PDFs
 * Foco: Qualidade > Quantidade | Rigor nas Leituras OCR
 * Data: 2026-04-15
 */

export enum PDFValidationStatus {
  PENDING = 'PENDING',
  VALID = 'VALID',
  INVALID = 'INVALID',
  PARTIAL = 'PARTIAL',
  OCR_REQUIRED = 'OCR_REQUIRED'
}

export enum OCRConfidenceLevel {
  HIGH = 'HIGH',       // 95-100%
  MEDIUM = 'MEDIUM',   // 80-95%
  LOW = 'LOW',         // 60-80%
  CRITICAL = 'CRITICAL' // < 60% (requer revisão humana)
}

export interface PDFMetadata {
  fileName: string;
  fileSize: number;              // em bytes
  uploadedAt: string;            // ISO 8601
  pageCount: number;
  isScanned: boolean;            // PDF com imagens?
  extractionMethod: 'TEXT' | 'OCR' | 'HYBRID';
  validationStatus: PDFValidationStatus;
  qualityScore: number;          // 0-100
  checksum: string;              // SHA-256 para integridade
}

export interface PDFPage {
  pageNumber: number;
  text: string;                  // Texto extraído
  confidence: number;            // 0-100 (OCR)
  ocrDetails?: {
    wordsDetected: number;
    linesDetected: number;
    avgConfidence: number;
    timeMs: number;
  };
  images: {
    count: number;
    hasText: boolean;
  };
  coordinates: {
    width: number;
    height: number;
    dpi: number;
  };
  hasMarkers: boolean;           // Marcas d'água, selos?
}

export interface ExtractedField {
  fieldName: string;
  value: string;
  confidence: number;            // 0-100 (OCR confidence)
  location: {
    pageNumber: number;
    x: number;
    y: number;
    width: number;
    height: number;
  };
  validationStatus: 'VALID' | 'INVALID' | 'AMBIGUOUS';
  validationErrors?: string[];
  suggestedCorrection?: string;
}

export interface ProcessDataExtracted {
  processNumber?: string;
  eTceNumber?: string;
  debtValue?: number;
  dateOfFact?: string;
  creditorName?: string;
  debitorName?: string;
  objectOfDebt?: string;
  extractedFields: ExtractedField[];
  rawText: string;
  metaData: PDFMetadata;
  extractionTimestamp: string;   // ISO 8601
  qualityAssurance: {
    manualReviewRequired: boolean;
    criticalFieldsMissing: string[];
    ambiguousFields: string[];
  };
}

export interface PDFProcessingResult {
  success: boolean;
  data?: ProcessDataExtracted;
  errors: PDFProcessingError[];
  warnings: string[];
  timeline: {
    uploadTime: number;
    extractionTime: number;
    ocrTime: number;
    validationTime: number;
    totalTime: number;
  };
  auditLog: {
    timestamp: string;
    operation: string;
    status: 'SUCCESS' | 'PARTIAL_SUCCESS' | 'FAILURE';
    details: any;
  };
}

export interface PDFProcessingError {
  code: 'INVALID_FORMAT' | 'CORRUPTED' | 'EXTRACTION_FAILED' | 'OCR_FAILED' | 'VALIDATION_FAILED' | 'UNKNOWN';
  message: string;
  pageNumber?: number;
  severity: 'ERROR' | 'WARNING' | 'INFO';
  recoverable: boolean;
}

export interface OCRResult {
  pageNumber: number;
  text: string;
  confidence: number;            // 0-100
  blocks: OCRTextBlock[];
  language: string;              // 'por', 'eng', etc
  processingTimeMs: number;
}

export interface OCRTextBlock {
  text: string;
  confidence: number;
  boundingBox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  language: string;
  fontSize?: number;
  fontFamily?: string;
}

export interface PDFCacheEntry {
  id: string;                    // UUID
  fileHash: string;              // SHA-256
  fileName: string;
  cachedAt: string;              // ISO 8601
  expiresAt: string;             // ISO 8601
  processingResult: PDFProcessingResult;
  indexedDbKey: string;          // Chave para IndexedDB
}

export interface PDFValidationRule {
  fieldName: string;
  required: boolean;
  dataType: 'string' | 'number' | 'date' | 'currency' | 'processNumber' | 'eTceNumber';
  minLength?: number;
  maxLength?: number;
  pattern?: RegExp;
  normalizer?: (value: string) => string;
  validator?: (value: any) => boolean;
  errorMessage: string;
  normativeReference?: string;   // Ex: "IN TCU 98/2024"
}

export interface TimelineMarker {
  type: 'EVENT' | 'DOCUMENT' | 'DATE_EXTRACTED' | 'VALIDATION_CHECKPOINT';
  pageNumber: number;
  content: string;
  confidence: number;
  timestamp: string;
  extractedValue?: any;
}
