export enum EventType {
  FATO_GERADOR = 'FATO_GERADOR',
  CITACAO = 'CITACAO',
  AUDIENCIA = 'AUDIENCIA',
  INSTRUCAO_TECNICA = 'INSTRUCAO_TECNICA',
  DECISAO_CONDENATORIA = 'DECISAO_CONDENATORIA',
  ARQUIVAMENTO = 'ARQUIVAMENTO',
  OUTRO_MARCO = 'OUTRO_MARCO',
  MERO_EXPEDIENTE = 'MERO_EXPEDIENTE' // Non-interruptive
}

export interface ProcessEvent {
  id: string;
  date: string; // YYYY-MM-DD
  type: EventType;
  description: string;
  isInterruptive: boolean;
  location?: string; // e.g. "Doc. SEI 1234567 | Pág. 45 | Parecer Técnico"
  seiNumber?: string; // Número SEI do documento
  pageNumber?: number; // Número da página no PDF/Processo
  processNumber?: string; // Número do processo ao qual o evento pertence
}

export interface PDFMetadata {
  title?: string;
  author?: string;
  creationDate?: string;
  pageCount?: number;
  fileName?: string;
}

export interface BAPChecklistItem {
  id: string; // I, II, III, etc.
  itemDescription: string;
  location: string;
  status: '✅ Extraído' | '⚠️ Manual' | 'Aguardando';
  isValidated?: boolean;
}

export interface BAPData {
  isEligible: boolean;
  paralysisYears: number;
  debtBelowLimit: boolean;
  noCGUCertification: boolean;
  checklist: BAPChecklistItem[];
}

export interface ProcessData {
  processNumber: string;
  eTceNumber?: string; // Número da TCE (e-TCE)
  pageNumber?: string; // Página/Folha do ato de instauração
  debtValue: number; // Valor atualizado
  dateOfFact: string; // Data do fato gerador
  events: ProcessEvent[];
  pdfMetadata?: PDFMetadata[];
  // Novos campos de triagem
  processPhase?: string; // ex: 'Prestação de Contas', 'TCE - Fase Interna'
  isTCE?: boolean; // Se já foi instaurada TCE
  isAnalysable?: boolean; // Se o PDF tem dados suficientes
  prescriptionStartPremise?: string; // Premissa considerada para início da contagem da prescrição
  prescriptionStartDate?: string; // Data efetiva do início da contagem (YYYY-MM-DD)
  originalDeadline?: string; // Prazo original de prestação de contas (YYYY-MM-DD)
  hasCGUCertification?: boolean; // Se já foi submetido à CGU
  hasConsensualSolution?: boolean; // Se há histórico de solução consensual
  validationFlags?: {
    pageRepetition: boolean;
    materialityMismatch: boolean;
    borderlineIntercurrent: boolean;
    requiresHumanReview: boolean;
  };
  humanSuggestions?: string[]; // Sugestões de conferência manual
  documentSummary?: string; // Resumo da contagem de páginas/documentos conforme prompt mestre
  bapData?: BAPData; // Novo campo para Portaria 121/2025
  suggestedQuestions?: string[]; // IA Generativa de Quesitos
}

export enum AnalysisStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED', // Admissible
  REJECTED = 'REJECTED', // Inadmissible
  PRESCRIBED = 'PRESCRIBED',
  NOT_PRESCRIBED = 'NOT_PRESCRIBED',
  BAP_ELIGIBLE = 'BAP_ELIGIBLE'
}

export interface AnalysisStepResult {
  stepName: string;
  passed: boolean; // True if it passes the check (e.g., is admissible, or is NOT prescribed)
  details: string[];
  status: AnalysisStatus;
}

export interface FinalAnalysis {
  admissibility: AnalysisStepResult;
  prescription: AnalysisStepResult;
  validation?: AnalysisStepResult; // New section
  bapEligibility: AnalysisStepResult;
  aiParecer?: string;
  suggestedQuestions?: string[]; // IA Generativa de Quesitos
  skill1Validation?: any; // Resultado da nova Skill 1
}

export interface DashboardProcess {
  id: string;
  processNumber: string;
  status: string;
  debtValue: number;
  lastUpdate: string;
  prescriptionRisk: 'low' | 'medium' | 'high';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: Date;
}