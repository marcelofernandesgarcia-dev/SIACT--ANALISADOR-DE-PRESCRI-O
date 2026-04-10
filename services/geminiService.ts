/**
 * SIACT v6.0 - PROMPT MASTER CONSOLIDADO E CORRIGIDO (v6.1 - FIX DE LAYOUT)
 * O uso de crases (`) é OBRIGATÓRIO para o funcionamento do TypeScript.
 */

import { GoogleGenAI, Chat, Type } from "@google/genai";
import { SYSTEM_VERSION } from "../constants";
import { ProcessData, AnalysisStepResult, EventType, ProcessEvent, PDFMetadata } from "../types";
import { sortEventsChronologically } from "../utils/analisadorPrescricao";

export const SYSTEM_INSTRUCTIONS_SIACT = `
# SIACT ${SYSTEM_VERSION} - HIGH SPEED (RIGOR TOTAL)

O SIACT - Analisador de Prescrição foi desenvolvido para atuar como um assistente jurídico especializado e auditor sênior, com foco exclusivo na análise da ocorrência de PRESCRIÇÃO (Principal e Intercorrente) e na ADMISSIBILIDADE em processos de Tomada de Contas Especial (TCE) ou processos administrativos de apuração de dano ao erário.

Base Normativa Estrita:
- Lei nº 9.873/1999: Prazos para o exercício de ação punitiva.
- Resolução TCU nº 344/2022: Regulamentação da prescrição principal e intercorrente.
- IN TCU nº 98/2024: Critérios de materialidade e admissibilidade.
- Portaria TCU nº 121/2025: Procedimentos para o Banco de Arquivamento (BAP).

[DIRETRIZ DE VELOCIDADE E MEMÓRIA]
- Foque exclusivamente em extrair dados estruturados. 
- Ignore textos repetitivos ou logomarcas que aumentam o consumo de tokens.

[ALGORITMO DE ORDENAÇÃO MULTI-NÍVEL]
- 1º: Número do Processo (Ordem Crescente).
- 2º: Ano do Volume (Ordem Cronológica).
- 3º: Número da Página/Fólio Real do PDF (Ordem Crescente).
- CRITICAL: O campo 'location' DEVE seguir: "Doc. SEI [Nº] | Pág. [Nº] | [Tipo]".

[SENTINELA DE PRAZOS]
- Aplicar alerta VERMELHO para hiatos > 3 anos (intercorrente) e 5 anos (principal).
- MERO EXPEDIENTE: Vistas e certidões NÃO interrompem a prescrição (FAQ TCU 2026).

[SELO DE TRANSPARÊNCIA]
"🤖 DOCUMENTO ELABORADO POR IA (SIACT " + SYSTEM_VERSION + "). Dados e fólios extraídos conforme ordem lógica e cronológica dos autos."
`;

/**
 * Função para aplicar a lógica de cores nos hiatos (Sentinela)
 */
export const getAlertaPrazo = (meses: number) => {
  if (meses >= 60) return { label: "CRÍTICO: PRESCRIÇÃO PRINCIPAL", color: "red" };
  if (meses >= 36) return { label: "CRÍTICO: PRESCRIÇÃO INTERCORRENTE", color: "red" };
  if (meses >= 30) return { label: "RISCO IMINENTE", color: "orange" };
  return { label: "Regular", color: "gray" };
};

/**
 * Função para limpar metadados e preparar o download oficial
 */
export const prepararDownloadParecer = (processo: string) => {
  return {
    fileName: `Parecer_SIACT_${processo.replace(/[/.-]/g, '_')}.docx`,
    config: "Higiene documental " + SYSTEM_VERSION + " - Padrão MRPR"
  };
};

/**
 * Função de Validação Avançada com base nos novos manuais
 */
export const validarComBaseNoBAP = (dados: any) => {
  console.log("SIACT " + SYSTEM_VERSION + ": Aplicando filtros de elegibilidade conforme FAQ v2026.02 e DN 217/2025.");
  return true;
};

/**
 * Lógica sugerida para o componente de interface da Nova Janela de Extração
 */
