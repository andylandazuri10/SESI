import assert from 'node:assert/strict';
import test from 'node:test';
import { crearSeedInicial } from '../data/seed';
import {
  PermissionError,
  ValidationError,
  actualizarPeriodoActivo,
  crearInconformidad,
  guardarAsignacion,
  obtenerDatosVisibles,
  obtenerResultadoFuncionario,
  registrarEvaluacion,
  responderInconformidad,
} from './sesiService';

test('aislamiento estricto multiempresa (empresaId)', () => {
  const db = crearSeedInicial();
  const adminAndes = {
    usuarioId: 'usr-andes-admin',
    empresaId: 'emp-andes',
    rol: 'ADMIN' as const,
  };
  const datos = obtenerDatosVisibles(db, adminAndes);
  assert.ok(datos.funcionarios.every((u) => u.empresaId === 'emp-andes'));
  assert.ok(
    !datos.usuarios.some((u) => u.id === 'usr-pac-emp1'),
    'Admin de Andes no debe ver usuarios de Pacífico'
  );

  assert.throws(
    () => obtenerResultadoFuncionario(db, adminAndes, 'usr-pac-emp1'),
    PermissionError
  );
});

test('supervisor solo ve funcionarios y criterios que tiene asignados', () => {
  const db = crearSeedInicial();
  const sup1 = {
    usuarioId: 'usr-andes-sup1',
    empresaId: 'emp-andes',
    rol: 'SUPERVISOR' as const,
  };

  const visibles = obtenerDatosVisibles(db, sup1);
  const funcIds = visibles.funcionarios.map((f) => f.id);
  assert.ok(funcIds.includes('usr-andes-emp1'));
  assert.ok(funcIds.includes('usr-andes-emp2'));
  assert.ok(!funcIds.includes('usr-andes-emp3'), 'Sofía no está asignada a Carlos');

  // Intentar evaluar a Sofía (no asignada) debe lanzar PermissionError
  assert.throws(
    () =>
      registrarEvaluacion(db, sup1, {
        funcionarioId: 'usr-andes-emp3',
        comentarioGeneral: 'Intento no autorizado',
        detalles: [{ criterioId: 'crit-andes-c1', valorRaw: 8, observacion: '' }],
      }),
    PermissionError
  );

  // Intentar evaluar a Elena en criterio NO asignado a Carlos (crit-andes-c1 lo evalúa Lucía)
  assert.throws(
    () =>
      registrarEvaluacion(db, sup1, {
        funcionarioId: 'usr-andes-emp1',
        comentarioGeneral: 'Intento sobre criterio ajeno',
        detalles: [{ criterioId: 'crit-andes-c1', valorRaw: 9, observacion: '' }],
      }),
    PermissionError
  );

  // Evaluar criterio SÍ asignado (Diego Paredes) funciona y calcula automáticamente
  const res = registrarEvaluacion(db, sup1, {
    funcionarioId: 'usr-andes-emp2',
    comentarioGeneral: 'Buen desempeño inicial.',
    detalles: [
      { criterioId: 'crit-andes-q1', valorRaw: 90, observacion: 'Buen avance' },
      { criterioId: 'crit-andes-c6', valorRaw: 8, observacion: 'Código limpio' },
    ],
  });
  assert.equal(res.evaluacion.notaCuantitativa, 9);
  assert.equal(res.evaluacion.notaCualitativa, 8);
  assert.equal(res.evaluacion.notaConsolidada, 8.6);
});

