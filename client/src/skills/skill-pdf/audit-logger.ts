/**
 * SKILL 2: AUDIT LOGGER
 * Registro detalhado de operações PDF
 */

export interface AuditLogEntry {
  timestamp: string;
  operation: string;
  fileName: string;
  fileHash?: string;
  success: boolean;
  pageCount?: number;
  extractionMethod?: string;
  qualityScore?: string;
  details?: any;
}

const AUDIT_LOG_KEY = 'siact_pdf_audit_logs';

/**
 * Registrar evento de auditoria
 */
export async function logAuditEvent(entry: AuditLogEntry): Promise<void> {
  try {
    // Recuperar logs anteriores
    const existingLogs = await getAuditLogs();

    // Adicionar novo
    existingLogs.push(entry);

    // Manter últimos 1000 registros
    const recentLogs = existingLogs.slice(-1000);

    // Salvar em localStorage
    localStorage.setItem(AUDIT_LOG_KEY, JSON.stringify(recentLogs));

    console.log(`✅ Auditoria registrada: ${entry.operation}`);
  } catch (error) {
    console.error('❌ Erro ao registrar auditoria:', error);
  }
}

/**
 * Recuperar logs de auditoria
 */
export async function getAuditLogs(): Promise<AuditLogEntry[]> {
  try {
    const logs = localStorage.getItem(AUDIT_LOG_KEY);
    return logs ? JSON.parse(logs) : [];
  } catch (error) {
    console.error('❌ Erro ao recuperar logs:', error);
    return [];
  }
}

/**
 * Filtrar logs por período
 */
export async function filterAuditLogsByDate(
  startDate: Date,
  endDate: Date
): Promise<AuditLogEntry[]> {
  const logs = await getAuditLogs();

  return logs.filter(log => {
    const logDate = new Date(log.timestamp);
    return logDate >= startDate && logDate <= endDate;
  });
}

/**
 * Filtrar logs por operação
 */
export async function filterAuditLogsByOperation(
  operation: string
): Promise<AuditLogEntry[]> {
  const logs = await getAuditLogs();
  return logs.filter(log => log.operation === operation);
}

/**
 * Gerar relatório de auditoria
 */
export async function generateAuditReport(): Promise<{
  totalOperations: number;
  successRate: number;
  failedOperations: AuditLogEntry[];
  summary: { [key: string]: number };
}> {
  const logs = await getAuditLogs();

  const successCount = logs.filter(log => log.success).length;
  const failedOperations = logs.filter(log => !log.success);

  const summary: { [key: string]: number } = {};
  logs.forEach(log => {
    summary[log.operation] = (summary[log.operation] || 0) + 1;
  });

  return {
    totalOperations: logs.length,
    successRate: logs.length > 0 ? (successCount / logs.length) * 100 : 0,
    failedOperations,
    summary
  };
}

/**
 * Limpar logs antigos (>30 dias)
 */
export async function cleanupOldAuditLogs(): Promise<number> {
  const logs = await getAuditLogs();
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const recentLogs = logs.filter(
    log => new Date(log.timestamp) > thirtyDaysAgo
  );

  const deletedCount = logs.length - recentLogs.length;

  localStorage.setItem(AUDIT_LOG_KEY, JSON.stringify(recentLogs));

  console.log(`🧹 ${deletedCount} logs antigos removidos`);
  return deletedCount;
}

/**
 * Exportar logs como JSON
 */
export async function exportAuditLogsAsJSON(): Promise<Blob> {
  const logs = await getAuditLogs();
  const json = JSON.stringify(logs, null, 2);
  return new Blob([json], { type: 'application/json' });
}

/**
 * Exportar logs como CSV
 */
export async function exportAuditLogsAsCSV(): Promise<Blob> {
  const logs = await getAuditLogs();

  const headers = ['Timestamp', 'Operation', 'FileName', 'Success', 'PageCount', 'Method', 'Quality'];
  const rows = logs.map(log => [
    log.timestamp,
    log.operation,
    log.fileName,
    log.success ? 'Sim' : 'Não',
    log.pageCount || '-',
    log.extractionMethod || '-',
    log.qualityScore || '-'
  ]);

  let csv = headers.join(',') + '\n';
  rows.forEach(row => {
    csv += row.map(cell => `"${cell}"`).join(',') + '\n';
  });

  return new Blob([csv], { type: 'text/csv' });
}
