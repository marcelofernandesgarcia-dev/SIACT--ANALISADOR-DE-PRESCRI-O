/**
 * SKILL 4: GERADOR DE RELATÓRIOS PDF
 * Exporta relatório de compliance em PDF
 */

import jsPDF from 'jspdf';
import { ComplianceReport } from './types';

/**
 * Gerar PDF do Relatório de Compliance
 */
export async function generateComplianceReportPDF(
  report: ComplianceReport
): Promise<Blob> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  let yPosition = margin;

  // Configurar fontes
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);

  // Cabeçalho
  doc.text('RELATÓRIO DE COMPLIANCE', margin, yPosition);
  yPosition += 10;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);

  // Informações básicas
  const infoLines = [
    `Processo: ${report.processNumber}`,
    `Gerado em: ${new Date(report.generatedAt).toLocaleDateString('pt-BR')}`,
    `Status Geral: ${report.overallStatus}`,
    `Score de Compliance: ${report.overallScore}%`,
    `Auditor: ${report.generatedBy}`,
    `Assinado por: ${report.signatureBlock.auditorName} (${report.signatureBlock.auditorRole})`
  ];

  for (const line of infoLines) {
    doc.text(line, margin, yPosition);
    yPosition += 7;
  }

  yPosition += 5;

  // Sumário de Achados
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Sumário de Achados', margin, yPosition);
  yPosition += 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  const summaryLines = [
    `Total de Checkpoints: ${report.summary.totalCheckpoints}`,
    `Checkpoints Aprovados: ${report.summary.passedCheckpoints}`,
    `Checkpoints Falhados: ${report.summary.failedCheckpoints}`
  ];

  for (const line of summaryLines) {
    doc.text(line, margin + 5, yPosition);
    yPosition += 5;
  }

  yPosition += 5;

  // Achados Detalhados
  if (report.summary.findings.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Achados Detalhados', margin, yPosition);
    yPosition += 7;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);

    for (const finding of report.summary.findings) {
      if (yPosition + 20 > pageHeight - margin) {
        doc.addPage();
        yPosition = margin;
      }

      doc.setFont('helvetica', 'bold');
      doc.text(`• ${finding.findingType} (${finding.severity})`, margin + 5, yPosition);
      yPosition += 4;

      doc.setFont('helvetica', 'normal');
      const descriptionLines = doc.splitTextToSize(finding.description, pageWidth - 2 * margin - 10);
      doc.text(descriptionLines, margin + 10, yPosition);
      yPosition += descriptionLines.length * 3 + 3;

      if (finding.normativeReference) {
        doc.text(`Normativos: ${finding.normativeReference}`, margin + 10, yPosition);
        yPosition += 4;
      }
    }
  }

  yPosition += 5;

  // Recomendações
  if (report.recommendations.length > 0) {
    if (yPosition + 15 > pageHeight - margin) {
      doc.addPage();
      yPosition = margin;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Recomendações', margin, yPosition);
    yPosition += 7;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);

    for (const rec of report.recommendations) {
      const recLines = doc.splitTextToSize(`• ${rec}`, pageWidth - 2 * margin - 5);
      doc.text(recLines, margin + 5, yPosition);
      yPosition += recLines.length * 4 + 2;
    }
  }

  // Rodapé com assinatura
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.text(
    `Relatório gerado automaticamente pelo SIACT v7.9.6`,
    margin,
    pageHeight - margin
  );

  // Converter para Blob
  const pdfBlob = doc.output('blob');
  return pdfBlob;
}

/**
 * Download do PDF
 */
export async function downloadComplianceReportPDF(
  report: ComplianceReport
): Promise<void> {
  const blob = await generateComplianceReportPDF(report);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = `SIACT_Compliance_${report.processNumber}_${Date.now()}.pdf`;
  link.click();

  URL.revokeObjectURL(url);
}

/**
 * Gerar HTML para visualização antes de exportar
 */
export function generateComplianceReportHTML(report: ComplianceReport): string {
  return `
    <div>
      <h2>RELATÓRIO DE COMPLIANCE</h2>
      
      <div>
        <h3>Informações do Relatório</h3>
        <ul>
          <li>Processo: ${report.processNumber}</li>
          <li>Gerado em: ${new Date(report.generatedAt).toLocaleDateString('pt-BR')}</li>
          <li>Status Geral: ${report.overallStatus}</li>
          <li>Score de Compliance: ${report.overallScore}%</li>
          <li>Auditor: ${report.generatedBy}</li>
        </ul>
      </div>

      <div>
        <h3>Achados</h3>
        ${report.summary.findings.length > 0
          ? `<ul>
              ${report.summary.findings.map(f => `
                <li>
                  <strong>${f.findingType} (${f.severity})</strong><br/>
                  ${f.description}<br/>
                  <em>Normativo: ${f.normativeReference}</em>
                </li>
              `).join('')}
            </ul>`
          : '<p>Nenhum achado identificado.</p>'
        }
      </div>

      <div>
        <h3>Recomendações</h3>
        ${report.recommendations.length > 0
          ? `<ul>
              ${report.recommendations.map(r => `<li>${r}</li>`).join('')}
            </ul>`
          : '<p>Nenhuma recomendação.</p>'
        }
      </div>

      <div>
        <h3>Assinatura</h3>
        <p>
          ${report.signatureBlock.auditorName}<br/>
          ${report.signatureBlock.auditorRole}<br/>
          ${new Date(report.signatureBlock.timestamp).toLocaleDateString('pt-BR')}
        </p>
      </div>
    </div>
  `;
}
