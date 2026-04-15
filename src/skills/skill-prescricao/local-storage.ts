// src/skills/skill-prescricao/local-storage.ts

// Interfaces para os dados armazenados
export interface Analysis {
  id: string;
  dateCreated: Date;
  // Outros campos da análise podem ser adicionados aqui
  [key: string]: any;
}

export interface AuditLog {
  logId: string;
  timestamp: Date;
  // Outros campos do log podem ser adicionados aqui
  [key: string]: any;
}

// Constantes para o IndexedDB
const DB_NAME = 'SIACT_DB';
const DB_VERSION = 1;
const STORE_ANALYSES = 'analyses';
const STORE_AUDIT_LOGS = 'auditLogs';
const INDEX_DATE_CREATED = 'dateCreated';
const INDEX_TIMESTAMP = 'timestamp';

// Função para inicializar o banco de dados IndexedDB
async function initializeLocalDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;

      // Criar store para análises
      if (!db.objectStoreNames.contains(STORE_ANALYSES)) {
        const analysesStore = db.createObjectStore(STORE_ANALYSES, { keyPath: 'id' });
        analysesStore.createIndex(INDEX_DATE_CREATED, 'dateCreated');
      }

      // Criar store para logs de auditoria
      if (!db.objectStoreNames.contains(STORE_AUDIT_LOGS)) {
        const auditLogsStore = db.createObjectStore(STORE_AUDIT_LOGS, { keyPath: 'logId' });
        auditLogsStore.createIndex(INDEX_TIMESTAMP, 'timestamp');
      }
    };

    request.onsuccess = () => {
      resolve();
    };

    request.onerror = () => {
      reject(new Error('Erro ao inicializar o banco de dados IndexedDB.'));
    };
  });
}

// Função para salvar uma análise completa no IndexedDB
async function saveAnalysisLocally(analysis: Analysis): Promise<void> {
  try {
    await initializeLocalDatabase();
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('Erro ao abrir o banco de dados.'));
    });

    const transaction = db.transaction([STORE_ANALYSES], 'readwrite');
    const store = transaction.objectStore(STORE_ANALYSES);
    await new Promise<void>((resolve, reject) => {
      const request = store.put(analysis);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(new Error('Erro ao salvar a análise.'));
    });

    db.close();
  } catch (error) {
    throw new Error(`Erro ao salvar análise localmente: ${(error as Error).message}`);
  }
}

// Função para recuperar uma análise do IndexedDB
async function getAnalysisFromLocal(id: string): Promise<Analysis | null> {
  try {
    await initializeLocalDatabase();
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('Erro ao abrir o banco de dados.'));
    });

    const transaction = db.transaction([STORE_ANALYSES], 'readonly');
    const store = transaction.objectStore(STORE_ANALYSES);
    const result = await new Promise<Analysis | null>((resolve, reject) => {
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(new Error('Erro ao recuperar a análise.'));
    });

    db.close();
    return result;
  } catch (error) {
    throw new Error(`Erro ao recuperar análise: ${(error as Error).message}`);
  }
}

// Função para listar todas as análises do IndexedDB
async function getAllAnalyses(): Promise<Analysis[]> {
  try {
    await initializeLocalDatabase();
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('Erro ao abrir o banco de dados.'));
    });

    const transaction = db.transaction([STORE_ANALYSES], 'readonly');
    const store = transaction.objectStore(STORE_ANALYSES);
    const result = await new Promise<Analysis[]>((resolve, reject) => {
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('Erro ao listar análises.'));
    });

    db.close();
    return result;
  } catch (error) {
    throw new Error(`Erro ao listar análises: ${(error as Error).message}`);
  }
}

// Função para deletar uma análise do IndexedDB
async function deleteAnalysis(id: string): Promise<void> {
  try {
    await initializeLocalDatabase();
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('Erro ao abrir o banco de dados.'));
    });

    const transaction = db.transaction([STORE_ANALYSES], 'readwrite');
    const store = transaction.objectStore(STORE_ANALYSES);
    await new Promise<void>((resolve, reject) => {
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(new Error('Erro ao deletar a análise.'));
    });

    db.close();
  } catch (error) {
    throw new Error(`Erro ao deletar análise: ${(error as Error).message}`);
  }
}

// Função para limpar análises com mais de 30 dias
async function clearOldAnalyses(): Promise<void> {
  try {
    const analyses = await getAllAnalyses();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    for (const analysis of analyses) {
      if (analysis.dateCreated < thirtyDaysAgo) {
        await deleteAnalysis(analysis.id);
      }
    }
  } catch (error) {
    throw new Error(`Erro ao limpar análises antigas: ${(error as Error).message}`);
  }
}

// Função para retornar estatísticas do banco de dados local
async function getLocalDatabaseStats(): Promise<{ quantity: number; size: number }> {
  try {
    const analyses = await getAllAnalyses();
    const quantity = analyses.length;
    // Estimativa simples de tamanho (não precisa ser precisa)
    const size = JSON.stringify(analyses).length;
    return { quantity, size };
  } catch (error) {
    throw new Error(`Erro ao obter estatísticas: ${(error as Error).message}`);
  }
}

// Exportar as funções
export {
  initializeLocalDatabase,
  saveAnalysisLocally,
  getAnalysisFromLocal,
  getAllAnalyses,
  deleteAnalysis,
  clearOldAnalyses,
  getLocalDatabaseStats,
};
