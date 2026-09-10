/**
 * SKILL 5: EXPORTADOR EXCEL
 * Geração de planilhas com XLSX
 */

import * as XLSX from 'xlsx';
import { ExportRequest, ExportResult, ExcelExportOptions } from './types';

export class ExcelExporter {
  private workbook: XLSX.WorkBook;
  private currentSheet: any[] = [];
  private sheetName: string;
  private options: ExcelExportOptions;

  constructor(sheetName: string, options?: Partial<ExcelExportOptions>) {
    this.workbook = XLSX.utils.book_new();
    this.sheetName = sheetName;
    this.options = {
      sheetName,
      autoFilter: options?.autoFilter ?? true,
      freezePane: options?.freezePane,
      columnWidths: options?.columnWidths,
      headerStyle: options?.headerStyle ?? {
        bold: true,
        bgColor: 'CCCCCC',
        fontColor: '000000'
      }
    };
  }

  /**
   * Adicionar cabeçalhos
   */
  addHeaders(headers: string[]): void {
    this.currentSheet.push(headers);
  }

  /**
   * Adicionar linha de dados
   */
  addRow(data: any[]): void {
    this.currentSheet.push(data);
  }

  /**
   * Adicionar múltiplas linhas
   */
  addRows(rows: any[][]): void {
    this.currentSheet.push(...rows);
  }

  /**
   * Gerar planilha
   */
  async generate(): Promise<Blob> {
    const ws = XLSX.utils.aoa_to_sheet(this.currentSheet);

    // Auto filter
    if (this.options.autoFilter) {
      ws['!autofilter'] = { ref: `A1:${String.fromCharCode(65 + this.currentSheet[0].length - 1)}${this.currentSheet.length}` };
    }

    // Column widths
    if (this.options.columnWidths) {
      ws['!cols'] = this.options.columnWidths.map(w => ({ wch: w }));
    }

    // Freeze pane
    if (this.options.freezePane) {
      ws['!freeze'] = {
        xSplit: this.options.freezePane.col,
        ySplit: this.options.freezePane.row
      };
    }

    XLSX.utils.book_append_sheet(this.workbook, ws, this.sheetName);

    // Gerar XLSX
    const excelBuffer = XLSX.write(this.workbook, { bookType: 'xlsx', type: 'array' });
    return new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
}

/**
 * Função auxiliar para gerar XLSX de análise
 */
export async function generateAnalysisExcel(
  request: ExportRequest
): Promise<ExportResult> {
  const startTime = Date.now();

  try {
    const exporter = new ExcelExporter('Análise', {
      autoFilter: true,
      freezePane: { row: 1, col: 0 },
      columnWidths: [15, 20, 20, 15, 30]
    });

    // Aba 1: Resumo
    const resumoHeaders = ['Campo', 'Valor'];
    exporter.addHeaders(resumoHeaders);
    exporter.addRow(['Processo', request.processNumber]);
    exporter.addRow(['Valor do Débito', `R$ ${request.processData.debtValue?.toLocaleString('pt-BR') || 'N/A'}`]);
    exporter.addRow(['Data do Fato', request.processData.dateOfFact || 'N/A']);
    exporter.addRow(['Credor', request.processData.creditorName || 'N/A']);
    exporter.addRow(['Devedor', request.processData.debitorName || 'N/A']);
    exporter.addRow(['Status Prescrição', request.analysisResult?.prescription?.status || 'N/A']);
    exporter.addRow(['Score Compliance', `${request.complianceResult?.overallScore || 0}%`]);

    // Gerar Blob
    const blob = await exporter.generate();

    const result: ExportResult = {
      success: true,
      format: request.config.format,
      fileName: `SIACT_Analise_${request.processNumber}_${Date.now()}.xlsx`,
      fileSize: blob.size,
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      blob,
      generatedAt: new Date().toISOString(),
      processingTimeMs: Date.now() - startTime
    };

    return result;
  } catch (error: any) {
    return {
      success: false,
      format: request.config.format,
      fileName: '',
      fileSize: 0,
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      generatedAt: new Date().toISOString(),
      processingTimeMs: Date.now() - startTime,
      errors: [error.message]
    };
  }
}