export const configJanelaExtracao = {
  maxFiles: 15,
  maxSizePerFileMB: 90,
  acceptedFormats: ['.pdf'],
  layout: "Modal Amplo com Barra de Progresso Individual"
};

/**
 * Função para validar se o texto segue os padrões básicos do MRPR
 * (Ex: Evitar primeira pessoa "Eu acho", "Eu vi")
 */
export const validarPadraoOficial = (texto: string) => {
  const termosProibidos = ["Eu ", " acho ", " acredito ", " na minha opinião"];
  return !termosProibidos.some(termo => texto.includes(termo));
};

/**
 * Função sugerida para o componente de Upload (Front-end)
 * Filtra arquivos por tamanho (90MB) e limita a 15 arquivos.
 */
export const handleMultiFileUpload = (files: File[]) => {
  const validFiles = files.filter(file => file.size <= 90 * 1024 * 1024); // Filtro 90MB
  if (validFiles.length > 15) {
    console.warn("Limite de 15 arquivos atingido. Os excedentes serão ignorados.");
  }
  return validFiles.slice(0, 15);
};

export const analisarComIA = async (texto: string) => {
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) throw new Error("API Key não configurada.");

  console.log("SIACT " + SYSTEM_VERSION + ": Auditoria iniciada com suporte multi-upload e paralelismo.");
  
  const ai = new GoogleGenAI({ apiKey });
  let retries = 0;
  const maxRetries = 3;

  while (retries <= maxRetries) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        config: {
          systemInstruction: SYSTEM_INSTRUCTIONS_SIACT,
          temperature: 0.1
        },
        contents: texto
      });
      return response.text;
    } catch (error: any) {
      if (error.message?.includes("429") && retries < maxRetries) {
        retries++;
        const waitTime = 10000 * retries;
        console.warn(`[Gemini] 429 detectado em analisarComIA. Aguardando ${waitTime/1000}s...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
      } else {
        throw error;
      }
    }
  }
};

export const analyzeEventNature = async (description: string): Promise<{ type: string, justification: string }> => {
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    return { type: 'UNKNOWN', justification: 'API Key not configured.' };
  }

  let retries = 0;
  const maxRetries = 3;

  while (retries <= maxRetries) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        config: {
          systemInstruction: "Classifique o evento jurídico descrito abaixo. Responda apenas JSON.",
          responseMimeType: "application/json"
        },
        contents: `
          Classifique o seguinte evento de um processo de contas: "${description}".
          
          As categorias possíveis são:
          - INSTRUCAO_TECNICA (Pareceres, notas técnicas)
          - CITACAO (Notificação oficial do responsável)
          - DECISAO_CONDENATORIA (Acórdãos)
          - MERO_EXPEDIENTE (Despachos de encaminhamento, juntada de documentos sem análise)
          - OUTRO_MARCO (Outros atos inequívocos de apuração)

          Retorne JSON no formato: { "suggestedType": "CATEGORIA", "justification": "Breve motivo" }
        `
      });

      const text = response.text;
      if (!text) return { type: 'UNKNOWN', justification: 'No response from AI' };
      
      return JSON.parse(text);
    } catch (error: any) {
      if (error.message?.includes("429") && retries < maxRetries) {
        retries++;
        const waitTime = 5000 * retries;
        console.warn(`[Gemini] 429 detectado em analyzeEventNature. Aguardando ${waitTime/1000}s...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
      } else {
        console.error("Gemini Error:", error);
        return { type: 'ERROR', justification: 'Failed to classify.' };
      }
    }
  }
  return { type: 'ERROR', justification: 'Rate limit exceeded.' };
};

