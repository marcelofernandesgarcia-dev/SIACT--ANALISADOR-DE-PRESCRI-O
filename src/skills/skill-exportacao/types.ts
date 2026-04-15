/**
 * SKILL 5: EXPORTAÇÃO DE RELATÓRIOS
 * Tipos e Interfaces para Geração de Documentos
 * Formatos: PDF, DOCX, XLSX
 * Data: 2026-04-15
 */

export enum ExportFormat {
  PDF = 'PDF',
  DOCX = 'DOCX',
  XLSX = 'XLSX',
  JSON = 'JSON',
  CSV = 'CSV'
}

export enum ReportType {
  FULL_ANALYSIS = 'FULL_ANALYSIS',
  PRESCRIPTION_SUMMARY = 'PRESCRIPTION_SUMMARY',
  COMPLIANCE_REPORT = 'COMPLIANCE_REPORT',
  BAP_CHECKLIST = 'BAP_CHECKLIST',
  AUDIT_TRAIL = 'AUDIT_TRAIL',
  EXECUTIVE_SUMMARY = 'EXECUTIVE_SUMMARY'
}

export interface ExportConfig {
  format: ExportFormat;
  reportType: ReportType;
  includeAppendices: boolean;          // Incluir apêndices?
  includeAuditTrail: boolean;          // Incluir trilha de auditoria?
  includeEvidence: boolean;            // Incluir evidências?
  includeCharts: boolean;              // Incluir gráficos?
  signatureRequired: boolean;          // Exigir assinatura digital?
  watermark?: string;                  // Marca d'água?
  pageOrientation: 'portrait' | 'landscape';
  pageSize: 'A4' | 'letter';
  language: 'pt-BR' | 'en-US';
  companyLogo?: string;                // Base64
  footerText?: string;
  headerText?: string;
}

export interface ExportRequest {
  processNumber: string;
  processData: any;
  analysisResult: any;
  complianceResult: any;
  quesitos?: any[];
  auditTrail?: any[];
  config: ExportConfig;
  metadata?: {
    auditorName: string;
    auditorRole: string;
    organizationName: string;
    generatedAt: string;
  };
}

export interface ExportResult {
  success: boolean;
  format: ExportFormat;
  fileName: string;
  fileSize: number;                    // em bytes
  mimeType: string;
  blob?: Blob;
  downloadUrl?: string;
  generatedAt: string;
  processingTimeMs: number;
  errors?: string[];
  warnings?: string[];
}

export interface ReportTemplate {
  id: string;
  name: string;
  reportType: ReportType;
  sections: ReportSection[];
  defaultConfig: ExportConfig;
  createdAt: string;
  updatedAt: string;
}

export interface ReportSection {
  id: string;
  title: string;
  order: number;
  type: 'TEXT' | 'TABLE' | 'CHART' | 'IMAGE' | 'CODE' | 'SIGNATURE';
  content?: string;
  dataSource?: string;                 // Caminho para dados
  optional: boolean;                   // Pode ser omitido?
  styles?: SectionStyles;
}

export interface SectionStyles {
  fontSize?: number;
  fontFamily?: string;
  fontColor?: string;
  backgroundColor?: string;
  pageBreakBefore?: boolean;
  pageBreakAfter?: boolean;
  marginTop?: number;
  marginBottom?: number;
}

export interface PDFGenerationOptions {
  title: string;
  author?: string;
  subject?: string;
  keywords?: string[];
  creator?: string;
  creationDate?: Date;
  modificationDate?: Date;
  encrypted?: boolean;
  userPassword?: string;              // Senha de usuário
  ownerPassword?: string;             // Senha de proprietário
  compression?: boolean;
  quality?: 'low' | 'medium' | 'high';
}

export interface DOCXGenerationOptions {
  title: string;
  author?: string;
  subject?: string;
  keywords?: string[];
  company?: string;
  manager?: string;
  category?: string;
  comments?: string;
  imageCompression?: boolean;
  styleTemplate?: string;             // Template de estilos
}

export interface ExcelExportOptions {
  sheetName: string;
  autoFilter: boolean;
  freezePane?: { row: number; col: number };
  columnWidths?: number[];
  headerStyle?: {
    bold: boolean;
    bgColor: string;
    fontColor: string;
  };
}

export interface SignatureBlock {
  signatory: string;                  // Nome do signatário
  title: string;                      // Cargo/Título
  date?: string;                      // Data da assinatura
  location?: string;                  // Local
  digitalSignature?: string;          // Base64 da assinatura digital
  timestamp?: string;                 // Timestamp da assinatura
  certificateNumber?: string;         // Número do certificado digital
}

export interface DocumentMetadata {
  title: string;
  author: string;
  subject: string;
  keywords: string[];
  creationDate: string;               // ISO 8601
  modificationDate: string;           // ISO 8601
  generator: string;                  // "SIACT v7.9.6"
  revision: number;
  language: string;
}

export interface ExportHistory {
  id: string;
  processNumber: string;
  exportDate: string;                 // ISO 8601
  format: ExportFormat;
  reportType: ReportType;
  fileName: string;
  fileSize: number;
  exportedBy: string;
  exportedTo?: string;                // Email ou local
  status: 'SUCCESS' | 'PARTIAL' | 'FAILED';
  errorMessage?: string;
}

export interface BrandingConfig {
  companyName: string;
  companyLogo?: string;               // Base64
  primaryColor: string;               // Hex
  secondaryColor: string;             // Hex
  footerText: string;
  footerImageUrl?: string;
  signatureImageUrl?: string;
  reportTitle: string;
}

export interface ReportValidation {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  missingRequiredSections: string[];
  totalPages?: number;
  estimatedFileSize?: number;
}
