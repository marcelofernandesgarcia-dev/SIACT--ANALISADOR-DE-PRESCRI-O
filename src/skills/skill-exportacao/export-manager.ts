/**
 * SKILL 5: GERENCIADOR DE EXPORTAÇÃO
 * Orquestrador de exportações em múltiplos formatos
 */

import { ExportFormat, ExportRequest, ExportResult, ExportHistory, ReportType } from './types';
import { generateAnalysisPDF } from './pdf-exporter';
import { generateAnalysisDOCX } from './docx-exporter';
import { generateAnalysisExcel } from './excel-exporter';

const EXPORT_HISTORY_KEY = 'siact_export_history';

/**
 * Classe gerenciadora de exportações
 */
export class ExportManager {
  /**
   * Exportar em formato especificado
   */
  async export(
    request: ExportRequest,
    onProgress?: (msg: string) => void
  ): Promise<ExportResult> {
    onProgress?.(`📤 Preparando exportação em ${request.config.format}...`);

    try {
      let result: ExportResult;

      switch (request.config.format) {
        case ExportFormat.PDF:
          result = await generateAnalysisPDF(request);
          break;

        case ExportFormat.DOCX:
          result = await generateAnalysisDOCX(request);
          break;

        case ExportFormat.XLSX:
          result = await generateAnalysisExcel(request);
          break;

        case ExportFormat.JSON:
          result = await this.exportJSON(request);
          break;

        case ExportFormat.CSV:
          result = await this.exportCSV(request);
          break;

        default:
          throw new Error(`Formato desconhecido: ${request.config.format}`);
      }

      // Registrar no histórico
      if (result.success) {
        await this.recordExportHistory(request.processNumber, result);
        onProgress?.(`✅ Exportação concluída: ${result.fileName}`);
      }

      return result;
    } catch (error: any) {
      onProgress?.(`❌ Erro na exportação: ${error.message}`);
      return {
        success: false,
        format: request.config.format,
        fileName: '',
        fileSize: 0,
        mimeType: '',
        generatedAt: new Date().toISOString(),
        processingTimeMs: 0,
        errors: [error.message]
      };
    }
  }

  /**
   * Exportar como JSON
   */
  private async exportJSON(request: ExportRequest): Promise<ExportResult> {
    try {
      const data = {
        processNumber: request.processNumber,
        processData: request.processData,
        analysisResult: request.analysisResult,
        complianceResult: request.complianceResult,
        quesitos: request.quesitos,
        exportedAt: new Date().toISOString()
      };

      const jsonString = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });

      return {
        success: true,
        format: ExportFormat.JSON,
        fileName: `SIACT_Analise_${request.processNumber}_${Date.now()}.json`,
        fileSize: blob.size,
        mimeType: 'application/json',
        blob,
        generatedAt: new Date().toISOString(),
        processingTimeMs: 0
      };
    } catch (error: any) {
      return {
        success: false,
        format: ExportFormat.JSON,
        fileName: '',
        fileSize: 0,
        mimeType: 'application/json',
        generatedAt: new Date().toISOString(),
        processingTimeMs: 0,
        errors: [error.message]
      };
    }
  }

  /**
   * Exportar como CSV
   */
  private async exportCSV(request: ExportRequest): Promise<ExportResult> {
    try {
      let csv = 'Campo,Valor\n';

      csv += `"Processo","${request.processNumber}"\n`;
      csv += `"Valor do Débito","${request.processData.debtValue?.toLocaleString('pt-BR') || 'N/A'}"\n`;
      csv += `"Data do Fato","${request.processData.dateOfFact || 'N/A'}"\n`;
      csv += `"Credor","${request.processData.creditorName || 'N/A'}"\n`;
      csv += `"Devedor","${request.processData.debitorName || 'N/A'}"\n`;
      csv += `"Status Prescrição","${request.analysisResult?.prescription?.status || 'N/A'}"\n`;
      csv += `"Score Compliance","${request.complianceResult?.overallScore || 0}%"\n`;

      const blob = new Blob([csv], { type: 'text/csv' });

      return {
        success: true,
        format: ExportFormat.CSV,
        fileName: `SIACT_Analise_${request.processNumber}_${Date.now()}.csv`,
        fileSize: blob.size,
        mimeType: 'text/csv',
        blob,
        generatedAt: new Date().toISOString(),
        processingTimeMs: 0
      };
    } catch (error: any) {
      return {
        success: false,
        format: ExportFormat.CSV,
        fileName: '',
        fileSize: 0,
        mimeType: 'text/csv',
        generatedAt: new Date().toISOString(),
        processingTimeMs: 0,
        errors: [error.message]
      };
    }
  }

  /**
   * Registrar no histórico de exportações
   */
  async recordExportHistory(
    processNumber: string,
    result: ExportResult,
    exportedBy: string = 'SYSTEM'
  ): Promise<void> {
    try {
      const history = localStorage.getItem(EXPORT_HISTORY_KEY);
      const allHistory: ExportHistory[] = history ? JSON.parse(history) : [];

      const entry: ExportHistory = {
        id: `export-${Date.now()}`,
        processNumber,
        exportDate: new Date().toISOString(),
        format: result.format,
        reportType: ReportType.FULL_ANALYSIS,
        fileName: result.fileName,
        fileSize: result.fileSize,
        exportedBy,
        status: result.success ? 'SUCCESS' : 'FAILED',
        errorMessage: result.errors?.join('; ')
      };

      allHistory.push(entry);

      // Manter últimos 100 registros
      const recentHistory = allHistory.slice(-100);

      localStorage.setItem(EXPORT_HISTORY_KEY, JSON.stringify(recentHistory));

      console.log(`✅ Exportação registrada: ${entry.id}`);
    } catch (error) {
      console.error('❌ Erro ao registrar histórico:', error);
    }
  }

  /**
   * Obter histórico de exportações
   */
  getExportHistory(processNumber?: string): ExportHistory[] {
    try {
      const history = localStorage.getItem(EXPORT_HISTORY_KEY);
      const allHistory: ExportHistory[] = history ? JSON.parse(history) : [];

      if (processNumber) {
        return allHistory.filter(h => h.processNumber === processNumber);
      }

      return allHistory;
    } catch (error) {
      console.error('❌ Erro ao recuperar histórico:', error);
      return [];
    }
  }

  /**
   * Baixar arquivo
   */
  downloadFile(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = fileName;
    link.click();

    URL.revokeObjectURL(url);
  }

  /**
   * Enviar por email (mock)
   */
  async sendByEmail(
    result: ExportResult,
    email: string,
    recipientName: string
  ): Promise<{ success: boolean; message: string }> {
    try {
      // Em produção, isso chamaria um backend endpoint
      console.log(`📧 Enviando ${result.fileName} para ${email}...`);

      return {
        success: true,
        message: `Arquivo enviado para ${email}`
      };
    } catch (error: any) {
      return {
        success: false,
        message: `Erro ao enviar: ${error.message}`
      };
    }
  }
}

export const exportManager = new ExportManager();