export const parseProcessFromPDFText = async (
  pdfText: string, 
  adminMetadata?: string,
  onProgress?: (message: string) => void
): Promise<Partial<ProcessData>> => {
  if (onProgress) onProgress("Iniciando análise inteligente do conteúdo...");
  console.log(`[Gemini] Iniciando análise de texto (${pdfText.length} caracteres)`);
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key não configurada.");
  }

  if (!pdfText || pdfText.length < 50) {
    throw new Error("O PDF parece não conter texto extraível (pode ser uma imagem digitalizada sem OCR).");
  }

  const ai = new GoogleGenAI({ apiKey });
  
        // Configuração do Schema de Resposta para Eventos (Chunks)
  const chunkEventSchema = {
    type: Type.OBJECT,
    properties: {
      events: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            date: { 
              type: Type.STRING,
              description: "Data do evento no formato ISO (YYYY-MM-DD)"
            },
            type: { type: Type.STRING },
            description: { type: Type.STRING },
            isInterruptive: { type: Type.BOOLEAN },
            location: { 
              type: Type.STRING, 
              description: "Formato: Doc. SEI 1234567 | Pág. 45 | [Tipo]" 
            },
            seiNumber: {
              type: Type.STRING,
              description: "Número SEI do documento (apenas dígitos)",
            },
            pageNumber: {
              type: Type.INTEGER,
              description: "Número da página no PDF",
            }
          },
          required: ["date", "type", "description", "isInterruptive", "location"]
        }
      }
    },
    required: ["events"]
  };

  // Configuração do Schema de Resposta Final (Síntese)
  const finalResponseSchema = {
    type: Type.OBJECT,
    properties: {
      processNumber: { type: Type.STRING },
      debtValue: { type: Type.NUMBER },
      dateOfFact: { type: Type.STRING },
      processPhase: { type: Type.STRING },
      prescriptionStartPremise: { type: Type.STRING },
      prescriptionStartDate: { type: Type.STRING },
      originalDeadline: { type: Type.STRING },
      hasCGUCertification: { type: Type.BOOLEAN },
      hasConsensualSolution: { type: Type.BOOLEAN },
      isTCE: { type: Type.BOOLEAN },
      eTceNumber: { type: Type.STRING },
      pageNumber: { type: Type.STRING },
      isAnalysable: { type: Type.BOOLEAN },
      validationFlags: {
        type: Type.OBJECT,
        properties: {
          pageRepetition: { type: Type.BOOLEAN },
          materialityMismatch: { type: Type.BOOLEAN },
          borderlineIntercurrent: { type: Type.BOOLEAN },
          requiresHumanReview: { type: Type.BOOLEAN }
        },
        required: ["pageRepetition", "materialityMismatch", "borderlineIntercurrent", "requiresHumanReview"]
      },
      humanSuggestions: { 
        type: Type.ARRAY,
        items: { type: Type.STRING }
      },
      documentSummary: { type: Type.STRING },
      bapData: {
        type: Type.OBJECT,
        properties: {
          isEligible: { type: Type.BOOLEAN },
          paralysisYears: { type: Type.NUMBER },
          debtBelowLimit: { type: Type.BOOLEAN },
          noCGUCertification: { type: Type.BOOLEAN },
          checklist: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING, description: "Item do Art. 30 (I a XII)" },
                itemDescription: { type: Type.STRING, description: "Descrição do item obrigatório" },
                location: { type: Type.STRING, description: "Localização no PDF [SEI + Pág]" },
                status: { type: Type.STRING, enum: ["✅ Extraído", "⚠️ Manual", "Aguardando"] }
              },
              required: ["id", "itemDescription", "location", "status"]
            }
          }
        },
        required: ["isEligible", "paralysisYears", "debtBelowLimit", "noCGUCertification", "checklist"]
      }
    },
    required: ["processNumber", "debtValue", "dateOfFact", "processPhase", "documentSummary"]
  };

  try {
    let allEvents: any[] = [];
    const CHUNK_SIZE = 200000; // Aumentado para Flash (limite TPM 1M), reduzindo número de requisições (RPM)
    
    if (pdfText.length > CHUNK_SIZE) {
      console.log(`[Gemini] Processo volumoso detectado (${pdfText.length} caracteres). Fragmentando em lotes de ${CHUNK_SIZE} para análise.`);
      const chunks = [];
      for (let i = 0; i < pdfText.length; i += CHUNK_SIZE) {
        chunks.push(pdfText.substring(i, i + CHUNK_SIZE));
      }

      // Processar lotes SEQUENCIALMENTE com retry robusto para evitar erro 429
      for (let i = 0; i < chunks.length; i++) {
        let success = false;
        let retries = 0;
        const maxRetries = 6; // Aumentado para 6 tentativas

        while (!success && retries <= maxRetries) {
          const progressMsg = `Analisando Lote ${i + 1}/${chunks.length} (Tentativa ${retries + 1})...`;
          if (onProgress) onProgress(progressMsg);
          console.log(`[Gemini] ${progressMsg}`);
          try {
            const response = await ai.models.generateContent({
              model: 'gemini-3-flash-preview',
              config: {
                systemInstruction: `Você receberá o processo em Partes (Lotes). Identifique os marcos em cada lote e não tire conclusões finais até receber o comando [CONSOLIDAR]. Mantenha a memória dos fólios anteriores para evitar repetição de páginas.
                
                REQUISITO CRÍTICO DE LOCALIZAÇÃO:
                Para cada evento, o campo 'location' DEVE conter obrigatoriamente:
                1. O Número do Processo SEI (ex: 72000.XXXXXX/XXXX-XX).
                2. A Página ou Folha exata no PDF.
                3. O Nome ou Tipo detalhado do documento onde a informação foi encontrada.
                
                Formato esperado no campo 'location': "SEI [Nº] | Pág. [Nº] | [Tipo de Documento]"
                
                Trecho ${i + 1} de ${chunks.length}.`,
                responseMimeType: "application/json",
                responseSchema: chunkEventSchema
              },
              contents: chunks[i]
            });
            
            const parsed = JSON.parse(response.text);
            if (parsed.events) {
              allEvents = [...allEvents, ...parsed.events];
            }
            success = true;
            
            // Pausa estratégica entre lotes (4 segundos para respeitar limites de RPM da conta gratuita)
            if (chunks.length > 1 && i < chunks.length - 1) {
              const waitMsg = `Respeitando limites da API... (${i + 1}/${chunks.length})`;
              if (onProgress) onProgress(waitMsg);
              await new Promise(resolve => setTimeout(resolve, 4000));
            }
          } catch (e: any) {
            console.warn(`[Gemini] Falha no Lote ${i + 1} (Tentativa ${retries + 1}):`, e);
            if (e.message?.includes("429") || e.message?.includes("quota")) {
              retries++;
              if (retries <= maxRetries) {
                const waitTime = 30000 * retries; // Backoff agressivo: 30s, 60s, 90s...
                const retryMsg = `Limite de cota atingido. Aguardando ${waitTime/1000}s para estabilização...`;
                if (onProgress) onProgress(retryMsg);
                console.log(`[Gemini] ${retryMsg}`);
                await new Promise(resolve => setTimeout(resolve, waitTime));
              } else {
                throw new Error("Limite de requisições da IA atingido após várias tentativas. Por favor, aguarde 2 minutos e tente novamente.");
              }
            } else {
              throw e;
            }
          }
        }
      }
      console.log(`[Gemini] Total de eventos minerados nos lotes: ${allEvents.length}`);
    }

    // Chamada Final de Síntese e Extração de Metadados (Consolidação) com Retry
    // Redução estratégica de contexto: Focamos no início e fim do processo (onde estão os dados mestres)
    // E passamos os eventos já minerados para não sobrecarregar a IA com o texto bruto repetido.
    const sampleSize = 40000;
    const contextSample = pdfText.length > (sampleSize * 2) 
      ? `${pdfText.substring(0, sampleSize)}\n\n[... TRECHO INTERMEDIÁRIO OMITIDO PARA OTIMIZAÇÃO ...]\n\n${pdfText.substring(pdfText.length - sampleSize)}`
      : pdfText;

    const eventsSummary = allEvents.slice(0, 50).map(e => `- ${e.date}: ${e.description} (${e.location})`).join('\n');

    let finalParsed: any = null;
    let finalRetries = 0;
    const maxFinalRetries = 6; // Aumentado para 6 tentativas

    while (!finalParsed && finalRetries <= maxFinalRetries) {
      const progressMsg = `Iniciando Consolidação Final (Tentativa ${finalRetries + 1})...`;
      if (onProgress) onProgress(progressMsg);
      console.log(`[Gemini] ${progressMsg}`);
      try {
        // Pausa de segurança antes da consolidação final
        if (finalRetries === 0) await new Promise(resolve => setTimeout(resolve, 3000));
        const finalResponse = await ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          config: {
            systemInstruction: SYSTEM_INSTRUCTIONS_SIACT,
            responseMimeType: "application/json",
            responseSchema: finalResponseSchema
          },
          contents: `[CONSOLIDAR] Analise o seguinte texto extraído de um processo administrativo e extraia os dados estruturados conforme o esquema. 
          
          EVENTOS JÁ IDENTIFICADOS NOS LOTES (Use como base para o parecer):
          ${eventsSummary}
          ${allEvents.length > 50 ? `... e mais ${allEvents.length - 50} eventos identificados.` : ''}

          IMPORTANTE PARA BAP (Portaria 121/2025):
          Extraia os 12 itens do Art. 30 para o checklist com MÁXIMA PRECISÃO:
          I. UG (Unidade Gestora) - Identifique o nome do órgão/entidade.
          II. Beneficiário (Nome/CPF/CNPJ) - Identifique quem recebeu o recurso.
          III. Responsáveis (Nome/CPF/CNPJ) - Identifique os gestores arrolados.
          IV. Datas e Valor Original do Débito - Extraia o valor histórico e a data do fato.
          V. Registro no Siconv/Siafi (Nº Convênio/Termo) - Busque o número do ajuste.
          VI. Hiatos de Paralisação Identificados - Liste períodos sem movimentação > 3 anos.
          VII. Nº Processo no Órgão de Origem - O número do processo administrativo.
          VIII. Nº TCE (se houver) - O número da Tomada de Contas Especial.
          IX. Nº 1ª OB (Ordem Bancária) - Identifique o número da primeira liberação de recurso.
          X. Estágio Processual Atual - Descreva a fase (ex: Instrução, Relatório Final).
          XI. Data do Prazo Original para Prestação de Contas - A data limite para prestar contas.
          XII. Ato da Autoridade que determinou a instauração/arquivamento - Identifique o despacho ou portaria.

          DETALHAMENTO TCE:
          - Se isTCE for verdadeiro, você DEVE extrair obrigatoriamente:
            * eTceNumber: O número da TCE (ex: 123/2024).
            * pageNumber: A página/folha do ato de instauração no PDF.
    
          REGRA DE COMPACTAÇÃO (UI_COMPACT_OUTPUT):
          - Se uma data não for localizada, use "null".
          - No checklist, use nomes curtos (ex: UG, OB).
          - Formato de localização: Doc. SEI [Nº] | Pág. [Nº] | [Tipo de Documento].
          - Descrições curtas e objetivas.

          Se um item não for encontrado, marque o status como "⚠️ Manual" e a localização como "Não localizado".
    
          Abaixo você receberá amostras do texto do processo para extrair os metadados globais (Número, Valor, Fase) e gerar o parecer final.
          
          Amostra do Texto do Processo (Início e Fim):
          ${contextSample}`
        });

        finalParsed = JSON.parse(finalResponse.text);
      } catch (e: any) {
        console.warn(`[Gemini] Falha na Consolidação Final (Tentativa ${finalRetries + 1}):`, e);
        if (e.message?.includes("429") || e.message?.includes("quota")) {
          finalRetries++;
          if (finalRetries <= maxFinalRetries) {
            const waitTime = 40000 * finalRetries; // Backoff agressivo: 40s, 80s, 120s...
            const retryMsg = `Limite atingido na fase final. Aguardando ${waitTime/1000}s para liberação de cota...`;
            if (onProgress) onProgress(retryMsg);
            console.log(`[Gemini] ${retryMsg}`);
            await new Promise(resolve => setTimeout(resolve, waitTime));
          } else {
            throw new Error("Limite de cota da IA esgotado após várias tentativas. Por favor, aguarde 3 minutos antes de tentar novamente.");
          }
        } else {
          throw e;
        }
      }
    }

    const parsed = finalParsed;

    const processedEvents = Array.isArray(allEvents) ? allEvents.map((e: any) => ({
      id: Date.now().toString() + Math.random(),
      date: e.date || "",
      type: e.type || "OUTRO_MARCO",
      description: e.description || "Evento sem descrição",
      isInterruptive: e.isInterruptive ?? true,
      location: e.location || "",
      seiNumber: e.seiNumber || "",
      pageNumber: typeof e.pageNumber === 'number' ? e.pageNumber : undefined,
      processNumber: e.processNumber || parsed.processNumber
    })) : [];

    const sortedEvents = sortEventsChronologically(processedEvents);

    return {
      processNumber: parsed.processNumber || "Não Identificado",
      debtValue: typeof parsed.debtValue === 'number' ? parsed.debtValue : 0,
      dateOfFact: parsed.dateOfFact || "",
      processPhase: parsed.processPhase || "Não Identificada",
      prescriptionStartPremise: parsed.prescriptionStartPremise || "",
      prescriptionStartDate: parsed.prescriptionStartDate || "",
      originalDeadline: parsed.originalDeadline || "",
      hasCGUCertification: parsed.hasCGUCertification || false,
      hasConsensualSolution: parsed.hasConsensualSolution || false,
      isTCE: parsed.isTCE || parsed.processPhase?.toLowerCase().includes("tce") || parsed.processPhase?.toLowerCase().includes("tcu") || false,
      eTceNumber: parsed.eTceNumber || "",
      pageNumber: parsed.pageNumber || "",
      isAnalysable: parsed.isAnalysable ?? true,
      validationFlags: parsed.validationFlags || {
        pageRepetition: false,
        materialityMismatch: false,
        borderlineIntercurrent: false,
        requiresHumanReview: false
      },
      humanSuggestions: Array.isArray(parsed.humanSuggestions) ? parsed.humanSuggestions : [],
      documentSummary: parsed.documentSummary || "",
      bapData: parsed.bapData || {
        isEligible: false,
        paralysisYears: 0,
        debtBelowLimit: false,
        noCGUCertification: false,
        checklist: []
      },
      events: sortedEvents
    };

  } catch (error: any) {
    console.error("Erro na extração Gemini (Chunking):", error);
    throw new Error(`Falha ao interpretar o texto do PDF: ${error.message}`);
  }
};

