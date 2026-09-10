// Arquivo: src/skills/skill-prescricao/validator.ts
import { ProcessData } from '../../_legacy-siact/types';
import { PrescriptionPhase, TimelineEvent } from './types';
import { TCU_CONFIG } from '../../_legacy-siact/constants';

export interface ValidationResultExtended {
  phase: PrescriptionPhase;
  isPrescribed: boolean;
  yearsToDeadline: number;
  isPrescribedIntercurrent: boolean;
  intercurrentReferenceDate: Date | null;
  timeline: TimelineEvent[];
  auditLog: string[];
  qualityScore: number;
}

export function calculatePrescriptionDeadline(eventDate: Date): Date {
  const deadline = new Date(eventDate);
  deadline.setFullYear(deadline.getFullYear() + TCU_CONFIG.PRESCRIPTION_MAIN_YEARS);
  return deadline;
}

export function checkPrescriptionStatus(eventDate: Date): boolean {
  const deadline = calculatePrescriptionDeadline(eventDate);
  const now = new Date();
  return now > deadline;
}

/**
 * Prescrição INTERCORRENTE (Resolução TCU 344/2022, Art. 7º): 3 anos de
 * hiato sem movimentação processual -- diferente da principal, que conta
 * a partir do fato gerador. Mesma fórmula (data de referência + N anos)
 * usada em client/src/components/PrescriptionCalculator.tsx (calculadora
 * avulsa), aqui aplicada a partir do ÚLTIMO evento registrado na timeline
 * (referenceDate), já que o pipeline de análise tem o histórico completo
 * de eventos disponível -- a calculadora avulsa não tem essa informação
 * (só recebe uma data manual), por isso lá o usuário escolhe o tipo e
 * informa a própria data de referência.
 *
 * Nota: a regra TCU real de hiato considera o intervalo entre CADA par de
 * eventos sucessivos (não só o último), e mero expediente (vistas,
 * certidões) não interrompe a contagem -- ver EVENT_LABELS.MERO_EXPEDIENTE
 * em constants.ts. Esta função cobre o caso mais comum (hiato desde o
 * último evento válido) mas não substitui uma varredura de todos os
 * intervalos; ver Etapa 7 (plano de melhorias) para esse refinamento.
 */
export function calculateIntercurrentDeadline(referenceDate: Date): Date {
  const deadline = new Date(referenceDate);
  deadline.setFullYear(deadline.getFullYear() + TCU_CONFIG.PRESCRIPTION_INTERCURRENT_YEARS);
  return deadline;
}

export function checkIntercurrentPrescriptionStatus(referenceDate: Date): boolean {
  const deadline = calculateIntercurrentDeadline(referenceDate);
  const now = new Date();
  return now > deadline;
}

function calculateYearsGap(date1: Date, date2: Date): number {
  const diffTime = Math.abs(date2.getTime() - date1.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return Math.floor(diffDays / 365.25);
}

function generateTimelineStructure(data: ProcessData): TimelineEvent[] {
  const timeline: TimelineEvent[] = [];
  if (!data.dateOfFact) return timeline;

  const eventDate = new Date(data.dateOfFact + 'T00:00:00');
  timeline.push({ date: eventDate, description: 'Fato Gerador', phase: PrescriptionPhase.RECEIPT });
  
  const deadline = calculatePrescriptionDeadline(eventDate);
  timeline.push({ date: deadline, description: 'Prazo Prescricional Principal', phase: PrescriptionPhase.PRESCRIPTION });
  
  data.events?.forEach((event) => {
    if (event.date) {
      timeline.push({ 
        date: new Date(event.date + 'T00:00:00'), 
        description: event.description, 
        phase: PrescriptionPhase.VALIDATION 
      });
    }
  });
  
  timeline.sort((a, b) => a.date.getTime() - b.date.getTime());
  return timeline;
}

export function validatePrescription(data: ProcessData): ValidationResultExtended {
  const auditLog: string[] = [];
  let phase = PrescriptionPhase.RECEIPT;
  let qualityScore = 100;

  auditLog.push('Fase RECEIPT: Dados recebidos');
  if (!data.processNumber || !data.dateOfFact) {
    qualityScore -= 20;
    auditLog.push('Erro: Dados essenciais ausentes (processNumber ou dateOfFact)');
  }

  phase = PrescriptionPhase.DOCUMENTATION;
  auditLog.push('Fase DOCUMENTATION: Validando metadados');
  if (!data.pdfMetadata || data.pdfMetadata.length === 0) {
    qualityScore -= 10;
    auditLog.push('Aviso: Metadados do PDF incompletos');
  }

  phase = PrescriptionPhase.EXTRACTION;
  auditLog.push('Fase EXTRACTION: Extraindo datas e valores');
  if (!data.events || data.events.length === 0) {
    qualityScore -= 15;
    auditLog.push('Erro: Nenhum evento extraído');
  }

  phase = PrescriptionPhase.VALIDATION;
  auditLog.push('Fase VALIDATION: Checando integridade dos dados');
  if (data.debtValue <= 0) {
    qualityScore -= 10;
    auditLog.push('Aviso: Valor do débito inválido ou zerado');
  }

  phase = PrescriptionPhase.PRESCRIPTION;
  auditLog.push('Fase PRESCRIPTION: Calculando prescrição principal');
  let isPrescribed = false;
  let yearsToDeadline = 0;

  if (data.dateOfFact) {
    const eventDate = new Date(data.dateOfFact + 'T00:00:00');
    isPrescribed = checkPrescriptionStatus(eventDate);
    const deadline = calculatePrescriptionDeadline(eventDate);
    yearsToDeadline = calculateYearsGap(new Date(), deadline);
  }

  auditLog.push('Fase PRESCRIPTION: Calculando prescrição intercorrente');
  let isPrescribedIntercurrent = false;
  let intercurrentReferenceDate: Date | null = null;

  if (data.events && data.events.length > 0) {
    // Referência = evento mais recente com data válida (hiato desde a
    // última movimentação processual) -- ver nota em
    // calculateIntercurrentDeadline sobre a simplificação assumida aqui.
    const eventDates = data.events
      .filter(e => e.date)
      .map(e => new Date(e.date + 'T00:00:00'));
    if (eventDates.length > 0) {
      intercurrentReferenceDate = new Date(Math.max(...eventDates.map(d => d.getTime())));
      isPrescribedIntercurrent = checkIntercurrentPrescriptionStatus(intercurrentReferenceDate);
    }
  } else if (data.dateOfFact) {
    intercurrentReferenceDate = new Date(data.dateOfFact + 'T00:00:00');
    isPrescribedIntercurrent = checkIntercurrentPrescriptionStatus(intercurrentReferenceDate);
  }

  phase = PrescriptionPhase.BAP_REVIEW;
  auditLog.push('Fase BAP_REVIEW: Revisando elegibilidade BAP');
  if (!data.bapData?.isEligible) {
    auditLog.push('Aviso: Processo não elegível ou não validado para o BAP');
  }

  phase = PrescriptionPhase.DECISION;
  auditLog.push('Fase DECISION: Decisão final gerada');
  const timeline = generateTimelineStructure(data);

  return {
    phase,
    isPrescribed,
    yearsToDeadline,
    isPrescribedIntercurrent,
    intercurrentReferenceDate,
    timeline,
    auditLog,
    qualityScore: Math.max(0, qualityScore),
  };
}
