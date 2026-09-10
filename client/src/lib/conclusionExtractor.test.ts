import { describe, it, expect } from 'vitest';
import { extractConclusions } from './conclusionExtractor';

/**
 * Reescrito na Etapa 9 da unificação: os testes originais exercitavam
 * um formato de resposta (bapData, debtValue, processPhase, events,
 * isAnalysable, humanSuggestions, prescriptionAnalysis.
 * isIntercurrentPrescribed/daysUntilMainPrescription) que pertence ao
 * schema mais rico de server/_core/siactPrompt.ts (finalResponseSchema),
 * não ao que server/routers/analysis.ts::analyze() de fato devolve hoje
 * ({ processNumber, dates, values, entities, prescriptionAnalysis:
 * {status, daysRemaining?, prescriptionDate?, reasoning}, maskedText }).
 * A reescrita de conclusionExtractor.ts na Etapa 6 corrigiu esse
 * descompasso (ver commit daquela etapa); estes testes agora cobrem o
 * comportamento real, com o formato real de entrada.
 */
describe('conclusionExtractor', () => {
  describe('extractConclusions', () => {
    it('deve extrair conclusões de uma análise válida', () => {
      const analysisResponse = {
        processNumber: '72000.123456/2023-45',
        values: [{ label: 'Valor do débito', amount: 150000, currency: 'R$' }],
        dates: [{ label: 'Data do fato', value: '2020-01-15' }],
        prescriptionAnalysis: {
          status: 'ADMISSIBLE',
          daysRemaining: 300,
          reasoning: 'Processo admissível. Prescrição em 300 dias.',
        },
      };

      const result = extractConclusions(analysisResponse);

      expect(result.parecer).toBeDefined();
      expect(result.parecer).toContain('72000.123456/2023-45');
      expect(result.parecer).toContain('R$ 150.000,00');
      expect(result.recomendacoes).toBeDefined();
      expect(Array.isArray(result.recomendacoes)).toBe(true);
      expect(result.statusBAP).toBeDefined();
      expect(result.alertasPrescrição).toBeDefined();
      expect(Array.isArray(result.alertasPrescrição)).toBe(true);
    });

    it('deve gerar alerta PRESCRITO quando prescrição é configurada (status INADMISSIBLE)', () => {
      const analysisResponse = {
        processNumber: '72000.123456/2023-45',
        values: [{ label: 'Valor do débito', amount: 150000, currency: 'R$' }],
        prescriptionAnalysis: {
          status: 'INADMISSIBLE',
          reasoning: 'Processo prescrito em 15/01/2020 (5 anos atrás).',
        },
      };

      const result = extractConclusions(analysisResponse);

      expect(result.alertasPrescrição).toContainEqual(
        expect.objectContaining({
          tipo: 'PRESCRITO',
          mensagem: expect.stringContaining('PRESCRIÇÃO CONFIGURADA'),
        })
      );
    });

    it('deve gerar alerta RISCO_IMINENTE quando prescrição está próxima (< 180 dias)', () => {
      const analysisResponse = {
        processNumber: '72000.123456/2023-45',
        values: [{ label: 'Valor do débito', amount: 150000, currency: 'R$' }],
        prescriptionAnalysis: {
          status: 'REQUIRES_REVIEW',
          daysRemaining: 100,
          reasoning: 'Alerta: prescrição em 100 dias.',
        },
      };

      const result = extractConclusions(analysisResponse);

      expect(result.alertasPrescrição).toContainEqual(
        expect.objectContaining({
          tipo: 'RISCO_IMINENTE',
          diasRestantes: 100,
        })
      );
    });

    it('deve incluir recomendação de BAP quando valor >= 120mil e prescrição confirmada', () => {
      const analysisResponse = {
        processNumber: '72000.123456/2023-45',
        values: [{ label: 'Valor do débito', amount: 150000, currency: 'R$' }],
        prescriptionAnalysis: {
          status: 'INADMISSIBLE',
          reasoning: 'Prescrito.',
        },
      };

      const result = extractConclusions(analysisResponse);

      expect(result.recomendacoes).toContainEqual(
        expect.stringContaining('Banco de Arquivamentos por Prescrição')
      );
    });

    it('deve incluir recomendação de dispensa de TCE para débito abaixo de 120mil', () => {
      const analysisResponse = {
        processNumber: '72000.123456/2023-45',
        values: [{ label: 'Valor do débito', amount: 50000, currency: 'R$' }],
        prescriptionAnalysis: {
          status: 'ADMISSIBLE',
          reasoning: 'Em análise.',
        },
      };

      const result = extractConclusions(analysisResponse);

      expect(result.recomendacoes).toContainEqual(
        expect.stringContaining('R$ 120.000,00')
      );
    });

    it('deve extrair status BAP corretamente (elegível: valor alto + prescrito)', () => {
      const analysisResponse = {
        processNumber: '72000.123456/2023-45',
        values: [{ label: 'Valor do débito', amount: 150000, currency: 'R$' }],
        prescriptionAnalysis: {
          status: 'INADMISSIBLE',
          reasoning: 'Prescrito.',
        },
      };

      const result = extractConclusions(analysisResponse);

      expect(result.statusBAP.elegivel).toBe(true);
      expect(result.statusBAP.motivo).toContain('acima do limite de materialidade');
    });

    it('deve marcar BAP como não elegível quando valor não identificado', () => {
      const analysisResponse = {
        processNumber: '72000.123456/2023-45',
        prescriptionAnalysis: { status: 'REQUIRES_REVIEW', reasoning: 'Sem dados suficientes.' },
      };

      const result = extractConclusions(analysisResponse);

      expect(result.statusBAP.elegivel).toBe(false);
    });

    it('deve incluir selo de transparência no parecer', () => {
      const analysisResponse = {
        processNumber: '72000.123456/2023-45',
        values: [{ label: 'Valor do débito', amount: 150000, currency: 'R$' }],
        prescriptionAnalysis: { status: 'REQUIRES_REVIEW', reasoning: 'Em análise.' },
      };

      const result = extractConclusions(analysisResponse);

      expect(result.versaoSIACT).toBe('v7.9.4');
      expect(result.dataAnalise).toBeDefined();
    });

    it('deve lidar com dados ausentes graciosamente', () => {
      const analysisResponse = {
        processNumber: undefined,
        values: undefined,
        dates: undefined,
        prescriptionAnalysis: undefined,
      };

      const result = extractConclusions(analysisResponse);

      expect(result.parecer).toBeDefined();
      expect(result.parecer).toContain('Não identificado');
      expect(result.recomendacoes).toBeDefined();
      expect(result.statusBAP).toBeDefined();
      expect(result.alertasPrescrição).toContainEqual(
        expect.objectContaining({ tipo: 'ATENCAO' })
      );
    });

    it('deve recomendar conferência manual quando processNumber e dates não identificados', () => {
      const analysisResponse = {
        processNumber: undefined,
        dates: [],
        values: [{ label: 'Valor do débito', amount: 50000, currency: 'R$' }],
        prescriptionAnalysis: { status: 'REQUIRES_REVIEW', reasoning: 'Em análise.' },
      };

      const result = extractConclusions(analysisResponse);

      expect(result.recomendacoes).toContainEqual(
        expect.stringContaining('conferência manual')
      );
    });

    it('deve gerar alerta REGULAR quando sem riscos identificados', () => {
      const analysisResponse = {
        processNumber: '72000.123456/2023-45',
        values: [{ label: 'Valor do débito', amount: 150000, currency: 'R$' }],
        prescriptionAnalysis: {
          status: 'ADMISSIBLE',
          daysRemaining: 1000,
          reasoning: 'Processo em tempo hábil.',
        },
      };

      const result = extractConclusions(analysisResponse);

      expect(result.alertasPrescrição).toContainEqual(
        expect.objectContaining({
          tipo: 'REGULAR',
          mensagem: expect.stringContaining('situação regular'),
        })
      );
    });

    it('deve incluir fundamentação legal no parecer', () => {
      const analysisResponse = {
        processNumber: '72000.123456/2023-45',
        values: [{ label: 'Valor do débito', amount: 150000, currency: 'R$' }],
        prescriptionAnalysis: { status: 'REQUIRES_REVIEW', reasoning: 'Em análise.' },
      };

      const result = extractConclusions(analysisResponse);

      expect(result.parecer).toContain('Lei nº 9.873/1999');
      expect(result.parecer).toContain('Resolução TCU nº 344/2022');
      expect(result.parecer).toContain('IN TCU nº 98/2024');
      expect(result.parecer).toContain('Portaria TCU nº 121/2025');
    });

    it('deve avisar que a elegibilidade BAP é uma estimativa preliminar', () => {
      const analysisResponse = {
        processNumber: '72000.123456/2023-45',
        values: [{ label: 'Valor do débito', amount: 150000, currency: 'R$' }],
        prescriptionAnalysis: { status: 'INADMISSIBLE', reasoning: 'Prescrito.' },
      };

      const result = extractConclusions(analysisResponse);

      expect(result.parecer).toContain('estimativa preliminar');
    });
  });
});
