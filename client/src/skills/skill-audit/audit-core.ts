/**
 * SKILL 4: NÚCLEO DE AUDITORIA
 * Orquestração completa de auditorias
 */

import {
  AuditLog,
  AuditAction,
  AuditSeverity,
  ComplianceReport,
  ComplianceStatus,
  AuditFinding
} from './types';
import { ProcessDataExtracted } from '../skill-pdf/types';
import { executeCompleteComplianceCheck, generateComplianceSummary } from './compliance-validator';
import { trpcVanilla } from '../../lib/trpcVanilla';

/**
 * Classe principal de Auditoria
 */
export class AuditManager {
  private auditLogs: AuditLog[] = [];
  private findings: AuditFinding[] = [];
  private currentAuditorId: string = 'SYSTEM';

  constructor(auditorId: string = 'SYSTEM') {
    this.currentAuditorId = auditorId;
  }

  /**
   * FASE 1: Iniciar auditoria
   */
  async startAudit(
    processNumber: string,
    processData: ProcessDataExtracted,
    onProgress?: (msg: string) => void
  ): Promise<{ success: boolean; auditId: string }> {
    onProgress?.('🔍 Iniciando auditoria...');

    const auditId = `audit-${Date.now()}`;

    this.logAuditEvent({
      action: AuditAction.ANALYSIS_STARTED,
      details: {
        processNumber,
        dataKeys: Object.keys(processData)
      },
      severity: AuditSeverity.INFO
    }, processNumber);

    onProgress?.('✅ Auditoria iniciada');

    return { success: true, auditId };
  }

  /**
   * FASE 2: Validação de Compliance
   */
  async validateCompliance(
    processData: ProcessDataExtracted,
    processNumber: string,
    onProgress?: (msg: string) => void
  ): Promise<{
    overallStatus: ComplianceStatus;
    overallScore: number;
    findings: AuditFinding[];
  }> {
    onProgress?.('⚖️ Executando validações de compliance...');

    const result = await executeCompleteComplianceCheck(
      { ...processData, processNumber },
      this.currentAuditorId
    );

    this.findings = result.findings;

    // Registrar cada finding como log de auditoria
    for (const finding of result.findings) {
      this.logAuditEvent({
        action: AuditAction.FINDING_LOGGED,
        details: {
          findingId: finding.id,
          findingType: finding.findingType,
          description: finding.description
        },
        severity: finding.severity
      }, processNumber);
    }

    onProgress?.(`✅ ${result.findings.length} achados de auditoria identificados`);

    return {
      overallStatus: result.overallStatus,
      overallScore: result.overallScore,
      findings: result.findings
    };
  }

  /**
   * FASE 3: Gerar Relatório de Compliance
   */
  async generateComplianceReport(
    processNumber: string,
    processData: ProcessDataExtracted,
    analysisResult: any,
    auditorName: string,
    auditorRole: string,
    onProgress?: (msg: string) => void
  ): Promise<ComplianceReport> {
    onProgress?.('📋 Gerando relatório de compliance...');

    const complianceResult = await this.validateCompliance(
      processData,
      processNumber,
      onProgress
    );

    const summary = generateComplianceSummary(complianceResult.findings);

    const report: ComplianceReport = {
      id: `report-${Date.now()}`,
      processNumber,
      generatedAt: new Date().toISOString(),
      generatedBy: this.currentAuditorId,
      analysisStartDate: processData.extractionTimestamp,
      analysisEndDate: new Date().toISOString(),
      overallStatus: complianceResult.overallStatus,
      overallScore: complianceResult.overallScore,
      summary: {
        totalCheckpoints: summary.totalFindings,
        passedCheckpoints: summary.totalFindings - summary.criticalFindings - summary.highFindings,
        failedCheckpoints: summary.criticalFindings + summary.highFindings,
        findings: complianceResult.findings
      },
      detailedFindings: {
        admissibility: {
          phase: 'ADMISSIBILITY',
          status: ComplianceStatus.COMPLIANT,
          score: 100,
          checkpointsResults: [],
          applicableRules: [],
          failedRules: [],
          evidence: []
        },
        prescription: {
          phase: 'PRESCRIPTION',
          status: ComplianceStatus.COMPLIANT,
          score: 100,
          checkpointsResults: [],
          applicableRules: [],
          failedRules: [],
          evidence: []
        },
        bapEligibility: {
          phase: 'BAP_ELIGIBILITY',
          status: ComplianceStatus.COMPLIANT,
          score: 100,
          checkpointsResults: [],
          applicableRules: [],
          failedRules: [],
          evidence: []
        },
        finalValidation: {
          phase: 'FINAL_VALIDATION',
          status: complianceResult.overallStatus,
          score: complianceResult.overallScore,
          checkpointsResults: [],
          applicableRules: [],
          failedRules: [],
          evidence: []
        }
      },
      auditTrail: this.auditLogs,
      recommendations: this.generateRecommendations(complianceResult.findings),
      nextSteps: this.generateNextSteps(complianceResult.findings),
      signatureBlock: {
        auditorName,
        auditorRole,
        timestamp: new Date().toISOString(),
        digitalSignature: undefined
      }
    };

    onProgress?.('✅ Relatório de compliance gerado');

    return report;
  }

