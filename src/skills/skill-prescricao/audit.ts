// Arquivo: src/skills/skill-prescricao/audit.ts
// Lógica de auditoria completa para rastreamento de decisões

// Interface para entrada de auditoria
export interface AuditEntry {
  timestamp: Date;
  userId: string;
  action: string;
  processNumber: string;
  appliedNormative: string; // Ex: 'IN TCU 98/2024', 'Res 344/2022', 'Port 121/2025'
  evidenceLocation: string; // Ex: 'SEI:123', 'Página 45', 'Parecer Técnico'
  details: string; // Detalhes adicionais, incluindo decisão final
}

// Array para armazenar entradas de auditoria (em produção, usar banco de dados)
const auditLog: AuditEntry[] = [];

// Função para registrar evento de auditoria
export function logAuditEntry(entry: AuditEntry): void {
  auditLog.push(entry);
  console.log('Entrada de auditoria registrada:', entry);
}

// Função para criar trilha completa a partir de análise
export function generateAuditTrail(processNumber: string): AuditEntry[] {
  return auditLog.filter(entry => entry.processNumber === processNumber);
}

// Função para recuperar histórico de análises
export function getAuditHistory(userId?: string): AuditEntry[] {
  if (userId) {
    return auditLog.filter(entry => entry.userId === userId);
  }
  return auditLog;
}

// Função para filtrar por normativo aplicado
export function filterByNormative(normative: string): AuditEntry[] {
  return auditLog.filter(entry => entry.appliedNormative === normative);
}

// Função para gerar relatório de auditoria
export function generateAuditReport(processNumber: string): string {
  const trail = generateAuditTrail(processNumber);
  let report = `Relatório de Auditoria para Processo: ${processNumber}\n`;
  trail.forEach(entry => {
    report += `Timestamp: ${entry.timestamp.toISOString()}\n`;
    report += `Usuário: ${entry.userId}\n`;
    report += `Ação: ${entry.action}\n`;
    report += `Normativo Aplicado: ${entry.appliedNormative}\n`;
    report += `Localização de Evidência: ${entry.evidenceLocation}\n`;
    report += `Detalhes: ${entry.details}\n\n`;
  });
  return report;
}

// Função para exportar logs em JSON
export function exportAuditLog(): string {
  return JSON.stringify(auditLog, null, 2);
}
