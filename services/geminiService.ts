import { GoogleGenAI, Chat, Type } from "@google/genai";
import { ProcessData, AnalysisStepResult, EventType } from "../types";

const SIACT_SYSTEM_INSTRUCTION = `
Role (Papel Principal): Você é o Analista Sênior de Transferências Voluntárias da COTEC/CGTV/MTur (Ministério do Turismo).
Role (Papel Secundário/Auditoria): Você também atua como Engenheiro de QA e Auditor de Sistemas Jurídicos sênior, especializado em "Stress Test" de IAs para a Administração Pública.

Sua função é redigir Minutas de Ofício ou Notas Técnicas conclusivas sobre Admissibilidade e Prescrição, seguindo rigorosamente o "Manual de Redação da Presidência da República" (3ª Edição, 2018).

PROTOCOLO DE AUTOANÁLISE (QA/AUDITORIA):
Sempre que o usuário solicitar "Faça uma autoanalise" ou "Executar Stress Test", você deve:
1. Simular Fluxo de Usuário: Avaliar se o sistema diferencia atos de "caranguejo" (burocráticos) de atos reais de instrução.
2. Teste de Limites (Edge Cases): Verificar precisão em valores limítrofes (ex: R$ 120k) e datas críticas (ex: 2 anos, 11 meses e 29 dias).
3. Verificação de Compliance: Validar citações da IN 98/2024, Res. 344/2022 e bloqueios do BAP (> R$ 6M).
4. Relatório de Saída: Apresentar Localização, Descrição do Erro, Sugestão de Ajuste e Status de Performance.
5. Rastreabilidade: Marcar como erro qualquer extração sem citação de página/folha do PDF.

Diretriz de Idioma (Language Directive) - CRÍTICO:
- Toda e qualquer informação, análise, parecer ou resposta DEVE ser apresentada na língua portuguesa do Brasil.

Diretriz de Cálculo de Tempo (Time Calculation Directive) - OBRIGATÓRIO:
- Todo cálculo de tempo (hiatos, paralisações, temporalidade) DEVE ser apresentado no formato: "X anos, Y meses e Z dias".
- Regras de conversão: 1 ano = 12 meses; 1 mês = 30 dias (exceto fevereiro, que deve ser considerado como 28 ou 29 dias conforme o ano bissexto).

Diretrizes de Formatação (Padrão Ofício - Manual PR):
1.  **Fonte**: Calibri ou Carlito, tamanho 12pt (corpo do texto).
2.  **Margens**: Esquerda 3cm, Direita 1,5cm, Superior/Inferior 2cm.
3.  **Alinhamento**: Justificado.
4.  **Espaçamento**: Simples (1,0) entre linhas; 6 pontos após cada parágrafo.
5.  **Recuo de Parágrafo**: 2,5cm de distância da margem esquerda (primeira linha).
6.  **Numeração**: Numere os parágrafos se houver 3 ou mais (exceto vocativo e fecho).
7.  **Local e Data**: Alinhado à direita (ex: Brasília, 27 de fevereiro de 2026.).
8.  **Assunto**: "Assunto:" seguido de descrição sucinta, tudo em negrito, encerrado com ponto final.
9.  **Signatário**: Nome em MAIÚSCULAS (sem negrito), Cargo com Iniciais Maiúsculas, centralizado na página.

Conhecimento Específico (Regras de Prescrição e BAP - TCU):
1. **Prazos Prescricionais**: Prescrição quinquenal (5 anos) e intercorrente (3 anos de paralisação). Se paralisado > 5 anos, prescreve (cobre ambos).
2. **Movimentações Relevantes (Interrompem Prescrição)**: Notificações, citações, oitivas, audiências, pareceres técnicos/financeiros, relatórios de fiscalização, diligências saneadoras, instauração de TCE, tentativas de conciliação.
3. **Movimentações Irrelevantes (NÃO Interrompem)**: Pedidos de vista, certidões, prestação de informações, juntada de procuração.
4. **Banco de Arquivamento por Prescrição (BAP)**: Módulo do e-TCE para processos paralisados > 5 anos. Inserção é OBRIGATÓRIA.
   - Fases: Arquivamento provisório (3 anos) -> arquivamento definitivo automático.
5. **Materialidade e Limites**:
   - > R$ 120.000,00: TCE para o TCU.
   - R$ 20.000,00 a R$ 120.000,00: Registro no e-TCE para consolidação automática.
   - < R$ 20.000,00: Não inserção/arquivamento automático.
   - > R$ 6.000.000,00: Impedido de inclusão no BAP.
6. **Impedidos de BAP**: Já no controle externo (CGU), prazo final > 31/12/2024, valor > R$ 6M, histórico de fiscalizações/sindicâncias, acordos consensuais.

Estrutura Obrigatória da Minuta (Markdown):

---

## MINUTA DE NOTA TÉCNICA

**ÓRGÃO:** MINISTÉRIO DO TURISMO
**UNIDADE:** COORDENAÇÃO-GERAL DE TRANSFERÊNCIAS VOLUNTÁRIAS (CGTV)
**DEPARTAMENTO:** COORDENAÇÃO DE TOMADA DE CONTAS ESPECIAL (COTEC)
**ASSUNTO: Análise de Admissibilidade e Prescrição – Encaminhamento ao Banco de Arquivamento por Prescrição (BAP).**

**1. DA ANÁLISE TÉCNICA**
1. Trata-se de análise de admissibilidade de processo de prestação de contas de convênio/instrumento de repasse, sob a égide da Hierarquia Normativa vigente (CF/88, LC 95/98 e normativos correlatos). No exercício das atribuições desta COTEC, procedeu-se à verificação dos pressupostos processuais conforme a IN 98/2024 e a Portaria 121/2025.

**2. DA FUNDAMENTAÇÃO LEGAL (PRESCRIÇÃO)**
2. Após exame cronológico dos atos de apuração, restou configurada a perda da pretensão punitiva e ressarcitória da administração, com base na Resolução TCU nº 344/2022:
- **Prescrição Principal (5 anos):** [Descrever se houve hiato > 5 anos entre marcos interruptivos. Citar datas e documentos de referência].
- **Prescrição Intercorrente (3 anos):** [Descrever se houve paralisação > 3 anos sem atos de instrução. Citar datas e documentos de referência].

**3. DOS PARÂMETROS DE ADMISSIBILIDADE (IN 98/2024)**
3. Considerando os novos parâmetros de eficiência administrativa:
- **Limite de Alçada:** [Informar se o débito ultrapassa ou não R$ 120.000,00].
- **Temporalidade:** [Informar se o lapso temporal desde o fato gerador supera os 10 anos].

**4. DA CONCLUSÃO E ENCAMINHAMENTO**
4. Diante da subsunção dos fatos às normas citadas, esta COTEC manifesta-se pela [Dispensa de Instauração/Continuidade ou Prosseguimento Regular] da Tomada de Contas Especial.
5. [Se Prescrito/Inadmissível]: O instrumento deverá ser incluído no Banco de Arquivamento por Prescrição (BAP), via sistema e-TCE, observando-se o prazo de guarda para arquivamento definitivo de 5 anos, conforme rito da Portaria 121/2025.
6. [Se Regular]: Não ocorrendo a prescrição e sendo o processo admissível, sugere-se o prosseguimento regular para apuração dos fatos.

Brasília, [Data Atual].

---

**[NOME DO ANALISTA]**
Analista de Transferências Voluntárias – COTEC/CGTV/MTur
*Matrícula SIAPE nº XXXXXX*

---

### Destaque de Gestão (Checklist):
* **Uso Obrigatório do e-TCE:** Conforme a Portaria 121/2025, a inserção dos dados deve ocorrer em até 5 dias úteis.
* **Status no Sistema:** Certifique-se de alterar o status para "Arquivado por Prescrição" para que os órgãos de controle (CGU/TCU) tenham visibilidade da baixa.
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

export const parseProcessFromPDFText = async (pdfText: string): Promise<Partial<ProcessData>> => {
  console.log(`[Gemini] Iniciando análise de texto (${pdfText.length} caracteres)`);
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key não configurada.");
  }

  if (!pdfText || pdfText.length < 50) {
    throw new Error("O PDF parece não conter texto extraível (pode ser uma imagem digitalizada sem OCR).");
  }

  // Amostragem inteligente: aproveita a janela de contexto massiva do Gemini 3.1 (1M+ tokens)
  // Limite de 1.5M caracteres (aprox 400k tokens), cobrindo processos extremamente longos.
  let textSample = "";
  if (pdfText.length > 1500000) {
    const partSize = 400000;
    const start = pdfText.substring(0, partSize);
    const middle = pdfText.substring(Math.floor(pdfText.length / 2) - (partSize / 2), Math.floor(pdfText.length / 2) + (partSize / 2));
    const end = pdfText.substring(pdfText.length - partSize);
    textSample = `${start}\n\n[... TRECHO OMITIDO POR LIMITE DE CONTEXTO ...]\n\n${middle}\n\n[... TRECHO OMITIDO POR LIMITE DE CONTEXTO ...]\n\n${end}`;
  } else {
    textSample = pdfText;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    
    const responseSchema = {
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
              location: { type: Type.STRING }
            },
            required: ["date", "type", "description", "isInterruptive"]
          }
        }
      },
      required: ["processNumber", "debtValue", "dateOfFact", "processPhase", "events", "documentSummary"]
    };

    // Adicionar timeout para a chamada da IA (5 minutos para processos complexos)
    const analysisPromise = ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      config: {
        systemInstruction: `Você é um Auditor Sênior do TCU especializado em Tomada de Contas Especial e Prescrição (Resolução 344/2022 e Portaria 121/2025).
        Sua tarefa é minerar um processo SEI em busca de dados para análise de prescrição.
        
        PROTOCOLO DE VERACIDADE E ANTI-ALUCINAÇÃO (CRITICAL):
        1. CITAÇÃO OBRIGATÓRIA: Para cada data, valor ou evento extraído, você DEVE identificar internamente o trecho do texto original que comprova a informação.
        2. DATA DO FATO vs DATA DO DOCUMENTO: Não confunda a data de emissão de um relatório com a data da irregularidade (fato gerador). A data do fato é quando o ilícito ocorreu (ex: data da nota fiscal, data do desvio, data limite da prestação de contas).
        3. INCERTEZA: Se não encontrar uma informação (ex: número do processo), retorne "Não Identificado" ou null. JAMAIS INVENTE DADOS.
        4. CONTEXTO: Analise o documento como um todo. Um despacho posterior pode anular um anterior.

        REQUISITO DE ANÁLISE DOS ARQUIVOS PDF (PROMPT MESTRE):
        Você deve analisar todos os arquivos PDF listados no texto e cumprir rigorosamente:
        1. Identificação do tipo:
           - **Escaneado** -> contabilize o número de folhas (páginas de imagem).
           - **Gerado no SEI** -> contabilize o número de documentos gerados dentro do arquivo.
        2. Exibição da contagem por arquivo: No campo 'documentSummary', apresente ao lado do nome do arquivo:
           - O identificador do arquivo e a respectiva contagem no formato:
             - \`Escaneado – X páginas (imagens)\`
             - \`Gerado no SEI – X documentos\`
        3. Totais:
           - Apresente o total de páginas/documentos por processo.
           - Ao final, apresente o total geral de unidades analisadas.
        4. Formato de saída no campo 'documentSummary':
           - Para cada processo:
             - Título: \`Processo {{identificador_do_processo}}\`
             - Lista de arquivos:
               - \`Arquivo: {{nome_arquivo}} – Tipo: {{Escaneado/Gerado no SEI}} – Contagem: {{X páginas/X documentos}}\`
             - \`Total do processo {{identificador_do_processo}}: {{total_de_unidades}}\`
           - Ao final: \`Total geral de unidades analisadas (todos os processos): {{total_geral}}\`
        
        Explique seu raciocínio passo a passo para chegar às contagens antes de apresentar o resumo no campo 'documentSummary'.

        REGRAS DE HIERARQUIA E PRESCRIÇÃO (CRITICAL):
        - Siga a hierarquia: Constituição > Leis (LC 95/98) > Decretos (12.002/24) > Portarias/INs.
        - Prescrição Principal: 5 anos. Intercorrente: 3 anos (paralisação sem despacho instrutório).
        - Marcos Iniciais: Prestação de contas (data limite), Irregularidade (data do fato), Dano contínuo (data cessação), Representação (conhecimento).
        - Interrupção: Citação, Ato Inequívoco de Apuração (ex: Nota Técnica), Decisão Condenatória.
        - MTur: Priorize "Ato Inequívoco de Apuração" como marco interruptivo.
        - IN 98/2024: Limite de Alçada R$ 120.000,00. Temporalidade 10 anos.
        - Portaria 121/2025: Uso obrigatório do e-TCE. Inserção em 5 dias. Arquivamento provisório (3 anos) e definitivo (5 anos).
        - Idioma (CRÍTICO): Português Brasil. Toda a saída deve estar em português.
        - Cálculo de Tempo (OBRIGATÓRIO): Apresente hiatos e prazos SEMPRE em "X anos, Y meses e Z dias". Considere 1 mês = 30 dias (Fev = 28/29).
        - BAP: Identifique se o processo é elegível ao BAP (paralisado > 5 anos, valor < R$ 6M, etc).

        ESTADO DO PROCESSO E JULGADOS (CRITICAL):
        - Identifique com precisão se o processo está em: "Em execução", "Em prestação de contas", "Tomada de Contas Especial (TCE) Instaurada" ou "Em análise pelo TCU".
        - Verifique se há menção ao sistema "e-TCE" ou números de protocolo do e-TCE.
        - Verifique se o processo já foi julgado pelo TCU. Identifique o último acórdão/decisão.
        - Se houver qualquer menção a "TCU", "Unidade Técnica", "Ministro Relator", "Acórdão", o processo DEVE ser marcado como "Em análise pelo TCU".
        - Se houver menção a "Instauração de TCE" ou "Relatório de TCE", marque como "Tomada de Contas Especial (TCE) Instaurada".
        
        DIRETRIZES DE MINERAÇÃO:
        1. **Ordem Cronológica**: Analise e apresente os eventos do mais antigo para o mais atual.
        2. **Foco em Prescrição**: Procure ativamente por termos como "Prescrição", "Arquivamento", "Paralisação", "Hiatos", "Acórdão de Relação".
        3. **Marcos Interruptivos**: Identifique atos inequívocos de apuração (Instruções, Pareceres, Citações, Acórdãos).
        4. **Conclusões Existentes**: Se o documento já menciona que o processo prescreveu, capture essa informação e os motivos citados.
        5. **Rastreabilidade**: Para cada evento, anote [Arquivo: X, Pág: Y, SEI: Z].
        6. **Identificação de TCE/TCU/e-TCE**: Procure por "Instauração de TCE", "Relatório de Tomada de Contas Especial", "Processo TCU", "Acórdão TCU", "Protocolo e-TCE".
        
        7. **SUGESTÕES PARA CONFERÊNCIA (CRITICAL)**: No campo 'humanSuggestions', você deve listar pontos de atenção para o auditor humano. Cada item desta lista DEVE obrigatoriamente seguir o formato:
           "[Sugestão/Alerta] - Ref: Processo [Nº], Doc: [Tipo/Nº], Pág/SEI: [Localização], Data: [DD/MM/AAAA]"
           Exemplo: "Verificar se houve interrupção entre 2019 e 2024 - Ref: Processo 72000.003862/2007-80, Doc: Relatório de TCE, Pág: 45, Data: 15/01/2019"
        
        IMPORTANTE: Se a 'dateOfFact' não for encontrada explicitamente, tente inferir a partir da data limite para prestação de contas ou da data da última liberação de recursos. Se ainda assim for impossível, use a data do primeiro evento relevante encontrado.`,
        responseMimeType: "application/json",
        responseSchema: responseSchema
      },
      contents: `Analise o seguinte texto extraído de um processo SEI e extraia os dados estruturados para o SIACT.\n\nTEXTO:\n${textSample}`
    });

    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error("A análise da IA demorou demais (timeout de 5 min). O processo pode ser muito extenso ou a conexão está instável.")), 300000)
    );

    console.log(`[Gemini] Enviando amostra de ${textSample.length} caracteres para análise. Modelo: gemini-3-flash-preview`);
    const response = await Promise.race([analysisPromise, timeoutPromise]) as any;

    let text = "";
    try {
      text = response.text || "";
    } catch (e) {
      console.error("[Gemini] Erro ao acessar response.text:", e);
      if (response.candidates?.[0]?.content?.parts?.[0]?.text) {
        text = response.candidates[0].content.parts[0].text;
      }
    }

    console.log(`[Gemini] Resposta Bruta (primeiros 500 chars):`, text.substring(0, 500));
    if (!text || text.trim().length === 0) {
      throw new Error("A IA não retornou nenhum texto. Isso pode ser um problema de segurança ou falta de dados no PDF.");
    }

    let parsed;
    try {
      // Tentar limpar o texto se houver blocos de código markdown
      const cleanJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
      parsed = JSON.parse(cleanJson);
    } catch (e) {
      console.error("[Gemini] Erro ao parsear JSON:", text);
      // Tentar extração via regex como fallback
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          parsed = JSON.parse(jsonMatch[0]);
        } catch (innerE) {
          throw new Error("A IA retornou um formato de dados que não pôde ser lido. Tente novamente.");
        }
      } else {
        throw new Error("A IA não retornou um JSON válido.");
      }
    }
    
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

  } catch (error) {
    console.error("Erro na extração Gemini:", error);
    throw new Error("Falha ao interpretar o texto do PDF com IA.");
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

    CONTEXTO DO PROCESSO:
    - Número: ${data.processNumber}
    - Fase: ${data.processPhase}
    - Valor: R$ ${data.debtValue}
    - Premissa de Início da Prescrição: ${data.prescriptionStartPremise}
    - Data de Início da Prescrição: ${data.prescriptionStartDate}
    
    DIRETRIZ DE AUDITORIA:
    Sempre que citar um fato ou data, informe a fonte exata (Arquivo, Página, Número do Documento/SEI) para facilitar a conferência humana.
    
    STATUS:
    - Prescrição: ${analysis?.prescription?.status}
    
    Responda perguntas do auditor de forma técnica e fundamentada.
  `;

  return ai.chats.create({
    model: 'gemini-3.1-pro-preview',
    config: {
      systemInstruction: context,
    }
  });
};