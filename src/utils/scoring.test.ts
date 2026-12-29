import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calcularNotaHibrida,
  calcularPromedioPonderado,
  consolidarResultadosFuncionario,
  normalizarValorACriterio10,
  obtenerNivelDesempeno,
} from './scoring';
import type { Criterio, Evaluacion } from '../types/sesi';

test('normalizarValorACriterio10 normaliza correctamente según fórmula', () => {
  assert.equal(
    normalizarValorACriterio10(85, 'CUANTITATIVO', 100, 'META_PROPORCIONAL'),
    8.5
  );
  assert.equal(
    normalizarValorACriterio10(120, 'CUANTITATIVO', 100, 'META_PROPORCIONAL'),
    10
  );
  assert.equal(
    normalizarValorACriterio10(45, 'CUANTITATIVO', 50, 'META_PROPORCIONAL'),
    9
  );
  assert.equal(
    normalizarValorACriterio10(76, 'CUANTITATIVO', 100, 'PORCENTAJE_DIV_10'),
    7.6
  );
  assert.equal(
    normalizarValorACriterio10(8.4, 'CUANTITATIVO', 10, 'ESCALA_DIRECTA_10'),
    8.4
  );
  assert.equal(
    normalizarValorACriterio10(12, 'CUALITATIVO', 10, 'META_PROPORCIONAL'),
    10
  );
  assert.equal(
    normalizarValorACriterio10(0, 'CUALITATIVO', 10, 'META_PROPORCIONAL'),
    1
  );
});

test('calcularPromedioPonderado y nota híbrida 60/40', () => {
  const quant = calcularPromedioPonderado([
    { valor: 9, peso: 60 },
    { valor: 7, peso: 40 },
  ]);
  assert.equal(quant, 8.2);

  const qual = calcularPromedioPonderado([
    { valor: 8, peso: 50 },
    { valor: 10, peso: 50 },
  ]);
  assert.equal(qual, 9);

  // 8.2 * 0.6 + 9 * 0.4 = 4.92 + 3.6 = 8.52
  assert.equal(calcularNotaHibrida(quant, qual, 60, 40), 8.52);
  // Si solo existe un componente, se mantiene sin distorsión
  assert.equal(calcularNotaHibrida(8.2, null, 60, 40), 8.2);
  assert.equal(calcularNotaHibrida(null, 9, 60, 40), 9);
  assert.equal(calcularNotaHibrida(null, null, 60, 40), null);
});

test('consolidarResultadosFuncionario agrega evaluaciones de múltiples supervisores', () => {
  const criterios: Criterio[] = [
    {
      id: 'q1',
      empresaId: 'e1',
      nombre: 'Metas',
      descripcion: '',
      tipo: 'CUANTITATIVO',
      peso: 100,
      origen: 'MANUAL',
      unidad: '%',
      metaReferencia: 100,
      formulaDescripcion: '',
      estado: 'ACTIVO',
    },
    {
      id: 'c1',
      empresaId: 'e1',
      nombre: 'Trabajo en equipo',
      descripcion: '',
      tipo: 'CUALITATIVO',
      peso: 100,
      origen: 'MANUAL',
      unidad: 'pts',
      metaReferencia: 10,
      formulaDescripcion: '',
      estado: 'ACTIVO',
    },
  ];

  const evaluaciones: Evaluacion[] = [
    {
      id: 'ev1',
      empresaId: 'e1',
      periodoId: 'p1',
      funcionarioId: 'f1',
      supervisorId: 's1',
      estado: 'COMPLETADA',
      fechaCreacion: '2025-05-01',
      fechaEvaluacion: '2025-05-01',
      detalles: [
        {
          criterioId: 'q1',
          valorRaw: 80,
          valorNormalizado10: 8,
          pesoAplicado: 100,
          observacion: 'Bien',
          origenDato: 'MANUAL',
        },
      ],
      notaCuantitativa: 8,
      notaCualitativa: null,
      notaConsolidada: 8,
      comentarioGeneral: '',
    },
    {
      id: 'ev2',
      empresaId: 'e1',
      periodoId: 'p1',
      funcionarioId: 'f1',
      supervisorId: 's2',
      estado: 'COMPLETADA',
      fechaCreacion: '2025-05-02',
      fechaEvaluacion: '2025-05-02',
      detalles: [
        {
          criterioId: 'c1',
          valorRaw: 10,
          valorNormalizado10: 10,
          pesoAplicado: 100,
          observacion: 'Excelente',
          origenDato: 'MANUAL',
        },
      ],
      notaCuantitativa: null,
      notaCualitativa: 10,
      notaConsolidada: 10,
      comentarioGeneral: '',
    },
  ];

  const res = consolidarResultadosFuncionario({
    funcionarioId: 'f1',
    periodoId: 'p1',
    evaluaciones,
    criterios,
    empresa: { pesoCuantitativo: 60, pesoCualitativo: 40 },
    criteriosAsignadosTotal: 2,
  });

  // 8 * 0.6 + 10 * 0.4 = 8.8
  assert.equal(res.notaCuantitativa, 8);
  assert.equal(res.notaCualitativa, 10);
  assert.equal(res.notaFinal, 8.8);
  assert.equal(res.porcentajeFinal, 88);
  assert.equal(res.criteriosEvaluados, 2);
  assert.equal(res.nivelDesempeno, 'Satisfactorio');
  assert.equal(obtenerNivelDesempeno(9.2), 'Sobresaliente');
  assert.equal(obtenerNivelDesempeno(5.5), 'Requiere mejora');
});
