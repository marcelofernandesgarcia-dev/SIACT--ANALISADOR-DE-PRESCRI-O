/**
 * Router tRPC para Análise de Documentos
 * Integra OCR frontend (Tesseract.js) + backend (PaddleOCR)
 */

import { z } from 'zod';
import { publicProcedure, router } from '../_core/trpc';
import { GoogleGenerativeAI, SchemaType } from '@google/generative-ai';
import { sanitizeText } from '../src/middleware/dataMasking';
import { processAnalysis } from '../src/services/geminiService';

type TextContent = { type: 'text'; text: string };
type ImageContent = { type: 'image_url'; image_url: { url: string; detail?: 'auto' | 'low' | 'high' } };
type FileContent = { type: 'file_url'; file_url: { url: string; mime_type?: string } };
type MessageContent = string | Array<TextContent | ImageContent | FileContent>;

// Schema de validação para análise
const AnalysisInputSchema = z.object({
  texts: z.array(z.string()).min(1, 'Pelo menos um texto é necessário'),
  filenames: z.array(z.string()).optional(),
  ocrConfidence: z.number().optional(),
  language: z.string().default('pt'),
});

// Schema de resposta de análise
const AnalysisResponseSchema = z.object({
  success: z.boolean(),
  processNumber: z.string().optional(),
  dates: z.array(z.object({
    label: z.string(),
    value: z.string(),
  })).optional(),
  values: z.array(z.object({
    label: z.string(),
    amount: z.number(),
    currency: z.string(),
  })).optional(),
  entities: z.array(z.object({
    type: z.string(),
    value: z.string(),
    confidence: z.number(),
  })).optional(),
  prescriptionAnalysis: z.object({
    status: z.enum(['ADMISSIBLE', 'INADMISSIBLE', 'REQUIRES_REVIEW']),
    daysRemaining: z.number().optional(),
    prescriptionDate: z.string().optional(),
    reasoning: z.string(),
  }).optional(),
  maskedText: z.string(),
  error: z.string().optional(),
});

type AnalysisInput = z.infer<typeof AnalysisInputSchema>;
type AnalysisResponse = z.infer<typeof AnalysisResponseSchema>;

// Schema de entrada para extractFull (extração rica de dados do processo)
const ExtractFullInputSchema = z.object({
  text: z.string().min(50, 'Texto insuficiente para extração (mínimo 50 caracteres)'),
});

// Schema de entrada para classifyEvent (classificação de evento manual)
const ClassifyEventInputSchema = z.object({
  description: z.string().min(3, 'Descrição do evento é obrigatória'),
});

const CLASSIFIABLE_EVENT_TYPES = [
  'INSTRUCAO_TECNICA',
  'CITACAO',
  'DECISAO_CONDENATORIA',
  'MERO_EXPEDIENTE',
  'OUTRO_MARCO',
] as const;

// Schema de entrada para generateOpinion (Minuta de Parecer) -- espelha
// shared/analyzer-types.ts::ProcessData/FinalAnalysis, só os campos
// realmente usados por maskProcessData()/generateLegalOpinion() em
// server/src/services/{dataMasking,geminiService}.ts.
const ProcessEventInputSchema = z.object({
  id: z.string(),
  date: z.string(),
  type: z.string(),
  description: z.string(),
  isInterruptive: z.boolean(),
  location: z.string().optional(),
  seiNumber: z.string().optional(),
  pageNumber: z.number().optional(),
  processNumber: z.string().optional(),
});

const BAPDataInputSchema = z.object({
  isEligible: z.boolean(),
  paralysisYears: z.number(),
  debtBelowLimit: z.boolean(),
  noCGUCertification: z.boolean(),
  checklist: z.array(z.object({
    id: z.string(),
    itemDescription: z.string(),
    location: z.string(),
    status: z.string(),
    isValidated: z.boolean().optional(),
  })),
}).optional();

const AnalysisStepResultInputSchema = z.object({
  stepName: z.string(),
  passed: z.boolean(),
  details: z.array(z.string()),
  status: z.string(),
});

