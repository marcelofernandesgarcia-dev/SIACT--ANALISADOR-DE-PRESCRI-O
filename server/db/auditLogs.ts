import { getDb } from '../db';
import { auditLogs, InsertAuditLogRow } from '../../drizzle/schema';
import { eq, desc } from 'drizzle-orm';

/**
 * Persiste um evento da trilha de auditoria institucional (skill-audit).
 * Retorna silenciosamente (loga um aviso) se o banco não estiver
 * disponível, em vez de lançar -- a análise de compliance em si não
 * deve quebrar por falta de DATABASE_URL em ambiente local (ver
 * server/db.ts::getDb, mesmo comportamento degradado já usado ali).
 */
export async function createAuditLog(data: InsertAuditLogRow): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.warn('[AuditLog] Banco não disponível -- evento não persistido:', data.id);
    return;
  }
  await db.insert(auditLogs).values(data);
}

export async function getAuditTrailByProcess(processNumber: string) {
  const db = await getDb();
  if (!db) throw new Error('Database not available');
  return await db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.processNumber, processNumber))
    .orderBy(desc(auditLogs.timestamp));
}
