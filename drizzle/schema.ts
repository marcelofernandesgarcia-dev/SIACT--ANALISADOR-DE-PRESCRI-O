import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, datetime, decimal, index, tinyint } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /**
   * Identificador interno do usuário. Historicamente vinha do OAuth da
   * Manus (abandonado em 12/09/2026 -- ver CLAUDE.md); pra contas
   * locais (login por e-mail/senha) é gerado via `nanoid()` no
   * registro. Continua sendo a chave usada na sessão (cookie JWT).
   */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }).unique(),
  /**
   * Hash da senha (login local, 12/09/2026) no formato `salt:hash`
   * (hex), gerado via `crypto.scryptSync` -- ver `server/db.ts`.
   * Nulo para contas que só existiam via OAuth Manus.
   */
  passwordHash: varchar("passwordHash", { length: 255 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// Analysis tables
export const analyses = mysqlTable(
  'analyses',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    userId: int('user_id').notNull(),
    processNumber: varchar('process_number', { length: 50 }),
    documentName: varchar('document_name', { length: 255 }).notNull(),
    documentSize: int('document_size'),
    ocrMethod: mysqlEnum('ocr_method', ['native', 'tesseract', 'paddle', 'unknown']).default('unknown'),
    ocrConfidence: decimal('ocr_confidence', { precision: 3, scale: 2 }),
    extractedText: text('extracted_text'),
    maskedText: text('masked_text'),
    extractedDates: text('extracted_dates'),
    extractedValues: text('extracted_values'),
    extractedEntities: text('extracted_entities'),
    prescriptionStatus: mysqlEnum('prescription_status', ['ADMISSIBLE', 'REQUIRES_REVIEW', 'INADMISSIBLE', 'UNKNOWN']).default('UNKNOWN'),
    prescriptionDate: timestamp('prescription_date'),
    daysRemaining: int('days_remaining'),
    compliant: int('compliant'),
    complianceIssues: text('compliance_issues'),
    complianceRecommendations: text('compliance_recommendations'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().onUpdateNow().notNull(),
    processingTimeMs: int('processing_time_ms'),
    status: mysqlEnum('status', ['pending', 'processing', 'completed', 'failed']).default('pending'),
    errorMessage: text('error_message'),
  },
  (table) => ({
    userIdIdx: index('user_id_idx').on(table.userId),
    processNumberIdx: index('process_number_idx').on(table.processNumber),
    prescriptionStatusIdx: index('prescription_status_idx').on(table.prescriptionStatus),
    createdAtIdx: index('created_at_idx').on(table.createdAt),
  })
);

export const prescriptionAlerts = mysqlTable(
  'prescription_alerts',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    userId: int('user_id').notNull(),
    analysisId: varchar('analysis_id', { length: 36 }).notNull(),
    processNumber: varchar('process_number', { length: 50 }).notNull(),
    prescriptionDate: timestamp('prescription_date').notNull(),
    daysRemaining: int('days_remaining').notNull(),
    alertType: mysqlEnum('alert_type', ['URGENT', 'WARNING', 'INFO']).default('INFO'),
    dismissed: tinyint('dismissed').default(0),
    dismissedAt: timestamp('dismissed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    userIdIdx: index('user_id_idx').on(table.userId),
    analysisIdIdx: index('analysis_id_idx').on(table.analysisId),
    prescriptionDateIdx: index('prescription_date_idx').on(table.prescriptionDate),
    alertTypeIdx: index('alert_type_idx').on(table.alertType),
  })
);

export const organizationStats = mysqlTable(
  'organization_stats',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    userId: int('user_id').notNull(),
    organizationName: varchar('organization_name', { length: 255 }).notNull(),
    totalAnalyses: int('total_analyses').default(0),
    totalProcesses: int('total_processes').default(0),
    totalValue: int('total_value').default(0),
    admissibleCount: int('admissible_count').default(0),
    requiresReviewCount: int('requires_review_count').default(0),
    prescribedCount: int('prescribed_count').default(0),
    lastAnalysisAt: timestamp('last_analysis_at'),
    updatedAt: timestamp('updated_at').defaultNow().onUpdateNow().notNull(),
  },
  (table) => ({
    userIdIdx: index('user_id_idx').on(table.userId),
    organizationNameIdx: index('organization_name_idx').on(table.organizationName),
  })
);