const GenerateOpinionInputSchema = z.object({
  processData: z.object({
    processNumber: z.string(),
    debtValue: z.number(),
    dateOfFact: z.string(),
    events: z.array(ProcessEventInputSchema),
    bapData: BAPDataInputSchema,
  }),
  analysis: z.object({
    admissibility: AnalysisStepResultInputSchema,
    prescription: AnalysisStepResultInputSchema,
    bapEligibility: AnalysisStepResultInputSchema,
    validation: AnalysisStepResultInputSchema.optional(),
  }),
});

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const genAI = GEMINI_API_KEY ? new GoogleGenerativeAI(GEMINI_API_KEY) : null;

/**
 * Extrai campos estruturados do texto usando Gemini (direto no servidor,
 * GEMINI_API_KEY nunca sai do processo do backend).
 *
 * Antes chamava invokeLLM (proxy Manus Forge, so funciona hospedado na
 * plataforma Manus) -- substituido na Etapa 4 da unificacao por chamada
 * direta ao Gemini, no mesmo padrao ja usado em
 * server/skills/skill-quesitos/gemini-service.ts (responseMimeType
 * 'application/json' + instrucao de schema no proprio prompt, ja que
 * @google/generative-ai nao tem o response_format.json_schema no estilo
 * OpenAI que o Forge expunha).
 */
async function extractStructuredFields(text: string): Promise<any> {
  if (!genAI) {
    console.warn('GEMINI_API_KEY não configurada -- extração estruturada indisponível.');
    return null;
  }

  const prompt = `Analise o seguinte texto de um processo de Tomada de Contas Especial (TCE) e extraia:
1. Número do processo (formato: TCE-AAAA-NNNNN ou similar)
2. Datas importantes (instauração, vencimento, apresentação)
3. Valores (dívida original, juros, correção monetária)
4. Órgãos envolvidos
5. Responsáveis (nomes, CPF/CNPJ)

Responda APENAS em JSON estruturado, exatamente neste formato:
{
  "processNumber": "string",
  "dates": [{ "label": "string", "value": "AAAA-MM-DD" }],
  "values": [{ "label": "string", "amount": number, "currency": "string" }],
  "entities": [{ "type": "PERSON" | "ORGANIZATION" | "LOCATION", "value": "string", "confidence": number }]
}

Texto:
${text.substring(0, 5000)}`;

  try {
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash',
      systemInstruction: 'Você é um especialista em análise de documentos de TCE. Extraia informações estruturadas em JSON.',
    });

    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
      },
    });

    const responseText = result.response.text();
    return JSON.parse(responseText);
  } catch (error) {
    console.error('Erro ao extrair campos estruturados:', error);
    return null;
  }
}

/**
 * Schema de resposta para extractFullProcessData -- espelha
 * shared/analyzer-types.ts::ProcessData (Partial), com o checklist BAP
 * (Art. 30, Portaria TCU 121/2025) e a timeline de eventos incluídos
 * numa única chamada.
 *
 * Portado de client/src/_legacy-siact/services/geminiService.ts::
 * parseProcessFromPDFText (Etapa 2 do plano de restabelecimento do
 * Analisador conforme vídeo de referência, 10/09/2026) -- simplificado
 * pra uma única chamada síncrona (o original fazia chunking em múltiplas
 * requisições sequenciais para documentos muito grandes, com retry e
 * backoff agressivo contra rate limit; não portado aqui, ver CLAUDE.md).
 */
