/**
 * Rota Express para análise de documentos em lote
 * Recebe múltiplos arquivos e retorna uma análise independente por
 * arquivo (cada arquivo = um processo distinto) -- diferente de
 * analysisRouter.analyze() com múltiplos `texts`, que combina tudo numa
 * única análise (uso pensado pra múltiplas páginas de UM processo).
 *
 * Lacuna do CLAUDE.md fechada em 10/09/2026: client/src/pages/BatchAnalysis.tsx
 * só validava e armazenava os arquivos, sem rodar a análise real de
 * prescrição a partir deles.
 */

import { Router, Request, Response } from 'express';
import multer from 'multer';
import { analysisRouter } from '../routers/analysis';
import { extractTextFromFile, UnsupportedFileTypeError } from '../_core/textExtraction';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB por arquivo, mesmo limite de /api/analyze
});

interface BatchFileResult {
  filename: string;
  success: boolean;
  error?: string;
  [key: string]: unknown;
}

/**
 * POST /api/analyze-batch
 * Processa até 15 arquivos, cada um como um processo independente.
 */
router.post('/analyze-batch', upload.array('files', 15), async (req: Request, res: Response) => {
  const files = req.files as Express.Multer.File[] | undefined;

  if (!files || files.length === 0) {
    return res.status(400).json({ error: 'Nenhum arquivo enviado' });
  }

  const caller = analysisRouter.createCaller({});

  const results: BatchFileResult[] = await Promise.all(
    files.map(async (file): Promise<BatchFileResult> => {
      try {
        const text = await extractTextFromFile(file.buffer, file.mimetype);

        if (!text || text.trim().length === 0) {
          return {
            filename: file.originalname,
            success: false,
            error: 'Nenhum texto extraído do arquivo',
          };
        }

        const result = await caller.analyze({
          texts: [text],
          filenames: [file.originalname],
          language: 'pt',
        });

        return { filename: file.originalname, ...result };
      } catch (error) {
        const message =
          error instanceof UnsupportedFileTypeError
            ? error.message
            : error instanceof Error
              ? error.message
              : 'Erro desconhecido';
        return { filename: file.originalname, success: false, error: message };
      }
    })
  );

  return res.json({
    totalFiles: files.length,
    successfulAnalyses: results.filter((r) => r.success).length,
    results,
  });
});

export { router as analyzeBatchRouter };
export default router;
