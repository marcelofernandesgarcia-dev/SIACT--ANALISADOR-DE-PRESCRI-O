export const SYSTEM_VERSION = 'v7.9.5';

export const TCU_CONFIG = {
  MATERIALITY_THRESHOLD: 120000.00, // R$ 120k (IN TCU 98/2024)
  TEMPORALITY_LIMIT_YEARS: 10,
  PRESCRIPTION_MAIN_YEARS: 5,
  PRESCRIPTION_INTERCURRENT_YEARS: 3,
  BAP_MAX_VALUE: 6000000.00, // R$ 6M (50x alçada)
};

export const EVENT_LABELS: Record<string, string> = {
  FATO_GERADOR: "Fato Gerador",
  CITACAO: "Citação/Notificação",
  AUDIENCIA: "Audiência",
  INSTRUCAO_TECNICA: "Instrução Técnica",
  DECISAO_CONDENATORIA: "Decisão Condenatória",
  ARQUIVAMENTO: "Arquivamento",
  OUTRO_MARCO: "Outro Marco Interruptivo",
  MERO_EXPEDIENTE: "Mero Expediente (Não Interrompe)"
};