const fullExtractionSchema = {
  type: SchemaType.OBJECT,
  properties: {
    processNumber: { type: SchemaType.STRING },
    debtValue: { type: SchemaType.NUMBER },
    dateOfFact: { type: SchemaType.STRING, description: 'Formato ISO (AAAA-MM-DD)' },
    processPhase: { type: SchemaType.STRING },
    prescriptionStartPremise: { type: SchemaType.STRING },
    prescriptionStartDate: { type: SchemaType.STRING, description: 'Formato ISO (AAAA-MM-DD)' },
    originalDeadline: { type: SchemaType.STRING },
    hasCGUCertification: { type: SchemaType.BOOLEAN },
    hasConsensualSolution: { type: SchemaType.BOOLEAN },
    isTCE: { type: SchemaType.BOOLEAN },
    eTceNumber: { type: SchemaType.STRING },
    pageNumber: { type: SchemaType.STRING },
    isAnalysable: { type: SchemaType.BOOLEAN },
    documentSummary: { type: SchemaType.STRING },
    validationFlags: {
      type: SchemaType.OBJECT,
      properties: {
        pageRepetition: { type: SchemaType.BOOLEAN },
        materialityMismatch: { type: SchemaType.BOOLEAN },
        borderlineIntercurrent: { type: SchemaType.BOOLEAN },
        requiresHumanReview: { type: SchemaType.BOOLEAN },
      },
      required: ['pageRepetition', 'materialityMismatch', 'borderlineIntercurrent', 'requiresHumanReview'],
    },
    humanSuggestions: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    events: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          date: { type: SchemaType.STRING, description: 'Formato ISO (AAAA-MM-DD)' },
          type: { type: SchemaType.STRING },
          description: { type: SchemaType.STRING },
          isInterruptive: { type: SchemaType.BOOLEAN },
          location: { type: SchemaType.STRING, description: 'Formato: Doc. SEI [Nº] | Pág. [Nº] | [Tipo]' },
          seiNumber: { type: SchemaType.STRING },
          pageNumber: { type: SchemaType.INTEGER },
        },
        required: ['date', 'type', 'description', 'isInterruptive'],
      },
    },
    bapData: {
      type: SchemaType.OBJECT,
      properties: {
        isEligible: { type: SchemaType.BOOLEAN },
        paralysisYears: { type: SchemaType.NUMBER },
        debtBelowLimit: { type: SchemaType.BOOLEAN },
        noCGUCertification: { type: SchemaType.BOOLEAN },
        checklist: {
          type: SchemaType.ARRAY,
          items: {
            type: SchemaType.OBJECT,
            properties: {
              id: { type: SchemaType.STRING, description: 'Item do Art. 30 (I a XII)' },
              itemDescription: { type: SchemaType.STRING },
              location: { type: SchemaType.STRING },
              status: { type: SchemaType.STRING, format: 'enum', enum: ['✅ Extraído', '⚠️ Manual', 'Aguardando'] },
            },
            required: ['id', 'itemDescription', 'location', 'status'],
          },
        },
      },
      required: ['isEligible', 'paralysisYears', 'debtBelowLimit', 'noCGUCertification', 'checklist'],
    },
  },
  required: ['processNumber', 'debtValue', 'dateOfFact', 'processPhase', 'documentSummary'],
} as const;

const FULL_EXTRACTION_SYSTEM_INSTRUCTION = `Você é o SIACT, assistente jurídico especializado e auditor sênior, com foco exclusivo na análise de PRESCRIÇÃO (Principal e Intercorrente) e ADMISSIBILIDADE em processos de Tomada de Contas Especial (TCE).

Base normativa estrita:
- Lei nº 9.873/1999: prazos para o exercício de ação punitiva.
- Resolução TCU nº 344/2022: prescrição principal e intercorrente.
- IN TCU nº 98/2024: critérios de materialidade e admissibilidade.
- Portaria TCU nº 121/2025: procedimentos para o Banco de Arquivamentos por Prescrição (BAP).

Regras:
- Hiatos > 3 anos (intercorrente) ou > 5 anos (principal) são sinal de alerta.
- Mero expediente (vistas e certidões) NÃO interrompe a prescrição.
- Se um dado não for localizado, retorne string vazia -- nunca invente.
- Para cada evento, o campo location deve seguir: "Doc. SEI [Nº] | Pág. [Nº] | [Tipo]".
- Para o checklist BAP (Art. 30 da Portaria 121/2025), extraia os itens com máxima precisão; se um item não for encontrado, status "⚠️ Manual" e location "Não localizado".`;

/**
 * Extrai dados estruturados ricos de um processo (fase, premissa/data de
 * início da prescrição, flags de auditoria de integridade, timeline de
 * eventos, checklist BAP) -- usa o texto inteiro numa única chamada,
 * amostrando início+fim para documentos muito grandes (mesma estratégia
 * de amostragem do texto original, sem o chunking multi-requisição).
 */
