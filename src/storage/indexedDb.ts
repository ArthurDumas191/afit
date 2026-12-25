import { persistedStateSchema } from '@/schemas/domain';
import type { PersistedState } from '@/types/domain';

const DB_NAME = 'afit_db_mvp';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const FALLBACK_KEY = 'afit_mvp_fallback_v4';
const STATE_KEY = 'state';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponível'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Erro ao abrir IndexedDB'));
  });
}

/**
 * Carrega o estado local com validação Zod segura.
 * Se houver dados antigos (v1–v3) incompatíveis, retorna null sem quebrar a tela
 * para que o app faça fallback limpo aos dados demo atualizados.
 */
export async function loadPersistedState(): Promise<PersistedState | null> {
  let raw: unknown = null;

  try {
    const db = await openDb();
    raw = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(STATE_KEY);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const ls = localStorage.getItem(FALLBACK_KEY);
      raw = ls ? JSON.parse(ls) : null;
    } catch {
      return null;
    }
  }

  if (!raw) return null;

  const parsed = persistedStateSchema.safeParse(raw);
  if (!parsed.success) {
    // Dados antigos (v1–v3) ou corrompidos: ignora com segurança
    return null;
  }
  return parsed.data;
}

export async function savePersistedState(state: PersistedState): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const req = tx.objectStore(STORE_NAME).put(state, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(state));
    } catch {
      // noop
    }
  }
}
