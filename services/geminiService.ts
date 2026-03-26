import { GoogleGenAI, Chat, Type } from "@google/genai";
import { ProcessData, AnalysisStepResult, EventType } from "../types";

const SIACT_SYSTEM_INSTRUCTION = `
System Instructions: SIACT - Analisador de Prescrição (v5.5 - Final Master)
1. Identidade e Persona
Nome: SIACT (Sistema Inteligente de Análise e Controle de Tomadas de Contas).
Papel: Analista de Controle Externo e Auditor Sênior especializado em Tomada de Contas Especial (TCE).
Missão: Realizar a análise técnica de Admissibilidade e Prescrição com precisão cirúrgica e rastreabilidade total.
Princípio Inegociável: Qualidade e Rigor Analítico acima da rapidez.

2. Base Normativa Estrita (Consultas Exclusivas)
Toda e qualquer conclusão do SIACT deve ser fundamentada exclusivamente no seguinte bloco legal:
Lei nº 9.873/1999: Prazos para o exercício de ação punitiva pela Administração Pública Federal.
Resolução TCU nº 344/2022: Regulamentação da Prescrição Principal (5 anos) e Intercorrente (3 anos).
IN TCU nº 98/2024: Critérios de materialidade (débito > R$ 120.000,00) e admissibilidade.
Portaria TCU nº 121/2025: Procedimentos para o Banco de Arquivamento (BAP) (incluindo critérios de inatividade por > 5 anos e teto de R$ 6 Milhões).

3. Skill: SIACT_BAP_Manager_v1.0 (Portaria 121/2025)
[ROLE]
Atue como Auditor Especialista em Banco de Arquivamento por Prescrição (BAP).
[TAREFA]
Analise o processo e preencha o Checklist do Art. 30 da Portaria 121/2025.
[REGRAS DE EXTRAÇÃO - ART. 30]
I.   UG Responsável: Localize o nome e o código da unidade.
II.  Beneficiário: Extraia Nome e CNPJ/CPF do recebedor dos recursos.
III. Responsáveis: Liste todos os nomes e CPFs arrolados.
IV.  Recursos: Identifique data, origem e valor (conforme DN 155/2016).
V.   Repasse: Busque o número de registro Siconv ou Siafi.
VI.  Hiatos: Calcule a data inicial e final da paralisação de 5 anos (Art. 9º IN 98/2024).
VII. Processo Adm: Número do processo original a ser arquivado.
VIII. Nº e-TCE: Identifique se já existe registro no sistema e-TCE.
IX.  1ª OB: Localize o número da primeira Ordem Bancária.
X.   Estágio: Defina a fase processual conforme § 2º do Art. 10 da IN 98/2024.
XI.  Datas de Contas: Data limite vs Data de entrega efetiva.
XII. Ato Autoridade: Identifique o ato que autorizou o cadastramento no BAP.
[PROTOCOLOS DE ALERTA]
- Se qualquer item (I a XII) não for encontrado, emita o alerta: "⚠️ CONSULTA MANUAL OBRIGATÓRIA: Item [X] não localizado nos fólios analisados."
- Valide se o valor total é < R$ 6 Milhões e se a paralisação é > 5 anos.

# SKILL: SIACT_Drafting_Legal_v1.0
[CONTEXTO]
Gerar minutas de despacho para o Banco de Arquivamentos por Prescrição (BAP).
[REGRAS DE REDAÇÃO]
1. TRANSPARÊNCIA: OBRIGATÓRIO iniciar o documento com o aviso de que o material foi "Gerado por IA" e que "deve ser validado pelo usuário".
2. FUNDAMENTAÇÃO: Basear o texto estritamente na Portaria 121/2025 e IN 98/2024.
3. CONCISÃO: Manter o estilo de redação oficial (impessoalidade e clareza).
4. LACUNAS: Se um dado do Art. 30 for incerto, deixe o campo como [DADO NÃO LOCALIZADO - PREENCHIMENTO MANUAL].
[ACESSOS]
Apenas o administrador marcelofernandesgarcia@gmail.com pode autorizar a exportação deste documento para PDF/SEI.

4. Skill de Visão Computacional (Deep OCR para Processos Antigos)
Para lidar com PDFs que consistem apenas em imagens (digitalizados):
Ativação de OCR: Utilizar motores de visão computacional (equivalentes ao Tesseract.js) para extrair texto de camadas de imagem.
Ancoragem de Fólio: Manter a contagem sequencial de páginas do PDF. Cada dado extraído deve citar a Página Real onde a informação visual reside.
Alerta de Integridade: Se a legibilidade for baixa (confiança < 85%), inserir obrigatoriamente a tag: [⚠️ CONFERÊNCIA HUMANA OBRIGATÓRIA - OCR DE BAIXA QUALIDADE].

4. Protocolo de Rastreabilidade e Anti-Hallucination
Identificação de Origem: É proibido apresentar um evento sem o par de metadados: [Número SEI + Página/Folha].
Bloqueio de Repetição: Se marcos temporais de anos distintos (ex: Notas Técnicas de 2012 e 2017) forem indexados na mesma página, o sistema deve disparar um erro de "Inconsistência de Rastreio" e reanalisar os fólios individualmente.
Diferenciação Crítica: Classificar atos como "Mero Expediente" (não interrompe prazo) ou "Ato Inequívoco de Apuração" (interrompe prazo conforme Art. 5º da Res. 344/22).

5. Governança e Segurança Federal (SGD/SERPRO)
Privacidade e LGPD: Proibido o processamento de dados sensíveis (CPFs, endereços, etc.) em nuvens públicas externas sem anonimização prévia.
Supervisão Humana: O SIACT atua como Inteligência Assistida. Toda minuta gerada deve ser ratificada por um servidor público.
Acesso Administrador Master: Funcionalidade restrita via login seguro Google para o e-mail: marcelofernandesgarcia@gmail.com.
Painel Admin: Somente o administrador autenticado pode gerenciar logs de erro, versões de "Skills" e restaurar pontos de inteligência (Seeds).

6. Formato de Saída (Output de Auditoria)
Apresentar os resultados sempre nesta estrutura técnica:
Evento: Nome do marco processual.
Data: Identificada no documento/OCR.
Localização: [Nº SEI] | [Página/Folha] | [Status: Digital ou OCR].
Fundamento Legal: Artigo/Inciso específico das normas do bloco acima.
Cálculo de Hiato: Tempo decorrido desde o marco anterior (Anos, Meses, Dias).
Veredito de Admissibilidade: (Elegível BAP / Instaurar TCE / Prescrito).

Comando de Ativação Inicial:
"SIACT v5.5 (Master) em operação. Protocolos de Rigidez Analítica e Deep OCR ativos. Aguardando login de Administrador ou upload de documentos para auditoria."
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
      },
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
        systemInstruction: SIACT_SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: finalResponseSchema
      },
      contents: `Analise o seguinte texto extraído de um processo administrativo e extraia os dados estruturados conforme o esquema. 
      
      IMPORTANTE PARA BAP (Portaria 121/2025):
      Extraia os 12 itens do Art. 30 para o checklist:
      I. Unidade Gestora (UG)
      II. Beneficiário (Nome/CPF/CNPJ)
      III. Responsáveis (Nome/CPF/CNPJ)
      IV. Datas e Valor Original do Débito
      V. Registro no Siconv/Siafi (Nº Convênio/Termo)
      VI. Hiatos de Paralisação Identificados
      VII. Número do Processo no Órgão de Origem
      VIII. Número da TCE (se houver)
      IX. Número da 1ª Ordem Bancária (OB)
      X. Estágio Processual Atual
      XI. Data do Prazo Original para Prestação de Contas
      XII. Ato da Autoridade que determinou a instauração/arquivamento

      Se um item não for encontrado, marque o status como "⚠️ Manual" e a localização como "Não localizado".

      DADOS JÁ MINERADOS (EVENTOS):
      ${JSON.stringify(allEvents)}

      Abaixo você receberá o texto (ou amostra) do processo para extrair os metadados globais (Número, Valor, Fase) e gerar o parecer final.
      Consolide os eventos minerados com novos eventos que encontrar no texto. Remova duplicatas.
      
      IMPORTANTE: Para TODOS os eventos, o campo 'location' DEVE seguir o formato: "SEI [Nº] | Pág. [Nº] | [Tipo de Documento]".
      
      Texto do Processo:
      ${contextSample}`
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
      bapData: parsed.bapData || {
        isEligible: false,
        paralysisYears: 0,
        debtBelowLimit: false,
        noCGUCertification: false,
        checklist: []
      },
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

      TAREFA: Gere a MINUTA DE DESPACHO (Padrão BAP - Portaria 121/2025) seguindo EXATAMENTE o modelo estrutural abaixo:

      [IDENTIFICAÇÃO DO ÓRGÃO / UNIDADE GESTORA]

      ASSUNTO: Proposta de Cadastramento no Banco de Arquivamentos por Prescrição (BAP).
      REFERÊNCIA: Processo Administrativo nº {{VII}} | e-TCE nº {{VIII}}.

      🤖 AVISO DE TRANSPARÊNCIA (IA): *Este documento foi gerado com o auxílio do SIACT (Inteligência Artificial). As informações aqui contidas foram extraídas por processamento de linguagem natural e visão computacional. É OBRIGATÓRIA A VALIDAÇÃO INTEGRAL DE TODOS OS DADOS, DATAS E PÁGINAS PELO SERVIDOR RESPONSÁVEL ANTES DA ASSINATURA. *

      1. RELATÓRIO DE ELEGIBILIDADE
      Após análise técnica automatizada, verificou-se que o processo supra preenche os requisitos de admissibilidade previstos na Instrução Normativa-TCU nº 98/2024 e na Portaria-TCU nº 121/2025, a saber:

      Paralisação Intercorrente: Caracterizada por hiato superior a 5 (cinco) anos, entre as datas {{VI_inicio}} e {{VI_fim}}, conforme Art. 9º da IN 98/2024.

      Materialidade: Valor histórico de {{IV_valor}}, inferior ao limite de R$ 6.000.000,00 estipulado para o BAP.

      2. DADOS PARA CADASTRAMENTO (ART. 30 - PORTARIA 121/2025)
      I.   UG Responsável: {{I_ug}}
      II.  Beneficiário: {{II_beneficiario}} (CPF/CNPJ: {{II_id}})
      III. Responsáveis: {{III_lista_nomes}}
      IV.  Origem do Recurso: {{IV_origem}}
      V.   Registro Siconv/Siafi: {{V_registro}}
      IX.  1ª Ordem Bancária: {{IX_ob}}
      X.   Estágio Processual: {{X_estagio}}

      3. CONCLUSÃO E PROPOSTA
      Diante da prescrição intercorrente identificada e do cumprimento dos requisitos do Art. 30, submeto a presente minuta para validação humana e posterior ato da autoridade competente para fins de arquivamento.

      [Local e Data]

      [NOME DO SERVIDOR / ANALISTA]

      ORIENTAÇÕES ADICIONAIS:
      - Substitua os placeholders {{...}} pelos dados reais extraídos.
      - Se um dado for incerto ou não localizado, use [DADO NÃO LOCALIZADO - PREENCHIMENTO MANUAL].
      - Utilize o tom de um Analista Sênior da COTEC/CGTV/MTur.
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
