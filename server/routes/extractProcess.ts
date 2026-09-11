/**
 * Rota Express para extração rica de dados do processo a partir de um
 * único arquivo -- alimenta o formulário "1. Dados do Processo" e a
 * Linha do Tempo do Analisador (Etapa 5a do plano de restabelecimento
 * conforme vídeo de referência, 10/09/2026).
 *
 * Espelha o padrão de /api/analyze e /api/analyze-batch (multer +
 * extractTextFromFile + caller do tRPC), mas chama
 * analysisRouter.extractFull em vez de analyze -- extração estruturada
 * rica, não análise combinada.
 */

import { Router, Request, Response } from 'express';
import multer from 'multer';
import { analysisRouter } from '../routers/analysis';
import { extractTextFromFile, UnsupportedFileTypeError } from '../_core/textExtraction';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB, mesmo limite de /api/analyze
});

/**
 * POST /api/extract-process
 * Extrai texto do arquivo e retorna os dados estruturados do processo.
 */
router.post('/extract-process', upload.single('file'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'Nenhum arquivo enviado' });
    }

    const { mimetype, buffer } = req.file;
    let text: string;

    try {
      text = await extractTextFromFile(buffer, mimetype);
    } catch (error) {
      if (error instanceof UnsupportedFileTypeError) {
        return res.status(400).json({ success: false, error: 'Tipo de arquivo não suportado' });
      }
      throw error;
    }

    if (!text || text.trim().length === 0) {
      return res.status(400).json({ success: false, error: 'Nenhum texto extraído do arquivo' });
    }

    const caller = analysisRouter.createCaller({});
    const result = await caller.extractFull({ text });

    return res.json(result);
  } catch (error) {
    console.error('Erro na rota /api/extract-process:', error);
    const message = error instanceof Error ? error.message : 'Erro desconhecido';
    return res.status(500).json({ success: false, error: message });
  }
});

export { router as extractProcessRouter };
export default router;
