/**
 * SKILL 3: GERADOR DE QUESITOS IA
 * Tipos e Interfaces para Integração com Google Gemini
 * Foco: Geração automática de quesitos técnicos baseados em análise
 * Data: 2026-04-15
 */

export enum QuesitoType {
  ADMISSIBILITY = 'ADMISSIBILITY',      // Quesitos de admissibilidade
  PRESCRIPTION = 'PRESCRIPTION',        // Quesitos de prescrição
  FINANCIAL = 'FINANCIAL',              // Quesitos financeiros
  DOCUMENTARY = 'DOCUMENTARY',          // Quesitos documentais
  PROCEDURAL = 'PROCEDURAL',            // Quesitos procedimentais
  COMPLIANCE = 'COMPLIANCE',            // Quesitos de conformidade
  BAP_ELIGIBILITY = 'BAP_ELIGIBILITY'   // Quesitos de elegibilidade BAP
}

export enum QuesitoSeverity {
  CRITICAL = 'CRITICAL',    // Necessário para análise
  HIGH = 'HIGH',            // Importante
  MEDIUM = 'MEDIUM',        // Relevante
  LOW = 'LOW'               // Complementar
}

export enum AIModel {
  GEMINI_2_0_FLASH = 'gemini-2.0-flash',
  GEMINI_2_0_PRO = 'gemini-2.0-pro',
  GEMINI_1_5_FLASH = 'gemini-1.5-flash',
  GEMINI_1_5_PRO = 'gemini-1.5-pro'
}

export interface Quesito {
  id: string;                           // UUID
  number: number;                       // Número sequencial
  type: QuesitoType;
  severity: QuesitoSeverity;
  title: string;                        // Título resumido
  description: string;                  // Descrição detalhada
  context: string;                      // Contexto de origem
  normativeReference?: string;          // Ex: "IN TCU 98/2024"
  suggestedApproach?: string;           // Abordagem sugerida
  expectedEvidences?: string[];         // Evidências esperadas
  relatedQuesitos?: string[];           // IDs de quesitos relacionados
  generatedAt: string;                  // ISO 8601
  generatedBy: 'GEMINI' | 'MANUAL';
  confidence?: number;                  // 0-100 (qualidade da geração)
  aiPrompt?: string;                    // Prompt utilizado (para auditoria)
  aiResponse?: string;                  // Resposta bruta da IA
  approved?: boolean;                   // Aprovado pelo auditor?
  notes?: string;                       // Anotações do auditor
}

export interface QuesitoGenerationRequest {
  processNumber: string;
  analysisPhase: 'ADMISSIBILITY' | 'PRESCRIPTION' | 'BAP_ELIGIBILITY' | 'FINAL_VALIDATION';
  analysisResult: any;                  // Resultado da análise anterior
  processData: any;                     // Dados do processo
  findings?: any[];                     // Achados de auditoria
  normativesApplied?: string[];         // Normativos utilizados
  focusAreas?: string[];                // Áreas de foco para quesitos
  maxQuesitos?: number;                 // Máximo de quesitos a gerar
  language?: 'pt-BR' | 'en-US';         // Idioma dos quesitos
  tone?: 'formal' | 'pedagogical' | 'technical';  // Tom da resposta
}

export interface QuesitoGenerationResponse {
  success: boolean;
  quesitos: Quesito[];
  totalGenerated: number;
  processingTimeMs: number;
  tokensUsed?: {
    input: number;
    output: number;
    total: number;
  };
  errors?: string[];
  warnings?: string[];
  aiMetadata?: {
    model: AIModel;
    temperature: number;
    maxTokens: number;
    timestamp: string;
  };
}

export interface QuesitoPromptTemplate {
  id: string;
  name: string;
  phase: string;
  template: string;                     // Template com placeholders {{}}
  variables: string[];                  // Variáveis esperadas
  examples?: string[];                  // Exemplos de saída
  normativeReferences?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface QuesitoValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  suggestions: string[];
  qualityScore: number;                 // 0-100
}

export interface QuesitoClusterization {
  clusterId: string;
  phase: string;
  quesitos: Quesito[];
  theme: string;                        // Tema agrupador
  relatedNormatives: string[];
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
}

export interface GeminiIntegrationConfig {
  apiKey: string;
  model: AIModel;
  temperature: number;                  // 0-2 (criatividade)
  topP?: number;                        // Nucleus sampling
  topK?: number;                        // Top-K sampling
  maxTokens: number;                    // Limite de resposta
  timeoutMs: number;                    // Timeout de requisição
  retryAttempts: number;                // Tentativas de retry
  retryDelayMs: number;                 // Delay entre retries
  systemPrompt?: string;                // System prompt customizado
  safetySettings?: SafetySetting[];     // Filtros de segurança
}

export interface SafetySetting {
  category: 'HARASSMENT' | 'HATE_SPEECH' | 'SEXUALLY_EXPLICIT' | 'DANGEROUS_CONTENT';
  threshold: 'BLOCK_NONE' | 'BLOCK_ONLY_HIGH' | 'BLOCK_MEDIUM_AND_ABOVE' | 'BLOCK_LOW_AND_ABOVE';
}

export interface QuesitoApprovalWorkflow {
  quesitoId: string;
  status: 'GENERATED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'REVISED';
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  approvalComments?: string;
  revisions?: {
    originalText: string;
    revisedText: string;
    reason: string;
    revisedAt: string;
    revisedBy: string;
  }[];
}

export interface QuesitoLibrary {
  id: string;
  name: string;
  description: string;
  quesitos: Quesito[];
  category: string;
  normativeReferences: string[];
  createdAt: string;
  updatedAt: string;
  isPublished: boolean;
  author?: string;
  tags?: string[];
}
