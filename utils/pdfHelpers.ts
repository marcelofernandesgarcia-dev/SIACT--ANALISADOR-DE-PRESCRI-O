import * as pdfjsLib from 'pdfjs-dist';
import { createWorker } from 'tesseract.js';
import { PDFMetadata } from '../types';

// Configurar o worker do PDF.js para rodar no navegador via CDN compatível
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@4.0.379/build/pdf.worker.min.mjs`;

const cleanPDFDate = (pdfDate?: string): string | undefined => {
  if (!pdfDate) return undefined;
  const regex = /D:?(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/;
  const match = pdfDate.match(regex);
  if (match) {
    const [_, year, month, day, hour, minute, second] = match;
    return `${day}/${month}/${year} ${hour}:${minute}:${second}`;
  }
  return pdfDate;
};

/**
 * Realiza OCR em uma página do PDF que não possui camada de texto.
 */
const performOCR = async (page: any, pageNum: number): Promise<string> => {
  const viewport = page.getViewport({ scale: 2.0 }); // Aumentar escala para melhor precisão
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  canvas.height = viewport.height;
  canvas.width = viewport.width;

  await page.render({ canvasContext: context, viewport: viewport }).promise;
  
  const worker = await createWorker('por'); // Português
  const { data: { text, confidence } } = await worker.recognize(canvas);
  await worker.terminate();

  let resultText = text;
  if (confidence < 85) {
    resultText = `⚠️ CONFERÊNCIA VISUAL OBRIGATÓRIA (OCR de baixa resolução: ${confidence}%)\n${text}`;
  }

  return resultText;
};

export const extractPDFContent = async (
  file: File, 
  onProgress?: (page: number, total: number) => void
): Promise<{ text: string; metadata: PDFMetadata }> => {
  console.log(`[PDF] Iniciando extração: ${file.name}`);
  
  const timeoutPromise = new Promise((_, reject) => 
    setTimeout(() => reject(new Error(`Timeout ao processar "${file.name}". O arquivo pode ser muito grande ou complexo.`)), 300000) // Aumentado para 5 min devido ao OCR
  );

  const extractionPromise = (async () => {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ 
        data: arrayBuffer,
        disableFontFace: true,
        verbosity: 0
      });
      
      const pdf = await loadingTask.promise;
      console.log(`[PDF] Carregado: ${pdf.numPages} páginas.`);
      
      let metadata: PDFMetadata = {
        fileName: file.name,
        pageCount: pdf.numPages
      };
      try {
          const { info } = await pdf.getMetadata();
          if (info) {
              const safeInfo = info as any;
              metadata = {
                  ...metadata,
                  title: safeInfo.Title || 'Sem Título',
                  author: safeInfo.Author || 'Autor Desconhecido',
                  creationDate: cleanPDFDate(safeInfo.CreationDate) || 'Data não disponível'
              };
          }
      } catch (e) {
          console.warn("Metadata extraction failed", e);
      }
      
      let fullText = `--- INÍCIO DO ARQUIVO: ${file.name} ---\n`;
      let totalText = "";
      
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        
        let pageText = textContent.items
          .map((item: any) => (item as any).str)
          .join(' ');

        // Se a página estiver vazia ou com pouquíssimo texto, tenta OCR
        if (pageText.trim().length < 10) {
          console.log(`[OCR] Página ${i} sem texto detectada. Iniciando OCR...`);
          pageText = await performOCR(page, i);
          pageText += " (OCR)";
        }
        
        if (onProgress) onProgress(i, pdf.numPages);
        totalText += pageText;
        fullText += `[ARQUIVO: ${file.name} | PÁGINA: ${i}]\n${pageText}\n\n`;
      }

      if (totalText.trim().length < 10) {
        throw new Error(`O arquivo "${file.name}" não contém texto legível, mesmo após tentativa de OCR.`);
      }
      
      fullText += `--- FIM DO ARQUIVO: ${file.name} ---\n\n`;
      return { text: fullText, metadata };
    } catch (err: any) {
      console.error(`[PDF] Erro em ${file.name}:`, err);
      throw err;
    }
  })();

  return Promise.race([extractionPromise, timeoutPromise]) as Promise<{ text: string; metadata: PDFMetadata }>;
};
