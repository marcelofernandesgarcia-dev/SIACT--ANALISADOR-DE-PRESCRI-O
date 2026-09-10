import { ProcessData, ProcessEvent, AnalysisStepResult, AnalysisStatus, FinalAnalysis, EventType } from '../_legacy-siact/types';
import { TCU_CONFIG } from '../_legacy-siact/constants';
import { calculateDaysBetween, calculateYearsBetween } from './skill-prescricao/timeline';
import { validateProcessData } from './skill-prescricao/validation';
import { validatePrescription } from './skill-prescricao/validator';

// Helper to parse date strings (YYYY-MM-DD)
const parseDate = (dateStr: string): Date => {
  if (!dateStr) return new Date();
  const d = new Date(dateStr + 'T00:00:00');
  return isNaN(d.getTime()) ? new Date() : d;
};

const safeLocaleCompare = (d1?: string, d2?: string) => {
  return (d1 || '').localeCompare(d2 || '');
};

const daysBetween = calculateDaysBetween;
const yearsBetween = calculateYearsBetween;

/**
 * Ordenação Logística: Data (Cronológica) + Página (Fólio)
 */
/**
 * Ordenação Cronológica e Lógica:
 * 1. Data (Cronológica)
 * 2. Número SEI (se disponível)
 * 3. Número da Página (Fólio)
 */
export const sortEventsChronologically = (events: ProcessEvent[]): ProcessEvent[] => {
  return [...events].sort((a, b) => {
    // 1ª PRIORIDADE: Número do Processo (Ordem Crescente)
    const procA = a.processNumber || "";
    const procB = b.processNumber || "";
    const procCompare = procA.localeCompare(procB);
    if (procCompare !== 0) return procCompare;

    // 2ª PRIORIDADE: Data do Evento (Ordem Cronológica)
    const normalizeDate = (d: string) => {
      if (!d) return "9999-99-99";
      if (d.match(/^\d{4}-\d{2}-\d{2}$/)) return d;
      const brMatch = d.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
      if (brMatch) return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
      return d;
    };

    const dateA = normalizeDate(a.date);
    const dateB = normalizeDate(b.date);
    const dateCompare = dateA.localeCompare(dateB);
    if (dateCompare !== 0) return dateCompare;

    // 3ª PRIORIDADE: Número da Página/Fólio (Ordem Crescente)
    // Se houver número SEI, ele atua como um sub-critério de fólio se a página for igual
    if (a.seiNumber && b.seiNumber && a.pageNumber === b.pageNumber) {
      const seiA = parseInt(a.seiNumber.replace(/\D/g, '')) || 0;
      const seiB = parseInt(b.seiNumber.replace(/\D/g, '')) || 0;
      if (seiA !== seiB) return seiA - seiB;
    }

    const pageA = a.pageNumber || 0;
    const pageB = b.pageNumber || 0;
    if (pageA !== pageB) return pageA - pageB;

    // Fallback: Tentar extrair da string location se os campos numéricos falharem
    const extractPage = (loc: string) => {
      const match = loc.match(/Pág\.\s*(\d+)/i);
      return match ? parseInt(match[1], 10) : 0;
    };

    return extractPage(a.location || "") - extractPage(b.location || "");
  });
};

/**
 * Ordenação Multi-Nível (v7.9.4 - HIGH SPEED):
 * 1. Número do Processo
 * 2. Data do Evento
 * 3. Número da Página (Fólio)
 */
export const sortEventsHighSpeed = (events: any[]) => {
  return [...events].sort((a, b) => {
    // 1. Comparar Processos
    const procA = a.processNumber || "";
    const procB = b.processNumber || "";
    if (procA !== procB) return procA.localeCompare(procB);

    // 2. Comparar Datas (v7.9.5 - ROBUST)
    const normalizeDate = (d: string) => {
      if (!d) return 0;
      const t = new Date(d).getTime();
      return isNaN(t) ? 0 : t;
    };
    const dateA = normalizeDate(a.date);
    const dateB = normalizeDate(b.date);
    if (dateA !== dateB) return dateA - dateB;

    // 3. Comparar Páginas (Regex para pegar apenas os números)
    const getPage = (loc: string) => {
      if (!loc) return 0;
      const match = loc.match(/Pág\.\s*(\d+)/i);
      return match ? parseInt(match[1], 10) : 0;
    };
    return getPage(a.location || "") - getPage(b.location || "");
  });
};

