import type {
  Criterio,
  DetalleEvaluacion,
  Empresa,
  Evaluacion,
  FormulaNormalizacion,
  ResultadoConsolidadoFuncionario,
  TipoCriterio,
} from '../types/sesi';

export const FORMULA_LABELS: Record<
  FormulaNormalizacion,
  { titulo: string; expresion: string; descripcion: string }
> = {
  META_PROPORCIONAL: {
    titulo: 'Proporcional a la meta de referencia',
    expresion: 'min(10, max(0, (valor / meta) × 10))',
    descripcion:
      'Divide el indicador obtenido entre la meta configurada para cada criterio y lo proyecta a escala 0–10. Supuesto base cuando no existe fórmula externa en el SOW.',
  },
  PORCENTAJE_DIV_10: {
    titulo: 'Porcentaje directo sobre 100',
    expresion: 'min(10, max(0, valor / 10))',
    descripcion:
      'Asume que el indicador cuantitativo viene expresado en porcentaje (0–100) y lo convierte dividiendo entre 10.',
  },
  ESCALA_DIRECTA_10: {
    titulo: 'Escala directa 0 a 10',
    expresion: 'min(10, max(0, valor))',
    descripcion:
      'Utiliza el valor numérico ingresado directamente en una escala acotada de 0 a 10 puntos.',
  },
};

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function normalizarValorACriterio10(
  valorRaw: number,
  tipo: TipoCriterio,
  metaReferencia: number,
  formula: FormulaNormalizacion
): number {
  if (!Number.isFinite(valorRaw)) return 0;

  if (tipo === 'CUALITATIVO') {
    return round2(clamp(valorRaw, 1, 10));
  }

  switch (formula) {
    case 'PORCENTAJE_DIV_10':
      return round2(clamp(valorRaw / 10, 0, 10));
    case 'ESCALA_DIRECTA_10':
      return round2(clamp(valorRaw, 0, 10));
    case 'META_PROPORCIONAL':
    default: {
      if (!Number.isFinite(metaReferencia) || metaReferencia <= 0) {
        return round2(clamp(valorRaw, 0, 10));
      }
      return round2(clamp((valorRaw / metaReferencia) * 10, 0, 10));
    }
  }
}

export function calcularPromedioPonderado(
  items: Array<{ valor: number; peso: number }>
): number | null {
  if (items.length === 0) return null;
  const sumaPesos = items.reduce((acc, item) => acc + Math.max(0, item.peso), 0);
  if (sumaPesos <= 0) {
    const simple =
      items.reduce((acc, item) => acc + item.valor, 0) / items.length;
    return round2(simple);
  }
  const ponderada =
    items.reduce((acc, item) => acc + item.valor * Math.max(0, item.peso), 0) /
    sumaPesos;
  return round2(ponderada);
}

export function calcularNotaHibrida(
  notaCuantitativa: number | null,
  notaCualitativa: number | null,
  pesoCuantitativo: number,
  pesoCualitativo: number
): number | null {
  if (notaCuantitativa !== null && notaCualitativa !== null) {
    const totalPeso = pesoCuantitativo + pesoCualitativo;
    if (totalPeso <= 0) return round2((notaCuantitativa + notaCualitativa) / 2);
    return round2(
      (notaCuantitativa * pesoCuantitativo + notaCualitativa * pesoCualitativo) /
        totalPeso
    );
  }
  if (notaCuantitativa !== null) return round2(notaCuantitativa);
  if (notaCualitativa !== null) return round2(notaCualitativa);
  return null;
}

export function obtenerNivelDesempeno(nota: number | null): string {
  if (nota === null) return 'Sin evaluar';
  if (nota >= 9) return 'Sobresaliente';
  if (nota >= 7.5) return 'Satisfactorio';
  if (nota >= 6) return 'En desarrollo';
  return 'Requiere mejora';
}

export function calcularResultadosEvaluacion(
  detalles: DetalleEvaluacion[],
  criteriosEmpresa: Criterio[],
  empresa: Pick<Empresa, 'pesoCuantitativo' | 'pesoCualitativo'>
): {
  notaCuantitativa: number | null;
  notaCualitativa: number | null;
  notaConsolidada: number | null;
} {
  const criterioMap = new Map(criteriosEmpresa.map((c) => [c.id, c]));

  const quantItems: Array<{ valor: number; peso: number }> = [];
  const qualItems: Array<{ valor: number; peso: number }> = [];

  for (const det of detalles) {
    const criterio = criterioMap.get(det.criterioId);
    if (!criterio) continue;
    const entry = {
      valor: det.valorNormalizado10,
      peso: det.pesoAplicado > 0 ? det.pesoAplicado : criterio.peso,
    };
    if (criterio.tipo === 'CUANTITATIVO') {
      quantItems.push(entry);
    } else {
      qualItems.push(entry);
    }
  }

  const notaCuantitativa = calcularPromedioPonderado(quantItems);
  const notaCualitativa = calcularPromedioPonderado(qualItems);
  const notaConsolidada = calcularNotaHibrida(
    notaCuantitativa,
    notaCualitativa,
    empresa.pesoCuantitativo,
    empresa.pesoCualitativo
  );

  return { notaCuantitativa, notaCualitativa, notaConsolidada };
}

