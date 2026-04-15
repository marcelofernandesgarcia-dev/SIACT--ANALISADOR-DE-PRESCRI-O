/**
 * SKILL 5: EXPORTADOR PDF
 * Geração de PDFs com jsPDF
 */

import jsPDF from 'jspdf';
import { ExportRequest, ExportResult, PDFGenerationOptions } from './types';

export class PDFExporter {
  private doc: jsPDF;
  private pageWidth: number;
  private pageHeight: number;
  private margin: number = 15;
  private yPosition: number;

  constructor(options: PDFGenerationOptions, pageSize: 'A4' | 'letter' = 'A4') {
    this.doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: pageSize,
      compress: options.compression ?? true,
    });
    
    // Set properties manually since they are not in the constructor options
    this.doc.setProperties({
      title: options.title,
      author: options.author,
      subject: options.subject,
      keywords: options.keywords?.join(', '),
      creator: options.creator || 'SIACT v7.9.6'
    });

    this.pageWidth = this.doc.internal.pageSize.getWidth();
    this.pageHeight = this.doc.internal.pageSize.getHeight();
    this.yPosition = this.margin;
  }

  /**
   * Adicionar página se necessário
   */
  private ensureSpace(heightNeeded: number): void {
    if (this.yPosition + heightNeeded > this.pageHeight - this.margin) {
      this.addPage();
    }
  }

  /**
   * Adicionar nova página
   */
  private addPage(): void {
    this.doc.addPage();
    this.yPosition = this.margin;
  }

  /**
   * Adicionar texto
   */
  addText(text: string, fontSize: number = 12, isBold: boolean = false): void {
    this.doc.setFont('helvetica', isBold ? 'bold' : 'normal');
    this.doc.setFontSize(fontSize);

    const lines = this.doc.splitTextToSize(text, this.pageWidth - 2 * this.margin);
    const lineHeight = fontSize / 2.5;

    this.ensureSpace(lines.length * lineHeight);

    this.doc.text(lines, this.margin, this.yPosition);
    this.yPosition += lines.length * lineHeight + 5;
  }

  /**
   * Adicionar título
   */
  addTitle(title: string): void {
    this.addText(title, 18, true);
    this.yPosition += 5;
  }

  /**
   * Adicionar subtítulo
   */
  addSubtitle(subtitle: string): void {
    this.addText(subtitle, 14, true);
    this.yPosition += 3;
  }

  /**
   * Adicionar seção
   */
  addSection(title: string): void {
    this.ensureSpace(10);
    this.doc.setDrawColor(0, 0, 0);
    this.doc.line(this.margin, this.yPosition, this.pageWidth - this.margin, this.yPosition);
    this.yPosition += 3;

    this.addText(title, 12, true);
    this.doc.setDrawColor(0, 0, 0);
    this.doc.line(this.margin, this.yPosition - 2, this.pageWidth - this.margin, this.yPosition - 2);
  }

  /**
   * Adicionar tabela
   */
  addTable(headers: string[], rows: any[][]): void {
    const colWidth = (this.pageWidth - 2 * this.margin) / headers.length;
    const rowHeight = 8;

    this.ensureSpace((rows.length + 1) * rowHeight + 10);

    // Headers
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFillColor(220, 220, 220);
    this.doc.setFontSize(9);

    let xPos = this.margin;
    for (const header of headers) {
      this.doc.rect(xPos, this.yPosition, colWidth, rowHeight, 'F');
      this.doc.text(header, xPos + 2, this.yPosition + rowHeight - 1);
      xPos += colWidth;
    }

    this.yPosition += rowHeight;

    // Rows
    this.doc.setFont('helvetica', 'normal');
    for (const row of rows) {
      xPos = this.margin;
      for (const cell of row) {
        this.doc.rect(xPos, this.yPosition, colWidth, rowHeight);
        const cellText = String(cell).substring(0, 30);
        this.doc.text(cellText, xPos + 2, this.yPosition + rowHeight - 1);
        xPos += colWidth;
      }
      this.yPosition += rowHeight;
    }

    this.yPosition += 5;
  }

  /**
   * Adicionar lista com bullets
   */
  addBulletList(items: string[]): void {
    const bulletSize = 9;
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(bulletSize);

    for (const item of items) {
      this.ensureSpace(8);
      this.doc.text(`• ${item}`, this.margin + 5, this.yPosition);
      this.yPosition += 7;
    }

    this.yPosition += 3;
  }

  /**
   * Adicionar campo chave-valor
   */
  addKeyValue(key: string, value: string): void {
    this.ensureSpace(7);
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(10);
    this.doc.text(`${key}:`, this.margin, this.yPosition);

    this.doc.setFont('helvetica', 'normal');
    this.doc.text(value, this.margin + 50, this.yPosition);

    this.yPosition += 7;
  }

  /**
   * Adicionar assinatura
   */
  addSignatureBlock(
    signatoryName: string,
    title: string,
    date: string = new Date().toLocaleDateString('pt-BR')
  ): void {
    this.ensureSpace(30);

    this.yPosition += 20;

    // Linha de assinatura
    this.doc.setDrawColor(0, 0, 0);
    this.doc.line(
      this.margin,
      this.yPosition,
      this.margin + 60,
      this.yPosition
    );

    this.yPosition += 5;

    // Nome
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(11);
    this.doc.text(signatoryName, this.margin, this.yPosition);
    this.yPosition += 5;

    // Cargo
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(9);
    this.doc.text(title, this.margin, this.yPosition);
    this.yPosition += 5;

    // Data
    this.doc.setFont('helvetica', 'italic');
    this.doc.text(date, this.margin, this.yPosition);
  }

  /**
   * Adicionar rodapé
   */
  addFooter(text: string): void {
    this.doc.setFont('helvetica', 'italic');
    this.doc.setFontSize(8);
    this.doc.text(text, this.margin, this.pageHeight - 10);
  }

  /**
   * Adicionar cabeçalho
   */
  addHeader(text: string, logo?: string): void {
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(11);
    this.doc.text(text, this.margin, 10);

    if (logo) {
      // Adicionar logo (Base64)
      this.doc.addImage(logo, 'PNG', this.pageWidth - 40, 5, 30, 30);
    }

    this.doc.setDrawColor(0, 0, 0);
    this.doc.line(this.margin, 15, this.pageWidth - this.margin, 15);

    this.yPosition = 25;
  }

  /**
   * Gerar PDF e retornar Blob
   */
  async generate(): Promise<Blob> {
    return this.doc.output('blob');
  }

  /**
   * Salvar PDF em arquivo
   */
  async save(fileName: string): Promise<void> {
    this.doc.save(fileName);
  }

  /**
   * Obter arquivo como Base64
   */
  async getBase64(): Promise<string> {
    return this.doc.output('datauristring').split(',')[1];
  }

  /**
   * Obter página atual
   */
  getCurrentPage(): number {
    return (this.doc.internal as any).pages.length - 1;
  }

  /**
   * Obter total de páginas (aproximado)
   */
  getEstimatedPages(): number {
    return (this.doc.internal as any).pages.length;
  }
}