  /**
   * FASE 4: Gerar Recomendações
   */
  private generateRecommendations(findings: AuditFinding[]): string[] {
    const recommendations: string[] = [];

    for (const finding of findings) {
      if (finding.remediationPlan) {
        recommendations.push(
          `${finding.affectedPhase}: ${finding.remediationPlan.steps.join(' → ')}`
        );
      }
    }

    return recommendations.length > 0
      ? recommendations
      : ['Análise completa sem recomendações'];
  }

  /**
   * FASE 5: Próximos Passos
   */
  private generateNextSteps(findings: AuditFinding[]): string[] {
    const criticalFindings = findings.filter(f => f.severity === AuditSeverity.CRITICAL);

    if (criticalFindings.length > 0) {
      return [
        'Revisar achados críticos com o gestor',
        'Planejar reunião de remediação',
        'Estabelecer cronograma de correções',
        'Agendar acompanhamento em 30 dias'
      ];
    }

    return [
      'Documentar análise no SIACT',
      'Comunicar resultado ao interessado',
      'Arquivar processo se não houver pendências',
      'Agendar revisão periódica (6 meses)'
    ];
  }

  /**
   * Registrar evento de auditoria
   *
   * Lacuna do CLAUDE.md fechada em 10/09/2026: além do array em memória
   * (usado de imediato para montar o ComplianceReport da sessão atual),
   * cada evento é persistido no banco via audit.logEvent -- best-effort,
   * silenciosa em caso de falha (rede ou DATABASE_URL ausente em
   * ambiente local) pra não quebrar a análise de compliance em si por
   * causa da durabilidade da trilha. Ver server/routers/audit.ts e
   * drizzle/schema.ts::auditLogs.
   */
  private logAuditEvent(
    event: {
      action: AuditAction;
      details: any;
      severity: AuditSeverity;
    },
    processNumber: string
  ): void {
    const log: AuditLog = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      auditorId: this.currentAuditorId,
      action: event.action,
      processNumber,
      targetPhase: 'AUDIT',
      details: event.details,
      severity: event.severity,
      isReversible: event.action !== AuditAction.ANALYSIS_FINALIZED
    };

    this.auditLogs.push(log);

    trpcVanilla.audit.logEvent
      .mutate({
        id: log.id,
        auditorId: log.auditorId,
        action: log.action,
        processNumber: log.processNumber,
        targetPhase: log.targetPhase,
        details: log.details,
        severity: log.severity,
        isReversible: log.isReversible,
      })
      .catch((error) => {
        console.warn('[AuditManager] Falha ao persistir evento de auditoria (trilha em memória mantida):', error);
      });
  }

  /**
   * Obter trilha de auditoria
   */
  getAuditTrail(): AuditLog[] {
    return this.auditLogs;
  }

  /**
   * Obter findings
   */
  getFindings(): AuditFinding[] {
    return this.findings;
  }
}

export const auditManager = new AuditManager();
