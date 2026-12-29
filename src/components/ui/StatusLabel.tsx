import { AlertTriangle, Check, Clock, RotateCcw } from 'lucide-react';
import type {
  EstadoEvaluacion,
  EstadoInconformidad,
  EstadoRegistro,
} from '../../types/sesi';

/**
 * Etiquetas de estado limpias sin cápsulas llamativas (zero-pill discipline).
 * Siempre acompañadas de texto explícito e ícono para accesibilidad cromática.
 */
export function StatusEvaluacion({ estado }: { estado: EstadoEvaluacion }) {
  if (estado === 'COMPLETADA') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D] whitespace-nowrap">
        <Check className="w-3.5 h-3.5 shrink-0" />
        Completada
      </span>
    );
  }
  if (estado === 'RECLAMADA') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C] whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        Reclamada
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B45309] whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      Pendiente
    </span>
  );
}

export function StatusInconformidad({ estado }: { estado: EstadoInconformidad }) {
  switch (estado) {
    case 'RESUELTA':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D] whitespace-nowrap">
          <Check className="w-3.5 h-3.5 shrink-0" />
          Resuelta
        </span>
      );
    case 'RECHAZADA':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] whitespace-nowrap">
          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
          Rechazada
        </span>
      );
    case 'EN_REVISION':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F4C5C] whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          En revisión
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B45309] whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          Pendiente
        </span>
      );
  }
}

export function StatusRegistro({ estado }: { estado: EstadoRegistro | 'ACTIVA' | 'INACTIVA' }) {
  const activo = estado === 'ACTIVO' || estado === 'ACTIVA';
  return (
    <span
      className={`text-xs font-medium whitespace-nowrap ${
        activo ? 'text-[#15803D]' : 'text-[#64748B]'
      }`}
    >
      {activo ? 'Activo' : 'Inactivo'}
    </span>
  );
}
