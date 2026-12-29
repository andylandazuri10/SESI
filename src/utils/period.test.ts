import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calcularFechaFinPeriodo,
  esFechaISOVálida,
  sugerirNombrePeriodo,
} from './period';

test('calcularFechaFinPeriodo calcula fechas inclusivas para las 5 frecuencias', () => {
  assert.equal(calcularFechaFinPeriodo('2025-05-01', 'SEMANAL'), '2025-05-07');
  assert.equal(calcularFechaFinPeriodo('2025-05-01', 'QUINCENAL'), '2025-05-14');
  assert.equal(calcularFechaFinPeriodo('2025-05-01', 'MENSUAL'), '2025-05-31');
  assert.equal(calcularFechaFinPeriodo('2025-01-01', 'TRIMESTRAL'), '2025-03-31');
  assert.equal(calcularFechaFinPeriodo('2025-01-01', 'SEMESTRAL'), '2025-06-30');
});

test('calcularFechaFinPeriodo maneja fin de mes y años bisiestos sin desfase', () => {
  assert.equal(calcularFechaFinPeriodo('2024-02-01', 'MENSUAL'), '2024-02-29');
  assert.equal(calcularFechaFinPeriodo('2025-02-01', 'MENSUAL'), '2025-02-28');
  assert.equal(calcularFechaFinPeriodo('2025-01-31', 'MENSUAL'), '2025-02-27');
  assert.equal(calcularFechaFinPeriodo('2025-12-28', 'SEMANAL'), '2026-01-03');
});

test('esFechaISOVálida rechaza fechas imposibles y sugerirNombrePeriodo formatea etiquetas', () => {
  assert.equal(esFechaISOVálida('2025-02-29'), false);
  assert.equal(esFechaISOVálida('2024-02-29'), true);
  assert.throws(() => calcularFechaFinPeriodo('2025-13-01', 'MENSUAL'));

  assert.equal(
    sugerirNombrePeriodo('2025-05-01', 'SEMANAL'),
    'Evaluación Semanal (01 May 2025)'
  );
  assert.equal(
    sugerirNombrePeriodo('2025-04-01', 'TRIMESTRAL'),
    'Evaluación Trimestral Q2 2025'
  );
  assert.equal(
    sugerirNombrePeriodo('2025-07-01', 'SEMESTRAL'),
    'Evaluación Semestral 2025-II'
  );
});
