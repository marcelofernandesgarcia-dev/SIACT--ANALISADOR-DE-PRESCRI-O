import * as pdfjsLib from 'pdfjs-dist';
import { PDFMetadata } from '../types';

// Configurar o worker do PDF.js para rodar no navegador via CDN compatível
// Usando unpkg com a versão exata e o caminho correto para o worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@4.0.379/build/pdf.worker.min.mjs`;

const cleanPDFDate = (pdfDate?: string): string | undefined => {
  if (!pdfDate) return undefined;
  // Remove 'D:' prefix and parse
  // Format standard: D:YYYYMMDDHHmmSSOHH'mm'
  // Regex to capture basic parts: D:(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})
  const regex = /D:?(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/;
  const match = pdfDate.match(regex);
  if (match) {
    const [_, year, month, day, hour, minute, second] = match;
    return `${day}/${month}/${year} ${hour}:${minute}:${second}`;
  }
  return pdfDate;
};

export const extractPDFContent = async (
  file: File, 
  onProgress?: (page: number, total: number) => void
): Promise<{ text: string; metadata: PDFMetadata }> => {
  console.log(`[PDF] Iniciando extração: ${file.name}`);
  
  // Timeout de 180 segundos para arquivos muito grandes
  const timeoutPromise = new Promise((_, reject) => 
    setTimeout(() => reject(new Error(`Timeout ao processar "${file.name}". O arquivo pode ser muito grande ou complexo.`)), 180000)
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
      
      let metadata: PDFMetadata = {};
      try {
          const { info } = await pdf.getMetadata();
          if (info) {
              const safeInfo = info as any;
              metadata = {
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
      
      const batchSize = 5;
      for (let i = 1; i <= pdf.numPages; i += batchSize) {
        const batchPromises = [];
        for (let j = 0; j < batchSize && i + j <= pdf.numPages; j++) {
            const pageNum = i + j;
            batchPromises.push(
                pdf.getPage(pageNum)
                    .then(page => page.getTextContent())
                    .then(content => ({
                        pageIndex: pageNum,
                        content
                    }))
            );
        }
        
        const batchResults = await Promise.all(batchPromises);
        batchResults.sort((a, b) => a.pageIndex - b.pageIndex);
        
        for (const result of batchResults) {
            if (onProgress) onProgress(result.pageIndex, pdf.numPages);
            const pageText = result.content.items
                .map((item: any) => (item as any).str)
                .join(' ');
            
            totalText += pageText;
            fullText += `[ARQUIVO: ${file.name} | PÁGINA: ${result.pageIndex}]\n${pageText}\n\n`;
        }
      }

      if (totalText.trim().length < 20) {
        throw new Error(`O arquivo "${file.name}" parece ser uma imagem digitalizada (sem camada de texto). O sistema requer PDFs pesquisáveis ou com OCR aplicado.`);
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