async function extractFullProcessData(text: string): Promise<Record<string, unknown> | null> {
  if (!genAI) {
    console.warn('GEMINI_API_KEY não configurada -- extração completa indisponível.');
    return null;
  }

  const SAMPLE_SIZE = 40000;
  const contextSample =
    text.length > SAMPLE_SIZE * 2
      ? `${text.substring(0, SAMPLE_SIZE)}\n\n[... TRECHO INTERMEDIÁRIO OMITIDO PARA OTIMIZAÇÃO ...]\n\n${text.substring(text.length - SAMPLE_SIZE)}`
      : text;

  try {
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash',
      systemInstruction: FULL_EXTRACTION_SYSTEM_INSTRUCTION,
    });

    const result = await model.generateContent({
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Analise o texto a seguir, extraído de um processo administrativo, e extraia os dados estruturados conforme o schema (número do processo, valor, datas, fase, timeline de eventos e checklist BAP).\n\nTexto do processo:\n${contextSample}`,
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: fullExtractionSchema as any,
      },
    });

    return JSON.parse(result.response.text());
  } catch (error) {
    console.error('Erro na extração completa (extractFullProcessData):', error);
    throw error;
  }
}

/**
 * Classifica a natureza de um evento descrito manualmente (usado por
 * "2. Adicionar Evento Manual" no Analisador) -- sugere o EventType e se
 * o marco é interruptivo da prescrição.
 *
 * Portado de client/src/_legacy-siact/services/geminiService.ts::
 * analyzeEventNature (Etapa 4 do plano de restabelecimento do
 * Analisador, 10/09/2026) -- o original chamava o Gemini direto do
 * navegador, sem mascaramento; aqui a descrição passa por
 * sanitizeText() antes de qualquer chamada, mesmo padrão do resto do
 * router.
 */
async function classifyEventNature(
  description: string
): Promise<{ type: (typeof CLASSIFIABLE_EVENT_TYPES)[number]; justification: string } | null> {
  if (!genAI) {
    console.warn('GEMINI_API_KEY não configurada -- classificação de evento indisponível.');
    return null;
  }

  try {
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash',
      systemInstruction: 'Classifique o evento jurídico descrito abaixo. Responda apenas JSON.',
    });

    const result = await model.generateContent({
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Classifique o seguinte evento de um processo de contas: "${description}".

As categorias possíveis são:
- INSTRUCAO_TECNICA (Pareceres, notas técnicas)
- CITACAO (Notificação oficial do responsável)
- DECISAO_CONDENATORIA (Acórdãos)
- MERO_EXPEDIENTE (Despachos de encaminhamento, juntada de documentos sem análise)
- OUTRO_MARCO (Outros atos inequívocos de apuração)

Retorne JSON no formato: { "suggestedType": "CATEGORIA", "justification": "Breve motivo" }`,
            },
          ],
        },
      ],
      generationConfig: { responseMimeType: 'application/json' },
    });

    const parsed = JSON.parse(result.response.text());
    const suggestedType = CLASSIFIABLE_EVENT_TYPES.includes(parsed.suggestedType)
      ? parsed.suggestedType
      : 'OUTRO_MARCO';

    return { type: suggestedType, justification: parsed.justification || '' };
  } catch (error) {
    console.error('Erro ao classificar evento (classifyEventNature):', error);
    throw error;
  }
}

/**
 * Analisa prescrição baseado em datas extraídas
 */
function analyzePrescription(dates: any[]): any {
  if (!dates || dates.length === 0) {
    return {
      status: 'REQUIRES_REVIEW',
      reasoning: 'Não foi possível identificar datas para análise de prescrição',
    };
  }

  // Encontrar data de instauração
  const startDate = dates.find(d => d.label.toLowerCase().includes('instauração'))?.value
    || dates.find(d => d.label.toLowerCase().includes('início'))?.value
    || dates[0]?.value;

  if (!startDate) {
    return {
      status: 'REQUIRES_REVIEW',
      reasoning: 'Data de instauração não identificada',
    };
  }

  const start = new Date(startDate);
  const now = new Date();
  const fiveYearsMs = 5 * 365.25 * 24 * 60 * 60 * 1000;
  const prescriptionDate = new Date(start.getTime() + fiveYearsMs);
  const daysRemaining = Math.ceil((prescriptionDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));

  let status: 'ADMISSIBLE' | 'INADMISSIBLE' | 'REQUIRES_REVIEW';
  let reasoning: string;

  if (daysRemaining < 0) {
    status = 'INADMISSIBLE';
    reasoning = `Processo prescrito em ${prescriptionDate.toLocaleDateString('pt-BR')} (${Math.abs(daysRemaining)} dias atrás)`;
  } else if (daysRemaining < 180) {
    status = 'REQUIRES_REVIEW';
    reasoning = `Alerta: Prescrição em ${prescriptionDate.toLocaleDateString('pt-BR')} (${daysRemaining} dias restantes)`;
  } else {
    status = 'ADMISSIBLE';
    reasoning = `Processo admissível. Prescrição em ${prescriptionDate.toLocaleDateString('pt-BR')} (${daysRemaining} dias restantes)`;
  }

  return {
    status,
    daysRemaining,
    prescriptionDate: prescriptionDate.toISOString().split('T')[0],
    reasoning,
  };
}

