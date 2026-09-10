import { ConclusionData } from '@/components/AnalysisConclusions';

/**
 * Extrai conclusões estruturadas da resposta da análise.
 *
 * Reescrito na Etapa 6 da unificação: a versão anterior lia campos
 * (bapData, debtValue, processPhase, events, isAnalysable,
 * humanSuggestions, validationFlags, prescriptionAnalysis.
 * isIntercurrentPrescribed/daysUntilMainPrescription) que pertencem ao
 * schema mais rico de server/_core/siactPrompt.ts (finalResponseSchema)
 * -- nenhum desses campos existe na resposta real que
 * server/routers/analysis.ts::analyze() devolve hoje:
 * { success, processNumber, dates, values, entities, prescriptionAnalysis:
 * {status, daysRemaining?, prescriptionDate?, reasoning}, maskedText }.
 * Ligada como estava, a tela mostraria "NÃO ELEGÍVEL" e "sem prescrição
 * configurada" pra TODO processo, não porque a análise concluiu isso,
 * mas porque os campos que ela lia nunca existiam -- viola a regra de
 * nunca apresentar como conclusão algo que não foi calculado.
 *
 * Esta versão só deriva conclusões do que o backend realmente calcula
 * hoje. A elegibilidade BAP usa o mesmo critério (só valor >= R$ 120mil
 * + prescrição confirmada) já usado em analysisMapper.ts -- não há
 * ainda checagem de paralisação/CGU/solução consensual no pipeline
 * real (isso exige o schema completo de bapData, gap registrado no
 * plano de melhorias).
 */
export const extractConclusions = (analysisResponse: any): ConclusionData => {
  const now = new Date().toISOString();

  const parecer = generateParecer(analysisResponse);
  const recomendacoes = extractRecommendations(analysisResponse);
  const statusBAP = extractBAPStatus(analysisResponse);
  const alertasPrescrição = extractPrescriptionAlerts(analysisResponse);

  return {
    parecer,
    recomendacoes,
    statusBAP,
    alertasPrescrição,
    dataAnalise: now,
    versaoSIACT: 'v7.9.4'
  };
};

function totalValue(data: any): number {
  if (!data.values || !Array.isArray(data.values)) return 0;
  return data.values.reduce((sum: number, v: any) => sum + (typeof v?.amount === 'number' ? v.amount : 0), 0);
}

function isPrescribed(data: any): boolean {
  return data.prescriptionAnalysis?.status === 'INADMISSIBLE';
}

/**
 * Gera parecer estruturado a partir dos dados da análise
 */