/**
 * Ordenação Multi-Critério: Processo -> Data -> Página
 * Versão v7.9.4 - HIGH SPEED
 */
export const sortEventsForTimeline = (events: any[]) => {
  return sortEventsHighSpeed(events);
};

const sortEvents = (events: ProcessEvent[]): ProcessEvent[] => {
  return sortEventsChronologically(events);
};

export const ordenarEventosLogicos = (eventos: ProcessEvent[]) => {
  return sortEventsChronologically(eventos);
};

export const formatTimeGap = (d1: Date, d2: Date): string => {
  let start = new Date(d1);
  let end = new Date(d2);
  
  if (start > end) {
    [start, end] = [end, start];
  }

  let years = end.getFullYear() - start.getFullYear();
  let months = end.getMonth() - start.getMonth();
  let days = end.getDate() - start.getDate();

  if (days < 0) {
    months--;
    // Get days in previous month
    const prevMonth = new Date(end.getFullYear(), end.getMonth(), 0);
    days += prevMonth.getDate();
  }

  if (months < 0) {
    years--;
    months += 12;
  }

  const parts = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? 'ano' : 'anos'}`);
  if (months > 0) parts.push(`${months} ${months === 1 ? 'mês' : 'meses'}`);
  if (days > 0) parts.push(`${days} ${days === 1 ? 'dia' : 'dias'}`);
  
  if (parts.length === 0) return "0 dias";
  
  if (parts.length === 1) return parts[0];
  const last = parts.pop();
  return `${parts.join(', ')} e ${last}`;
};

// Step 1: Admissibility
export const checkAdmissibility = (data: ProcessData, config: typeof TCU_CONFIG = TCU_CONFIG): AnalysisStepResult => {
  const details: string[] = [];
  let passed = true;

  // 1. Materiality
  if (data.debtValue < config.MATERIALITY_THRESHOLD) {
    passed = false;
    details.push(`Valor do débito (R$ ${data.debtValue.toLocaleString('pt-BR')}) inferior ao limite de alçada (R$ ${config.MATERIALITY_THRESHOLD.toLocaleString('pt-BR')}).`);
  } else {
    details.push(`Materialidade atendida (> R$ ${config.MATERIALITY_THRESHOLD.toLocaleString('pt-BR')}).`);
  }

  // 2. Temporality (Time between Fact and First Citation/Order)
  // Finding the first citation or order of citation
  const firstInterruptive = sortEvents(data.events)
    .filter(e => e.type === EventType.CITACAO || e.type === EventType.OUTRO_MARCO) // Simplified
    [0];

  const factDate = parseDate(data.dateOfFact);
  const prescriptionStartDate = data.prescriptionStartDate ? parseDate(data.prescriptionStartDate) : factDate;
  const now = new Date();
  
  // If no interruptive event yet, compare with Now
  const comparisonDate = firstInterruptive ? parseDate(firstInterruptive.date) : now;
  const yearsElapsed = yearsBetween(prescriptionStartDate, comparisonDate);

  if (yearsElapsed > config.TEMPORALITY_LIMIT_YEARS) {
    passed = false;
    details.push(`Temporalidade excedida: ${formatTimeGap(prescriptionStartDate, comparisonDate)} entre o marco inicial (${data.prescriptionStartDate || data.dateOfFact}) e primeira medida interruptiva.`);
  } else {
    details.push(`Temporalidade OK: ${formatTimeGap(prescriptionStartDate, comparisonDate)} desde o marco inicial.`);
  }

  if (data.isTCE) {
    details.push("Processo em fase de Tomada de Contas Especial (TCE).");
  } else {
    details.push("Processo em fase prévia à instauração de TCE.");
  }

  return {
    stepName: "Admissibilidade",
    passed: passed,
    details,
    status: passed ? AnalysisStatus.APPROVED : AnalysisStatus.REJECTED
  };
};

// Step 2: Prescription
export const checkPrescription = (data: ProcessData, config: typeof TCU_CONFIG = TCU_CONFIG): AnalysisStepResult => {
  const details: string[] = [];
  let isPrescribed = false;

  // Sort events
  const sortedEvents = sortEvents(data.events)
    .filter(e => e.isInterruptive && e.date); // Only consider interruptive events for Principal Prescription

  // Add Prescription Start Date as start point if not in events
  const startDateStr = data.prescriptionStartDate || data.dateOfFact;
  let timeline = [{ date: startDateStr, type: 'INÍCIO_PRESCRIÇÃO' } as any, ...sortedEvents];
  
  // 2.1 Principal Prescription (5 years between events)
  for (let i = 0; i < timeline.length - 1; i++) {
    const current = timeline[i];
    const next = timeline[i+1];
    const diff = yearsBetween(parseDate(current.date), parseDate(next.date));

    if (diff > config.PRESCRIPTION_MAIN_YEARS) {
      isPrescribed = true;
      details.push(`PRESCRIÇÃO PRINCIPAL: Hiato de ${formatTimeGap(parseDate(current.date), parseDate(next.date))} entre ${current.date} e ${next.date}.`);
    }
  }

  // Check from last event to NOW
  if (timeline.length > 0) {
    const lastEvent = timeline[timeline.length - 1];
    const now = new Date();
    const diffToNow = yearsBetween(parseDate(lastEvent.date), now);
    if (diffToNow > config.PRESCRIPTION_MAIN_YEARS) {
      isPrescribed = true;
      details.push(`PRESCRIÇÃO PRINCIPAL: Hiato de ${formatTimeGap(parseDate(lastEvent.date), now)} desde o último marco (${lastEvent.date}).`);
    }
  }

  // 2.2 Intercurrent Prescription (3 years of paralysis)
  // Requires analyzing ALL events (including mero expediente) to find gaps where process stalled.
  // For this V1, we simplify: we look for gaps in the full event list (including non-interruptive)
  const allEvents = sortEvents(data.events)
    .filter(e => e.date);
  for (let i = 0; i < allEvents.length - 1; i++) {
     const current = allEvents[i];
     const next = allEvents[i+1];
     const diff = yearsBetween(parseDate(current.date), parseDate(next.date));
     
     // Simplification: In reality, strict Intercurrent logic is complex (pending decision vs processing).
     // Here we warn if a gap > 3y exists in the absolute timeline.
     if (diff > config.PRESCRIPTION_INTERCURRENT_YEARS) {
       details.push(`ALERTA PRESCRIÇÃO INTERCORRENTE: Processo parado por ${formatTimeGap(parseDate(current.date), parseDate(next.date))} entre ${current.date} e ${next.date}.`);
       // Note: Depending on interpretation, this might assume prescription. We will flag it.
       isPrescribed = true; 
     }
  }

  if (!isPrescribed) {
    details.push("Não foram identificados hiatos superiores aos prazos legais.");
  }

  return {
    stepName: "Prescrição",
    passed: !isPrescribed, // Passed means NOT prescribed
    details,
    status: isPrescribed ? AnalysisStatus.PRESCRIBED : AnalysisStatus.NOT_PRESCRIBED
  };
};

// Step 3: Análise e Validação
export const checkValidation = (data: ProcessData, config: typeof TCU_CONFIG = TCU_CONFIG): AnalysisStepResult => {
  const details: string[] = [];
  const hasTCUJudgment = data.events.some(e => 
    e.type === EventType.DECISAO_CONDENATORIA || 
    e.description.toLowerCase().includes("acórdão") ||
    e.description.toLowerCase().includes("julgado")
  );

  if (hasTCUJudgment) {
    const lastJudgment = sortEvents(data.events)
      .filter(e => e.type === EventType.DECISAO_CONDENATORIA || e.description.toLowerCase().includes("acórdão"))
      .pop();
    
    details.push(`Processo já julgado pelo TCU. Último julgado identificado em ${lastJudgment?.date}.`);
    details.push(`Observação: ${lastJudgment?.description.substring(0, 100)}...`);
  } else {
    details.push("Não foram identificados julgamentos definitivos pelo TCU nos documentos anexados.");
  }

  details.push("SOLICITAÇÃO DE INTERVENÇÃO HUMANA: Validar se o último acórdão reflete a situação atual do responsável.");

  return {
    stepName: "Análise e Validação",
    passed: true,
    details,
    status: AnalysisStatus.PENDING
  };
};

// Step 4: BAP (Baixo Valor)
export const checkBAPEligibility = (data: ProcessData, admissibility: AnalysisStepResult, prescription: AnalysisStepResult, config: typeof TCU_CONFIG = TCU_CONFIG): AnalysisStepResult => {
  const details: string[] = [];
  let eligible = false;

  // 1. Régua de Valores (Page 3)
  const BAP_MAX = (config as any).BAP_MAX_VALUE || 6000000;
  const ALCADA = config.MATERIALITY_THRESHOLD;
  const AUTOMATIC_LIMIT = 20000;

  if (data.debtValue < AUTOMATIC_LIMIT) {
    details.push(`VALOR < R$ 20k: Arquivamento automático pelo sistema e-TCE.`);
    eligible = true;
  } else if (data.debtValue < ALCADA) {
    details.push(`VALOR ENTRE R$ 20k e R$ 120k: Débito inferior. Fica no sistema para consolidação por CPF/CNPJ.`);
    eligible = true;
  } else if (data.debtValue <= BAP_MAX) {
    details.push(`VALOR ENTRE R$ 120k e R$ 6M: Limite de Alçada (Vira TCE) ou Elegível para o BAP se houver prescrição.`);
  } else {
    details.push(`VALOR > R$ 6M: PROIBIDO NO BAP. Exige envio obrigatório como TCE ao Tribunal.`);
    return {
      stepName: "BAP (Baixo Valor)",
      passed: false,
      details,
      status: AnalysisStatus.REJECTED
    };
  }

  // 2. Filtro Normativo (Funil - Page 8)
  const isParalyzedMoreThan5Years = prescription.status === AnalysisStatus.PRESCRIBED;
  const originalDeadlineDate = data.originalDeadline ? parseDate(data.originalDeadline) : null;
  const deadlineLimit = new Date('2024-12-31T00:00:00');
  const isDeadlineBeforeLimit = originalDeadlineDate ? originalDeadlineDate < deadlineLimit : true; // Default true if not found for safety

  if (!isParalyzedMoreThan5Years) {
    details.push("IMPEDIMENTO: Processo não possui paralisação superior a 5 anos.");
  }

  if (!isDeadlineBeforeLimit) {
    details.push(`IMPEDIMENTO: Prazo original de prestação de contas (${data.originalDeadline}) é posterior a 31/12/2024.`);
  }

  if (data.hasCGUCertification) {
    details.push("IMPEDIMENTO: Processo já submetido à CGU para certificação.");
  }

  if (data.hasConsensualSolution) {
    details.push("IMPEDIMENTO: Histórico de acordo de solução consensual falho ou fiscalização externa.");
  }

  // Final Eligibility
  eligible = isParalyzedMoreThan5Years && 
             isDeadlineBeforeLimit && 
             !data.hasCGUCertification && 
             !data.hasConsensualSolution &&
             data.debtValue <= BAP_MAX;

  if (eligible) {
    details.push("ELEGÍVEL PARA A PLANILHA BAP: Atende a todos os critérios do Funil Normativo (IN 98/2024).");
  } else if (!eligible && isParalyzedMoreThan5Years && data.debtValue <= BAP_MAX) {
    details.push("NÃO ELEGÍVEL PARA BAP: Apesar da prescrição, um ou mais critérios do funil não foram atendidos. Instaurar TCE normal.");
  }

  return {
    stepName: "BAP (Baixo Valor)",
    passed: eligible,
    details,
    status: eligible ? AnalysisStatus.BAP_ELIGIBLE : AnalysisStatus.REJECTED
  };
};

export const runFullAnalysis = (data: ProcessData, adminSettings?: any): FinalAnalysis => {
  // 0. Sort events with High Speed algorithm (v7.9.4)
  const sortedData = {
    ...data,
    events: sortEventsHighSpeed(data.events)
  };

  // Apply admin overrides to TCU_CONFIG if present
  const effectiveConfig = { ...TCU_CONFIG };
  if (adminSettings) {
    if (adminSettings.IN_98_2024_ALCADA) effectiveConfig.MATERIALITY_THRESHOLD = adminSettings.IN_98_2024_ALCADA;
    // Add more overrides as needed
  }

  // Executar validações da Skill 1 (Novo Motor)
  const skill1InputValidation = validateProcessData(sortedData);
  const skill1Prescription = validatePrescription(sortedData);

  const admissibility = checkAdmissibility(sortedData, effectiveConfig);
  const prescription = checkPrescription(sortedData, effectiveConfig);
  const validation = checkValidation(sortedData, effectiveConfig);
  const bap = checkBAPEligibility(sortedData, admissibility, prescription, effectiveConfig);

  return {
    admissibility,
    prescription,
    validation,
    bapEligibility: bap,
    skill1Validation: {
      input: skill1InputValidation,
      prescription: skill1Prescription
    }
  };
};