/**
 * Processa análise de documentos
 */
export const analysisRouter = router({
  analyze: publicProcedure
    .input(AnalysisInputSchema)
    .mutation(async ({ input }) => {
      try {
        // Combinar todos os textos
        const combinedText = input.texts.join('\n\n');

        // Mascarar dados sensíveis (LGPD) -- implementação única e
        // compartilhada, ver server/src/middleware/dataMasking.ts
        const maskedText = sanitizeText(combinedText);

        // Extrair campos estruturados
        let structuredData = null;
        try {
          structuredData = await extractStructuredFields(maskedText);
        } catch (e) {
          console.error('Erro ao extrair campos:', e);
        }

        // Analisar prescrição
        const prescriptionAnalysis = analyzePrescription(structuredData?.dates);

        return {
          success: true,
          processNumber: structuredData?.processNumber,
          dates: structuredData?.dates,
          values: structuredData?.values,
          entities: structuredData?.entities,
          prescriptionAnalysis,
          maskedText,
        };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido';
        return {
          success: false,
          maskedText: '',
          error: errorMessage,
        };
      }
    }),

  /**
   * Extração rica de dados do processo (fase, premissa de início da
   * prescrição, flags de auditoria de integridade, timeline de eventos,
   * checklist BAP) -- alimenta o formulário "1. Dados do Processo" e a
   * "Linha do Tempo" do Analisador, restabelecidos conforme o vídeo de
   * referência (Etapa 2 do plano, 10/09/2026).
   */
  extractFull: publicProcedure
    .input(ExtractFullInputSchema)
    .mutation(async ({ input }) => {
      try {
        const maskedText = sanitizeText(input.text);
        const extracted = await extractFullProcessData(maskedText);

        if (!extracted) {
          return {
            success: false,
            error: 'GEMINI_API_KEY não configurada -- extração completa indisponível.',
          };
        }

        const rawEvents = Array.isArray((extracted as any).events) ? (extracted as any).events : [];
        const events = rawEvents.map((e: any, idx: number) => ({
          id: `${Date.now()}-${idx}`,
          date: e.date || '',
          type: e.type || 'OUTRO_MARCO',
          description: e.description || 'Evento sem descrição',
          isInterruptive: e.isInterruptive ?? true,
          location: e.location || '',
          seiNumber: e.seiNumber || '',
          pageNumber: typeof e.pageNumber === 'number' ? e.pageNumber : undefined,
        }));

        return {
          success: true,
          processNumber: (extracted as any).processNumber || '',
          debtValue: typeof (extracted as any).debtValue === 'number' ? (extracted as any).debtValue : 0,
          dateOfFact: (extracted as any).dateOfFact || '',
          processPhase: (extracted as any).processPhase || '',
          prescriptionStartPremise: (extracted as any).prescriptionStartPremise || '',
          prescriptionStartDate: (extracted as any).prescriptionStartDate || '',
          originalDeadline: (extracted as any).originalDeadline || '',
          hasCGUCertification: (extracted as any).hasCGUCertification || false,
          hasConsensualSolution: (extracted as any).hasConsensualSolution || false,
          isTCE: (extracted as any).isTCE || false,
          eTceNumber: (extracted as any).eTceNumber || '',
          pageNumber: (extracted as any).pageNumber || '',
          isAnalysable: (extracted as any).isAnalysable ?? true,
          documentSummary: (extracted as any).documentSummary || '',
          validationFlags: (extracted as any).validationFlags || {
            pageRepetition: false,
            materialityMismatch: false,
            borderlineIntercurrent: false,
            requiresHumanReview: false,
          },
          humanSuggestions: Array.isArray((extracted as any).humanSuggestions) ? (extracted as any).humanSuggestions : [],
          bapData: (extracted as any).bapData || {
            isEligible: false,
            paralysisYears: 0,
            debtBelowLimit: false,
            noCGUCertification: false,
            checklist: [],
          },
          events,
        };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido';
        return {
          success: false,
          error: errorMessage,
        };
      }
    }),

  /**
   * Gera a Minuta de Parecer (coração do produto, conforme o vídeo de
   * referência) -- Etapa 3 do plano de restabelecimento do Analisador
   * (10/09/2026). Religa server/src/services/geminiService.ts::
   * processAnalysis, já escrito e já mascarando corretamente
   * (maskProcessData) antes de qualquer chamada ao Gemini -- só precisou
   * corrigir o modelo 'gemini-pro' (descontinuado) para 'gemini-2.0-flash'.
   * Cai em parecer offline (gerado localmente, sem IA) se GEMINI_API_KEY
   * não estiver configurada ou a chamada falhar -- nunca quebra o fluxo.
   */
  generateOpinion: publicProcedure
    .input(GenerateOpinionInputSchema)
    .mutation(async ({ input }) => {
      try {
        const { analysis, aiParecer, maskedData } = await processAnalysis(
          input.processData as any,
          input.analysis as any
        );
        return {
          success: true,
          aiParecer: aiParecer || null,
          maskedData,
          analysis,
        };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido';
        return {
          success: false,
          error: errorMessage,
        };
      }
    }),

  /**
   * Classifica a natureza de um evento manual (sugere EventType +
   * se é interruptivo) -- Etapa 4 do plano de restabelecimento do
   * Analisador (10/09/2026).
   */
  classifyEvent: publicProcedure
    .input(ClassifyEventInputSchema)
    .mutation(async ({ input }) => {
      try {
        const maskedDescription = sanitizeText(input.description);
        const result = await classifyEventNature(maskedDescription);

        if (!result) {
          return {
            success: false,
            error: 'GEMINI_API_KEY não configurada -- classificação indisponível.',
          };
        }

        return {
          success: true,
          type: result.type,
          isInterruptive: result.type !== 'MERO_EXPEDIENTE',
          justification: result.justification,
        };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido';
        return {
          success: false,
          error: errorMessage,
        };
      }
    }),

  /**
   * Processa arquivo com OCR backend (PaddleOCR)
   * Fallback para quando Tesseract.js falha
   */
  processWithPaddleOCR: publicProcedure
    .input(z.object({
      filename: z.string(),
      fileBuffer: z.string(), // Base64 encoded
      language: z.string().default('pt'),
    }))
    .output(z.object({
      success: z.boolean(),
      text: z.string(),
      confidence: z.number(),
      pages: z.number(),
      error: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      // TODO: Implementar quando PaddleOCR estiver instalado
      return {
        success: false,
        text: '',
        confidence: 0,
        pages: 0,
        error: 'PaddleOCR não está disponível nesta versão',
      };
    }),

  /**
   * Valida conformidade com IN TCU 98/2024
   */
  validateCompliance: publicProcedure
    .input(z.object({
      processNumber: z.string().optional(),
      datesProvided: z.array(z.string()).optional(),
      valuesProvided: z.array(z.number()).optional(),
    }))
    .query(({ input }) => {
      const issues: string[] = [];
      const recommendations: string[] = [];

      // Validar número de processo
      if (!input.processNumber) {
        issues.push('Número de processo não identificado');
        recommendations.push('Forneça o número do processo no formato TCE-AAAA-NNNNN');
      }

      // Validar datas
      if (!input.datesProvided || input.datesProvided.length === 0) {
        issues.push('Datas críticas não identificadas');
        recommendations.push('Certifique-se de que o documento contém data de instauração e vencimento');
      }

      // Validar valores
      if (!input.valuesProvided || input.valuesProvided.length === 0) {
        issues.push('Valores não identificados');
        recommendations.push('Verifique se o documento contém informações de valores da dívida');
      } else {
        // Verificar limite de R$ 120 mil
        const totalValue = input.valuesProvided.reduce((a, b) => a + b, 0);
        if (totalValue < 120000) {
          recommendations.push('Valor total abaixo de R$ 120 mil - pode ser classificado como Débito Inferior');
        }
      }

      return {
        compliant: issues.length === 0,
        issues,
        recommendations,
      };
    }),
}) as any;

export type AnalysisRouter = typeof analysisRouter;