/**
 * Função auxiliar para gerar PDF completo de análise
 */
export async function generateAnalysisPDF(
  request: ExportRequest
): Promise<ExportResult> {
  const startTime = Date.now();

  try {
    const exporter = new PDFExporter(
      {
        title: `Análise de Prescrição - ${request.processNumber}`,
        author: request.metadata?.auditorName || 'SIACT',
        subject: 'Análise de Prescrição de Débito Público',
        keywords: ['prescrição', 'análise', 'TCU', request.processNumber],
        creator: 'SIACT v7.9.6',
        compression: true
      },
      request.config.pageSize
    );

    // Cabeçalho
    if (request.metadata?.organizationName) {
      exporter.addHeader(request.metadata.organizationName, request.config.companyLogo);
    }

    // Título
    exporter.addTitle('ANÁLISE DE PRESCRIÇÃO');
    exporter.addSubtitle(`Processo: ${request.processNumber}`);

    // Seção 1: Informações Básicas
    exporter.addSection('1. INFORMAÇÕES DO PROCESSO');
    exporter.addKeyValue('Processo', request.processNumber);
    exporter.addKeyValue('Valor', `R$ ${request.processData.debtValue?.toLocaleString('pt-BR') || 'N/A'}`);
    exporter.addKeyValue('Data do Fato', request.processData.dateOfFact || 'N/A');
    exporter.addKeyValue('Credor', request.processData.creditorName || 'N/A');
    exporter.addKeyValue('Devedor', request.processData.debitorName || 'N/A');

    // Seção 2: Resultado da Análise
    if (request.analysisResult) {
      exporter.addSection('2. RESULTADO DA ANÁLISE');

      if (request.analysisResult.prescription) {
        exporter.addKeyValue(
          'Status de Prescrição',
          request.analysisResult.prescription.status || 'DESCONHECIDO'
        );
        exporter.addBulletList(
          request.analysisResult.prescription.details || []
        );
      }

      if (request.analysisResult.admissibility) {
        exporter.addKeyValue(
          'Admissibilidade',
          request.analysisResult.admissibility.passed ? 'APROVADA' : 'REJEITADA'
        );
      }
    }

    // Seção 3: Compliance
    if (request.complianceResult) {
      exporter.addSection('3. RESULTADO DE COMPLIANCE');
      exporter.addKeyValue(
        'Status de Compliance',
        request.complianceResult.overallStatus || 'DESCONHECIDO'
      );
      exporter.addKeyValue(
        'Score de Compliance',
        `${request.complianceResult.overallScore || 0}%`
      );

      if (request.complianceResult.summary?.findings?.length > 0) {
        exporter.addSubtitle('Achados Identificados:');
        exporter.addBulletList(
          request.complianceResult.summary.findings.map(
            (f: any) => `${f.findingType}: ${f.description}`
          )
        );
      }
    }

    // Seção 4: Quesitos (se incluído)
    if (request.config.includeEvidence && request.quesitos && request.quesitos.length > 0) {
      exporter.addSection('4. QUESITOS TÉCNICOS');
      const quesitoHeaders = ['Nº', 'Título', 'Tipo', 'Severidade'];
      const quesitoRows = request.quesitos.map((q, idx) => [
        String(idx + 1),
        q.title?.substring(0, 30) || '',
        q.type || '',
        q.severity || ''
      ]);
      exporter.addTable(quesitoHeaders, quesitoRows);
    }

    // Seção 5: Trilha de Auditoria (se incluída)
    if (request.config.includeAuditTrail && request.auditTrail && request.auditTrail.length > 0) {
      exporter.addSection('5. TRILHA DE AUDITORIA');
      const auditHeaders = ['Timestamp', 'Ação', 'Auditor'];
      const auditRows = request.auditTrail.slice(0, 10).map((log: any) => [
        new Date(log.timestamp).toLocaleDateString('pt-BR'),
        log.action || '',
        log.auditorId || ''
      ]);
      exporter.addTable(auditHeaders, auditRows);
    }

    // Assinatura
    exporter.addSignatureBlock(
      request.metadata?.auditorName || 'Auditor',
      request.metadata?.auditorRole || 'Cargo',
      new Date().toLocaleDateString('pt-BR')
    );

    // Rodapé
    exporter.addFooter(`Gerado por SIACT v7.9.6 - ${new Date().toLocaleDateString('pt-BR')}`);

    // Gerar Blob
    const blob = await exporter.generate();

    const result: ExportResult = {
      success: true,
      format: request.config.format,
      fileName: `SIACT_Analise_${request.processNumber}_${Date.now()}.pdf`,
      fileSize: blob.size,
      mimeType: 'application/pdf',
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
      mimeType: 'application/pdf',
      generatedAt: new Date().toISOString(),
      processingTimeMs: Date.now() - startTime,
      errors: [error.message]
    };
  }
}
