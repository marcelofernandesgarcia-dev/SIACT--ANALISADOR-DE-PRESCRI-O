/**
 * SKILL 3: INTEGRAÇÃO COM GOOGLE GEMINI
 * Orquestração de requisições à IA generativa
 *
 * Portado do client (client/src/_legacy-siact/skills/skill-quesitos/) pro
 * servidor na Etapa 4 da unificacao -- unica mudanca funcional e a fonte
 * da API key (antes VITE_GEMINI_API_KEY no bundle do cliente, agora
 * GEMINI_API_KEY so no processo do servidor).
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import {
  QuesitoGenerationRequest,
  QuesitoGenerationResponse,
  Quesito,
  AIModel,
  GeminiIntegrationConfig,
  QuesitoType
} from './types';
import { sanitizeText } from '../../src/middleware/dataMasking';

/**
 * Configuração padrão do Gemini
 */
const DEFAULT_CONFIG: GeminiIntegrationConfig = {
  apiKey: process.env.GEMINI_API_KEY || '',
  model: AIModel.GEMINI_2_0_FLASH,
  temperature: 0.7,                     // Moderado (criatividade + precisão)
  topP: 0.95,
  topK: 40,
  maxTokens: 2000,
  timeoutMs: 30000,
  retryAttempts: 3,
  retryDelayMs: 1000,
  systemPrompt: `Você é um auditor experiente em contas públicas com expertise em normativos do TCU.
Gera quesitos técnicos estruturados para análise de prescrição e conformidade.
Cada quesito deve ser:
- Preciso e verificável
- Baseado em normativos (IN TCU, Portarias, Leis)
- Orientado para evidências documentais
- Claro e sem ambiguidades
Responda APENAS em JSON estruturado.`
};

/**
 * Classe gerenciadora da integração Gemini
 */
export class GeminiQuesitoGenerator {
  private config: GeminiIntegrationConfig;
  private client: GoogleGenerativeAI;

  constructor(config?: Partial<GeminiIntegrationConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.client = new GoogleGenerativeAI(this.config.apiKey);
  }

  /**
   * FASE 1: Validar configuração
   */
  private validateConfig(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!this.config.apiKey) {
      errors.push('API Key do Gemini não configurada');
    }

    if (this.config.temperature < 0 || this.config.temperature > 2) {
      errors.push('Temperature deve estar entre 0 e 2');
    }

    if (this.config.maxTokens < 100 || this.config.maxTokens > 4000) {
      errors.push('maxTokens deve estar entre 100 e 4000');
    }

