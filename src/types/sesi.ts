export type RolUsuario = 'ADMIN' | 'SUPERVISOR' | 'FUNCIONARIO';

export type EstadoRegistro = 'ACTIVO' | 'INACTIVO';

export type TipoCriterio = 'CUANTITATIVO' | 'CUALITATIVO';

export type OrigenDato = 'MANUAL' | 'API_SIMULADA';

export type FormulaNormalizacion =
  | 'META_PROPORCIONAL'
  | 'PORCENTAJE_DIV_10'
  | 'ESCALA_DIRECTA_10';

export type EstadoEvaluacion = 'PENDIENTE' | 'COMPLETADA' | 'RECLAMADA';

export type EstadoInconformidad =
  | 'PENDIENTE'
  | 'EN_REVISION'
  | 'RESUELTA'
  | 'RECHAZADA';

export interface Empresa {
  id: string;
  nombre: string;
  identificacionFiscal: string;
  sector: string;
  direccion: string;
  correo: string;
  telefono: string;
  estado: EstadoRegistro;
  pesoCuantitativo: number; // Default 60
  pesoCualitativo: number; // Default 40
  formulaNormalizacion: FormulaNormalizacion;
  notasMetodologia: string;
  fechaCreacion: string;
}

export interface Area {
  id: string;
  empresaId: string;
  nombre: string;
  descripcion: string;
  estado: EstadoRegistro;
}

export interface Usuario {
  id: string;
  empresaId: string;
  areaId: string;
  nombre: string;
  apellido: string;
  email: string;
  cargo: string;
  rol: RolUsuario;
  estado: EstadoRegistro;
  fechaIngreso: string;
  documento: string;
}

export type FrecuenciaPeriodo =
  | 'SEMANAL'
  | 'QUINCENAL'
  | 'MENSUAL'
  | 'TRIMESTRAL'
  | 'SEMESTRAL';

export interface Periodo {
  id: string;
  empresaId: string;
  nombre: string;
  frecuencia: FrecuenciaPeriodo;
  fechaInicio: string;
  fechaFin: string;
  estado: 'ACTIVO' | 'CERRADO';
}

export interface Criterio {
  id: string;
  empresaId: string;
  nombre: string;
  descripcion: string;
  tipo: TipoCriterio;
  peso: number; // Porcentaje dentro de su componente (0-100)
  origen: OrigenDato;
  unidad: string; // %, hrs, pts, tickets, etc.
  metaReferencia: number; // Ej. 100 para % o 10 para escala directa
  formulaDescripcion: string;
  estado: EstadoRegistro;
}

export interface AsignacionSupervision {
  id: string;
  empresaId: string;
  supervisorId: string;
  funcionarioId: string;
  criterioIds: string[]; // ASIGNACIONES_CRITERIOS vinculadas a esta asignación
  fechaAsignacion: string;
  estado: 'ACTIVA' | 'INACTIVA';
}

export interface IntegracionSimulada {
  id: string;
  empresaId: string;
  nombre: string;
  sistemaOrigen: string;
  endpointSimulado: string;
  estado: 'CONECTADA_DEMO' | 'PENDIENTE_CONFIG';
  ultimaSincronizacion: string;
}

export interface DetalleEvaluacion {
  criterioId: string;
  valorRaw: number; // Valor ingresado (métrico para cuantitativo, 1-10 para cualitativo)
  valorNormalizado10: number; // Normalizado a escala 0-10
  pesoAplicado: number; // Peso del criterio al momento de evaluar
  observacion: string;
  origenDato: OrigenDato;
}

export interface Evaluacion {
  id: string;
  empresaId: string;
  periodoId: string;
  funcionarioId: string;
  supervisorId: string;
  estado: EstadoEvaluacion;
  fechaCreacion: string;
  fechaEvaluacion: string | null;
  detalles: DetalleEvaluacion[];
  notaCuantitativa: number | null; // Escala 0-10
  notaCualitativa: number | null; // Escala 0-10
  notaConsolidada: number | null; // Escala 0-10 (ponderado 60/40 si aplica ambos)
  comentarioGeneral: string;
}

export interface RespuestaInconformidad {
  id: string;
  autorId: string;
  autorNombre: string;
  autorRol: RolUsuario;
  mensaje: string;
  fecha: string;
}

export interface Inconformidad {
  id: string;
  empresaId: string;
  evaluacionId: string;
  funcionarioId: string;
  criterioId?: string;
  asunto: string;
  descripcion: string;
  estado: EstadoInconformidad;
  fechaCreacion: string;
  respuestas: RespuestaInconformidad[];
}

export interface ResultadoConsolidadoFuncionario {
  funcionarioId: string;
  periodoId: string;
  notaCuantitativa: number | null;
  notaCualitativa: number | null;
  notaFinal: number | null; // Escala 0-10
  porcentajeFinal: number | null; // 0-100%
  criteriosEvaluados: number;
  criteriosAsignadosTotal: number;
  evaluacionesCompletadas: number;
  evaluacionesPendientes: number;
  evaluacionesReclamadas: number;
  nivelDesempeno: string;
  detallesPorCriterio: Array<{
    criterioId: string;
    criterioNombre: string;
    tipo: TipoCriterio;
    peso: number;
    valorRaw: number;
    unidad: string;
    valorNormalizado10: number;
    observacion: string;
    supervisorId: string;
    evaluacionId: string;
    origenDato: OrigenDato;
    fechaEvaluacion: string | null;
  }>;
}

export interface SesiDatabase {
  version: number;
  empresas: Empresa[];
  areas: Area[];
  usuarios: Usuario[];
  periodos: Periodo[];
  criterios: Criterio[];
  asignaciones: AsignacionSupervision[];
  integraciones: IntegracionSimulada[];
  evaluaciones: Evaluacion[];
  inconformidades: Inconformidad[];
}

export interface SessionContext {
  usuarioId: string;
  empresaId: string;
  rol: RolUsuario;
}

export type ModuloId =
  | 'dashboard'
  | 'empresa'
  | 'funcionarios'
  | 'supervisores'
  | 'asignaciones'
  | 'criterios'
  | 'evaluaciones'
  | 'resultados'
  | 'inconformidades';
