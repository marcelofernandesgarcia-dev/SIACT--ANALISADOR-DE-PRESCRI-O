/**
 * SKILL 3: EXPORTAÇÃO CENTRALIZADA
 * Ponto de entrada para a Skill Quesitos IA
 */

export { GeminiQuesitoGenerator, geminiGenerator } from './gemini-service';
export {
  saveQuesitos,
  getQuesitos,
  updateQuesitoApprovalStatus,
  reviseQuesito,
  createQuesitoLibrary,
  getQuesitoLibraries,
  reuseQuesitoFromLibrary,
  generateQuesitoDocument,
  getQuesitoStatistics
} from './quesito-manager';
export {
  QUESITO_PROMPT_TEMPLATES,
  getTemplateById,
  getTemplatesByPhase,
  substituteTemplateVariables,
  validateSubstitution
} from './prompt-templates';
export type {
  Quesito,
  QuesitoType,
  QuesitoSeverity,
  QuesitoGenerationRequest,
  QuesitoGenerationResponse,
  QuesitoPromptTemplate,
  QuesitoValidationResult,
  QuesitoClusterization,
  GeminiIntegrationConfig,
  QuesitoApprovalWorkflow,
  QuesitoLibrary,
  AIModel,
  SafetySetting
} from './types';
