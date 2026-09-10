/**
 * SKILL 2: UTILITÁRIOS PDF
 * Funções auxiliares de normalização e parsing
 */

/**
 * Calcular SHA-256 de um ArrayBuffer
 */
export async function calculateChecksum(buffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Normalizar texto extraído
 */
export function normalizeText(text: string): string {
  return text
    .replace(/\s+/g, ' ') // Múltiplos espaços → um
    .replace(/[\r\n\t]/g, ' ') // Remove tabs/newlines
    .trim();
}

/**
 * Extrair número de processo (NNNN.NNNN.NNNN.NNNN)
 */
export function extractProcessNumber(text: string): string | null {
  const match = text.match(/\d{4}\.\d{4}\.\d{4}\.\d{4}/);
  return match ? match[0] : null;
}

/**
 * Extrair valor em reais
 */
export function extractCurrencyValue(text: string): number | null {
  // Aceita: R$ 1.234,56 ou $1,234.56
  const match = text.match(/[\$R]*\s*([\d.]+,[\d]{2}|[\d,]+\.[\d]{2})/);
  if (!match) return null;

  let value = match[1];
  // Português: 1.234,56 → 1234.56
  if (value.includes(',') && value.includes('.')) {
    value = value.replace(/\./g, '').replace(',', '.');
  } else if (value.includes(',')) {
    value = value.replace(',', '.');
  }

  const num = parseFloat(value);
  return isNaN(num) ? null : num;
}

/**
 * Formatar valor em reais
 */
export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(value);
}

/**
 * Extrair data (DD/MM/YYYY ou DD-MM-YYYY)
 */
export function extractDate(text: string): string | null {
  const match = text.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (!match) return null;

  const day = match[1].padStart(2, '0');
  const month = match[2].padStart(2, '0');
  const year = match[3];

  // Validar mês
  const monthNum = parseInt(month);
  if (monthNum < 1 || monthNum > 12) return null;

  return `${year}-${month}-${day}`; // ISO 8601
}

/**
 * Calcular dias entre duas datas
 */
export function daysBetween(date1: Date, date2: Date): number {
  const oneDay = 24 * 60 * 60 * 1000;
  return Math.round(Math.abs((date2.getTime() - date1.getTime()) / oneDay));
}

/**
 * Calcular anos entre duas datas
 */
export function yearsBetween(date1: Date, date2: Date): number {
  let years = date2.getFullYear() - date1.getFullYear();
  const monthDiff = date2.getMonth() - date1.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && date2.getDate() < date1.getDate())) {
    years--;
  }

  return years;
}

/**
 * Validar formato de data ISO 8601
 */
export function isValidISO8601Date(dateString: string): boolean {
  const date = new Date(dateString);
  return date instanceof Date && !isNaN(date.getTime());
}

/**
 * Remover caracteres especiais (manter alfanuméricos)
 */
export function sanitizeText(text: string): string {
  return text.replace(/[^\w\s\-./]/g, '').trim();
}

/**
 * Dividir texto em linhas e remover vazias
 */
export function getTextLines(text: string): string[] {
  return text
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0);
}

/**
 * Encontrar linha que contém padrão
 */
export function findLineWithPattern(
  text: string,
  pattern: RegExp
): string | null {
  const lines = getTextLines(text);
  return lines.find(line => pattern.test(line)) || null;
}

/**
 * Contar palavras
 */
export function countWords(text: string): number {
  return text.trim().split(/\s+/).length;
}

/**
 * Gerar ID único para cache
 */
export function generateCacheId(): string {
  return `pdf_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Converter Blob para ArrayBuffer
 */
export async function blobToArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

/**
 * Formatar tempo em milissegundos para legível
 */
export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60000).toFixed(1)}m`;
}
