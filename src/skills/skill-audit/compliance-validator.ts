/**
 * SKILL 4: VALIDADOR DE COMPLIANCE
 * Executa validações contra normativos
 */

import {
  ComplianceStatus,
  ComplianceCheckResult,
  AuditFinding,
  AuditEvidence,
  AuditSeverity,
  ComplianceRule
} from './types';
import { getAllComplianceRules } from './normatives';

/**
 * Validar dados contra regra de compliance
 */
export async function validateAgainstRule(
  rule: ComplianceRule,
  data: any,
  evidence?: AuditEvidence[]
): Promise<{
  passed: boolean;
  finding?: AuditFinding;
  evidence: AuditEvidence[];
}> {
  try {
    // Verificar dados obrigatórios
    const missingData = rule.dataRequired.filter(
      key => !(key in data) || data[key] === undefined || data[key] === null
    );

    if (missingData.length > 0) {
      return {
        passed: false,
        finding: {
          id: `finding-${Date.now()}`,
          processNumber: data.processNumber || 'UNKNOWN',
          findingType: 'DEVIATION',
          severity: AuditSeverity.HIGH,
          description: `Dados obrigatórios faltando: ${missingData.join(', ')}`,
          affectedPhase: 'VALIDATION',
          normativeReference: rule.normativeRef,
          evidence: evidence || [],
          rootCause: `Campos não preenchidos: ${missingData.join(', ')}`,
          remediationPlan: {
            steps: [`Coletar dados faltantes: ${missingData.join(', ')}`],
            timeline: '1 semana',
            responsible: 'Gestor da Conta',
            deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
            status: 'PENDING'
          },
          timestamp: new Date().toISOString(),
          auditorId: 'SYSTEM',
          classification: 'PROCEDURAL'
        },
        evidence: evidence || []
      };
    }

    // Executar lógica de validação
    const passed = await Promise.resolve(rule.validationLogic(data));

    if (!passed) {
      return {
        passed: false,
        finding: {
          id: `finding-${Date.now()}`,
          processNumber: data.processNumber || 'UNKNOWN',
          findingType: 'DEVIATION',
          severity: rule.severity,
          description: rule.errorMessage,
          affectedPhase: 'VALIDATION',
          normativeReference: rule.normativeRef,
          evidence: evidence || [],
          rootCause: `Falha na validação: ${rule.errorMessage}`,
          remediationPlan: {
            steps: rule.remediationSteps || ['Revisar documentação', 'Corrigir inconsistências'],
            timeline: '2 semanas',
            responsible: 'Responsável pela Análise',
            deadline: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
            status: 'PENDING'
          },
          timestamp: new Date().toISOString(),
          auditorId: 'SYSTEM',
          classification: 'ADMINISTRATIVE'
        },
        evidence: evidence || []
      };
    }

    return {
      passed: true,
      evidence: evidence || []
    };
  } catch (error: any) {
    console.error(`❌ Erro ao validar regra ${rule.id}:`, error);
    return {
      passed: false,
      finding: {
        id: `finding-error-${Date.now()}`,
        processNumber: data.processNumber || 'UNKNOWN',
        findingType: 'RISK',
        severity: AuditSeverity.MEDIUM,
        description: `Erro durante validação: ${error.message}`,
        affectedPhase: 'VALIDATION',
        normativeReference: rule.normativeRef,
        evidence: evidence || [],
        rootCause: `Execução de validação falhou: ${error.message}`,
        remediationPlan: {
          steps: ['Revisar lógica de validação', 'Verificar dados de entrada'],
          timeline: '3 dias',
          responsible: 'Time de TI',
          deadline: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
          status: 'PENDING'
        },
        timestamp: new Date().toISOString(),
        auditorId: 'SYSTEM',
        classification: 'ADMINISTRATIVE'
      },
      evidence: evidence || []
    };
  }
}

/**
 * Executar todas as validações de compliance
 */
export async function executeCompleteComplianceCheck(
  data: any,
  auditorId: string = 'SYSTEM'
): Promise<{
  overallStatus: ComplianceStatus;
  overallScore: number;
  checkResults: ComplianceCheckResult[];
  findings: AuditFinding[];
}> {
  const allRules = getAllComplianceRules();
  const findings: AuditFinding[] = [];
  let passedCount = 0;
  let totalCount = 0;

  for (const rule of allRules) {
    totalCount++;
    const result = await validateAgainstRule(rule, data);

    if (!result.passed && result.finding) {
      findings.push(result.finding);
    } else {
      passedCount++;
    }
  }

  // Determinar status geral
  const score = Math.round((passedCount / totalCount) * 100);
  let overallStatus: ComplianceStatus;

  if (score === 100) {
    overallStatus = ComplianceStatus.COMPLIANT;
  } else if (score >= 80) {
    overallStatus = ComplianceStatus.PARTIAL_COMPLIANT;
  } else if (score >= 60) {
    overallStatus = ComplianceStatus.REQUIRES_REVIEW;
  } else {
    overallStatus = ComplianceStatus.NON_COMPLIANT;
  }

  return {
    overallStatus,
    overallScore: score,
    checkResults: [],
    findings
  };
}

/**
 * Gerar resumo de compliance
 */
export function generateComplianceSummary(
  findings: AuditFinding[]
): {
  totalFindings: number;
  criticalFindings: number;
  highFindings: number;
  mediumFindings: number;
  lowFindings: number;
  riskScore: number;
} {
  const critical = findings.filter(f => f.severity === AuditSeverity.CRITICAL).length;
  const high = findings.filter(f => f.severity === AuditSeverity.HIGH).length;
  const medium = findings.filter(f => f.severity === AuditSeverity.MEDIUM).length;
  const low = findings.filter(f => f.severity === AuditSeverity.LOW).length;

  // Calcular score de risco (0-100)
  const riskScore = Math.min(
    (critical * 40 + high * 25 + medium * 10 + low * 5) / findings.length || 0,
    100
  );

  return {
    totalFindings: findings.length,
    criticalFindings: critical,
    highFindings: high,
    mediumFindings: medium,
    lowFindings: low,
    riskScore: Math.round(riskScore)
  };
}
