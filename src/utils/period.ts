import type { FrecuenciaPeriodo } from '../types/sesi';

export interface FrecuenciaPeriodoMeta {
  id: FrecuenciaPeriodo;
  etiqueta: string;
  descripcion: string;
  nombreBase: string;
}

export const FRECUENCIAS_PERIODO: FrecuenciaPeriodoMeta[] = [
  {
    id: 'SEMANAL',
    etiqueta: '1 semana',
    descripcion: 'Ciclo de 7 días calendario inclusive',
    nombreBase: 'Evaluación Semanal',
  },
  {
    id: 'QUINCENAL',
    etiqueta: '2 semanas',
    descripcion: 'Ciclo de 14 días calendario inclusive',
    nombreBase: 'Evaluación Quincenal',
  },
  {
    id: 'MENSUAL',
    etiqueta: '1 mes',
    descripcion: 'Un mes completo desde la fecha de inicio',
    nombreBase: 'Evaluación Mensual',
  },
  {
    id: 'TRIMESTRAL',
    etiqueta: 'Trimestral',
    descripcion: 'Tres meses completos desde la fecha de inicio',
    nombreBase: 'Evaluación Trimestral',
  },
  {
    id: 'SEMESTRAL',
    etiqueta: 'Semestral',
    descripcion: 'Seis meses completos desde la fecha de inicio',
    nombreBase: 'Evaluación Semestral',
  },
];

const FRECUENCIA_META_MAP = new Map<FrecuenciaPeriodo, FrecuenciaPeriodoMeta>(
  FRECUENCIAS_PERIODO.map((f) => [f.id, f])
);

const MESES_CORTOS = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

export function obtenerMetaFrecuencia(
  frecuencia: FrecuenciaPeriodo
): FrecuenciaPeriodoMeta {
  return (
    FRECUENCIA_META_MAP.get(frecuencia) ??
    FRECUENCIA_META_MAP.get('SEMESTRAL')!
  );
}

export function esFechaISOVálida(fechaISO: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaISO)) return false;
  const [y, m, d] = fechaISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function formatUTCDateISO(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addMonthsUTC(year: number, monthIndex: number, day: number, monthsToAdd: number): Date {
  const targetMonthTotal = monthIndex + monthsToAdd;
  const targetYear = year + Math.floor(targetMonthTotal / 12);
  const targetMonth = ((targetMonthTotal % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);
  return new Date(Date.UTC(targetYear, targetMonth, clampedDay));
}

/**
 * Calcula la fecha de fin inclusive en UTC para evitar desfases de zona horaria.
 * - SEMANAL: inicio + 6 días (7 días en total)
 * - QUINCENAL: inicio + 13 días (14 días en total)
 * - MENSUAL: inicio + 1 mes - 1 día
 * - TRIMESTRAL: inicio + 3 meses - 1 día
 * - SEMESTRAL: inicio + 6 meses - 1 día
 */
export function calcularFechaFinPeriodo(
  fechaInicioISO: string,
  frecuencia: FrecuenciaPeriodo
): string {
  if (!esFechaISOVálida(fechaInicioISO)) {
    throw new Error('La fecha de inicio del periodo no es válida (formato AAAA-MM-DD).');
  }

  const [y, m, d] = fechaInicioISO.split('-').map(Number);
  const inicio = new Date(Date.UTC(y, m - 1, d));

  switch (frecuencia) {
    case 'SEMANAL': {
      const fin = new Date(inicio);
      fin.setUTCDate(fin.getUTCDate() + 6);
      return formatUTCDateISO(fin);
    }
    case 'QUINCENAL': {
      const fin = new Date(inicio);
      fin.setUTCDate(fin.getUTCDate() + 13);
      return formatUTCDateISO(fin);
    }
    case 'MENSUAL': {
      const siguiente = addMonthsUTC(y, m - 1, d, 1);
      siguiente.setUTCDate(siguiente.getUTCDate() - 1);
      return formatUTCDateISO(siguiente);
    }
    case 'TRIMESTRAL': {
      const siguiente = addMonthsUTC(y, m - 1, d, 3);
      siguiente.setUTCDate(siguiente.getUTCDate() - 1);
      return formatUTCDateISO(siguiente);
    }
    case 'SEMESTRAL':
    default: {
      const siguiente = addMonthsUTC(y, m - 1, d, 6);
      siguiente.setUTCDate(siguiente.getUTCDate() - 1);
      return formatUTCDateISO(siguiente);
    }
  }
}

export function sugerirNombrePeriodo(
  fechaInicioISO: string,
  frecuencia: FrecuenciaPeriodo
): string {
  const meta = obtenerMetaFrecuencia(frecuencia);
  if (!esFechaISOVálida(fechaInicioISO)) {
    return meta.nombreBase;
  }
  const [y, m, d] = fechaInicioISO.split('-').map(Number);
  const mes = MESES_CORTOS[m - 1] ?? '';

  if (frecuencia === 'SEMESTRAL') {
    const sem = m <= 6 ? 'I' : 'II';
    return `${meta.nombreBase} ${y}-${sem}`;
  }
  if (frecuencia === 'TRIMESTRAL') {
    const tri = Math.floor((m - 1) / 3) + 1;
    return `${meta.nombreBase} Q${tri} ${y}`;
  }
  if (frecuencia === 'MENSUAL') {
    return `${meta.nombreBase} ${mes} ${y}`;
  }
  const dia = String(d).padStart(2, '0');
  return `${meta.nombreBase} (${dia} ${mes} ${y})`;
}
