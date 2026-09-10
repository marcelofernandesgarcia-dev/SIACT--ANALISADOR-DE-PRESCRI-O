import { useState, useCallback } from 'react';
import { pdfProcessor } from '@/skills/skill-pdf/pdf-processor';

/**
 * Hook de OCR/extração de PDF -- reescrito na Etapa 5 da unificação
 * para envolver client/src/skills/skill-pdf/pdf-processor.ts (o motor
 * canônico do SIACT, mais recente) em vez de reimplementar
 * pdfjs-dist/Tesseract.js diretamente aqui.
 *
 * Por quê: a versão anterior deste hook calculava a confiança OCR como
 * um placeholder fixo (`confidence: 0.85`, comentário no código
 * confirmava "será calculado" -- nunca foi). O pdfProcessor usa a
 * confiança real retornada pelo Tesseract por página, tem validação
 * normativa (IN TCU 98/2024, Portaria 121/2025), cache local
 * (IndexedDB) e log de auditoria.
 *
 * A interface pública (OCRResult, OCRProgress, processFiles) foi
 * mantida idêntica para não exigir mudança em
 * client/src/components/MultiFileUploader.tsx, que consome este hook.
 */

export interface OCRResult {
  filename: string;
  text: string;
  confidence: number;
  pages: number;
  language: string;
}

export interface OCRProgress {
  current: number;
  total: number;
  status: string;
}

export const useOCR = () => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<OCRProgress>({ current: 0, total: 0, status: '' });
  const [error, setError] = useState<string | null>(null);

  const processFiles = useCallback(async (files: File[]): Promise<OCRResult[]> => {
    setIsProcessing(true);
    setError(null);
    setProgress({ current: 0, total: files.length, status: 'Iniciando...' });

    const results: OCRResult[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];

      try {
        const result = await pdfProcessor.processPDF(file, (msg) => {
          setProgress({ current: i + 1, total: files.length, status: msg });
        });

        if (result.data) {
          const confidence = result.data.metaData.qualityScore > 0
            ? result.data.metaData.qualityScore / 100
            : (result.data.extractedFields.reduce((sum, f) => sum + f.confidence, 0) /
                Math.max(result.data.extractedFields.length, 1)) / 100;

          results.push({
            filename: file.name,
            text: result.data.rawText,
            confidence,
            pages: result.data.metaData.pageCount,
            language: 'pt',
          });
        } else {
          const errorMsg = result.errors.map(e => e.message).join('; ') || 'Falha ao processar arquivo';
          setError(`Erro ao processar ${file.name}: ${errorMsg}`);
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Erro desconhecido';
        setError(`Erro ao processar ${file.name}: ${errorMsg}`);
        console.error(`Erro ao processar ${file.name}:`, err);
      }
    }

    setIsProcessing(false);
    return results;
  }, []);

  return {
    processFiles,
    isProcessing,
    progress,
    error,
  };
};
