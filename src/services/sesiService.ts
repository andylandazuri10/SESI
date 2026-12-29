import type {
  Area,
  AsignacionSupervision,
  Criterio,
  DetalleEvaluacion,
  Empresa,
  EstadoInconformidad,
  Evaluacion,
  FormulaNormalizacion,
  FrecuenciaPeriodo,
  Inconformidad,
  OrigenDato,
  Periodo,
  ResultadoConsolidadoFuncionario,
  RolUsuario,
  SesiDatabase,
  SessionContext,
  Usuario,
} from '../types/sesi';
import {
  calcularResultadosEvaluacion,
  consolidarResultadosFuncionario,
  normalizarValorACriterio10,
} from '../utils/scoring';
import {
  calcularFechaFinPeriodo,
  esFechaISOVálida,
} from '../utils/period';

export class PermissionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PermissionError';
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

function generarId(prefijo: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefijo}-${Date.now().toString(36)}-${rand}`;
}

function hoyISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function assertMismaEmpresa(empresaIdRegistro: string, session: SessionContext): void {
  if (empresaIdRegistro !== session.empresaId) {
    throw new PermissionError(
      'Acceso denegado: no está autorizado para acceder a información de otra empresa.'
    );
  }
}

function assertRol(session: SessionContext, rolesPermitidos: RolUsuario[]): void {
  if (!rolesPermitidos.includes(session.rol)) {
    throw new PermissionError(
      'Acceso denegado: su rol no cuenta con permisos para realizar esta acción.'
    );
  }
}

function obtenerEmpresaSession(db: SesiDatabase, session: SessionContext): Empresa {
  const empresa = db.empresas.find((e) => e.id === session.empresaId);
  if (!empresa) {
    throw new ValidationError('La empresa asociada a la sesión no existe.');
  }
  return empresa;
}

function obtenerUsuarioSession(db: SesiDatabase, session: SessionContext): Usuario {
  const usuario = db.usuarios.find((u) => u.id === session.usuarioId);
  if (!usuario) {
    throw new PermissionError('El usuario de la sesión no existe.');
  }
  assertMismaEmpresa(usuario.empresaId, session);
  return usuario;
}

export function obtenerPeriodoActivo(db: SesiDatabase, empresaId: string): Periodo | undefined {
  return (
    db.periodos.find((p) => p.empresaId === empresaId && p.estado === 'ACTIVO') ??
    db.periodos.find((p) => p.empresaId === empresaId)
  );
}

// ---------- LECTURAS AISLADAS POR EMPRESA Y ROL ----------

export function listarEmpresasPublicasDemo(db: SesiDatabase): Empresa[] {
  return db.empresas;
}

export function listarUsuariosDemoPorEmpresa(db: SesiDatabase, empresaId: string): Usuario[] {
  return db.usuarios.filter((u) => u.empresaId === empresaId);
}

export function obtenerDatosVisibles(db: SesiDatabase, session: SessionContext) {
  obtenerUsuarioSession(db, session);
  const empresa = obtenerEmpresaSession(db, session);
  const areas = db.areas.filter((a) => a.empresaId === session.empresaId);
  const periodos = db.periodos.filter((p) => p.empresaId === session.empresaId);
  const periodoActivo = obtenerPeriodoActivo(db, session.empresaId) ?? null;
  const criterios = db.criterios.filter((c) => c.empresaId === session.empresaId);
  const integraciones = db.integraciones.filter(
    (i) => i.empresaId === session.empresaId
  );

  const usuariosEmpresa = db.usuarios.filter((u) => u.empresaId === session.empresaId);
  const asignacionesEmpresa = db.asignaciones.filter(
    (a) => a.empresaId === session.empresaId
  );
  const evaluacionesEmpresa = db.evaluaciones.filter(
    (e) => e.empresaId === session.empresaId
  );
  const inconformidadesEmpresa = db.inconformidades.filter(
    (inc) => inc.empresaId === session.empresaId
  );

  if (session.rol === 'ADMIN') {
    return {
      empresa,
      areas,
      periodos,
      periodoActivo,
      criterios,
      integraciones,
      usuarios: usuariosEmpresa,
      funcionarios: usuariosEmpresa.filter((u) => u.rol === 'FUNCIONARIO'),
      supervisores: usuariosEmpresa.filter((u) => u.rol === 'SUPERVISOR'),
      asignaciones: asignacionesEmpresa,
      evaluaciones: evaluacionesEmpresa,
      inconformidades: inconformidadesEmpresa,
    };
  }

  if (session.rol === 'SUPERVISOR') {
    const misAsignaciones = asignacionesEmpresa.filter(
      (a) => a.supervisorId === session.usuarioId && a.estado === 'ACTIVA'
    );
    const misFuncionarioIds = new Set(misAsignaciones.map((a) => a.funcionarioId));
    const misEvaluaciones = evaluacionesEmpresa.filter(
      (e) => e.supervisorId === session.usuarioId
    );
    const misEvalIds = new Set(misEvaluaciones.map((e) => e.id));

    return {
      empresa,
      areas,
      periodos,
      periodoActivo,
      criterios,
      integraciones,
      usuarios: usuariosEmpresa.filter(
        (u) => u.id === session.usuarioId || misFuncionarioIds.has(u.id)
      ),
      funcionarios: usuariosEmpresa.filter(
        (u) => u.rol === 'FUNCIONARIO' && misFuncionarioIds.has(u.id)
      ),
      supervisores: usuariosEmpresa.filter((u) => u.id === session.usuarioId),
      asignaciones: misAsignaciones,
      evaluaciones: misEvaluaciones,
      inconformidades: inconformidadesEmpresa.filter((inc) =>
        misEvalIds.has(inc.evaluacionId)
      ),
    };
  }

  // FUNCIONARIO: solo sus propios registros
  const misEvaluaciones = evaluacionesEmpresa.filter(
    (e) => e.funcionarioId === session.usuarioId
  );
  const supervisorIds = new Set(misEvaluaciones.map((e) => e.supervisorId));
  const misAsignaciones = asignacionesEmpresa.filter(
    (a) => a.funcionarioId === session.usuarioId
  );
  for (const a of misAsignaciones) {
    supervisorIds.add(a.supervisorId);
  }

  return {
    empresa,
    areas,
    periodos,
    periodoActivo,
    criterios,
    integraciones,
    usuarios: usuariosEmpresa.filter(
      (u) => u.id === session.usuarioId || supervisorIds.has(u.id)
    ),
    funcionarios: usuariosEmpresa.filter((u) => u.id === session.usuarioId),
    supervisores: usuariosEmpresa.filter((u) => supervisorIds.has(u.id)),
    asignaciones: misAsignaciones,
    evaluaciones: misEvaluaciones,
    inconformidades: inconformidadesEmpresa.filter(
      (inc) => inc.funcionarioId === session.usuarioId
    ),
  };
}

export function obtenerResultadoFuncionario(
  db: SesiDatabase,
  session: SessionContext,
  funcionarioId: string,
  periodoId?: string
): ResultadoConsolidadoFuncionario {
  obtenerUsuarioSession(db, session);
  const funcionario = db.usuarios.find((u) => u.id === funcionarioId);
  if (!funcionario) {
    throw new ValidationError('El funcionario solicitado no existe.');
  }
  assertMismaEmpresa(funcionario.empresaId, session);

  if (session.rol === 'FUNCIONARIO' && session.usuarioId !== funcionarioId) {
    throw new PermissionError(
      'Acceso denegado: un funcionario solo puede consultar sus propios resultados.'
    );
  }

  if (session.rol === 'SUPERVISOR') {
    const asignado = db.asignaciones.some(
      (a) =>
        a.empresaId === session.empresaId &&
        a.supervisorId === session.usuarioId &&
        a.funcionarioId === funcionarioId &&
        a.estado === 'ACTIVA'
    );
    if (!asignado) {
      throw new PermissionError(
        'Acceso denegado: solo puede consultar resultados de los funcionarios que tiene asignados.'
      );
    }
  }

  const empresa = obtenerEmpresaSession(db, session);
  const periodo =
    periodoId ?? obtenerPeriodoActivo(db, session.empresaId)?.id ?? '';

  const asignacionesFunc = db.asignaciones.filter(
    (a) =>
      a.empresaId === session.empresaId &&
      a.funcionarioId === funcionarioId &&
      a.estado === 'ACTIVA'
  );
  const criteriosAsignadosUnicos = new Set(
    asignacionesFunc.flatMap((a) => a.criterioIds)
  );

  // Para supervisor mostramos consolidado únicamente con las evaluaciones que tiene permitidas (las suyas)
  const evaluacionesPermitidas = db.evaluaciones.filter(
    (e) =>
      e.empresaId === session.empresaId &&
      e.funcionarioId === funcionarioId &&
      (session.rol !== 'SUPERVISOR' || e.supervisorId === session.usuarioId)
  );

  const criteriosAsignadosTotal =
    session.rol === 'SUPERVISOR'
      ? new Set(
          asignacionesFunc
            .filter((a) => a.supervisorId === session.usuarioId)
            .flatMap((a) => a.criterioIds)
        ).size
      : criteriosAsignadosUnicos.size;

  const criteriosEmpresa = db.criterios.filter(
    (c) => c.empresaId === session.empresaId
  );

  return consolidarResultadosFuncionario({
    funcionarioId,
    periodoId: periodo,
    evaluaciones: evaluacionesPermitidas,
    criterios: criteriosEmpresa,
    empresa,
    criteriosAsignadosTotal,
  });
}

// ---------- MUTACIONES DE EMPRESA Y ÁREAS ----------

export function actualizarEmpresa(
  db: SesiDatabase,
  session: SessionContext,
  patch: Partial<
    Pick<
      Empresa,
      | 'nombre'
      | 'identificacionFiscal'
      | 'sector'
      | 'direccion'
      | 'correo'
      | 'telefono'
      | 'pesoCuantitativo'
      | 'pesoCualitativo'
      | 'formulaNormalizacion'
      | 'notasMetodologia'
    >
  >
): SesiDatabase {
  assertRol(session, ['ADMIN']);
  const empresa = obtenerEmpresaSession(db, session);

  if (patch.nombre !== undefined && !patch.nombre.trim()) {
    throw new ValidationError('El nombre de la empresa es obligatorio.');
  }

  const pesoCuant =
    patch.pesoCuantitativo !== undefined
      ? patch.pesoCuantitativo
      : empresa.pesoCuantitativo;
  const pesoCual =
    patch.pesoCualitativo !== undefined
      ? patch.pesoCualitativo
      : empresa.pesoCualitativo;

  if (pesoCuant < 0 || pesoCual < 0 || pesoCuant + pesoCual !== 100) {
    throw new ValidationError(
      'La suma de ponderación cuantitativa y cualitativa debe ser exactamente 100%.'
    );
  }

  const actualizada: Empresa = {
    ...empresa,
    ...patch,
    nombre: patch.nombre !== undefined ? patch.nombre.trim() : empresa.nombre,
  };

  // Recalcular evaluaciones de la empresa si cambiaron ponderaciones o fórmula
  const criteriosEmpresa = db.criterios.filter(
    (c) => c.empresaId === session.empresaId
  );
  const criteriosMap = new Map(criteriosEmpresa.map((c) => [c.id, c]));

  const evaluacionesActualizadas = db.evaluaciones.map((ev) => {
    if (ev.empresaId !== session.empresaId || ev.detalles.length === 0) return ev;

    const nuevosDetalles = ev.detalles.map((det) => {
      const crit = criteriosMap.get(det.criterioId);
      if (!crit) return det;
      return {
        ...det,
        valorNormalizado10: normalizarValorACriterio10(
          det.valorRaw,
          crit.tipo,
          crit.metaReferencia,
          actualizada.formulaNormalizacion
        ),
      };
    });

    const resultados = calcularResultadosEvaluacion(
      nuevosDetalles,
      criteriosEmpresa,
      actualizada
    );

    return {
      ...ev,
      detalles: nuevosDetalles,
      ...resultados,
    };
  });

  return {
    ...db,
    empresas: db.empresas.map((e) => (e.id === empresa.id ? actualizada : e)),
    evaluaciones: evaluacionesActualizadas,
  };
}

export function registrarNuevaEmpresaDemo(
  db: SesiDatabase,
  payload: {
    nombre: string;
    identificacionFiscal: string;
    sector: string;
    adminNombre: string;
    adminApellido: string;
    adminEmail: string;
  }
): { db: SesiDatabase; empresaId: string; adminId: string } {
  if (!payload.nombre.trim()) {
    throw new ValidationError('El nombre de la organización es obligatorio.');
  }
  if (!payload.adminNombre.trim() || !payload.adminEmail.trim()) {
    throw new ValidationError('Los datos del administrador son obligatorios.');
  }
  const emailNorm = payload.adminEmail.trim().toLowerCase();
  if (db.usuarios.some((u) => u.email.toLowerCase() === emailNorm)) {
    throw new ValidationError('Ya existe un usuario registrado con ese correo.');
  }

  const empresaId = generarId('emp');
  const areaId = generarId('area');
  const adminId = generarId('usr');
  const periodoId = generarId('per');

  const nuevaEmpresa: Empresa = {
    id: empresaId,
    nombre: payload.nombre.trim(),
    identificacionFiscal: payload.identificacionFiscal.trim() || '0000000000001',
    sector: payload.sector.trim() || 'Servicios Generales',
    direccion: 'Por configurar',
    correo: emailNorm,
    telefono: 'Por configurar',
    estado: 'ACTIVO',
    pesoCuantitativo: 60,
    pesoCualitativo: 40,
    formulaNormalizacion: 'META_PROPORCIONAL',
    notasMetodologia:
      'Modelo híbrido inicial (60% cuantitativo / 40% cualitativo). Configure sus criterios y ponderaciones desde el módulo Criterios.',
    fechaCreacion: hoyISO(),
  };

  const areaBase: Area = {
    id: areaId,
    empresaId,
    nombre: 'Operaciones Generales',
    descripcion: 'Área base creada automáticamente.',
    estado: 'ACTIVO',
  };

  const admin: Usuario = {
    id: adminId,
    empresaId,
    areaId,
    nombre: payload.adminNombre.trim(),
    apellido: payload.adminApellido.trim() || 'Admin',
    email: emailNorm,
    cargo: 'Administrador de Empresa',
    rol: 'ADMIN',
    estado: 'ACTIVO',
    fechaIngreso: hoyISO(),
    documento: '0000000000',
  };

  const periodo: Periodo = {
    id: periodoId,
    empresaId,
    nombre: `Periodo ${new Date().getFullYear()}-I`,
    frecuencia: 'SEMESTRAL',
    fechaInicio: `${new Date().getFullYear()}-01-01`,
    fechaFin: `${new Date().getFullYear()}-06-30`,
    estado: 'ACTIVO',
  };

  return {
    db: {
      ...db,
      empresas: [...db.empresas, nuevaEmpresa],
      areas: [...db.areas, areaBase],
      usuarios: [...db.usuarios, admin],
      periodos: [...db.periodos, periodo],
    },
    empresaId,
    adminId,
  };
}

export function guardarArea(
  db: SesiDatabase,
  session: SessionContext,
  payload: Omit<Area, 'id' | 'empresaId'> & { id?: string }
): SesiDatabase {
  assertRol(session, ['ADMIN']);
  if (!payload.nombre.trim()) {
    throw new ValidationError('El nombre del área es obligatorio.');
  }

  if (payload.id) {
    const existente = db.areas.find((a) => a.id === payload.id);
    if (!existente) throw new ValidationError('Área no encontrada.');
    assertMismaEmpresa(existente.empresaId, session);
    return {
      ...db,
      areas: db.areas.map((a) =>
        a.id === payload.id
          ? {
              ...a,
              nombre: payload.nombre.trim(),
              descripcion: payload.descripcion.trim(),
              estado: payload.estado,
            }
          : a
      ),
    };
  }

  const nueva: Area = {
    id: generarId('area'),
    empresaId: session.empresaId,
    nombre: payload.nombre.trim(),
    descripcion: payload.descripcion.trim(),
    estado: payload.estado,
  };

  return {
    ...db,
    areas: [...db.areas, nueva],
  };
}

export function actualizarPeriodoActivo(
  db: SesiDatabase,
  session: SessionContext,
  payload: {
    periodoId: string;
    nombre: string;
    frecuencia: FrecuenciaPeriodo;
    fechaInicio: string;
  }
): SesiDatabase {
  assertRol(session, ['ADMIN']);

  const periodo = db.periodos.find((p) => p.id === payload.periodoId);
  if (!periodo) {
    throw new ValidationError('El periodo seleccionado no existe.');
  }
  assertMismaEmpresa(periodo.empresaId, session);

  const nombreLimpio = payload.nombre.trim();
  if (!nombreLimpio) {
    throw new ValidationError('El nombre del periodo es obligatorio.');
  }

  const frecuenciasValidas: FrecuenciaPeriodo[] = [
    'SEMANAL',
    'QUINCENAL',
    'MENSUAL',
    'TRIMESTRAL',
    'SEMESTRAL',
  ];
  if (!frecuenciasValidas.includes(payload.frecuencia)) {
    throw new ValidationError('Seleccione una frecuencia de evaluación válida.');
  }

  if (!esFechaISOVálida(payload.fechaInicio)) {
    throw new ValidationError('Ingrese una fecha de inicio válida.');
  }

  const fechaFin = calcularFechaFinPeriodo(payload.fechaInicio, payload.frecuencia);

  // Opción A: solo se actualiza la configuración del periodo activo.
  // Las evaluaciones e inconformidades existentes permanecen intactas en su periodo.
  return {
    ...db,
    periodos: db.periodos.map((p) =>
      p.id === periodo.id
        ? {
            ...p,
            nombre: nombreLimpio,
            frecuencia: payload.frecuencia,
            fechaInicio: payload.fechaInicio,
            fechaFin,
          }
        : p
    ),
  };
}

// ---------- MUTACIONES DE USUARIOS (FUNCIONARIOS Y SUPERVISORES) ----------

export function guardarUsuario(
  db: SesiDatabase,
  session: SessionContext,
  payload: Omit<Usuario, 'id' | 'empresaId'> & { id?: string }
): SesiDatabase {
  assertRol(session, ['ADMIN']);
  if (!payload.nombre.trim() || !payload.apellido.trim()) {
    throw new ValidationError('Nombre y apellido son obligatorios.');
  }
  const emailNorm = payload.email.trim().toLowerCase();
  if (!emailNorm || !emailNorm.includes('@')) {
    throw new ValidationError('Ingrese un correo electrónico válido.');
  }
  if (!payload.cargo.trim()) {
    throw new ValidationError('El cargo es obligatorio.');
  }

  const area = db.areas.find((a) => a.id === payload.areaId);
  if (!area) throw new ValidationError('Seleccione un área de trabajo válida.');
  assertMismaEmpresa(area.empresaId, session);

  const duplicado = db.usuarios.some(
    (u) => u.email.toLowerCase() === emailNorm && u.id !== payload.id
  );
  if (duplicado) {
    throw new ValidationError('Ya existe otro usuario con este correo electrónico.');
  }

  if (payload.id) {
    const existente = db.usuarios.find((u) => u.id === payload.id);
    if (!existente) throw new ValidationError('Usuario no encontrado.');
    assertMismaEmpresa(existente.empresaId, session);

    return {
      ...db,
      usuarios: db.usuarios.map((u) =>
        u.id === payload.id
          ? {
              ...u,
              areaId: payload.areaId,
              nombre: payload.nombre.trim(),
              apellido: payload.apellido.trim(),
              email: emailNorm,
              cargo: payload.cargo.trim(),
              documento: payload.documento.trim(),
              fechaIngreso: payload.fechaIngreso,
              estado: payload.estado,
              rol: payload.rol,
            }
          : u
      ),
    };
  }

  const nuevo: Usuario = {
    id: generarId('usr'),
    empresaId: session.empresaId,
    areaId: payload.areaId,
    nombre: payload.nombre.trim(),
    apellido: payload.apellido.trim(),
    email: emailNorm,
    cargo: payload.cargo.trim(),
    rol: payload.rol,
    estado: payload.estado,
    fechaIngreso: payload.fechaIngreso || hoyISO(),
    documento: payload.documento.trim(),
  };

  return {
    ...db,
    usuarios: [...db.usuarios, nuevo],
  };
}

export function cambiarEstadoUsuario(
  db: SesiDatabase,
  session: SessionContext,
  usuarioId: string,
  estado: 'ACTIVO' | 'INACTIVO'
): SesiDatabase {
  assertRol(session, ['ADMIN']);
  const usuario = db.usuarios.find((u) => u.id === usuarioId);
  if (!usuario) throw new ValidationError('Usuario no encontrado.');
  assertMismaEmpresa(usuario.empresaId, session);

  return {
    ...db,
    usuarios: db.usuarios.map((u) => (u.id === usuarioId ? { ...u, estado } : u)),
  };
}

// ---------- MUTACIONES DE CRITERIOS ----------

export function guardarCriterio(
  db: SesiDatabase,
  session: SessionContext,
  payload: Omit<Criterio, 'id' | 'empresaId'> & { id?: string }
): SesiDatabase {
  assertRol(session, ['ADMIN']);
  if (!payload.nombre.trim()) {
    throw new ValidationError('El nombre del criterio es obligatorio.');
  }
  if (!Number.isFinite(payload.peso) || payload.peso <= 0 || payload.peso > 100) {
    throw new ValidationError('La ponderación debe ser un número entre 1 y 100.');
  }
  if (
    payload.tipo === 'CUANTITATIVO' &&
    (!Number.isFinite(payload.metaReferencia) || payload.metaReferencia <= 0)
  ) {
    throw new ValidationError('La meta de referencia debe ser mayor que cero.');
  }

  if (payload.id) {
    const existente = db.criterios.find((c) => c.id === payload.id);
    if (!existente) throw new ValidationError('Criterio no encontrado.');
    assertMismaEmpresa(existente.empresaId, session);

    return {
      ...db,
      criterios: db.criterios.map((c) =>
        c.id === payload.id
          ? {
              ...c,
              nombre: payload.nombre.trim(),
              descripcion: payload.descripcion.trim(),
              tipo: payload.tipo,
              peso: payload.peso,
              origen: payload.origen,
              unidad: payload.unidad.trim() || (payload.tipo === 'CUALITATIVO' ? 'pts' : '%'),
              metaReferencia:
                payload.tipo === 'CUALITATIVO' ? 10 : payload.metaReferencia,
              formulaDescripcion: payload.formulaDescripcion.trim(),
              estado: payload.estado,
            }
          : c
      ),
    };
  }

  const nuevo: Criterio = {
    id: generarId('crit'),
    empresaId: session.empresaId,
    nombre: payload.nombre.trim(),
    descripcion: payload.descripcion.trim(),
    tipo: payload.tipo,
    peso: payload.peso,
    origen: payload.origen,
    unidad: payload.unidad.trim() || (payload.tipo === 'CUALITATIVO' ? 'pts' : '%'),
    metaReferencia: payload.tipo === 'CUALITATIVO' ? 10 : payload.metaReferencia,
    formulaDescripcion: payload.formulaDescripcion.trim(),
    estado: payload.estado,
  };

  return {
    ...db,
    criterios: [...db.criterios, nuevo],
  };
}

export function eliminarCriterio(
  db: SesiDatabase,
  session: SessionContext,
  criterioId: string
): SesiDatabase {
  assertRol(session, ['ADMIN']);
  const crit = db.criterios.find((c) => c.id === criterioId);
  if (!crit) throw new ValidationError('Criterio no encontrado.');
  assertMismaEmpresa(crit.empresaId, session);

  const usadoEnEval = db.evaluaciones.some(
    (e) =>
      e.empresaId === session.empresaId &&
      e.detalles.some((d) => d.criterioId === criterioId)
  );
  if (usadoEnEval) {
    // Desactivamos en lugar de borrar para preservar histórico
    return {
      ...db,
      criterios: db.criterios.map((c) =>
        c.id === criterioId ? { ...c, estado: 'INACTIVO' } : c
      ),
    };
  }

  return {
    ...db,
    criterios: db.criterios.filter((c) => c.id !== criterioId),
    asignaciones: db.asignaciones.map((a) =>
      a.empresaId === session.empresaId
        ? { ...a, criterioIds: a.criterioIds.filter((id) => id !== criterioId) }
        : a
    ),
  };
}

// ---------- ASIGNACIONES DE SUPERVISIÓN Y CRITERIOS ----------

export function guardarAsignacion(
  db: SesiDatabase,
  session: SessionContext,
  payload: {
    id?: string;
    supervisorId: string;
    funcionarioId: string;
    criterioIds: string[];
    estado: 'ACTIVA' | 'INACTIVA';
  }
): SesiDatabase {
  assertRol(session, ['ADMIN']);

  const supervisor = db.usuarios.find((u) => u.id === payload.supervisorId);
  const funcionario = db.usuarios.find((u) => u.id === payload.funcionarioId);
  if (!supervisor || supervisor.rol !== 'SUPERVISOR') {
    throw new ValidationError('Seleccione un supervisor válido.');
  }
  if (!funcionario || funcionario.rol !== 'FUNCIONARIO') {
    throw new ValidationError('Seleccione un funcionario válido.');
  }
  assertMismaEmpresa(supervisor.empresaId, session);
  assertMismaEmpresa(funcionario.empresaId, session);

  const uniqueCriterios = Array.from(new Set(payload.criterioIds));
  if (uniqueCriterios.length === 0) {
    throw new ValidationError(
      'Debe asignar al menos un criterio de evaluación al supervisor.'
    );
  }
  for (const cId of uniqueCriterios) {
    const crit = db.criterios.find((c) => c.id === cId);
    if (!crit) throw new ValidationError('Uno de los criterios seleccionados no existe.');
    assertMismaEmpresa(crit.empresaId, session);
  }

  // Si ya existe asignación entre este supervisor y funcionario, la actualizamos
  const existentePorPar = db.asignaciones.find(
    (a) =>
      a.empresaId === session.empresaId &&
      a.supervisorId === payload.supervisorId &&
      a.funcionarioId === payload.funcionarioId &&
      a.id !== payload.id
  );
  const targetId = payload.id ?? existentePorPar?.id;

  if (targetId) {
    const existente = db.asignaciones.find((a) => a.id === targetId);
    if (!existente) throw new ValidationError('Asignación no encontrada.');
    assertMismaEmpresa(existente.empresaId, session);

    return {
      ...db,
      asignaciones: db.asignaciones.map((a) =>
        a.id === targetId
          ? {
              ...a,
              supervisorId: payload.supervisorId,
              funcionarioId: payload.funcionarioId,
              criterioIds: uniqueCriterios,
              estado: payload.estado,
            }
          : a
      ),
    };
  }

  const nueva: AsignacionSupervision = {
    id: generarId('asig'),
    empresaId: session.empresaId,
    supervisorId: payload.supervisorId,
    funcionarioId: payload.funcionarioId,
    criterioIds: uniqueCriterios,
    fechaAsignacion: hoyISO(),
    estado: payload.estado,
  };

  return {
    ...db,
    asignaciones: [...db.asignaciones, nueva],
  };
}

export function eliminarAsignacion(
  db: SesiDatabase,
  session: SessionContext,
  asignacionId: string
): SesiDatabase {
  assertRol(session, ['ADMIN']);
  const asig = db.asignaciones.find((a) => a.id === asignacionId);
  if (!asig) throw new ValidationError('Asignación no encontrada.');
  assertMismaEmpresa(asig.empresaId, session);

  return {
    ...db,
    asignaciones: db.asignaciones.filter((a) => a.id !== asignacionId),
  };
}

// ---------- EVALUACIONES (SUPERVISOR) ----------

export function simularValoresApiParaCriterio(
  criterio: Criterio,
  funcionarioId: string
): number {
  // Generador determinista realista para demostración de integración API
  let hash = 0;
  const seedStr = `${criterio.id}:${funcionarioId}`;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) % 10000;
  }
  const ratio = 0.74 + (hash % 24) / 100; // Entre 74% y 97% de la meta
  const raw = criterio.metaReferencia * ratio;
  return criterio.unidad === '%'
    ? Math.round(raw)
    : Math.round(raw * 10) / 10;
}

export function registrarEvaluacion(
  db: SesiDatabase,
  session: SessionContext,
  payload: {
    evaluacionId?: string;
    funcionarioId: string;
    periodoId?: string;
    comentarioGeneral: string;
    detalles: Array<{
      criterioId: string;
      valorRaw: number;
      observacion: string;
      origenDato?: OrigenDato;
    }>;
  }
): { db: SesiDatabase; evaluacion: Evaluacion } {
  assertRol(session, ['SUPERVISOR']);
  const empresa = obtenerEmpresaSession(db, session);

  const funcionario = db.usuarios.find((u) => u.id === payload.funcionarioId);
  if (!funcionario) throw new ValidationError('Funcionario no encontrado.');
  assertMismaEmpresa(funcionario.empresaId, session);

  const asignacion = db.asignaciones.find(
    (a) =>
      a.empresaId === session.empresaId &&
      a.supervisorId === session.usuarioId &&
      a.funcionarioId === payload.funcionarioId &&
      a.estado === 'ACTIVA'
  );
  if (!asignacion) {
    throw new PermissionError(
      'Acceso denegado: no tiene asignado a este funcionario para evaluación.'
    );
  }

  const periodoId =
    payload.periodoId ?? obtenerPeriodoActivo(db, session.empresaId)?.id;
  if (!periodoId) {
    throw new ValidationError('No existe un periodo de evaluación activo.');
  }

  if (payload.detalles.length === 0) {
    throw new ValidationError('Debe calificar al menos un criterio asignado.');
  }

  const criteriosPermitidos = new Set(asignacion.criterioIds);
  const criteriosEmpresa = db.criterios.filter(
    (c) => c.empresaId === session.empresaId
  );
  const criteriosMap = new Map(criteriosEmpresa.map((c) => [c.id, c]));

  const detallesCalculados: DetalleEvaluacion[] = [];

  for (const input of payload.detalles) {
    if (!criteriosPermitidos.has(input.criterioId)) {
      throw new PermissionError(
        'Acceso denegado: intentó evaluar un criterio que no tiene asignado para este funcionario.'
      );
    }
    const crit = criteriosMap.get(input.criterioId);
    if (!crit) {
      throw new ValidationError('Uno de los criterios evaluados no existe.');
    }
    assertMismaEmpresa(crit.empresaId, session);

    if (!Number.isFinite(input.valorRaw)) {
      throw new ValidationError(
        `Ingrese un valor numérico válido para "${crit.nombre}".`
      );
    }
    if (crit.tipo === 'CUALITATIVO' && (input.valorRaw < 1 || input.valorRaw > 10)) {
      throw new ValidationError(
        `La calificación cualitativa de "${crit.nombre}" debe estar entre 1 y 10.`
      );
    }
    if (crit.tipo === 'CUANTITATIVO' && input.valorRaw < 0) {
      throw new ValidationError(
        `El indicador cuantitativo de "${crit.nombre}" no puede ser negativo.`
      );
    }

    const normalizado = normalizarValorACriterio10(
      input.valorRaw,
      crit.tipo,
      crit.metaReferencia,
      empresa.formulaNormalizacion
    );

    detallesCalculados.push({
      criterioId: crit.id,
      valorRaw: input.valorRaw,
      valorNormalizado10: normalizado,
      pesoAplicado: crit.peso,
      observacion: input.observacion.trim(),
      origenDato: input.origenDato ?? crit.origen,
    });
  }

  const notas = calcularResultadosEvaluacion(
    detallesCalculados,
    criteriosEmpresa,
    empresa
  );

  // Buscar evaluación existente del mismo supervisor, funcionario y periodo
  const existente =
    (payload.evaluacionId
      ? db.evaluaciones.find((e) => e.id === payload.evaluacionId)
      : undefined) ??
    db.evaluaciones.find(
      (e) =>
        e.empresaId === session.empresaId &&
        e.supervisorId === session.usuarioId &&
        e.funcionarioId === payload.funcionarioId &&
        e.periodoId === periodoId
    );

  if (existente) {
    assertMismaEmpresa(existente.empresaId, session);
    if (existente.supervisorId !== session.usuarioId) {
      throw new PermissionError(
        'Acceso denegado: no puede modificar la evaluación realizada por otro supervisor.'
      );
    }

    const tieneReclamoAbierto = db.inconformidades.some(
      (inc) =>
        inc.evaluacionId === existente.id &&
        (inc.estado === 'PENDIENTE' || inc.estado === 'EN_REVISION')
    );

    const actualizada: Evaluacion = {
      ...existente,
      estado: tieneReclamoAbierto ? 'RECLAMADA' : 'COMPLETADA',
      fechaEvaluacion: hoyISO(),
      detalles: detallesCalculados,
      comentarioGeneral: payload.comentarioGeneral.trim(),
      ...notas,
    };

    return {
      db: {
        ...db,
        evaluaciones: db.evaluaciones.map((e) =>
          e.id === existente.id ? actualizada : e
        ),
      },
      evaluacion: actualizada,
    };
  }

  const nueva: Evaluacion = {
    id: generarId('eval'),
    empresaId: session.empresaId,
    periodoId,
    funcionarioId: payload.funcionarioId,
    supervisorId: session.usuarioId,
    estado: 'COMPLETADA',
    fechaCreacion: hoyISO(),
    fechaEvaluacion: hoyISO(),
    detalles: detallesCalculados,
    comentarioGeneral: payload.comentarioGeneral.trim(),
    ...notas,
  };

  return {
    db: {
      ...db,
      evaluaciones: [...db.evaluaciones, nueva],
    },
    evaluacion: nueva,
  };
}

// ---------- INCONFORMIDADES Y RECLAMOS ----------

export function crearInconformidad(
  db: SesiDatabase,
  session: SessionContext,
  payload: {
    evaluacionId: string;
    criterioId?: string;
    asunto: string;
    descripcion: string;
  }
): { db: SesiDatabase; inconformidad: Inconformidad } {
  assertRol(session, ['FUNCIONARIO']);

  const evaluacion = db.evaluaciones.find((e) => e.id === payload.evaluacionId);
  if (!evaluacion) throw new ValidationError('Evaluación no encontrada.');
  assertMismaEmpresa(evaluacion.empresaId, session);

  if (evaluacion.funcionarioId !== session.usuarioId) {
    throw new PermissionError(
      'Acceso denegado: solo puede presentar inconformidades sobre sus propias evaluaciones.'
    );
  }
  if (evaluacion.estado === 'PENDIENTE') {
    throw new ValidationError(
      'No se puede reclamar una evaluación que aún se encuentra pendiente.'
    );
  }
  if (!payload.asunto.trim() || !payload.descripcion.trim()) {
    throw new ValidationError('Debe completar el asunto y la descripción del reclamo.');
  }

  const nueva: Inconformidad = {
    id: generarId('inc'),
    empresaId: session.empresaId,
    evaluacionId: evaluacion.id,
    funcionarioId: session.usuarioId,
    criterioId: payload.criterioId || undefined,
    asunto: payload.asunto.trim(),
    descripcion: payload.descripcion.trim(),
    estado: 'PENDIENTE',
    fechaCreacion: hoyISO(),
    respuestas: [],
  };

  return {
    db: {
      ...db,
      evaluaciones: db.evaluaciones.map((e) =>
        e.id === evaluacion.id ? { ...e, estado: 'RECLAMADA' } : e
      ),
      inconformidades: [nueva, ...db.inconformidades],
    },
    inconformidad: nueva,
  };
}

export function responderInconformidad(
  db: SesiDatabase,
  session: SessionContext,
  payload: {
    inconformidadId: string;
    mensaje: string;
    nuevoEstado?: EstadoInconformidad;
  }
): SesiDatabase {
  const autor = obtenerUsuarioSession(db, session);
  const inc = db.inconformidades.find((i) => i.id === payload.inconformidadId);
  if (!inc) throw new ValidationError('Inconformidad no encontrada.');
  assertMismaEmpresa(inc.empresaId, session);

  const evaluacion = db.evaluaciones.find((e) => e.id === inc.evaluacionId);
  if (!evaluacion) throw new ValidationError('Evaluación asociada no encontrada.');

  if (session.rol === 'FUNCIONARIO' && inc.funcionarioId !== session.usuarioId) {
    throw new PermissionError('No puede responder un reclamo de otro funcionario.');
  }
  if (
    session.rol === 'SUPERVISOR' &&
    evaluacion.supervisorId !== session.usuarioId
  ) {
    throw new PermissionError(
      'Solo el supervisor responsable o el administrador pueden responder este reclamo.'
    );
  }
  if (!payload.mensaje.trim()) {
    throw new ValidationError('Escriba un mensaje de respuesta.');
  }

  const puedeCambiarEstado =
    session.rol === 'ADMIN' || session.rol === 'SUPERVISOR';
  const estadoFinal =
    puedeCambiarEstado && payload.nuevoEstado ? payload.nuevoEstado : inc.estado;

  const respuesta = {
    id: generarId('resp'),
    autorId: autor.id,
    autorNombre: `${autor.nombre} ${autor.apellido}`,
    autorRol: autor.rol,
    mensaje: payload.mensaje.trim(),
    fecha: hoyISO(),
  };

  const inconformidadesActualizadas = db.inconformidades.map((i) =>
    i.id === inc.id
      ? {
          ...i,
          estado: estadoFinal,
          respuestas: [...i.respuestas, respuesta],
        }
      : i
  );

  // Si ya no quedan inconformidades abiertas sobre esta evaluación, pasa a COMPLETADA
  const quedanAbiertas = inconformidadesActualizadas.some(
    (i) =>
      i.evaluacionId === evaluacion.id &&
      (i.estado === 'PENDIENTE' || i.estado === 'EN_REVISION')
  );

  return {
    ...db,
    inconformidades: inconformidadesActualizadas,
    evaluaciones: db.evaluaciones.map((e) =>
      e.id === evaluacion.id
        ? { ...e, estado: quedanAbiertas ? 'RECLAMADA' : 'COMPLETADA' }
        : e
    ),
  };
}

export function actualizarFormulaEmpresaLocal(
  db: SesiDatabase,
  session: SessionContext,
  formula: FormulaNormalizacion,
  pesoCuantitativo: number,
  pesoCualitativo: number,
  notasMetodologia: string
): SesiDatabase {
  return actualizarEmpresa(db, session, {
    formulaNormalizacion: formula,
    pesoCuantitativo,
    pesoCualitativo,
    notasMetodologia,
  });
}
