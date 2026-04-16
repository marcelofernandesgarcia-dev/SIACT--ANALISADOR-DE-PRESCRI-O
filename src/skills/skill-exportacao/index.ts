/**
 * SKILL 5: EXPORTAÇÃO CENTRALIZADA
 * Ponto de entrada para a Skill Exportação
 */

export { PDFExporter, generateAnalysisPDF } from './pdf-exporter';
export { DOCXExporter, generateAnalysisDOCX } from './docx-exporter';
export { ExcelExporter, generateAnalysisExcel } from './excel-exporter';
export { ExportManager, exportManager } from './export-manager';
export { ExportFormat, ReportType } from './types';
export type {
  ExportConfig,
  ExportRequest,
  ExportResult,
  ReportTemplate,
  ReportSection,
  SectionStyles,
  PDFGenerationOptions,
  DOCXGenerationOptions,
  ExcelExportOptions,
  SignatureBlock,
  DocumentMetadata,
  ExportHistory,
  BrandingConfig,
  ReportValidation
} from './types';
