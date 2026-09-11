/**
 * Rota Express para classificação de evento manual -- alimenta "2.
 * Adicionar Evento Manual" no Analisador (Etapa 5b do plano de
 * restabelecimento conforme vídeo de referência, 11/09/2026).
 *
 * Espelha o padrão de /api/extract-process (REST + caller do tRPC), mas
 * por um motivo diferente: chamar `analysisRouter.classifyEvent` via
 * `trpc.analysis.*` direto do cliente (createTRPCReact) quebra a
 * inferência de tipo -- TODO o `analysisRouter` (não só este
 * procedure) resolve para o fallback genérico
 * `DecorateRouterRecord<...>` sem achar nenhuma propriedade, enquanto
 * `trpc.dashboard.*` funciona normalmente. Isso nunca apareceu antes
 * porque nenhum componente cliente chamava `trpc.analysis.*` até esta
 * etapa -- ver `CLAUDE.md` para o registro completo. Mesmo problema vai
 * aparecer em `analysis.generateOpinion` na Etapa 5d; resolver do mesmo
 * jeito (REST) até a causa raiz no tRPC ser investigada.
 */

import { Router, Request, Response } from 'express';
import { analysisRouter } from '../routers/analysis';

const router = Router();

/**
 * POST /api/classify-event
 * Classifica a natureza de um evento manual descrito em texto livre.
 */
router.post('/classify-event', async (req: Request, res: Response) => {
  try {
    const { description } = req.body ?? {};
    if (typeof description !== 'string' || description.trim().length < 3) {
      return res.status(400).json({ success: false, error: 'Descrição do evento é obrigatória' });
    }

    const caller = analysisRouter.createCaller({});
    const result = await caller.classifyEvent({ description });

    return res.json(result);
  } catch (error) {
    console.error('Erro na rota /api/classify-event:', error);
    const message = error instanceof Error ? error.message : 'Erro desconhecido';
    return res.status(500).json({ success: false, error: message });
  }
});

export { router as classifyEventRouter };
export default router;
