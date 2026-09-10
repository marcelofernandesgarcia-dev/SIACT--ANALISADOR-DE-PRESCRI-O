/**
 * Router tRPC para o Chat Assistente SIACT
 * Roda inteiramente no servidor -- GEMINI_API_KEY nunca chega ao
 * cliente. Frontend: client/src/components/AIChatBox.tsx.
 *
 * Contexto do sistema portado de
 * client/src/_legacy-siact/services/geminiService.ts::createChatSession()
 * (client-side, chamava @google/genai direto do navegador com
 * VITE_GEMINI_API_KEY) -- a base normativa (SYSTEM_INSTRUCTIONS_SIACT)
 * já existia pronta e canônica em server/_core/siactPrompt.ts (versão
 * mais completa, v7.9.4, com checklist BAP Art. 30), só não estava
 * ligada a nenhum router ainda.
 */

import { z } from 'zod';
import { publicProcedure, router } from '../_core/trpc';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { SYSTEM_INSTRUCTIONS_SIACT } from '../_core/siactPrompt';
import { sanitizeText } from '../src/middleware/dataMasking';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const genAI = GEMINI_API_KEY ? new GoogleGenerativeAI(GEMINI_API_KEY) : null;

const ChatMessageSchema = z.object({
  role: z.enum(['system', 'user', 'assistant']),
  content: z.string(),
});

const ProcessContextSchema = z.object({
  processNumber: z.string().optional(),
  processPhase: z.string().optional(),
  isTCE: z.boolean().optional(),
  eTceNumber: z.string().optional(),
  pageNumber: z.string().optional(),
  debtValue: z.number().optional(),
  prescriptionStartPremise: z.string().optional(),
  prescriptionStartDate: z.string().optional(),
  prescriptionStatus: z.string().optional(),
  admissibilityStatus: z.string().optional(),
  bapStatus: z.string().optional(),
}).optional();

/**
 * Achado do security-review (Etapa 12 da unificação): este router
 * enviava processContext/mensagens sem nenhum mascaramento LGPD pro
 * Gemini, diferente de analysisRouter.analyze (que sempre mascara via
 * sanitizeText antes de qualquer chamada de IA). Corrigido -- todo
 * campo de texto livre do contexto e cada mensagem do histórico passam
 * por sanitizeText() antes de compor o prompt.
 */
function buildSystemInstruction(processContext: z.infer<typeof ProcessContextSchema>): string {
  const maskedProcessNumber = processContext?.processNumber ? sanitizeText(processContext.processNumber) : undefined;
  const maskedProcessPhase = processContext?.processPhase ? sanitizeText(processContext.processPhase) : undefined;
  const maskedETceNumber = processContext?.eTceNumber ? sanitizeText(processContext.eTceNumber) : undefined;
  const maskedPageNumber = processContext?.pageNumber ? sanitizeText(processContext.pageNumber) : undefined;
  const maskedPrescriptionStartPremise = processContext?.prescriptionStartPremise ? sanitizeText(processContext.prescriptionStartPremise) : undefined;
  const maskedPrescriptionStartDate = processContext?.prescriptionStartDate ? sanitizeText(processContext.prescriptionStartDate) : undefined;

  return `
${SYSTEM_INSTRUCTIONS_SIACT}

---
CONTEXTO ADICIONAL DO ASSISTENTE VIRTUAL:
Você é o Assistente Virtual do SIACT, atuando como Analista Sênior e Auditor de Sistemas Jurídicos (QA).

DIRETRIZES DE COMPORTAMENTO (CRITICAL):
1. Toda e qualquer resposta DEVE ser na língua portuguesa do Brasil. Traduza termos em inglês entre parênteses.
2. Proibido alucinar, inventar ou julgar a solicitação apresentada.
3. Busque informações exclusivamente nos processos anexados e no contexto fornecido.
4. A "análise técnica" serve como mapeamento de suporte; a decisão final é sempre do usuário.
5. Utilize o Portal de Capacitação BAP como referência normativa adicional para responder dúvidas sobre o Banco de Arquivamento.

CONTEXTO DO PROCESSO ATUAL (dados sensíveis mascarados conforme LGPD):
- Número: ${maskedProcessNumber ?? 'Não informado'}
- Fase: ${maskedProcessPhase ?? 'Não informada'}
- Já instaurada TCE: ${processContext?.isTCE ? 'SIM' : 'NÃO'}
- Nº e-TCE: ${maskedETceNumber ?? 'Não localizado'}
- Localização Instauração: ${maskedPageNumber ?? 'Não localizada'}
- Valor: ${processContext?.debtValue !== undefined ? `R$ ${processContext.debtValue}` : 'Não informado'}
- Premissa de Início da Prescrição: ${maskedPrescriptionStartPremise ?? 'Não informada'}
- Data de Início da Prescrição: ${maskedPrescriptionStartDate ?? 'Não informada'}

DIRETRIZ DE AUDITORIA:
Sempre que citar um fato ou data, informe a fonte exata (Arquivo, Página, Número do Documento/SEI) para facilitar a conferência humana.

STATUS DA ANÁLISE:
- Prescrição: ${processContext?.prescriptionStatus ?? 'Não disponível'}
- Admissibilidade: ${processContext?.admissibilityStatus ?? 'Não disponível'}
- BAP: ${processContext?.bapStatus ?? 'Não disponível'}

Responda perguntas do auditor de forma técnica e fundamentada, seguindo o Manual de Redação da Presidência da República quando necessário.
`;
}

export const chatRouter = router({
  sendMessage: publicProcedure
    .input(z.object({
      messages: z.array(ChatMessageSchema).min(1),
      processContext: ProcessContextSchema,
    }))
    .mutation(async ({ input }) => {
      if (!genAI) {
        return {
          success: false,
          content: 'GEMINI_API_KEY não configurada no servidor.',
        };
      }

      try {
        const model = genAI.getGenerativeModel({
          model: 'gemini-2.0-flash',
          systemInstruction: buildSystemInstruction(input.processContext),
        });

        // Histórico = todas as mensagens exceto a última (enviada agora);
        // 'assistant' vira 'model' no formato de história do Gemini.
        // Conteúdo de cada mensagem é mascarado (LGPD) antes de ir pro Gemini.
        const history = input.messages.slice(0, -1)
          .filter(m => m.role !== 'system')
          .map(m => ({
            role: m.role === 'user' ? 'user' : 'model',
            parts: [{ text: sanitizeText(m.content) }],
          }));

        const lastMessage = input.messages[input.messages.length - 1];

        const chat = model.startChat({ history });
        const result = await chat.sendMessage(sanitizeText(lastMessage.content));

        return {
          success: true,
          content: result.response.text(),
        };
      } catch (error) {
        console.error('Erro no chat SIACT:', error);
        const message = error instanceof Error ? error.message : 'Erro desconhecido';
        return {
          success: false,
          content: `Desculpe, ocorreu um erro ao comunicar com o Gemini: ${message}`,
        };
      }
    }),
}) as any;

export type ChatRouter = typeof chatRouter;
