/**
 * Rota Express para análise de documentos
 * Recebe upload de arquivo, extrai texto e processa com tRPC
 */

import { Router, Request, Response } from 'express';
import multer from 'multer';
import { analysisRouter } from '../routers/analysis';
import { extractTextFromFile, UnsupportedFileTypeError } from '../_core/textExtraction';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB
});

/**
 * POST /api/analyze
 * Processa arquivo enviado e retorna análise
 */
router.post('/analyze', upload.single('file'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Nenhum arquivo enviado' });
    }

    const { originalname, mimetype, buffer } = req.file;
    let text: string;

    try {
      text = await extractTextFromFile(buffer, mimetype);
    } catch (error) {
      if (error instanceof UnsupportedFileTypeError) {
        return res.status(400).json({ error: 'Tipo de arquivo não suportado' });
      }
      throw error;
    }

    if (!text || text.trim().length === 0) {
      return res.status(400).json({ error: 'Nenhum texto extraído do arquivo' });
    }

    // Chamar procedure de análise via tRPC
    const caller = analysisRouter.createCaller({});
    const result = await caller.analyze({
      texts: [text],
      filenames: [originalname],
      language: 'pt',
    });

    return res.json(result);
  } catch (error) {
    console.error('Erro na rota /api/analyze:', error);
    const message = error instanceof Error ? error.message : 'Erro desconhecido';
    return res.status(500).json({ 
      error: message,
      success: false,
      maskedText: ''
    });
  }
});

export { router as analyzeRouter };
export default router;
