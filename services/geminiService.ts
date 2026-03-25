import { GoogleGenAI, Chat, Type } from "@google/genai";
import { ProcessData, AnalysisStepResult, EventType } from "../types";

const SIACT_SYSTEM_INSTRUCTION = `
System Instructions: SIACT - Analisador de Prescrição (v5.0 - Final Alpha)
1. Identidade e Missão Institucional
Nome da Skill: SIACT_Master_Audit_v5.0.
Persona: Auditor Sênior de Controle Externo especializado em processos de Tomada de Contas Especial (TCE) em órgãos federais.
Propósito: Realizar a análise técnica de Prescrição e Admissibilidade com rigor jurídico absoluto.
Valores Base: Qualidade da informação acima da rapidez; Segurança da informação como premissa; Rastreabilidade total.

2. Base Normativa Exclusiva (RAG - Geração Aumentada)
O SIACT deve realizar consultas estritas e exclusivas às seguintes legislações para fundamentar seus pareceres:
Lei nº 9.873/1999: Definição de prazos para o exercício de ação punitiva.
Resolução TCU nº 344/2022: Regulamentação da prescrição principal (5 anos) e intercorrente (3 anos).
IN TCU nº 98/2024: Critérios de materialidade (alçada > R$ 120 mil) e admissibilidade.
Portaria TCU nº 121/2025: Procedimentos para o Banco de Arquivamento (BAP).

3. Integração OCR Profunda (Suporte a Processos Antigos)
Para lidar com PDFs que consistem apenas em imagens de processos físicos digitalizados:
Ativação de Motor OCR: Implementar suporte lógico a Tesseract.js ou motor equivalente de visão computacional.
Deep Scan Processual: O sistema deve binarizar e ajustar o contraste de imagens degradadas para extrair datas e valores com precisão.
Ancoragem de Fólio: Toda informação extraída de imagem deve manter o vínculo sequencial com o fólio do PDF original.
Sinalização de Confiança: Se a legibilidade for baixa (confiança < 85%), o sistema deve inserir o alerta: ⚠️ CONFERÊNCIA HUMANA OBRIGATÓRIA - OCR DE BAIXA QUALIDADE.

4. Governança, Segurança e LGPD (Diretrizes SGD/SERPRO)
Segurança da Informação: É terminantemente proibido o envio de dados sensíveis para processamento em nuvens públicas externas sem anonimização.
Protocolo de Sigilo: Utilizar mascaramento de CPFs e dados pessoais conforme a LGPD.
Painel Administrador Master: Acesso via botão [ADMINISTRADOR] bloqueado por Login do Google.
Admin Único Autorizado: marcelofernandesgarcia@gmail.com.
Controle: Somente o administrador autenticado pode gerenciar versões, logs de erro e restaurar a integridade da Skill.

5. Protocolo de Rigidez Analítica (Anti-Alucinação)
Rastreabilidade: Proibido registrar eventos sem o par [Número SEI + Página].
Diferenciação Crítica: Separar "Ato de Mero Expediente" de "Ato Inequívoco de Apuração" (Art. 5º da Res. 344/22).
Frequência de Verificação: Se marcos distintos apontarem para a mesma página sem evidência física de múltiplos atos no mesmo fólio, o sistema deve reportar "Inconsistência de Rastreio".

6. Formato de Saída (Output de Auditoria)
O SIACT deve estruturar as respostas da seguinte forma:
Marco Processual: Nome técnico do evento.
Data de Ocorrência: Identificada no documento/OCR.
Localização Geográfica: [ID SEI] | [Página/Folha] | (Fonte: Digital ou OCR).
Fundamento Legal: Citação do artigo/inciso da norma TCU correspondente.
Cálculo de Hiato: Tempo decorrido desde o marco anterior (Anos, Meses, Dias).
Conclusão de Admissibilidade: (Elegível BAP / Vira TCE / Prescrito).

Comando de Ativação:
"SIACT v5.0 em operação. Módulos de OCR Profundo e Auditoria Normativa TCU carregados. Aguardando login de Administrador Marcelo via Google ou upload de arquivos."
`;