function generateParecer(data: any): string {
  const processNumber = data.processNumber || 'Não identificado';
  const value = totalValue(data);
  const debtValue = value > 0 ? `R$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : 'Não identificado';

  const prescriptionStatus = data.prescriptionAnalysis?.status || 'REQUIRES_REVIEW';
  const prescriptionReasoning = data.prescriptionAnalysis?.reasoning || 'Não foi possível determinar automaticamente.';
  const bap = extractBAPStatus(data);

  return `## Parecer de Análise de Prescrição

**Processo:** ${processNumber}
**Valor Total Identificado:** ${debtValue}

### Conclusão Principal

Com base na análise realizada conforme a **Instrução Normativa TCU nº 98/2024**, **Resolução TCU nº 344/2022** e **Lei nº 9.873/1999**, conclui-se que:

1. **Status de Prescrição:** ${prescriptionStatus} -- ${prescriptionReasoning}
2. **Elegibilidade preliminar para BAP:** ${bap.elegivel ? 'ELEGÍVEL (estimativa)' : 'NÃO ELEGÍVEL (estimativa)'}

### Fundamentação Legal

- **Lei nº 9.873/1999:** Estabelece os prazos para o exercício de ação punitiva
- **Resolução TCU nº 344/2022:** Regulamenta a prescrição principal e intercorrente
- **IN TCU nº 98/2024:** Define critérios de materialidade (R$ 120.000,00) e admissibilidade
- **Portaria TCU nº 121/2025:** Procedimentos para Banco de Arquivamento (BAP)

---
⚠️ A elegibilidade BAP acima é uma estimativa preliminar baseada apenas no valor identificado e no status de prescrição -- os critérios de paralisação mínima, certificação CGU e histórico de solução consensual (Portaria TCU 121/2025, Art. 9º e 12º) ainda não são verificados automaticamente por este sistema e exigem conferência manual.

*Parecer gerado automaticamente pelo SIACT v7.9.4 - Analisador de Prescrição. Requer validação humana antes de qualquer decisão administrativa.*`;
}

/**
 * Extrai recomendações da análise (só a partir de dados reais)
 */
function extractRecommendations(data: any): string[] {
  const recommendations: string[] = [];

  if (isPrescribed(data)) {
    recommendations.push('Arquivar o processo por prescrição conforme Art. 17 da Res. TCU 344/2022');
  }

  const bap = extractBAPStatus(data);
  if (bap.elegivel) {
    recommendations.push('Avaliar inclusão no Banco de Arquivamentos por Prescrição (BAP) conforme Portaria TCU 121/2025 -- confirmar manualmente paralisação, certificação CGU e solução consensual antes de prosseguir');
  }

  const value = totalValue(data);
  if (value > 0 && value < 120000) {
    recommendations.push('Débito abaixo do limite de materialidade (R$ 120.000,00) -- Dispensa de TCE conforme IN TCU 98/2024');
  }

  if (!data.processNumber || !data.dates?.length) {
    recommendations.push('Dados essenciais não identificados automaticamente -- recomenda-se conferência manual do documento');
  }

  if (recommendations.length === 0) {
    recommendations.push('Manter em análise conforme procedimentos padrão');
  }

  return recommendations;
}

/**
 * Extrai status BAP -- estimativa preliminar (ver nota no parecer)
 */
function extractBAPStatus(data: any): { elegivel: boolean; motivo: string; paralysisYears: number } {
  const value = totalValue(data);
  const prescribed = isPrescribed(data);

  if (value === 0) {
    return {
      elegivel: false,
      motivo: 'Valor do débito não identificado -- não é possível estimar elegibilidade BAP.',
      paralysisYears: 0,
    };
  }

  if (value >= 120000 && prescribed) {
    return {
      elegivel: true,
      motivo: `Valor identificado (R$ ${value.toLocaleString('pt-BR')}) acima do limite de materialidade e prescrição confirmada -- estimativa preliminar, requer confirmação manual dos demais critérios (paralisação, CGU, solução consensual).`,
      paralysisYears: 0,
    };
  }

  return {
    elegivel: false,
    motivo: value < 120000
      ? `Valor identificado (R$ ${value.toLocaleString('pt-BR')}) abaixo do limite de materialidade.`
      : 'Prescrição não confirmada -- não elegível para BAP nesta análise preliminar.',
    paralysisYears: 0,
  };
}

/**
 * Extrai alertas de prescrição a partir de prescriptionAnalysis real
 */
function extractPrescriptionAlerts(data: any): Array<{
  tipo: 'PRESCRITO' | 'RISCO_IMINENTE' | 'ATENCAO' | 'REGULAR';
  mensagem: string;
  diasRestantes?: number;
}> {
  const alerts: Array<{
    tipo: 'PRESCRITO' | 'RISCO_IMINENTE' | 'ATENCAO' | 'REGULAR';
    mensagem: string;
    diasRestantes?: number;
  }> = [];

  const prescriptionAnalysis = data.prescriptionAnalysis;

  if (!prescriptionAnalysis) {
    alerts.push({
      tipo: 'ATENCAO',
      mensagem: '🟡 Não foi possível calcular a análise de prescrição automaticamente -- confira manualmente.',
    });
    return alerts;
  }

  if (prescriptionAnalysis.status === 'INADMISSIBLE') {
    alerts.push({
      tipo: 'PRESCRITO',
      mensagem: `🔴 PRESCRIÇÃO CONFIGURADA -- ${prescriptionAnalysis.reasoning || ''}`,
    });
  } else if (typeof prescriptionAnalysis.daysRemaining === 'number' && prescriptionAnalysis.daysRemaining < 180) {
    alerts.push({
      tipo: 'RISCO_IMINENTE',
      mensagem: '🟠 RISCO IMINENTE DE PRESCRIÇÃO',
      diasRestantes: prescriptionAnalysis.daysRemaining,
    });
  } else if (typeof prescriptionAnalysis.daysRemaining === 'number' && prescriptionAnalysis.daysRemaining < 365) {
    alerts.push({
      tipo: 'ATENCAO',
      mensagem: '🟡 ATENÇÃO - Prescrição em prazo próximo',
      diasRestantes: prescriptionAnalysis.daysRemaining,
    });
  }

  if (alerts.length === 0) {
    alerts.push({
      tipo: 'REGULAR',
      mensagem: '🟢 Processo em situação regular - Sem riscos imediatos de prescrição identificados',
    });
  }

  return alerts;
}