export function consolidarResultadosFuncionario(params: {
  funcionarioId: string;
  periodoId: string;
  evaluaciones: Evaluacion[];
  criterios: Criterio[];
  empresa: Pick<Empresa, 'pesoCuantitativo' | 'pesoCualitativo'>;
  criteriosAsignadosTotal: number;
}): ResultadoConsolidadoFuncionario {
  const {
    funcionarioId,
    periodoId,
    evaluaciones,
    criterios,
    empresa,
    criteriosAsignadosTotal,
  } = params;

  const delPeriodo = evaluaciones.filter(
    (ev) => ev.funcionarioId === funcionarioId && ev.periodoId === periodoId
  );

  const criterioMap = new Map(criterios.map((c) => [c.id, c]));

  const evaluacionesActivas = delPeriodo.filter(
    (ev) => ev.estado === 'COMPLETADA' || ev.estado === 'RECLAMADA'
  );

  const detallesPorCriterio: ResultadoConsolidadoFuncionario['detallesPorCriterio'] =
    [];

  // Agrupamos por criterio para promediar si dos supervisores evaluaran el mismo criterio
  const valoresPorCriterio = new Map<
    string,
    { tipo: TipoCriterio; peso: number; notas: number[] }
  >();

  for (const ev of evaluacionesActivas) {
    for (const det of ev.detalles) {
      const crit = criterioMap.get(det.criterioId);
      if (!crit) continue;
      detallesPorCriterio.push({
        criterioId: crit.id,
        criterioNombre: crit.nombre,
        tipo: crit.tipo,
        peso: det.pesoAplicado > 0 ? det.pesoAplicado : crit.peso,
        valorRaw: det.valorRaw,
        unidad: crit.unidad,
        valorNormalizado10: det.valorNormalizado10,
        observacion: det.observacion,
        supervisorId: ev.supervisorId,
        evaluacionId: ev.id,
        origenDato: det.origenDato,
        fechaEvaluacion: ev.fechaEvaluacion,
      });

      const current = valoresPorCriterio.get(crit.id);
      if (current) {
        current.notas.push(det.valorNormalizado10);
      } else {
        valoresPorCriterio.set(crit.id, {
          tipo: crit.tipo,
          peso: crit.peso,
          notas: [det.valorNormalizado10],
        });
      }
    }
  }

  const quantItems: Array<{ valor: number; peso: number }> = [];
  const qualItems: Array<{ valor: number; peso: number }> = [];

  for (const entry of valoresPorCriterio.values()) {
    const avg =
      entry.notas.reduce((sum, n) => sum + n, 0) / entry.notas.length;
    if (entry.tipo === 'CUANTITATIVO') {
      quantItems.push({ valor: avg, peso: entry.peso });
    } else {
      qualItems.push({ valor: avg, peso: entry.peso });
    }
  }

  const notaCuantitativa = calcularPromedioPonderado(quantItems);
  const notaCualitativa = calcularPromedioPonderado(qualItems);
  const notaFinal = calcularNotaHibrida(
    notaCuantitativa,
    notaCualitativa,
    empresa.pesoCuantitativo,
    empresa.pesoCualitativo
  );

  return {
    funcionarioId,
    periodoId,
    notaCuantitativa,
    notaCualitativa,
    notaFinal,
    porcentajeFinal: notaFinal !== null ? round2(notaFinal * 10) : null,
    criteriosEvaluados: valoresPorCriterio.size,
    criteriosAsignadosTotal,
    evaluacionesCompletadas: delPeriodo.filter((e) => e.estado === 'COMPLETADA')
      .length,
    evaluacionesPendientes: delPeriodo.filter((e) => e.estado === 'PENDIENTE')
      .length,
    evaluacionesReclamadas: delPeriodo.filter((e) => e.estado === 'RECLAMADA')
      .length,
    nivelDesempeno: obtenerNivelDesempeno(notaFinal),
    detallesPorCriterio,
  };
}

export function sumarPesosPorTipo(
  criterios: Criterio[],
  tipo: TipoCriterio
): number {
  return round2(
    criterios
      .filter((c) => c.tipo === tipo && c.estado === 'ACTIVO')
      .reduce((acc, c) => acc + c.peso, 0)
  );
}

export function formatearNota(nota: number | null, sufijo = ''): string {
  if (nota === null || !Number.isFinite(nota)) return '—';
  return `${nota.toFixed(2)}${sufijo}`;
}
