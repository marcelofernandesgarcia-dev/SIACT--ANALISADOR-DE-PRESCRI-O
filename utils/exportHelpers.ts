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
  return analysis.aiParecer || "Parecer não gerado.";
};

export const generateHTMLDoc = (data: ProcessData, analysis: FinalAnalysis) => {
  return `
    <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
    <head><meta charset='utf-8'><title>Parecer SIACT - ${data.processNumber}</title></head>
    <body style="font-family: 'Times New Roman', serif; line-height: 1.5; padding: 2cm;">
      <div style="white-space: pre-wrap;">${analysis.aiParecer || 'Pendente'}</div>
    </body>
    </html>
  `;
};
