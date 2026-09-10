/**
 * Extração de texto por tipo de arquivo -- compartilhada entre
 * /api/analyze (um arquivo) e /api/analyze-batch (múltiplos arquivos),
 * extraída de server/routes/analyze.ts na Etapa de conexão do /lote ao
 * pipeline real de análise para não duplicar a lógica entre as duas rotas.
 */

import * as pdfParseModule from 'pdf-parse';

async function extractTextFromPDF(buffer: Buffer): Promise<string> {
  try {
    const pdfParse = (pdfParseModule as any).default;
    const data = await pdfParse(buffer);
    return data.text;
  } catch (error) {
    console.error('Erro ao extrair PDF:', error);
    throw new Error('Falha ao processar PDF');
  }
}

/**
 * Simplificado: converte para string UTF-8. Para DOCX real, seria
 * necessário usar mammoth.
 */
async function extractTextFromDOCX(buffer: Buffer): Promise<string> {
  try {
    return buffer.toString('utf-8');
  } catch (error) {
    console.error('Erro ao extrair DOCX:', error);
    throw new Error('Falha ao processar DOCX');
  }
}

function extractTextFromTXT(buffer: Buffer): string {
  return buffer.toString('utf-8');
}

function extractTextFromHTML(buffer: Buffer): string {
  const html = buffer.toString('utf-8');
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export class UnsupportedFileTypeError extends Error {
  constructor(mimetype: string) {
    super(`Tipo de arquivo não suportado: ${mimetype}`);
    this.name = 'UnsupportedFileTypeError';
  }
}

/**
 * Extrai texto de um buffer de arquivo conforme o mimetype. Lança
 * UnsupportedFileTypeError para tipos fora dos 4 suportados.
 */
export async function extractTextFromFile(buffer: Buffer, mimetype: string): Promise<string> {
  if (mimetype === 'application/pdf') {
    return extractTextFromPDF(buffer);
  }
  if (
    mimetype === 'application/msword' ||
    mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return extractTextFromDOCX(buffer);
  }
  if (mimetype === 'text/plain') {
    return extractTextFromTXT(buffer);
  }
  if (mimetype === 'text/html') {
    return extractTextFromHTML(buffer);
  }
  throw new UnsupportedFileTypeError(mimetype);
}
