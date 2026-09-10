/**
 * SKILL 4: BASE DE NORMATIVOS
 * Definição de todos os normativos aplicáveis ao SIACT
 * Fonte: TCU, CGU, Portarias Federais
 */

import { Normative, ComplianceRule, AuditCheckpoint, NormativeType, AuditSeverity } from './types';

/**
 * IN TCU 98/2024 - Instrução Normativa sobre Análise de Contas
 */
export const IN_TCU_98_2024: Normative = {
  id: 'in-tcu-98-2024',
  type: NormativeType.IN_TCU,
  reference: 'IN TCU 98/2024',
  title: 'Instrução Normativa sobre Materializade e Análise de Contas Públicas',
  description: 'Define critérios de materialidade, prazos prescreventes e procedimentos de análise de contas públicas.',
  effectiveDate: '2024-01-01',
  applicableTo: ['CONTAS_PUBLICAS', 'TRANSFERENCIAS', 'RENDAS_PUBLICAS'],
  rules: [
    {
      id: 'in98-rule-1',
      normativeRef: 'IN TCU 98/2024 - Art. 2º',
      ruleDescription: 'Verificar se o valor do débito é superior ao limite de alçada (materialidade)',
      dataRequired: ['debtValue'],
      validationLogic: (data: any) => data.debtValue >= 120000,
      errorMessage: 'Débito inferior ao limite de materialidade (R$ 120.000,00)',
      severity: AuditSeverity.HIGH,
      remediationSteps: [
        'Verificar se houve soma de débitos correlatos',
        'Confirmar se há débitos acumulados do mesmo devedor',
        'Analisar se a causa é única ou múltipla'
      ]
    },
    {
      id: 'in98-rule-2',
      normativeRef: 'IN TCU 98/2024 - Art. 3º',
      ruleDescription: 'Validar temporalidade da transferência (máximo 10 anos)',
      dataRequired: ['transferenceDate', 'analysisDate'],
      validationLogic: (data: any) => {
        const transferred = new Date(data.transferenceDate);
        const analysis = new Date(data.analysisDate);
        const years = (analysis.getFullYear() - transferred.getFullYear());
        return years <= 10;
      },
      errorMessage: 'Transferência com mais de 10 anos - fora do escopo de análise',
      severity: AuditSeverity.CRITICAL
    },
    {
      id: 'in98-rule-3',
      normativeRef: 'IN TCU 98/2024 - Art. 4º',
      ruleDescription: 'Confirmar documentação básica (Termo de Referência, recibos, comprovantes)',
      dataRequired: ['hasTermOfReference', 'hasReceipts', 'hasProofs'],
      validationLogic: (data: any) => data.hasTermOfReference && data.hasReceipts && data.hasProofs,
      errorMessage: 'Documentação obrigatória ausente ou incompleta',
      severity: AuditSeverity.HIGH,
      remediationSteps: [
        'Solicitar Termo de Referência ao gestor',
        'Obter comprovantes de recebimento (recibos, NFs)',
        'Coletar provas de execução (fotos, relatórios, etc)'
      ]
    }
  ],
  auditCheckpoints: [
    {
      id: 'in98-checkpoint-1',
      phase: 'ADMISSIBILITY',
      checkDescription: 'Validar materialidade e temporalidade da transferência',
      requiredDocuments: ['TERMO_REFERENCIA', 'EXTRATO_BANCARIO'],
      validationRules: []
    },
    {
      id: 'in98-checkpoint-2',
      phase: 'ADMISSIBILITY',
      checkDescription: 'Confirmar documentação básica obrigatória',
      requiredDocuments: ['RECIBOS', 'COMPROVANTES_EXECUCAO'],
      validationRules: []
    }
  ]
};

/**
 * RESOLUÇÃO TCU 344/2022 - Prazos Prescreventes
 */
