/**
 * Rota Express para geração da Minuta de Parecer -- alimenta o botão
 * "Gerar Minuta de Parecer" no Analisador (Etapa 5d do plano de
 * restabelecimento conforme vídeo de referência, 11/09/2026).
 *
 * REST em vez de `trpc.analysis.generateOpinion` direto do cliente pelo
 * mesmo motivo documentado em `server/routes/classifyEvent.ts`: todo o
 * `analysisRouter` quebra a inferência de tipo do lado do cliente via
 * `createTRPCReact<AppRouter>()` -- achado da Etapa 5b, confirmado se
 * repetir aqui.
 */

import { Router, Request, Response } from 'express';
import { analysisRouter } from '../routers/analysis';

const router = Router();

/**
 * POST /api/generate-opinion
 * Gera a Minuta de Parecer a partir dos dados do processo e do
 * resultado da análise determinística já calculada no cliente.
 */
router.post('/generate-opinion', async (req: Request, res: Response) => {
  try {
    const { processData, analysis } = req.body ?? {};
    if (!processData || !analysis) {
      return res.status(400).json({ success: false, error: 'processData e analysis são obrigatórios' });
    }

    const caller = analysisRouter.createCaller({});
    const result = await caller.generateOpinion({ processData, analysis });

    return res.json(result);
  } catch (error) {
    console.error('Erro na rota /api/generate-opinion:', error);
    const message = error instanceof Error ? error.message : 'Erro desconhecido';
    return res.status(500).json({ success: false, error: message });
  }
});

export { router as generateOpinionRouter };
export default router;
