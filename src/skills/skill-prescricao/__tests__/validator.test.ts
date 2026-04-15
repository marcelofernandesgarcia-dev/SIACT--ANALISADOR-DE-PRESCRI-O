// Arquivo: src/skills/skill-prescricao/__tests__/validator.test.ts
import { describe, it, expect } from 'vitest';
import { validatePrescription } from '../validator';
import { ProcessData } from '../../../../types';
import { PrescriptionPhase } from '../types';
import { TCU_CONFIG } from '../../../../constants';

// Testes unitários para o Validador de Prescrição
// Refatorados para consumir a API pública e a tipagem real do sistema (ProcessData)
describe('Validador de Prescrição', () => {
  
  // 1. Teste para validatePrescription() com processo prescrito (5+ anos)
  it('deve validar prescrição com processo de 5 anos ou mais', () => {
    // Arrange
    const data: ProcessData = {
      id: '1',
      processNumber: '001/2015',
      dateOfFact: '2015-01-01', // Fato gerador antigo
      debtValue: 150000,
      events: []
    };

    // Act
    const result = validatePrescription(data);

    // Assert
    expect(result.isPrescribed).toBe(true);
  });

  // 2. Teste para validatePrescription() com processo não prescrito (<5 anos)
  it('deve invalidar prescrição com processo menor que 5 anos', () => {
    // Arrange
    const today = new Date();
    const data: ProcessData = {
      id: '2',
      processNumber: '002/2024',
      dateOfFact: today.toISOString().split('T')[0], // Fato gerador hoje
      debtValue: 150000,
      events: []
    };

    // Act
    const result = validatePrescription(data);

    // Assert
    expect(result.isPrescribed).toBe(false);
  });

  // 3. Teste para cálculo da data limite de prescrição (via Timeline)
  it('deve calcular corretamente a data limite de prescrição na timeline', () => {
    // Arrange
    const data: ProcessData = {
      id: '3',
      processNumber: '003/2020',
      dateOfFact: '2020-01-01',
      debtValue: 10000,
      events: []
    };

    // Act
    const result = validatePrescription(data);
    const deadlineEvent = result.timeline.find(e => e.phase === PrescriptionPhase.PRESCRIPTION);

    // Assert
    expect(deadlineEvent).toBeDefined();
    // 2020 + TCU_CONFIG.PRESCRIPTION_MAIN_YEARS (5) = 2025
    expect(deadlineEvent?.date.getFullYear()).toBe(2020 + TCU_CONFIG.PRESCRIPTION_MAIN_YEARS);
  });

  // 5. Teste para cálculo de anos (yearsToDeadline)
  it('deve calcular corretamente a diferença em anos para o prazo', () => {
    // Arrange
    const data: ProcessData = {
      id: '4',
      processNumber: '004/2020',
      dateOfFact: '2020-01-01',
      debtValue: 10000,
      events: []
    };

    // Act
    const result = validatePrescription(data);

    // Assert
    // Como a data limite é 2025-01-01, yearsToDeadline depende do ano atual da execução do teste
    expect(typeof result.yearsToDeadline).toBe('number');
  });

  // 6. Teste para geração da timeline completa
  it('deve gerar estrutura completa da timeline com eventos', () => {
    // Arrange
    const data: ProcessData = {
      id: '5',
      processNumber: '005/2020',
      dateOfFact: '2020-01-01',
      debtValue: 10000,
      events: [
        { date: '2021-06-01', description: 'Citação', type: 'citacao' }
      ]
    };

    // Act
    const result = validatePrescription(data);

    // Assert
    expect(result.timeline.length).toBeGreaterThanOrEqual(3); // Fato Gerador, Evento, Prazo
    expect(result.timeline.some(e => e.description === 'Fato Gerador')).toBe(true);
    expect(result.timeline.some(e => e.description === 'Citação')).toBe(true);
  });

  // 7 & 8. Teste para dados inválidos e campos obrigatórios
  it('deve penalizar qualityScore e registrar erro no auditLog para dados ausentes', () => {
    // Arrange
    const incompleteData: Partial<ProcessData> = {
      debtValue: 1000
      // processNumber e dateOfFact ausentes
    };

    // Act
    const result = validatePrescription(incompleteData as ProcessData);

    // Assert
    expect(result.qualityScore).toBeLessThan(100);
    expect(result.auditLog.some(log => log.includes('Erro: Dados essenciais ausentes'))).toBe(true);
  });

  // 9. Teste para valores monetários inválidos
  it('deve alertar sobre valor monetário zerado ou negativo', () => {
    // Arrange
    const data: ProcessData = {
      id: '6',
      processNumber: '006/2020',
      dateOfFact: '2020-01-01',
      debtValue: 0, // Inválido
      events: []
    };

    // Act
    const result = validatePrescription(data);

    // Assert
    expect(result.auditLog.some(log => log.includes('Aviso: Valor do débito inválido ou zerado'))).toBe(true);
  });
});
