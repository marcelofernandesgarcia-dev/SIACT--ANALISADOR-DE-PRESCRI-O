/**
 * Rota Express para o Chat Assistente -- alimenta a aba "Chat
 * Assistente" no Analisador (Etapa 8b do plano de restabelecimento
 * conforme vídeo de referência, 11/09/2026).
 *
 * REST em vez de `trpc.chat.sendMessage` direto do cliente, aplicado
 * proativamente (não só depois de reproduzir o erro): `chatRouter`
 * (`server/routers/chat.ts`) já é exportado com `as any` no próprio
 * arquivo -- sinal de que quem escreveu já tinha batido num problema
 * de inferência de tipo parecido com o achado da Etapa 5b
 * (`server/routes/classifyEvent.ts`), onde todo o `analysisRouter`
 * quebra a inferência de tipo do lado do cliente via
 * `createTRPCReact<AppRouter>()`.
 */

import { Router, Request, Response } from 'express';
import { chatRouter } from '../routers/chat';

const router = Router();

/**
 * POST /api/chat
 * Envia uma mensagem ao Chat Assistente com o contexto do processo
 * atual.
 */
router.post('/chat', async (req: Request, res: Response) => {
  try {
    const { messages, processContext } = req.body ?? {};
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ success: false, content: 'messages é obrigatório' });
    }

    const caller = chatRouter.createCaller({});
    const result = await caller.sendMessage({ messages, processContext });

    return res.json(result);
  } catch (error) {
    console.error('Erro na rota /api/chat:', error);
    const message = error instanceof Error ? error.message : 'Erro desconhecido';
    return res.status(500).json({ success: false, content: message });
  }
});

export { router as chatRestRouter };
export default router;