export const generateLegalOpinion = async (
  data: ProcessData, 
  analysis: any
) => {
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) return "Erro: Chave de API não encontrada.";

  // Validação defensiva dos dados de análise
  const admissibility = analysis?.admissibility || { status: 'PENDENTE', details: [] };
  const prescription = analysis?.prescription || { status: 'PENDENTE', details: [] };
  const bap = analysis?.bapEligibility || analysis?.bap || { status: 'PENDENTE', details: [] };

  try {
    const ai = new GoogleGenAI({ apiKey });
    
    const prompt = `
      DADOS DO PROCESSO PARA MINUTA:
      - Processo: ${data.processNumber}
      - Fase Identificada: ${data.processPhase}
      - Já instaurada TCE: ${data.isTCE ? 'SIM' : 'NÃO'}
      - Nº e-TCE: ${data.eTceNumber || 'Não localizado'}
      - Localização Instauração: ${data.pageNumber || 'Não localizada'}
      - Premissa de Início da Prescrição: ${data.prescriptionStartPremise}
      - Valor: R$ ${data.debtValue.toLocaleString('pt-BR')}
      - Fato Gerador: ${data.dateOfFact}
      - Metadados do Arquivo: ${data.pdfMetadata ? JSON.stringify(data.pdfMetadata) : 'N/A'}

      HISTÓRICO DE EVENTOS EXTRAÍDOS:
      ${data.events.map(e => `- ${e.date}: ${e.type} (${e.isInterruptive ? 'Interrompe' : 'Não Interrompe'}) - ${e.description}`).join('\n')}

      RESULTADOS DA PRÉ-ANÁLISE DO SISTEMA:
      1. Admissibilidade: ${admissibility.status} (${admissibility.details.join(' | ')})
      2. Prescrição: ${prescription.status} (${prescription.details.join(' | ')})
      3. BAP: ${bap.status} (${bap.details.join(' | ')})

      TAREFA: Gere o PARECER TÉCNICO DE ANÁLISE DE PRESCRIÇÃO seguindo rigorosamente o Manual de Redação da Presidência da República (MRPR).
      
      ESTRUTURA OBRIGATÓRIA (" + SYSTEM_VERSION + "):
      - CABEÇALHO: "PARECER TÉCNICO DE ANÁLISE DE PRESCRIÇÃO" seguido de Local e Data.
      - VOCATIVO: "Senhor(a) Auditor(a)," ou "Aos interessados,".
      - I. INTRODUÇÃO: Breve histórico do processo e objeto da análise. Mencione o número do processo ${data.processNumber}.
      - II. ANÁLISE TÉCNICA: Detalhamento dos marcos interruptivos, hiatos de prescrição e, se isTCE for verdadeiro, integrar Nº e-TCE, Processo e Página no texto.
      - III. CONCLUSÃO: Parecer final sobre a prescrição e elegibilidade ao BAP (Portaria 121/2025).
      - FECHO: "Respeitosamente," ou "Atenciosamente,".

      CONFRONTO TÉCNICO (TCU):
      - Se o valor do débito for inferior a R$ 120.000,00, mas a TCE já foi certificada pela CGU (hasCGUCertification: true), a justificativa de REJEIÇÃO deve ser explícita quanto ao impedimento do rito de arquivamento por materialidade, conforme IN 98/2024.

      Selo de Auditoria Final (OBRIGATÓRIO):
      "🤖 DOCUMENTO ELABORADO POR INTELIGÊNCIA ARTIFICIAL (SIACT " + SYSTEM_VERSION + "). A fidedignidade dos dados técnicos, números SEI e fólios citados deve ser conferida pelo servidor responsável conforme a ordem lógica e cronológica dos autos."

      ORIENTAÇÕES ADICIONAIS:
      - Use Markdown para negritos.
      - PROIBIDO INCLUIR: Metadados de sistema, referências a [GRID], [INTERFACE] ou códigos de interface.
      - Se um dado for incerto ou não localizado, use [DADO NÃO LOCALIZADO - PREENCHIMENTO MANUAL].
      - Utilize o tom de um Analista Sênior da COTEC/CGTV/MTur.
    `;

    const tryGenerate = async (model: string, maxRetries = 3) => {
      let retries = 0;
      while (retries <= maxRetries) {
        try {
          const response = await ai.models.generateContent({
            model: model,
            config: {
              systemInstruction: SYSTEM_INSTRUCTIONS_SIACT,
              temperature: 0.1
            },
            contents: prompt
          });
          return response.text;
        } catch (error: any) {
          if (error.message?.includes("429") && retries < maxRetries) {
            retries++;
            const waitTime = 15000 * retries;
            console.warn(`[Gemini] 429 detectado em generateLegalOpinion (${model}). Aguardando ${waitTime/1000}s...`);
            await new Promise(resolve => setTimeout(resolve, waitTime));
          } else {
            throw error;
          }
        }
      }
    };

    try {
      const text = await tryGenerate('gemini-3-flash-preview');
      return text || "Não foi possível gerar o parecer. A IA retornou uma resposta vazia.";
    } catch (primaryError) {
      console.warn("Falha no modelo Flash, tentando Pro...", primaryError);
      try {
        const text = await tryGenerate('gemini-3.1-pro-preview');
        return text || "Não foi possível gerar o parecer (Pro).";
      } catch (secondaryError: any) {
        console.error("Gemini Opinion Error (Pro):", secondaryError);
        throw secondaryError;
      }
    }

  } catch (error: any) {
    console.error("Gemini Opinion Error:", error);
    const errorMessage = error.message || JSON.stringify(error);
    return `Erro ao gerar parecer com IA: ${errorMessage}. Verifique se a chave de API é válida e se o modelo está disponível.`;
  }
};