    return { valid: errors.length === 0, errors };
  }

  /**
   * FASE 2: Construir prompt para geração de quesitos
   *
   * Achado do security-review (Etapa 12 da unificação): este prompt
   * embutia processData/analysisResult/findings brutos (JSON.stringify
   * direto), sem o mascaramento LGPD que analysisRouter.analyze já
   * aplica via sanitizeText. Corrigido -- cada bloco de dado do processo
   * é serializado e depois passado por sanitizeText antes de entrar no
   * prompt.
   */
  private buildQuesitoPrompt(request: QuesitoGenerationRequest): string {
    const maskedProcessData = sanitizeText(JSON.stringify(request.processData, null, 2));
    const maskedAnalysisResult = sanitizeText(JSON.stringify(request.analysisResult, null, 2));
    const maskedFindings = request.findings
      ? sanitizeText(request.findings.map((f: any) => `- ${f.description || f.message}`).join('\n'))
      : undefined;

    const basePrompt = `
Gere ${request.maxQuesitos || 5} quesitos técnicos para análise de prescrição de contas públicas.

CONTEXTO:
- Processo: ${sanitizeText(request.processNumber)}
- Fase: ${request.analysisPhase}
- Idioma: ${request.language === 'pt-BR' ? 'Português' : 'Inglês'}
- Tom: ${request.tone || 'formal'}

DADOS DO PROCESSO (dados sensíveis mascarados conforme LGPD):
${maskedProcessData}

RESULTADO DA ANÁLISE (dados sensíveis mascarados conforme LGPD):
${maskedAnalysisResult}

NORMATIVOS APLICÁVEIS:
${request.normativesApplied?.join('\n- ') || 'IN TCU 98/2024, Resolução TCU 344/2022, Portaria 121/2025'}

ACHADOS IDENTIFICADOS (dados sensíveis mascarados conforme LGPD):
${maskedFindings || 'Nenhum achado crítico'}

ÁREAS DE FOCO:
${request.focusAreas?.join('\n- ') || 'Prescrição, Documentação, Compliance'}

INSTRUÇÕES:
1. Cada quesito deve ser uma pergunta clara e específica
2. Incluir referência ao normativo aplicável
3. Fornecer contexto e abordagem sugerida
4. Incluir evidências esperadas
5. Responder APENAS em JSON com estrutura:

{
  "quesitos": [
    {
      "number": 1,
      "type": "PRESCRIPTION",
      "severity": "HIGH",
      "title": "Título resumido",
      "description": "Descrição completa do quesito",
      "context": "Por que este quesito é importante neste processo",
      "normativeReference": "IN TCU 98/2024 - Art. X",
      "suggestedApproach": "Como abordar este quesito",
      "expectedEvidences": ["Evidência 1", "Evidência 2"]
    }
  ]
}
`;

    return basePrompt;
  }

  /**
   * FASE 3: Executar requisição ao Gemini com retry
   */
  private async executeWithRetry<T>(
    fn: () => Promise<T>,
    attempt: number = 1
  ): Promise<T> {
    try {
      return await fn();
    } catch (error: any) {
      if (attempt < this.config.retryAttempts) {
        const delay = this.config.retryDelayMs * attempt;
        console.log(`⏳ Retry ${attempt}/${this.config.retryAttempts} em ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
        return this.executeWithRetry(fn, attempt + 1);
      }
      throw error;
    }
  }

  /**
   * FASE 4: Chamar API Gemini
   */
  async generateQuesitos(
    request: QuesitoGenerationRequest,
    onProgress?: (msg: string) => void
  ): Promise<QuesitoGenerationResponse> {
    const startTime = Date.now();
    const response: QuesitoGenerationResponse = {
      success: false,
      quesitos: [],
      totalGenerated: 0,
      processingTimeMs: 0,
      errors: []
    };

    try {
      // Validar configuração
      onProgress?.('🔍 Validando configuração...');
      const validation = this.validateConfig();
      if (!validation.valid) {
        response.errors = validation.errors;
        return response;
      }

      // Construir prompt
      onProgress?.('📝 Construindo prompt para IA...');
      const prompt = this.buildQuesitoPrompt(request);

      // Chamar Gemini
      onProgress?.('🤖 Gerando quesitos com IA (isto pode levar alguns segundos)...');

      const result = await this.executeWithRetry(async () => {
        const model = this.client.getGenerativeModel({
          model: this.config.model,
          systemInstruction: this.config.systemPrompt
        });

        const generationConfig = {
          temperature: this.config.temperature,
          topP: this.config.topP,
          topK: this.config.topK,
          maxOutputTokens: this.config.maxTokens,
          responseMimeType: 'application/json'
        };

        const response = await model.generateContent({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig
        });

        return response;
      });

      // Extrair resposta
      onProgress?.('📊 Processando resposta da IA...');
      const responseText = result.response.text();

      // Parsear JSON
      let parsedResponse;
      try {
        parsedResponse = JSON.parse(responseText);
      } catch (e) {
        console.error('Erro ao parsear resposta JSON:', responseText);
        response.errors?.push('Resposta da IA não está em formato JSON válido');
        return response;
      }

      // Validar e transformar quesitos
      const quesitos: Quesito[] = (parsedResponse.quesitos || []).map(
        (q: any, index: number) => ({
          id: `quesito-${Date.now()}-${index}`,
          number: index + 1,
          type: q.type || QuesitoType.COMPLIANCE,
          severity: q.severity || 'MEDIUM',
          title: q.title || 'Sem título',
          description: q.description || '',
          context: q.context || '',
          normativeReference: q.normativeReference,
          suggestedApproach: q.suggestedApproach,
          expectedEvidences: q.expectedEvidences || [],
          relatedQuesitos: [],
          generatedAt: new Date().toISOString(),
          generatedBy: 'GEMINI' as const,
          confidence: 85,
          aiPrompt: prompt.substring(0, 500) + '...',
          aiResponse: responseText.substring(0, 500) + '...',
          approved: false
        })
      );

      response.success = quesitos.length > 0;
      response.quesitos = quesitos;
      response.totalGenerated = quesitos.length;

      onProgress?.(`✅ ${quesitos.length} quesitos gerados com sucesso`);
    } catch (error: any) {
      console.error('❌ Erro ao gerar quesitos:', error);
      response.errors?.push(
        error.message || 'Erro desconhecido ao processar requisição'
      );
      response.success = false;
    }

    response.processingTimeMs = Date.now() - startTime;
    return response;
  }

  /**
   * Gerar quesitos para fase específica
   */
  async generateByPhase(
    processNumber: string,
    phase: 'ADMISSIBILITY' | 'PRESCRIPTION' | 'BAP_ELIGIBILITY' | 'FINAL_VALIDATION',
    data: any,
    onProgress?: (msg: string) => void
  ): Promise<QuesitoGenerationResponse> {
    const request: QuesitoGenerationRequest = {
      processNumber,
      analysisPhase: phase,
      analysisResult: data.analysisResult,
      processData: data.processData,
      findings: data.findings,
      normativesApplied: this.getNormativesByPhase(phase),
      focusAreas: this.getFocusAreasByPhase(phase),
      maxQuesitos: 5,
      language: 'pt-BR',
      tone: 'formal'
    };

    return this.generateQuesitos(request, onProgress);
  }

  /**
   * Obter normativos aplicáveis por fase
   */
  private getNormativesByPhase(phase: string): string[] {
    const mapping: { [key: string]: string[] } = {
      ADMISSIBILITY: ['IN TCU 98/2024', 'Lei 14.133/2021'],
      PRESCRIPTION: ['Resolução TCU 344/2022', 'IN TCU 98/2024'],
      BAP_ELIGIBILITY: ['Portaria 121/2025', 'Resolução TCU 344/2022'],
      FINAL_VALIDATION: ['IN TCU 98/2024', 'Portaria 121/2025', 'Resolução TCU 344/2022']
    };

    return mapping[phase] || [];
  }

  /**
   * Obter áreas de foco por fase
   */
  private getFocusAreasByPhase(phase: string): string[] {
    const mapping: { [key: string]: string[] } = {
      ADMISSIBILITY: ['Materialidade', 'Temporalidade', 'Documentação'],
      PRESCRIPTION: ['Cálculo de prazos', 'Eventos interruptivos', 'Cronologia'],
      BAP_ELIGIBILITY: ['Paralisia >= 5 anos', 'Ausência CGU', 'Sem consensual', 'Valor'],
      FINAL_VALIDATION: ['Compliance completo', 'Evidências', 'Conformidade normativa']
    };

    return mapping[phase] || [];
  }

  /**
   * Validar qualidade de um quesito
   */
  validateQuesito(quesito: Quesito): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
    score: number;
  } {
    const errors: string[] = [];
    const warnings: string[] = [];
    let score = 100;

    // Verificações obrigatórias
    if (!quesito.title || quesito.title.length < 10) {
      errors.push('Título muito curto ou ausente');
      score -= 20;
    }

    if (!quesito.description || quesito.description.length < 30) {
      errors.push('Descrição muito curta ou ausente');
      score -= 20;
    }

    if (!quesito.normativeReference) {
      warnings.push('Referência normativa não definida');
      score -= 10;
    }

    if (!quesito.expectedEvidences || quesito.expectedEvidences.length === 0) {
      warnings.push('Nenhuma evidência esperada definida');
      score -= 5;
    }

    // Verificações de qualidade
    if (quesito.description.length > 500) {
      warnings.push('Descrição pode ser resumida');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      score: Math.max(0, score)
    };
  }

  /**
   * Agrupar quesitos por tema
   */
  clusterizeQuesitos(quesitos: Quesito[]): Map<string, Quesito[]> {
    const clusters = new Map<string, Quesito[]>();

    for (const quesito of quesitos) {
      const key = quesito.type;
      if (!clusters.has(key)) {
        clusters.set(key, []);
      }
      clusters.get(key)?.push(quesito);
    }

    return clusters;
  }
}

export const geminiGenerator = new GeminiQuesitoGenerator();
