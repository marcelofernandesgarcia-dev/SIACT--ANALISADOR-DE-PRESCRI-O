import { ProcessData } from "../types";

const getAccessHeaders = () => {
  const code = localStorage.getItem('siact_access_code') || '';
  return {
    'Content-Type': 'application/json',
    'x-access-code': code
  };
};

export const analyzeEventNature = async (description: string): Promise<{ type: string, justification: string }> => {
  try {
    const response = await fetch('/api/ai/analyze-event', {
      method: 'POST',
      headers: getAccessHeaders(),
      body: JSON.stringify({ description })
    });

    if (!response.ok) {
      if (response.status === 401) throw new Error("ACCESS_DENIED");
      throw new Error("Falha na comunicação com o servidor.");
    }

    const data = await response.json();
    const parsed = JSON.parse(data.text);
    return {
      type: parsed.type || parsed.suggestedType || 'UNKNOWN',
      justification: parsed.justification || ''
    };
  } catch (error: any) {
    console.error("Gemini Error:", error);
    if (error.message === "ACCESS_DENIED") throw error;
    return { type: 'UNKNOWN', justification: 'Falha ao classificar via servidor.' };
  }
};

export const parseProcessFromPDFText = async (pdfText: string): Promise<Partial<ProcessData>> => {
  try {
    const response = await fetch('/api/ai/parse-pdf', {
      method: 'POST',
      headers: getAccessHeaders(),
      body: JSON.stringify({ text: pdfText })
    });

    if (!response.ok) {
      if (response.status === 401) throw new Error("ACCESS_DENIED");
      throw new Error("Falha na extração via servidor.");
    }

    const data = await response.json();
    const parsed = JSON.parse(data.text);
    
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
  } catch (error: any) {
    console.error("Erro na extração Gemini:", error);
    if (error.message === "ACCESS_DENIED") throw error;
    throw new Error("Falha ao interpretar o texto do PDF via servidor.");
  }
};

export const generateLegalOpinion = async (data: ProcessData, analysis: any) => {
  try {
    const prompt = `
      Gere uma MINUTA DE OFÍCIO / NOTA TÉCNICA para o processo ${data.processNumber}.
      Fase: ${data.processPhase}
      Valor: R$ ${data.debtValue}
      Resultados: Admissibilidade ${analysis?.admissibility?.status}, Prescrição ${analysis?.prescription?.status}.
      Eventos: ${data.events.map(e => `${e.date}: ${e.description}`).join('; ')}
    `;

    const response = await fetch('/api/ai/opinion', {
      method: 'POST',
      headers: getAccessHeaders(),
      body: JSON.stringify({ prompt })
    });

    if (!response.ok) {
      if (response.status === 401) throw new Error("ACCESS_DENIED");
      throw new Error("Falha ao gerar parecer via servidor.");
    }

    const result = await response.json();
    return result.text;
  } catch (error: any) {
    console.error("Gemini Opinion Error:", error);
    if (error.message === "ACCESS_DENIED") throw error;
    return `Erro ao gerar parecer: ${error.message}`;
  }
};

// Mock de ChatSession para manter compatibilidade com ChatInterface.tsx
export const createChatSession = (data: ProcessData, analysis: any) => {
  const context = `Contexto: Processo ${data.processNumber}, Fase ${data.processPhase}, Prescrição ${analysis?.prescription?.status}`;
  
  return {
    sendMessage: async ({ message }: { message: string }) => {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: getAccessHeaders(),
        body: JSON.stringify({ 
          message, 
          systemInstruction: context 
        })
      });

      if (!response.ok) {
        if (response.status === 401) throw new Error("ACCESS_DENIED");
        throw new Error("Erro no chat via servidor.");
      }

      const result = await response.json();
      return { text: result.text };
    }
  } as any;
};
