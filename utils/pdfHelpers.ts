import * as pdfjsLib from 'pdfjs-dist';
import { createWorker, Worker } from 'tesseract.js';
import { PDFMetadata } from '../types';

// Configurar o worker do PDF.js para rodar no navegador via CDN compatível
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@4.0.379/build/pdf.worker.min.mjs`;

const BATCH_SIZE = 2; // Reduzido para evitar sobrecarga do processador
let sharedWorker: Worker | null = null;

/**
 * Inicializa ou retorna o worker compartilhado do Tesseract.
 */
async function getSharedWorker() {
  if (!sharedWorker) {
    console.log("[OCR] Inicializando worker compartilhado do Tesseract...");
    sharedWorker = await createWorker('por'); // Português
  }
  return sharedWorker;
}

/**
 * Finaliza o worker compartilhado para liberar memória.
 */
export async function terminateSharedWorker() {
  if (sharedWorker) {
    console.log("[OCR] Finalizando worker compartilhado do Tesseract...");
    await sharedWorker.terminate();
    sharedWorker = null;
  }
}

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
  
  try {
    const worker = await getSharedWorker();
    console.log(`[OCR] Iniciando reconhecimento da página ${pageNum}...`);
    const { data: { text, confidence } } = await worker.recognize(canvas);

    let resultText = text;
    if (confidence < 85) {
      resultText = `⚠️ CONFERÊNCIA VISUAL OBRIGATÓRIA (OCR de baixa resolução: ${confidence}%)\n${text}`;
    }

    return resultText;
  } catch (error) {
    console.error(`[OCR] Erro na página ${pageNum}:`, error);
    return `[ERRO OCR PÁGINA ${pageNum}]`;
  }
};

/**
 * Realiza a extração profunda (OCR + Texto) do PDF.
 */
export const executeDeepOCR = async (
  file: File, 
  onProgress?: (page: number, total: number) => void
): Promise<{ text: string; metadata: PDFMetadata }> => {
  console.log(`[PDF] Iniciando extração profunda: ${file.name}`);
  
  const timeoutPromise = new Promise((_, reject) => 
    setTimeout(() => reject(new Error(`Timeout ao processar "${file.name}". O arquivo pode ser muito grande ou complexo.`)), 600000) // Aumentado para 10 min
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
      
      // Processamento em paralelo controlado (lotes menores para maior estabilidade)
      for (let i = 1; i <= pdf.numPages; i += BATCH_SIZE) {
        const batchPromises = [];
        for (let j = i; j < i + BATCH_SIZE && j <= pdf.numPages; j++) {
          batchPromises.push((async (pageNum) => {
            const page = await pdf.getPage(pageNum);
            const textContent = await page.getTextContent();
            
            let pageText = textContent.items
              .map((item: any) => (item as any).str)
              .join(' ');

            if (pageText.trim().length < 10) {
              console.log(`[OCR] Página ${pageNum} sem texto detectada. Iniciando OCR...`);
              pageText = await performOCR(page, pageNum);
              pageText += " (OCR)";
            }
            
            if (onProgress) onProgress(pageNum, pdf.numPages);
            return { pageNum, pageText };
          })(j));
        }
        
        const results = await Promise.all(batchPromises);
        
        // Pequeno delay para permitir o desenho da UI e evitar congelamento do browser
        await new Promise(resolve => setTimeout(resolve, 50));
        
        // Limpeza agressiva após cada lote para evitar vazamento de memória em processos longos
        await terminateSharedWorker();
        
        // CRITICAL: Limpeza explícita de referências de canvas e contextos
        batchPromises.length = 0;

        results.sort((a, b) => a.pageNum - b.pageNum).forEach(res => {
          totalText += res.pageText;
          fullText += `[ARQUIVO: ${file.name} | PÁGINA: ${res.pageNum}]\n${res.pageText}\n\n`;
        });
      }

      if (totalText.trim().length < 10) {
        throw new Error(`O arquivo "${file.name}" não contém texto legível, mesmo após tentativa de OCR.`);
      }
      
      fullText += `--- FIM DO ARQUIVO: ${file.name} ---\n\n`;
      
      // Finalizar o worker imediatamente após o uso se não houver mais arquivos na fila
      // Isso libera centenas de MB de RAM
      await terminateSharedWorker();

      return { text: fullText, metadata };
    } catch (err: any) {
      console.error(`[PDF] Erro em ${file.name}:`, err);
      // Garantir o encerramento do worker mesmo em caso de erro
      await terminateSharedWorker();
      throw err;
    }
  })();

  return Promise.race([extractionPromise, timeoutPromise]) as Promise<{ text: string; metadata: PDFMetadata }>;
};

/**
 * Gera um identificador único para o ficheiro para evitar OCR repetido.
 */
const generateFileHash = (file: File): string => {
  return `siact_v6_${file.name}_${file.size}_${file.lastModified}`;
};

/**
 * Extrai o conteúdo do PDF com suporte a Cache (localStorage).
 */
export const processPdfWithCache = async (
  file: File, 
  onProgress?: (page: number, total: number) => void
): Promise<{ text: string; metadata: PDFMetadata }> => {
  const fileHash = generateFileHash(file);
  const cachedData = localStorage.getItem(fileHash);

  // 2. Se existir no cache, retorna imediatamente
  if (cachedData) {
    console.log("SIACT: Dados recuperados do Cache Local.");
    try {
      const parsed = JSON.parse(cachedData);
      // Simular progresso para UI
      if (onProgress && parsed.metadata?.pageCount) {
        onProgress(parsed.metadata.pageCount, parsed.metadata.pageCount);
      }
      return parsed;
    } catch (e) {
      console.warn("SIACT: Erro ao ler cache, reprocessando...");
      localStorage.removeItem(fileHash);
    }
  }

  // 3. Se não, executa a extração profunda (Processamento em Blocos/Deep OCR)
  const result = await executeDeepOCR(file, onProgress); 
  
  // 4. Salva no cache para a próxima vez (com tratamento de erro para quota excedida)
  try {
    localStorage.setItem(fileHash, JSON.stringify(result));
  } catch (e) {
    console.warn("SIACT: Falha ao salvar no cache (Quota excedida).");
  }
  
  return result;
};
