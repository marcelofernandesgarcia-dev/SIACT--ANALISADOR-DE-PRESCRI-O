import { FinalAnalysis, ProcessData } from "../types";

export const downloadFile = (content: string, filename: string, type: string) => {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const generateTXT = (data: ProcessData, analysis: FinalAnalysis) => {
  const lines = [
    `SIACT - PARECER TÉCNICO DE PRESCRIÇÃO`,
    `=====================================`,
    `Processo: ${data.processNumber}`,
    `Data Fato: ${data.dateOfFact}`,
    `Valor: R$ ${data.debtValue}`,
    ``,
    `ANÁLISE AUTOMÁTICA`,
    `------------------`,
    `1. Admissibilidade: ${analysis.admissibility.status}`,
    `2. Prescrição: ${analysis.prescription.status}`,
    `3. BAP: ${analysis.bapEligibility.status}`,
    ``,
    `PARECER DETALHADO (IA)`,
    `----------------------`,
    analysis.aiParecer || "Parecer não gerado."
  ];
  return lines.join('\n');
};

export const generateHTMLDoc = (data: ProcessData, analysis: FinalAnalysis) => {
  return `
    <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
    <head><meta charset='utf-8'><title>Parecer SIACT</title></head>
    <body>
      <h1>SIACT - Parecer Técnico</h1>
      <h2>Dados do Processo</h2>
      <p><strong>Processo:</strong> ${data.processNumber}</p>
      <p><strong>Valor:</strong> R$ ${data.debtValue}</p>
      <hr/>
      <h2>Parecer Gerado</h2>
      <div style="white-space: pre-wrap;">${analysis.aiParecer || 'Pendente'}</div>
    </body>
    </html>
  `;
};
