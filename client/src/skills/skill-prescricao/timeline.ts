// src/skills/skill-prescricao/timeline.ts

// Interface para representar um evento da timeline na UI
export interface TimelineEventForUI {
  date: Date;
  label: string;
  type: 'initial' | 'interruptive' | 'deadline';
  daysFromPrevious: number;
  yearsFromStart: number;
  confidence: number; // Score de confiança da extração OCR (0-1)
  requiresHumanValidation: boolean;
}

// Função para calcular dias entre duas datas
export function calculateDaysBetween(start: Date, end: Date): number {
  const diffTime = Math.abs(end.getTime() - start.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

// Função para calcular anos entre duas datas
export function calculateYearsBetween(start: Date, end: Date): number {
  const diffTime = Math.abs(end.getTime() - start.getTime());
  return diffTime / (1000 * 60 * 60 * 24 * 365.25);
}

// Função para formatar data no formato brasileiro DD/MM/YYYY
export function formatDateBR(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

// Função para ordenar eventos por data
export function sortEventsByDate(events: TimelineEventForUI[]): TimelineEventForUI[] {
  return events.sort((a, b) => a.date.getTime() - b.date.getTime());
}

// Função para adicionar scores de confiança aos eventos
export function addConfidenceScores(events: TimelineEventForUI[], confidenceData: { [key: string]: number }): TimelineEventForUI[] {
  return events.map(event => ({
    ...event,
    confidence: confidenceData[event.label] || 0.5, // Valor padrão se não encontrado
  }));
}

// Função principal para gerar a timeline para UI
export function generateTimelineForUI(
  initialDate: Date,
  interruptiveEvents: { date: Date; label: string; requiresValidation: boolean }[],
  deadlineDate: Date,
  confidenceData: { [key: string]: number }
): TimelineEventForUI[] {
  // Criar evento inicial
  const initialEvent: TimelineEventForUI = {
    date: initialDate,
    label: 'Fato Gerador',
    type: 'initial',
    daysFromPrevious: 0,
    yearsFromStart: 0,
    confidence: confidenceData['Fato Gerador'] || 1.0,
    requiresHumanValidation: false,
  };

  // Criar eventos interruptivos
  const interruptiveEventsForUI: TimelineEventForUI[] = interruptiveEvents.map((event, index) => {
    const daysFromPrevious = index === 0 ? calculateDaysBetween(initialDate, event.date) : calculateDaysBetween(interruptiveEvents[index - 1].date, event.date);
    const yearsFromStart = calculateYearsBetween(initialDate, event.date);
    return {
      date: event.date,
      label: event.label,
      type: 'interruptive',
      daysFromPrevious,
      yearsFromStart,
      confidence: confidenceData[event.label] || 0.5,
      requiresHumanValidation: event.requiresValidation,
    };
  });

  // Criar evento de prazo final
  const lastEventDate = interruptiveEventsForUI.length > 0 ? interruptiveEventsForUI[interruptiveEventsForUI.length - 1].date : initialDate;
  const deadlineEvent: TimelineEventForUI = {
    date: deadlineDate,
    label: 'Prazo de Prescrição',
    type: 'deadline',
    daysFromPrevious: calculateDaysBetween(lastEventDate, deadlineDate),
    yearsFromStart: calculateYearsBetween(initialDate, deadlineDate),
    confidence: confidenceData['Prazo de Prescrição'] || 1.0,
    requiresHumanValidation: false,
  };

  // Combinar todos os eventos
  const allEvents = [initialEvent, ...interruptiveEventsForUI, deadlineEvent];

  // Ordenar por data
  return sortEventsByDate(allEvents);
}