export const RESOLUCAO_TCU_344_2022: Normative = {
  id: 'res-tcu-344-2022',
  type: NormativeType.RESOLUCAO_TCU,
  reference: 'Resolução TCU 344/2022',
  title: 'Prazos Prescreventes para Débitos em Contas Públicas',
  description: 'Define os prazos de prescrição para débitos públicos: 5 anos (principal) e 3 anos (intercorrente).',
  effectiveDate: '2022-01-01',
  applicableTo: ['CONTAS_PUBLICAS', 'DEBITOS'],
  rules: [
    {
      id: 'res344-rule-1',
      normativeRef: 'Resolução TCU 344/2022 - Art. 1º',
      ruleDescription: 'Prescrição principal: 5 anos sem eventos interruptivos',
      dataRequired: ['dateOfFact', 'lastInterruptiveEvent'],
      validationLogic: (data: any) => {
        const fact = new Date(data.dateOfFact);
        const lastEvent = data.lastInterruptiveEvent ? new Date(data.lastInterruptiveEvent) : fact;
        const years = (lastEvent.getFullYear() - fact.getFullYear());
        return years < 5;
      },
      errorMessage: 'Débito prescrito por lapso de 5 anos sem interrupção',
      severity: AuditSeverity.CRITICAL
    },
    {
      id: 'res344-rule-2',
      normativeRef: 'Resolução TCU 344/2022 - Art. 2º',
      ruleDescription: 'Prescrição intercorrente: 3 anos entre eventos interruptivos',
      dataRequired: ['events'],
      validationLogic: (data: any) => {
        if (!data.events || data.events.length < 2) return true;
        
        for (let i = 0; i < data.events.length - 1; i++) {
          const current = new Date(data.events[i].date);
          const next = new Date(data.events[i + 1].date);
          const years = (next.getFullYear() - current.getFullYear());
          
          if (years >= 3) return false; // Prescrição detectada
        }
        return true;
      },
      errorMessage: 'Débito prescrito por hiato de 3 anos entre eventos interruptivos',
      severity: AuditSeverity.CRITICAL
    },
    {
      id: 'res344-rule-3',
      normativeRef: 'Resolução TCU 344/2022 - Art. 3º',
      ruleDescription: 'Eventos interruptivos reconhecidos: Citação, Audiência, Decisão Condenatória',
      dataRequired: ['events'],
      validationLogic: (data: any) => {
        const validEventTypes = ['CITACAO', 'AUDIENCIA', 'DECISAO_CONDENATORIA', 'INSTRUCAO_TECNICA'];
        return data.events.every((e: any) => validEventTypes.includes(e.type) || !e.isInterruptive);
      },
      errorMessage: 'Tipos de eventos interruptivos não reconhecidos pela Resolução',
      severity: AuditSeverity.HIGH,
      remediationSteps: [
        'Revisar lista de eventos',
        'Remover eventos não-interruptivos (Mero Expediente, Arquivamento)',
        'Validar datas de eventos reconhecidos'
      ]
    }
  ],
  auditCheckpoints: [
    {
      id: 'res344-checkpoint-1',
      phase: 'PRESCRIPTION',
      checkDescription: 'Calcular prescrição principal (5 anos)',
      requiredDocuments: ['LINHA_TEMPO_EVENTOS'],
      validationRules: []
    },
    {
      id: 'res344-checkpoint-2',
      phase: 'PRESCRIPTION',
      checkDescription: 'Validar prescrição intercorrente (3 anos entre eventos)',
      requiredDocuments: ['DOCUMENTO_CADA_EVENTO'],
      validationRules: []
    }
  ]
};

/**
 * PORTARIA 121/2025 - Baixo Valor de Alçada (BAP)
 */
export const PORTARIA_121_2025: Normative = {
  id: 'port-121-2025',
  type: NormativeType.PORTARIA,
  reference: 'Portaria 121/2025',
  title: 'Procedimento de Análise Simplificada - Baixo Valor de Alçada',
  description: 'Define critérios e procedimentos para análise de débitos baixo valor (até R$ 6M) mediante Termo de Ajuste',
  effectiveDate: '2025-01-01',
  applicableTo: ['CONTAS_PUBLICAS', 'DEBITOS_BAIXO_VALOR'],
  rules: [
    {
      id: 'port121-rule-1',
      normativeRef: 'Portaria 121/2025 - Art. 1º',
      ruleDescription: 'BAP elegível: débito <= R$ 6.000.000,00 E prescrição >= 5 anos',
      dataRequired: ['debtValue', 'yearsToDeadline'],
      validationLogic: (data: any) => data.debtValue <= 6000000 && data.yearsToDeadline >= 5,
      errorMessage: 'Débito não elegível para BAP (exceeds value limit or not prescribed)',
      severity: AuditSeverity.HIGH
    },
    {
      id: 'port121-rule-2',
      normativeRef: 'Portaria 121/2025 - Art. 2º',
      ruleDescription: 'Checklist BAP: Paralisia >= 5 anos, Sem CGU Cert., Sem Consenso, Débito ok',
      dataRequired: ['paralysisYears', 'hasCGUCertification', 'hasConsensualSolution', 'debtValue'],
      validationLogic: (data: any) => {
        return data.paralysisYears >= 5 &&
               !data.hasCGUCertification &&
               !data.hasConsensualSolution &&
               data.debtValue > 0;
      },
      errorMessage: 'Condições BAP não atendidas completamente',
      severity: AuditSeverity.MEDIUM,
      remediationSteps: [
        'Verificar se paralisia é >= 5 anos',
        'Confirmar ausência de certificação CGU',
        'Descartar se houver solução consensual em andamento',
        'Validar valor do débito'
      ]
    }
  ],
  auditCheckpoints: [
    {
      id: 'port121-checkpoint-1',
      phase: 'BAP_ELIGIBILITY',
      checkDescription: 'Validar elegibilidade BAP conforme critérios',
      requiredDocuments: ['CHECKLIST_BAP', 'PARECER_PRESCRICAO'],
      validationRules: []
    }
  ]
};

/**
 * Exportar todos os normativos
 */
export const ALL_NORMATIVES: Normative[] = [
  IN_TCU_98_2024,
  RESOLUCAO_TCU_344_2022,
  PORTARIA_121_2025
];

/**
 * Obter normativo por referência
 */
export function getNormativeByReference(reference: string): Normative | undefined {
  return ALL_NORMATIVES.find(n => n.reference === reference);
}

/**
 * Listar normativos aplicáveis a uma fase
 */
export function getNormativesByPhase(phase: string): Normative[] {
  return ALL_NORMATIVES.filter(n =>
    n.auditCheckpoints.some(cp => cp.phase === phase)
  );
}

/**
 * Listar todas as regras de compliance
 */
export function getAllComplianceRules(): ComplianceRule[] {
  return ALL_NORMATIVES.flatMap(n => n.rules);
}
