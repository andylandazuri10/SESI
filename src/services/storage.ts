import { crearSeedInicial } from '../data/seed';
import type { SesiDatabase } from '../types/sesi';

const STORAGE_KEY = 'sesi_mvp_db_v1';
const SESSION_KEY = 'sesi_mvp_session_v1';

export interface StoredSession {
  usuarioId: string;
  empresaId: string;
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Adaptador de persistencia desacoplado.
 * Para migrar a una API REST / base de datos real, basta con sustituir
 * estas funciones por llamadas asíncronas a los endpoints del backend.
 */
export function cargarDatabase(): SesiDatabase {
  const storage = getSafeStorage();
  if (!storage) return crearSeedInicial();

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = crearSeedInicial();
      storage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as SesiDatabase;
    if (
      !parsed ||
      !Array.isArray(parsed.empresas) ||
      !Array.isArray(parsed.usuarios) ||
      !Array.isArray(parsed.criterios) ||
      !Array.isArray(parsed.evaluaciones)
    ) {
      const seed = crearSeedInicial();
      storage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    if (Array.isArray(parsed.periodos)) {
      parsed.periodos = parsed.periodos.map((p) => ({
        ...p,
        frecuencia: p.frecuencia ?? 'SEMESTRAL',
      }));
    }
    return parsed;
  } catch {
    const seed = crearSeedInicial();
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(seed));
    } catch {
      // Silencio si cuota excedida
    }
    return seed;
  }
}

export function guardarDatabase(db: SesiDatabase): void {
  const storage = getSafeStorage();
  if (!storage) return;
  storage.setItem(STORAGE_KEY, JSON.stringify(db));
}

export function restaurarDatabaseInicial(): SesiDatabase {
  const seed = crearSeedInicial();
  guardarDatabase(seed);
  return seed;
}

export function cargarSesion(): StoredSession | null {
  const storage = getSafeStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed?.usuarioId || !parsed?.empresaId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function guardarSesion(session: StoredSession | null): void {
  const storage = getSafeStorage();
  if (!storage) return;
  if (!session) {
    storage.removeItem(SESSION_KEY);
    return;
  }
  storage.setItem(SESSION_KEY, JSON.stringify(session));
}