export const exportedReports = mysqlTable(
  'exported_reports',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    userId: int('user_id').notNull(),
    analysisIds: text('analysis_ids'),
    reportType: mysqlEnum('report_type', ['PDF', 'EXCEL', 'CSV']).default('PDF'),
    reportName: varchar('report_name', { length: 255 }).notNull(),
    reportUrl: text('report_url'),
    fileSize: int('file_size'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    expiresAt: timestamp('expires_at'),
  },
  (table) => ({
    userIdIdx: index('user_id_idx').on(table.userId),
    createdAtIdx: index('created_at_idx').on(table.createdAt),
  })
);

/**
 * Trilha de auditoria institucional (skill-audit).
 *
 * Lacuna do CLAUDE.md fechada em 10/09/2026 (desenho de schema --
 * aplicação via `db:push` pendente de confirmação explícita do
 * usuário, DATABASE_URL aponta pra dado real): antes disso, a classe
 * `AuditManager` (client/src/skills/skill-audit/audit-core.ts) guardava
 * `auditLogs` só num array em memória da instância -- perdido a cada
 * reload de página, sem nenhuma durabilidade institucional. Estrutura
 * de colunas espelha a interface `AuditLog` em
 * client/src/skills/skill-audit/types.ts; `details` guarda o objeto
 * original serializado em JSON (mesmo padrão de `extracted_dates` etc.
 * na tabela `analyses` acima -- texto, não coluna `json` nativa, pra
 * manter consistência com o resto do schema).
 */
export const auditLogs = mysqlTable(
  'audit_logs',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    timestamp: timestamp('timestamp').defaultNow().notNull(),
    auditorId: varchar('auditor_id', { length: 64 }).notNull(),
    action: mysqlEnum('action', [
      'ANALYSIS_STARTED',
      'PHASE_COMPLETED',
      'COMPLIANCE_CHECK',
      'EVIDENCE_COLLECTED',
      'FINDING_LOGGED',
      'DEVIATION_DETECTED',
      'CORRECTION_APPLIED',
      'ANALYSIS_FINALIZED',
    ]).notNull(),
    processNumber: varchar('process_number', { length: 50 }).notNull(),
    targetPhase: varchar('target_phase', { length: 50 }).notNull(),
    details: text('details'), // JSON.stringify({ oldValue?, newValue?, reason?, evidenceIds? })
    severity: mysqlEnum('severity', ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO']).notNull(),
    isReversible: tinyint('is_reversible').default(1).notNull(),
    reversalLogId: varchar('reversal_log_id', { length: 36 }),
  },
  (table) => ({
    processNumberIdx: index('process_number_idx').on(table.processNumber),
    timestampIdx: index('timestamp_idx').on(table.timestamp),
    auditorIdIdx: index('auditor_id_idx').on(table.auditorId),
  })
);

// Types
export type Analysis = typeof analyses.$inferSelect;
export type InsertAnalysis = typeof analyses.$inferInsert;
export type PrescriptionAlert = typeof prescriptionAlerts.$inferSelect;
export type InsertPrescriptionAlert = typeof prescriptionAlerts.$inferInsert;
export type OrganizationStat = typeof organizationStats.$inferSelect;
export type InsertOrganizationStat = typeof organizationStats.$inferInsert;
export type ExportedReport = typeof exportedReports.$inferSelect;
export type InsertExportedReport = typeof exportedReports.$inferInsert;
export type AuditLogRow = typeof auditLogs.$inferSelect;
export type InsertAuditLogRow = typeof auditLogs.$inferInsert;