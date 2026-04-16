/**
 * SKILL 5: EXPORTADOR DOCX
 * Geração de Word com docx library
 */

import { Document, Packer, Paragraph, Table, TableRow, TableCell, TextRun, PageBreak, BorderStyle, HeadingLevel, AlignmentType } from 'docx';
import { ExportRequest, ExportResult, DOCXGenerationOptions } from './types';

export class DOCXExporter {
  private sections: (Paragraph | Table)[] = [];
  private options: DOCXGenerationOptions;

  constructor(options: DOCXGenerationOptions) {
    this.options = options;
  }

  /**
   * Adicionar parágrafo
   */
  addParagraph(
    text: string,
    options?: {
      bold?: boolean;
      fontSize?: number;
      heading?: any;
      alignment?: any;
      spacing?: { line: number; after: number };
    }
  ): void {
    const paragraph = new Paragraph({
      text,
      heading: options?.heading,
      alignment: options?.alignment ?? AlignmentType.LEFT,
      spacing: options?.spacing ?? { line: 240, after: 120 }
    });

    this.sections.push(paragraph);
  }

  /**
   * Adicionar título
   */
  addTitle(title: string): void {
    this.addParagraph(title, {
      bold: true,
      fontSize: 18,
      alignment: AlignmentType.CENTER,
      spacing: { line: 240, after: 240 }
    });
  }

  /**
   * Adicionar subtítulo
   */
  addSubtitle(subtitle: string): void {
    this.addParagraph(subtitle, {
      bold: true,
      fontSize: 14,
      heading: HeadingLevel.HEADING_1,
      spacing: { line: 240, after: 120 }
    });
  }

  /**
   * Adicionar seção
   */
  addSection(title: string): void {
    this.addParagraph(title, {
      bold: true,
      fontSize: 12,
      heading: HeadingLevel.HEADING_2,
      spacing: { line: 240, after: 120 }
    });
  }

  /**
   * Adicionar tabela
   */
  addTable(headers: string[], rows: any[][]): void {
    const headerCells = headers.map(
      h => new TableCell({
        children: [new Paragraph(h)],
        shading: { fill: 'CCCCCC' }
      })
    );

    const bodyRows = rows.map(
      row => new TableRow({
        children: row.map(
          cell => new TableCell({
            children: [new Paragraph(String(cell))]
          })
        )
      })
    );

    const table = new Table({
      rows: [
        new TableRow({ children: headerCells }),
        ...bodyRows
      ]
    });

    this.sections.push(table);
  }

  /**
   * Adicionar lista com bullets
   */
  addBulletList(items: string[]): void {
    for (const item of items) {
      this.sections.push(
        new Paragraph({
          text: item,
          bullet: {
            level: 0
          },
          spacing: { line: 240, after: 120 }
        })
      );
    }
  }

  /**
   * Adicionar campo chave-valor
   */
  addKeyValue(key: string, value: string): void {
    this.sections.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `${key}: `,
            bold: true
          }),
          new TextRun(value)
        ],
        spacing: { line: 240, after: 120 }
      })
    );
  }

  /**
   * Adicionar quebra de página
   */
  addPageBreak(): void {
    this.sections.push(new Paragraph({ children: [new PageBreak()] }));
  }

  /**
   * Gerar documento
   */
  async generate(): Promise<Blob> {
    const doc = new Document({
      sections: [{
        properties: {},
        children: this.sections
      }]
    });

    const blob = await Packer.toBlob(doc);
    return blob;
  }
}

/**
 * Função auxiliar para gerar DOCX completo de análise
 */
export async function generateAnalysisDOCX(
  request: ExportRequest
): Promise<ExportResult> {
  const startTime = Date.now();

  try {
    const exporter = new DOCXExporter({
      title: `Análise de Prescrição - ${request.processNumber}`,
      author: request.metadata?.auditorName || 'SIACT',
      subject: 'Análise de Prescrição de Débito Público',
      keywords: ['prescrição', 'análise', 'TCU'],
      company: request.metadata?.organizationName,
      category: 'Análise Financeira'
    });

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

    // Seção 4: Quesitos
    if (request.config.includeEvidence && request.quesitos && request.quesitos.length > 0) {
      exporter.addPageBreak();
      exporter.addSection('4. QUESITOS TÉCNICOS');

      for (const quesito of request.quesitos) {
        exporter.addSubtitle(`Quesito ${quesito.number}: ${quesito.title}`);
        exporter.addKeyValue('Tipo', quesito.type);
        exporter.addKeyValue('Severidade', quesito.severity);
        exporter.addParagraph(quesito.description);

        if (quesito.normativeReference) {
          exporter.addKeyValue('Normativo', quesito.normativeReference);
        }

        if (quesito.expectedEvidences?.length > 0) {
          exporter.addParagraph('Evidências Esperadas:');
          exporter.addBulletList(quesito.expectedEvidences);
        }
      }
    }

    // Gerar Blob
    const blob = await exporter.generate();

    const result: ExportResult = {
      success: true,
      format: request.config.format,
      fileName: `SIACT_Analise_${request.processNumber}_${Date.now()}.docx`,
      fileSize: blob.size,
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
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
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      generatedAt: new Date().toISOString(),
      processingTimeMs: Date.now() - startTime,
      errors: [error.message]
    };
  }
}