test('funcionario es solo lectura y solo puede reclamar sus propias evaluaciones', () => {
  const db = crearSeedInicial();
  const emp1 = {
    usuarioId: 'usr-andes-emp1',
    empresaId: 'emp-andes',
    rol: 'FUNCIONARIO' as const,
  };

  // No puede calificar
  assert.throws(
    () =>
      registrarEvaluacion(db, emp1, {
        funcionarioId: 'usr-andes-emp1',
        comentarioGeneral: '',
        detalles: [{ criterioId: 'crit-andes-q1', valorRaw: 100, observacion: '' }],
      }),
    PermissionError
  );

  // No puede ver resultados de otro funcionario
  assert.throws(
    () => obtenerResultadoFuncionario(db, emp1, 'usr-andes-emp3'),
    PermissionError
  );

  // No puede reclamar evaluación de otro funcionario
  assert.throws(
    () =>
      crearInconformidad(db, emp1, {
        evaluacionId: 'eval-andes-3',
        asunto: 'Reclamo ajeno',
        descripcion: 'No me corresponde',
      }),
    PermissionError
  );

  // No puede asignar criterios
  assert.throws(
    () =>
      guardarAsignacion(db, emp1, {
        supervisorId: 'usr-andes-sup1',
        funcionarioId: 'usr-andes-emp1',
        criterioIds: ['crit-andes-q1'],
        estado: 'ACTIVA',
      }),
    PermissionError
  );

  // Sí puede crear reclamo sobre su propia evaluación
  const { db: db2, inconformidad } = crearInconformidad(db, emp1, {
    evaluacionId: 'eval-andes-2',
    criterioId: 'crit-andes-c5',
    asunto: 'Consulta sobre liderazgo',
    descripcion: 'Me gustaría conocer ejemplos concretos para mejorar.',
  });
  assert.equal(inconformidad.estado, 'PENDIENTE');
  const eval2 = db2.evaluaciones.find((e) => e.id === 'eval-andes-2');
  assert.equal(eval2?.estado, 'RECLAMADA');

  // Validar que asunto vacío falla
  assert.throws(
    () =>
      crearInconformidad(db, emp1, {
        evaluacionId: 'eval-andes-2',
        asunto: '   ',
        descripcion: 'Sin asunto',
      }),
    ValidationError
  );

  // Supervisor asignado resuelve el reclamo y la evaluación vuelve a COMPLETADA
  const sup2 = {
    usuarioId: 'usr-andes-sup2',
    empresaId: 'emp-andes',
    rol: 'SUPERVISOR' as const,
  };
  const db3 = responderInconformidad(db2, sup2, {
    inconformidadId: inconformidad.id,
    mensaje: 'Se programará una reunión de retroalimentación esta semana.',
    nuevoEstado: 'RESUELTA',
  });
  assert.equal(
    db3.evaluaciones.find((e) => e.id === 'eval-andes-2')?.estado,
    'COMPLETADA'
  );
});

test('solo el administrador de la misma empresa puede actualizar la periodicidad y se conservan evaluaciones y reclamos', () => {
  const db = crearSeedInicial();
  const adminAndes = {
    usuarioId: 'usr-andes-admin',
    empresaId: 'emp-andes',
    rol: 'ADMIN' as const,
  };
  const supAndes = {
    usuarioId: 'usr-andes-sup1',
    empresaId: 'emp-andes',
    rol: 'SUPERVISOR' as const,
  };
  const empAndes = {
    usuarioId: 'usr-andes-emp1',
    empresaId: 'emp-andes',
    rol: 'FUNCIONARIO' as const,
  };

  // Supervisor y Funcionario no pueden cambiar el periodo
  assert.throws(
    () =>
      actualizarPeriodoActivo(db, supAndes, {
        periodoId: 'per-andes-2025-s1',
        nombre: 'Intento supervisor',
        frecuencia: 'MENSUAL',
        fechaInicio: '2025-05-01',
      }),
    PermissionError
  );
  assert.throws(
    () =>
      actualizarPeriodoActivo(db, empAndes, {
        periodoId: 'per-andes-2025-s1',
        nombre: 'Intento funcionario',
        frecuencia: 'SEMANAL',
        fechaInicio: '2025-05-01',
      }),
    PermissionError
  );

  // Admin de Andes no puede modificar el periodo de Pacífico
  assert.throws(
    () =>
      actualizarPeriodoActivo(db, adminAndes, {
        periodoId: 'per-pac-2025-s1',
        nombre: 'Intento cross-tenant',
        frecuencia: 'QUINCENAL',
        fechaInicio: '2025-05-01',
      }),
    PermissionError
  );

  // Admin de Andes cambia a Quincenal (2 semanas) y se conserva todo
  const evalCountBefore = db.evaluaciones.length;
  const incCountBefore = db.inconformidades.length;
  const updated = actualizarPeriodoActivo(db, adminAndes, {
    periodoId: 'per-andes-2025-s1',
    nombre: 'Evaluación Quincenal Mayo',
    frecuencia: 'QUINCENAL',
    fechaInicio: '2025-05-01',
  });

  const per = updated.periodos.find((p) => p.id === 'per-andes-2025-s1');
  assert.equal(per?.frecuencia, 'QUINCENAL');
  assert.equal(per?.fechaInicio, '2025-05-01');
  assert.equal(per?.fechaFin, '2025-05-14');
  assert.equal(per?.nombre, 'Evaluación Quincenal Mayo');
  assert.equal(updated.evaluaciones.length, evalCountBefore);
  assert.equal(updated.inconformidades.length, incCountBefore);
  assert.equal(
    updated.inconformidades.find((i) => i.id === 'inc-andes-1')?.estado,
    'EN_REVISION'
  );
});