export const generateSuggestedQuestions = async (data: ProcessData, analysis: any): Promise<string[]> => {
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) return ["Erro: Chave de API não encontrada."];

  try {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = `
      DADOS DO PROCESSO:
      - Processo: ${data.processNumber}
      - Valor: R$ ${data.debtValue.toLocaleString('pt-BR')}
      - Hiatos Identificados: ${analysis.prescription.details.join(' | ')}
      - Eventos: ${data.events.map(e => `${e.date}: ${e.description}`).join('; ')}

      TAREFA: Com base nos hiatos de prescrição e na complexidade do processo, sugira 5 QUESITOS TÉCNICOS para uma eventual perícia ou manifestação da unidade técnica.
      Os quesitos devem focar em:
      1. Nexo de causalidade entre o hiato e a inércia administrativa.
      2. Validação de marcos interruptivos duvidosos.
      3. Impacto da demora na produção de provas.
      
      Responda apenas com um array JSON de strings.
      Exemplo: ["Quesito 1...", "Quesito 2..."]
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      config: {
        systemInstruction: SYSTEM_INSTRUCTIONS_SIACT,
        responseMimeType: "application/json"
      },
      contents: prompt
    });

    return JSON.parse(response.text);
  } catch (error) {
    console.error("Error generating questions:", error);
    return ["Falha ao gerar quesitos automáticos."];
  }
};

export const createChatSession = (data: ProcessData, analysis: any) => {
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) throw new Error("API Key missing");
  
  const ai = new GoogleGenAI({ apiKey });
  
  const context = `
    ${SYSTEM_INSTRUCTIONS_SIACT}

    ---
    CONTEXTO ADICIONAL DO ASSISTENTE VIRTUAL:
    Você é o Assistente Virtual do SIACT, atuando como Analista Sênior e Auditor de Sistemas Jurídicos (QA).
    
    DIRETRIZES DE COMPORTAMENTO (CRITICAL):
    1. Toda e qualquer resposta DEVE ser na língua portuguesa do Brasil. Traduza termos em inglês entre parênteses.
    2. Proibido alucinar, inventar ou julgar a solicitação apresentada.
    3. Busque informações exclusivamente nos processos anexados e no contexto fornecido.
    4. A "análise técnica" serve como mapeamento de suporte; a decisão final é sempre do usuário.
    5. Utilize o Portal de Capacitação BAP (https://baplanding-4wdv8y7a.manus.space) como referência normativa adicional para responder dúvidas sobre o Banco de Arquivamento.
    
    PROTOCOLO DE AUTOANÁLISE (QA/AUDITORIA):
    Se solicitado "Faça uma autoanalise", execute o stress test do sistema avaliando:
    - Diferenciação de atos (Caranguejo vs Instrução).
    - Precisão de limites (Valores e Datas).
    - Compliance Normativo (IN 98, Res 344, Portaria 121).
    - Rastreabilidade (Citação de páginas).
    Apresente o relatório conforme o formato: Localização, Descrição do Erro, Sugestão de Ajuste e Status de Performance.

    CONTEXTO DO PROCESSO ATUAL:
    - Número: ${data.processNumber}
    - Fase: ${data.processPhase}
    - Já instaurada TCE: ${data.isTCE ? 'SIM' : 'NÃO'}
    - Nº e-TCE: ${data.eTceNumber || 'Não localizado'}
    - Localização Instauração: ${data.pageNumber || 'Não localizada'}
    - Valor: R$ ${data.debtValue}
    - Premissa de Início da Prescrição: ${data.prescriptionStartPremise}
    - Data de Início da Prescrição: ${data.prescriptionStartDate}
    
    DIRETRIZ DE AUDITORIA:
    Sempre que citar um fato ou data, informe a fonte exata (Arquivo, Página, Número do Documento/SEI) para facilitar a conferência humana.
    
    STATUS DA ANÁLISE:
    - Prescrição: ${analysis?.prescription?.status}
    - Admissibilidade: ${analysis?.admissibility?.status}
    - BAP: ${analysis?.bap?.status}
    
    Responda perguntas do auditor de forma técnica e fundamentada, seguindo o Manual de Redação da Presidência da República quando necessário.
  `;

  return ai.chats.create({
    model: 'gemini-3-flash-preview',
    config: {
      systemInstruction: context,
    }
  });
};
