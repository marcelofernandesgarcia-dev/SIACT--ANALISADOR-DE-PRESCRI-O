/**
 * SKILL 2: CACHE LOCAL COM INDEXEDDB
 * Armazenamento offline-first
 * Sem dependências de servidor
 */

import { PDFProcessingResult, PDFCacheEntry } from './types';

const DB_NAME = 'SIACT_PDF_CACHE';
const STORE_NAME = 'pdf_results';
const DB_VERSION = 1;
const CACHE_EXPIRY_DAYS = 30;

/**
 * Inicializar IndexedDB
 */
async function initDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'fileHash' });
        store.createIndex('cachedAt', 'cachedAt', { unique: false });
        store.createIndex('expiresAt', 'expiresAt', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Salvar resultado em cache
 */
export async function cachePDFResult(
  fileHash: string,
  result: PDFProcessingResult
): Promise<void> {
  try {
    const db = await initDB();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + CACHE_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

    const entry: PDFCacheEntry = {
      id: `${fileHash}-${Date.now()}`,
      fileHash,
      fileName: result.auditLog.details.fileName || 'unknown',
      cachedAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
      processingResult: result,
      indexedDbKey: fileHash
    };

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.put(entry);

      request.onsuccess = () => {
        console.log(`✅ PDF em cache: ${fileHash}`);
        resolve();
      };

      request.onerror = () => reject(request.error);
    });
  } catch (error) {
    console.error('❌ Erro ao cachear PDF:', error);
    throw error;
  }
}

/**
 * Recuperar resultado do cache
 */
export async function getCachedPDFResult(
  fileHash: string
): Promise<PDFProcessingResult | null> {
  try {
    const db = await initDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(fileHash);

      request.onsuccess = () => {
        const result = request.result;

        if (!result) {
          resolve(null);
          return;
        }

        // Verificar expiração
        const expiryDate = new Date(result.expiresAt);
        if (new Date() > expiryDate) {
          console.log(`⏰ Cache expirado para: ${fileHash}`);
          deleteCachedPDFResult(fileHash); // Remover assincronamente
          resolve(null);
          return;
        }

        console.log(`✅ Cache HIT para: ${fileHash}`);
        resolve(result.processingResult);
      };

      request.onerror = () => reject(request.error);
    });
  } catch (error) {
    console.error('❌ Erro ao recuperar do cache:', error);
    return null;
  }
}

/**
 * Deletar resultado do cache
 */
export async function deleteCachedPDFResult(fileHash: string): Promise<void> {
  try {
    const db = await initDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.delete(fileHash);

      request.onsuccess = () => {
        console.log(`🗑️ Cache deletado: ${fileHash}`);
        resolve();
      };

      request.onerror = () => reject(request.error);
    });
  } catch (error) {
    console.error('❌ Erro ao deletar cache:', error);
    throw error;
  }
}

/**
 * Listar todos os PDFs em cache
 */
export async function listCachedPDFs(): Promise<PDFCacheEntry[]> {
  try {
    const db = await initDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
        const entries = request.result as PDFCacheEntry[];
        const now = new Date();

        // Filtrar expirados
        const active = entries.filter(e => new Date(e.expiresAt) > now);

        console.log(`📊 ${active.length} PDFs em cache (${entries.length - active.length} expirados)`);
        resolve(active);
      };

      request.onerror = () => reject(request.error);
    });
  } catch (error) {
    console.error('❌ Erro ao listar cache:', error);
    return [];
  }
}

/**
 * Limpar todo o cache (dados expirados)
 */
export async function clearExpiredCache(): Promise<number> {
  try {
    const db = await initDB();
    const entries = await listCachedPDFs();
    const now = new Date();
    let deleted = 0;

    for (const entry of entries) {
      if (new Date(entry.expiresAt) <= now) {
        await deleteCachedPDFResult(entry.fileHash);
        deleted++;
      }
    }

    console.log(`🧹 Limpeza: ${deleted} entradas expiradas removidas`);
    return deleted;
  } catch (error) {
    console.error('❌ Erro ao limpar cache:', error);
    return 0;
  }
}

/**
 * Obter estatísticas do cache
 */
export async function getCacheStatistics(): Promise<{
  totalEntries: number;
  activeEntries: number;
  expiredEntries: number;
  totalSizeKB: number;
}> {
  try {
    const db = await initDB();
    const entries = await listCachedPDFs();
    const now = new Date();

    const activeEntries = entries.filter(e => new Date(e.expiresAt) > now).length;
    const expiredEntries = entries.length - activeEntries;

    // Estimativa de tamanho (JSON.stringify)
    let totalSizeKB = 0;
    entries.forEach(entry => {
      totalSizeKB += JSON.stringify(entry).length / 1024;
    });

    return {
      totalEntries: entries.length,
      activeEntries,
      expiredEntries,
      totalSizeKB: Math.round(totalSizeKB)
    };
  } catch (error) {
    console.error('❌ Erro ao obter estatísticas:', error);
    return { totalEntries: 0, activeEntries: 0, expiredEntries: 0, totalSizeKB: 0 };
  }
}