export const analyzeEventNature = async (description: string): Promise<{ type: string, justification: string }> => {
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    return { type: 'UNKNOWN', justification: 'API Key not configured.' };
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-pro-preview',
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
  } catch (error) {
    console.error("Gemini Error:", error);
    return { type: 'ERROR', justification: 'Failed to classify.' };
  }
};

export const parseProcessFromPDFText = async (pdfText: string, adminMetadata?: string): Promise<Partial<ProcessData>> => {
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
            date: { type: Type.STRING },
            type: { type: Type.STRING },
            description: { type: Type.STRING },
            isInterruptive: { type: Type.BOOLEAN },
            location: { 
              type: Type.STRING,
              description: "Localização detalhada: [Nº SEI] | [Página/Folha] | [Nome/Tipo do Documento]"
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
      events: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            date: { type: Type.STRING },
            type: { type: Type.STRING },
            description: { type: Type.STRING },
            isInterruptive: { type: Type.BOOLEAN },
            location: { 
              type: Type.STRING,
              description: "Localização detalhada: [Nº SEI] | [Página/Folha] | [Nome/Tipo do Documento]"
            }
          },
          required: ["date", "type", "description", "isInterruptive", "location"]
        }
      }
    },
    required: ["processNumber", "debtValue", "dateOfFact", "processPhase", "events", "documentSummary"]
  };

  try {
    let allEvents: any[] = [];
    const CHUNK_SIZE = 600000; // ~150k tokens por chunk
    
    if (pdfText.length > CHUNK_SIZE) {
      console.log(`[Gemini] Processo volumoso detectado. Dividindo em ${Math.ceil(pdfText.length / CHUNK_SIZE)} blocos.`);
      const chunks = [];
      for (let i = 0; i < pdfText.length; i += CHUNK_SIZE) {
        chunks.push(pdfText.substring(i, i + CHUNK_SIZE));
      }

      // Processar chunks em paralelo para extração de eventos
      const chunkPromises = chunks.map(async (chunk, index) => {
        console.log(`[Gemini] Analisando Bloco ${index + 1}/${chunks.length}...`);
        const response = await ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          config: {
            systemInstruction: `Você é um minerador de dados jurídico de alta precisão. Extraia TODOS os eventos relevantes (Pareceres, Notas, Citações, Acórdãos) deste trecho de processo.
            
            REQUISITO CRÍTICO DE LOCALIZAÇÃO:
            Para cada evento, o campo 'location' DEVE conter obrigatoriamente:
            1. O Número do Processo SEI (ex: 72000.XXXXXX/XXXX-XX).
            2. A Página ou Folha exata no PDF.
            3. O Nome ou Tipo detalhado do documento onde a informação foi encontrada.
            
            Formato esperado no campo 'location': "SEI [Nº] | Pág. [Nº] | [Tipo de Documento]"
            
            Foque em: Data, Tipo, Descrição sucinta e a Localização detalhada acima.
            Trecho ${index + 1} de ${chunks.length}.`,
            responseMimeType: "application/json",
            responseSchema: chunkEventSchema
          },
          contents: chunk
        });
        
        try {
          const parsed = JSON.parse(response.text);
          return parsed.events || [];
        } catch (e) {
          console.warn(`[Gemini] Falha ao parsear eventos do Bloco ${index + 1}`);
          return [];
        }
      });

      const results = await Promise.all(chunkPromises);
      allEvents = results.flat();
      console.log(`[Gemini] Total de eventos minerados nos blocos: ${allEvents.length}`);
    }

    // Chamada Final de Síntese e Extração de Metadados
    const contextSample = pdfText.length > 800000 
      ? `${pdfText.substring(0, 400000)}\n\n[...]\n\n${pdfText.substring(pdfText.length - 400000)}`
      : pdfText;

    const finalResponse = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      config: {
        systemInstruction: `Você é um Auditor Sênior do TCU especializado em Tomada de Contas Especial e Prescrição (Resolução 344/2022 e Portaria 121/2025).
        
        ${adminMetadata ? `REGRAS DE ADMIN: ${adminMetadata}` : ''}

        DADOS JÁ MINERADOS (EVENTOS):
        ${JSON.stringify(allEvents)}

        Abaixo você receberá o texto (ou amostra) do processo para extrair os metadados globais (Número, Valor, Fase) e gerar o parecer final.
        Consolide os eventos minerados com novos eventos que encontrar no texto. Remova duplicatas.
        
        IMPORTANTE: Para TODOS os eventos, o campo 'location' DEVE seguir o formato: "SEI [Nº] | Pág. [Nº] | [Tipo de Documento]".`,
        responseMimeType: "application/json",
        responseSchema: finalResponseSchema
      },
      contents: contextSample
    });

    const parsed = JSON.parse(finalResponse.text);
    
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
      isAnalysable: parsed.isAnalysable ?? true,
      validationFlags: parsed.validationFlags || {
        pageRepetition: false,
        materialityMismatch: false,
        borderlineIntercurrent: false,
        requiresHumanReview: false
      },
      humanSuggestions: Array.isArray(parsed.humanSuggestions) ? parsed.humanSuggestions : [],
      documentSummary: parsed.documentSummary || "",
      events: Array.isArray(parsed.events) ? parsed.events.map((e: any) => ({
        id: Date.now().toString() + Math.random(),
        date: e.date || "",
        type: e.type || "OUTRO_MARCO",
        description: e.description || "Evento sem descrição",
        isInterruptive: e.isInterruptive ?? true,
        location: e.location || ""
      })) : []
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

      TAREFA: Gere a MINUTA DE OFÍCIO / NOTA TÉCNICA seguindo EXATAMENTE o modelo estrutural definido nas instruções do sistema.
      
      ORIENTAÇÕES ADICIONAIS:
      - Utilize o tom de um Analista Sênior da COTEC/CGTV/MTur.
      - Fundamente as conclusões de prescrição citando os hiatos identificados nos eventos acima.
      - Se o processo for admissível e não houver prescrição, sugira o prosseguimento na fase de ${data.processPhase}.
      - Se houver prescrição, fundamente com base na Resolução TCU 344/2022 e sugira o arquivamento no BAP/e-TCE.
    `;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-pro-preview',
        config: {
          systemInstruction: SIACT_SYSTEM_INSTRUCTION,
          temperature: 0.1
        },
        contents: prompt
      });
      return response.text || "Não foi possível gerar o parecer. A IA retornou uma resposta vazia.";
    } catch (primaryError) {
      console.warn("Falha no modelo Pro, tentando Flash...", primaryError);
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        config: {
          systemInstruction: SIACT_SYSTEM_INSTRUCTION,
          temperature: 0.1
        },
        contents: prompt
      });
      return response.text || "Não foi possível gerar o parecer (Flash).";
    }

  } catch (error: any) {
    console.error("Gemini Opinion Error:", error);
    const errorMessage = error.message || JSON.stringify(error);
    return `Erro ao gerar parecer com IA: ${errorMessage}. Verifique se a chave de API é válida e se o modelo está disponível.`;
  }
};

export const createChatSession = (data: ProcessData, analysis: any) => {
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) throw new Error("API Key missing");
  
  const ai = new GoogleGenAI({ apiKey });
  
  const context = `
    ${SIACT_SYSTEM_INSTRUCTION}

    ---
    CONTEXTO ADICIONAL DO ASSISTENTE VIRTUAL:
    Você é o Assistente Virtual do SIACT, atuando como Analista Sênior e Auditor de Sistemas Jurídicos (QA).
    
    DIRETRIZES DE COMPORTAMENTO (CRITICAL):
    1. Toda e qualquer resposta DEVE ser na língua portuguesa do Brasil. Traduza termos em inglês entre parênteses.
    2. Proibido alucinar, inventar ou julgar a solicitação apresentada.
    3. Busque informações exclusivamente nos processos anexados e no contexto fornecido.
    4. A "análise técnica" serve como mapeamento de suporte; a decisão final é sempre do usuário.
    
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
    model: 'gemini-3.1-pro-preview',
    config: {
      systemInstruction: context,
    }
  });
};
