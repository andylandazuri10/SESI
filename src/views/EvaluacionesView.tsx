import { useMemo, useState } from 'react';
import {
  ClipboardEdit,
  Eye,
  MessageSquareWarning,
  RefreshCw,
  Search,
} from 'lucide-react';
import type {
  Area,
  AsignacionSupervision,
  Criterio,
  Empresa,
  Evaluacion,
  OrigenDato,
  SessionContext,
  Usuario,
} from '../types/sesi';
import {
  calcularResultadosEvaluacion,
  formatearNota,
  normalizarValorACriterio10,
} from '../utils/scoring';
import { simularValoresApiParaCriterio } from '../services/sesiService';
import { Modal } from '../components/ui/Modal';
import { StatusEvaluacion } from '../components/ui/StatusLabel';

interface EvaluacionesViewProps {
  session: SessionContext;
  empresa: Empresa;
  areas: Area[];
  funcionarios: Usuario[];
  supervisores: Usuario[];
  criterios: Criterio[];
  asignaciones: AsignacionSupervision[];
  evaluaciones: Evaluacion[];
  onRegistrarEvaluacion: (payload: {
    evaluacionId?: string;
    funcionarioId: string;
    comentarioGeneral: string;
    detalles: Array<{
      criterioId: string;
      valorRaw: number;
      observacion: string;
      origenDato?: OrigenDato;
    }>;
  }) => void;
  onCrearInconformidadDesdeEval: (payload: {
    evaluacionId: string;
    criterioId?: string;
    asunto: string;
    descripcion: string;
  }) => void;
}

interface DraftDetalle {
  valorRaw: string;
  observacion: string;
  origenDato: OrigenDato;
}

export function EvaluacionesView({
  session,
  empresa,
  areas,
  funcionarios,
  supervisores,
  criterios,
  asignaciones,
  evaluaciones,
  onRegistrarEvaluacion,
  onCrearInconformidadDesdeEval,
}: EvaluacionesViewProps) {
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('TODOS');

  // Modal de evaluación (Supervisor)
  const [evalModalOpen, setEvalModalOpen] = useState(false);
  const [activeAsignacion, setActiveAsignacion] =
    useState<AsignacionSupervision | null>(null);
  const [activeEvalId, setActiveEvalId] = useState<string | undefined>(undefined);
  const [draftDetalles, setDraftDetalles] = useState<Record<string, DraftDetalle>>({});
  const [comentarioGeneral, setComentarioGeneral] = useState('');
  const [errorForm, setErrorForm] = useState<string | null>(null);

  // Modal de detalle lectura (Admin / Funcionario / Supervisor)
  const [detalleEval, setDetalleEval] = useState<Evaluacion | null>(null);

  // Modal de reclamo rápido (Funcionario)
  const [reclamoEval, setReclamoEval] = useState<Evaluacion | null>(null);
  const [reclamoCriterioId, setReclamoCriterioId] = useState('');
  const [reclamoAsunto, setReclamoAsunto] = useState('');
  const [reclamoDesc, setReclamoDesc] = useState('');
  const [errorReclamo, setErrorReclamo] = useState<string | null>(null);

  const areaMap = useMemo(() => new Map(areas.map((a) => [a.id, a])), [areas]);
  const funcMap = useMemo(() => new Map(funcionarios.map((f) => [f.id, f])), [funcionarios]);
  const supMap = useMemo(() => new Map(supervisores.map((s) => [s.id, s])), [supervisores]);
  const critMap = useMemo(() => new Map(criterios.map((c) => [c.id, c])), [criterios]);

  // Para supervisor: mostramos tarjetas/filas basadas en sus ASIGNACIONES activas
  // (así puede iniciar evaluaciones de funcionarios asignados que aún no tienen registro)
  const filasSupervisor = useMemo(() => {
    if (session.rol !== 'SUPERVISOR') return [];
    const q = busqueda.trim().toLowerCase();
    return asignaciones
      .filter((a) => a.estado === 'ACTIVA')
      .map((asig) => {
        const func = funcMap.get(asig.funcionarioId);
        const ev = evaluaciones.find(
          (e) => e.funcionarioId === asig.funcionarioId && e.supervisorId === session.usuarioId
        );
        return { asig, func, ev };
      })
      .filter((row) => {
        if (!row.func) return false;
        const estadoActual = row.ev?.estado ?? 'PENDIENTE';
        if (filtroEstado !== 'TODOS' && estadoActual !== filtroEstado) return false;
        if (!q) return true;
        return `${row.func.nombre} ${row.func.apellido} ${row.func.cargo}`
          .toLowerCase()
          .includes(q);
      });
  }, [session, asignaciones, evaluaciones, funcMap, busqueda, filtroEstado]);

  // Para Admin y Funcionario: listado de evaluaciones
  const filasEvaluaciones = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return evaluaciones.filter((ev) => {
      if (filtroEstado !== 'TODOS' && ev.estado !== filtroEstado) return false;
      if (!q) return true;
      const func = funcMap.get(ev.funcionarioId);
      const sup = supMap.get(ev.supervisorId);
      return `${func?.nombre ?? ''} ${func?.apellido ?? ''} ${sup?.nombre ?? ''} ${sup?.apellido ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [evaluaciones, funcMap, supMap, busqueda, filtroEstado]);

  const abrirFormularioEvaluacion = (
    asig: AsignacionSupervision,
    existente?: Evaluacion
  ) => {
    setActiveAsignacion(asig);
    setActiveEvalId(existente?.id);
    setErrorForm(null);
    setComentarioGeneral(existente?.comentarioGeneral ?? '');

    const initial: Record<string, DraftDetalle> = {};
    for (const cId of asig.criterioIds) {
      const crit = critMap.get(cId);
      if (!crit) continue;
      const detExistente = existente?.detalles.find((d) => d.criterioId === cId);
      initial[cId] = {
        valorRaw: detExistente ? String(detExistente.valorRaw) : '',
        observacion: detExistente?.observacion ?? '',
        origenDato: detExistente?.origenDato ?? crit.origen,
      };
    }
    setDraftDetalles(initial);
    setEvalModalOpen(true);
  };

  const cargarApiSimulada = () => {
    if (!activeAsignacion) return;
    setDraftDetalles((prev) => {
      const next = { ...prev };
      for (const cId of activeAsignacion.criterioIds) {
        const crit = critMap.get(cId);
        if (!crit || crit.tipo !== 'CUANTITATIVO' || crit.origen !== 'API_SIMULADA') {
          continue;
        }
        const simulado = simularValoresApiParaCriterio(
          crit,
          activeAsignacion.funcionarioId
        );
        next[cId] = {
          valorRaw: String(simulado),
          observacion:
            prev[cId]?.observacion ||
            'Dato importado desde conector API simulado para demostración.',
          origenDato: 'API_SIMULADA',
        };
      }
      return next;
    });
  };

  // Cálculo en tiempo real dentro del modal
  const previewCalculo = useMemo(() => {
    if (!activeAsignacion) {
      return { notaCuantitativa: null, notaCualitativa: null, notaConsolidada: null };
    }
    const detalles = activeAsignacion.criterioIds
      .map((cId) => {
        const crit = critMap.get(cId);
        const draft = draftDetalles[cId];
        if (!crit || !draft || draft.valorRaw.trim() === '') return null;
        const rawNum = Number(draft.valorRaw);
        if (!Number.isFinite(rawNum)) return null;
        return {
          criterioId: crit.id,
          valorRaw: rawNum,
          valorNormalizado10: normalizarValorACriterio10(
            rawNum,
            crit.tipo,
            crit.metaReferencia,
            empresa.formulaNormalizacion
          ),
          pesoAplicado: crit.peso,
          observacion: draft.observacion,
          origenDato: draft.origenDato,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return calcularResultadosEvaluacion(detalles, criterios, empresa);
  }, [activeAsignacion, draftDetalles, critMap, criterios, empresa]);

  const handleGuardarEvaluacion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAsignacion) return;
    setErrorForm(null);

    const detallesPayload: Array<{
      criterioId: string;
      valorRaw: number;
      observacion: string;
      origenDato?: OrigenDato;
    }> = [];

    for (const cId of activeAsignacion.criterioIds) {
      const crit = critMap.get(cId);
      const draft = draftDetalles[cId];
      if (!crit || !draft || draft.valorRaw.trim() === '') {
        setErrorForm(
          `Complete la calificación para todos los criterios asignados (falta "${crit?.nombre ?? cId}").`
        );
        return;
      }
      const num = Number(draft.valorRaw);
      if (!Number.isFinite(num)) {
        setErrorForm(`Ingrese un valor numérico válido en "${crit.nombre}".`);
        return;
      }
      if (crit.tipo === 'CUALITATIVO' && (num < 1 || num > 10)) {
        setErrorForm(`"${crit.nombre}" debe calificarse entre 1 y 10.`);
        return;
      }
      if (crit.tipo === 'CUANTITATIVO' && num < 0) {
        setErrorForm(`"${crit.nombre}" no admite valores negativos.`);
        return;
      }
      detallesPayload.push({
        criterioId: crit.id,
        valorRaw: num,
        observacion: draft.observacion,
        origenDato: draft.origenDato,
      });
    }

    try {
      onRegistrarEvaluacion({
        evaluacionId: activeEvalId,
        funcionarioId: activeAsignacion.funcionarioId,
        comentarioGeneral,
        detalles: detallesPayload,
      });
      setEvalModalOpen(false);
    } catch (err) {
      setErrorForm(err instanceof Error ? err.message : 'No se pudo guardar la evaluación.');
    }
  };

  const abrirReclamo = (ev: Evaluacion) => {
    setReclamoEval(ev);
    setReclamoCriterioId('');
    setReclamoAsunto('');
    setReclamoDesc('');
    setErrorReclamo(null);
  };

  const handleSubmitReclamo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reclamoEval) return;
    setErrorReclamo(null);
    try {
      onCrearInconformidadDesdeEval({
        evaluacionId: reclamoEval.id,
        criterioId: reclamoCriterioId || undefined,
        asunto: reclamoAsunto,
        descripcion: reclamoDesc,
      });
      setReclamoEval(null);
    } catch (err) {
      setErrorReclamo(err instanceof Error ? err.message : 'No se pudo registrar el reclamo.');
    }
  };

  const criteriosAsignadosActivos = (activeAsignacion?.criterioIds ?? [])
    .map((id) => critMap.get(id))
    .filter((c): c is Criterio => Boolean(c));

  const tieneApiSimulada = criteriosAsignadosActivos.some(
    (c) => c.tipo === 'CUANTITATIVO' && c.origen === 'API_SIMULADA'
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#0F172A] tracking-tight">
            {session.rol === 'SUPERVISOR'
              ? 'Mis evaluaciones asignadas'
              : session.rol === 'FUNCIONARIO'
                ? 'Mis evaluaciones'
                : 'Historial general de evaluaciones'}
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            {session.rol === 'SUPERVISOR' &&
              'Solo aparecen los funcionarios y criterios asignados a su usuario. Los puntajes se calculan automáticamente.'}
            {session.rol === 'FUNCIONARIO' &&
              'Consulte sus calificaciones y observaciones (solo lectura). Si detecta alguna discrepancia puede registrar una inconformidad.'}
            {session.rol === 'ADMIN' &&
              'Supervise el avance de todas las evaluaciones realizadas dentro de su organización.'}
          </p>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por funcionario o supervisor..."
            aria-label="Buscar evaluación"
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
          />
        </div>
        <select
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
          aria-label="Filtrar por estado de evaluación"
          className="px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white"
        >
          <option value="TODOS">Todos los estados</option>
          <option value="PENDIENTE">Pendientes</option>
          <option value="COMPLETADA">Completadas</option>
          <option value="RECLAMADA">Reclamadas</option>
        </select>
      </div>

      {/* Tabla */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        {session.rol === 'SUPERVISOR' ? (
          filasSupervisor.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#64748B]">
              No tiene funcionarios asignados que coincidan con los filtros actuales.
            </div>
          ) : (
            <div className="overflow-x-auto sesi-scroll">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                    <th className="py-3 px-6">Funcionario asignado</th>
                    <th className="py-3 px-4">Criterios habilitados</th>
                    <th className="py-3 px-4">Estado</th>
                    <th className="py-3 px-4 text-right">Cuant.</th>
                    <th className="py-3 px-4 text-right">Cual.</th>
                    <th className="py-3 px-4 text-right">Nota</th>
                    <th className="py-3 px-6 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filasSupervisor.map(({ asig, func, ev }) => {
                    if (!func) return null;
                    const area = areaMap.get(func.areaId);
                    const nombres = asig.criterioIds
                      .map((id) => critMap.get(id)?.nombre)
                      .filter(Boolean)
                      .join(', ');
                    return (
                      <tr key={asig.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3.5 px-6">
                          <p className="font-medium text-[#0F172A]">
                            {func.nombre} {func.apellido}
                          </p>
                          <p className="text-xs text-[#64748B]">
                            {func.cargo} · {area?.nombre ?? 'General'}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 max-w-xs">
                          <p className="text-xs font-medium text-[#0F4C5C] tabular-nums">
                            {asig.criterioIds.length} asignado{asig.criterioIds.length === 1 ? '' : 's'}
                          </p>
                          <p className="text-xs text-[#64748B] truncate mt-0.5" title={nombres}>
                            {nombres}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusEvaluacion estado={ev?.estado ?? 'PENDIENTE'} />
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#475569] whitespace-nowrap">
                          {formatearNota(ev?.notaCuantitativa ?? null)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#475569] whitespace-nowrap">
                          {formatearNota(ev?.notaCualitativa ?? null)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-[#0F172A] whitespace-nowrap">
                          {formatearNota(ev?.notaConsolidada ?? null, ' / 10')}
                        </td>
                        <td className="py-3.5 px-6 text-right">
                          <button
                            type="button"
                            onClick={() => abrirFormularioEvaluacion(asig, ev)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3945] whitespace-nowrap cursor-pointer"
                          >
                            <ClipboardEdit className="w-3.5 h-3.5" />
                            {ev && ev.detalles.length > 0 ? 'Editar evaluación' : 'Evaluar'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : filasEvaluaciones.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">
            No existen evaluaciones registradas que coincidan con el filtro.
          </div>
        ) : (
          <div className="overflow-x-auto sesi-scroll">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="py-3 px-6">Funcionario</th>
                  <th className="py-3 px-4">Supervisor</th>
                  <th className="py-3 px-4">Fecha</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Cuant.</th>
                  <th className="py-3 px-4 text-right">Cual.</th>
                  <th className="py-3 px-4 text-right">Nota</th>
                  <th className="py-3 px-6 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filasEvaluaciones.map((ev) => {
                  const func = funcMap.get(ev.funcionarioId);
                  const sup = supMap.get(ev.supervisorId);
                  return (
                    <tr key={ev.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3.5 px-6">
                        <p className="font-medium text-[#0F172A]">
                          {func ? `${func.nombre} ${func.apellido}` : '—'}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {ev.detalles.length} criterio{ev.detalles.length === 1 ? '' : 's'} evaluado{ev.detalles.length === 1 ? '' : 's'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-[#475569]">
                        {sup ? `${sup.nombre} ${sup.apellido}` : '—'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-[#64748B]">
                        {ev.fechaEvaluacion ?? 'Sin fecha'}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusEvaluacion estado={ev.estado} />
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#475569] whitespace-nowrap">
                        {formatearNota(ev.notaCuantitativa)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#475569] whitespace-nowrap">
                        {formatearNota(ev.notaCualitativa)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-[#0F172A] whitespace-nowrap">
                        {formatearNota(ev.notaConsolidada, ' / 10')}
                      </td>
                      <td className="py-3.5 px-6">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setDetalleEval(ev)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#475569] border border-[#CBD5E1] rounded hover:bg-white hover:text-[#0F172A] whitespace-nowrap cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Ver detalle
                          </button>
                          {session.rol === 'FUNCIONARIO' && ev.estado !== 'PENDIENTE' && (
                            <button
                              type="button"
                              onClick={() => abrirReclamo(ev)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#B45309] border border-[#FDE68A] bg-[#FFFBEB] rounded hover:bg-[#FEF3C7] whitespace-nowrap cursor-pointer"
                            >
                              <MessageSquareWarning className="w-3.5 h-3.5" />
                              Reclamar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Formulario de evaluación para Supervisor */}
      <Modal
        open={evalModalOpen}
        onClose={() => setEvalModalOpen(false)}
        title={
          activeAsignacion
            ? `Evaluar a ${funcMap.get(activeAsignacion.funcionarioId)?.nombre ?? ''} ${funcMap.get(activeAsignacion.funcionarioId)?.apellido ?? ''}`
            : 'Evaluación'
        }
        subtitle={`Únicamente se muestran los ${criteriosAsignadosActivos.length} criterios asignados a su rol de supervisor.`}
        size="xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEvalModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#475569] border border-[#CBD5E1] rounded-md hover:bg-white cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="sesi-eval-form"
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3945] cursor-pointer"
            >
              Guardar y calcular resultado
            </button>
          </>
        }
      >
        <form id="sesi-eval-form" onSubmit={handleGuardarEvaluacion} className="space-y-4">
          {errorForm && (
            <div className="px-3.5 py-2.5 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
              {errorForm}
            </div>
          )}

          {/* Barra superior de vista previa en vivo + simulación API */}
          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-6 text-sm">
              <div>
                <p className="text-xs text-[#64748B]">Cuantitativo ({empresa.pesoCuantitativo}%)</p>
                <p className="font-mono font-semibold text-[#0F172A] tabular-nums">
                  {formatearNota(previewCalculo.notaCuantitativa, ' / 10')}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">Cualitativo ({empresa.pesoCualitativo}%)</p>
                <p className="font-mono font-semibold text-[#0F172A] tabular-nums">
                  {formatearNota(previewCalculo.notaCualitativa, ' / 10')}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">Resultado estimado</p>
                <p className="font-mono font-semibold text-[#0F4C5C] tabular-nums">
                  {formatearNota(previewCalculo.notaConsolidada, ' / 10')}
                </p>
              </div>
            </div>
            {tieneApiSimulada && (
              <button
                type="button"
                onClick={cargarApiSimulada}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F4C5C] bg-white border border-[#0F4C5C]/30 rounded-md hover:bg-[#F0F7F9] whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Simular datos API
              </button>
            )}
          </div>

          <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-md">
            {criteriosAsignadosActivos.map((crit) => {
              const draft = draftDetalles[crit.id] ?? {
                valorRaw: '',
                observacion: '',
                origenDato: crit.origen,
              };
              const norm =
                draft.valorRaw.trim() !== '' && Number.isFinite(Number(draft.valorRaw))
                  ? normalizarValorACriterio10(
                      Number(draft.valorRaw),
                      crit.tipo,
                      crit.metaReferencia,
                      empresa.formulaNormalizacion
                    )
                  : null;

              return (
                <div key={crit.id} className="p-4 space-y-3 bg-white">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#0F172A]">
                        {crit.nombre}
                      </p>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        {crit.tipo === 'CUANTITATIVO' ? 'Cuantitativo' : 'Cualitativo (1–10)'} · Peso {crit.peso}%
                        {crit.tipo === 'CUANTITATIVO' && ` · Meta ${crit.metaReferencia} ${crit.unidad}`}
                        {crit.origen === 'API_SIMULADA' && ' · Origen: API simulada'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1.5">
                        <label
                          htmlFor={`crit-val-${crit.id}`}
                          className="text-xs font-medium text-[#475569]"
                        >
                          {crit.tipo === 'CUANTITATIVO' ? `Valor (${crit.unidad})` : 'Nota (1–10)'}
                        </label>
                        <input
                          id={`crit-val-${crit.id}`}
                          type="number"
                          step={crit.tipo === 'CUALITATIVO' ? '1' : '0.1'}
                          min={crit.tipo === 'CUALITATIVO' ? 1 : 0}
                          max={crit.tipo === 'CUALITATIVO' ? 10 : undefined}
                          required
                          value={draft.valorRaw}
                          onChange={(e) =>
                            setDraftDetalles((prev) => ({
                              ...prev,
                              [crit.id]: {
                                ...draft,
                                valorRaw: e.target.value,
                                origenDato: 'MANUAL',
                              },
                            }))
                          }
                          className="w-24 px-2.5 py-1.5 text-sm font-mono text-right tabular-nums border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
                        />
                      </div>
                      <span className="w-16 text-right font-mono text-xs text-[#0F4C5C] tabular-nums">
                        {norm !== null ? `${norm.toFixed(1)}/10` : '—'}
                      </span>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={draft.observacion}
                    onChange={(e) =>
                      setDraftDetalles((prev) => ({
                        ...prev,
                        [crit.id]: { ...draft, observacion: e.target.value },
                      }))
                    }
                    placeholder="Observación o evidencia del criterio..."
                    aria-label={`Observación para ${crit.nombre}`}
                    className="w-full px-3 py-1.5 text-xs border border-[#E2E8F0] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/20 focus:border-[#0F4C5C]"
                  />
                </div>
              );
            })}
          </div>

          <div>
            <label htmlFor="eval-comentario" className="block text-sm font-medium text-[#0F172A] mb-1">
              Comentario general de la evaluación
            </label>
            <textarea
              id="eval-comentario"
              rows={2}
              value={comentarioGeneral}
              onChange={(e) => setComentarioGeneral(e.target.value)}
              placeholder="Síntesis de fortalezas y oportunidades de mejora..."
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            />
          </div>
        </form>
      </Modal>

      {/* Modal: Detalle de evaluación (Solo lectura) */}
      <Modal
        open={Boolean(detalleEval)}
        onClose={() => setDetalleEval(null)}
        title="Detalle de evaluación"
        subtitle={
          detalleEval
            ? `Funcionario: ${funcMap.get(detalleEval.funcionarioId)?.nombre ?? ''} ${funcMap.get(detalleEval.funcionarioId)?.apellido ?? ''} · Supervisor: ${supMap.get(detalleEval.supervisorId)?.nombre ?? ''} ${supMap.get(detalleEval.supervisorId)?.apellido ?? ''}`
            : undefined
        }
        size="lg"
      >
        {detalleEval && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-[#E2E8F0]">
              <div>
                <p className="text-xs text-[#64748B]">Estado</p>
                <div className="mt-1">
                  <StatusEvaluacion estado={detalleEval.estado} />
                </div>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">Cuantitativo</p>
                <p className="mt-1 font-mono font-semibold text-[#0F172A] tabular-nums">
                  {formatearNota(detalleEval.notaCuantitativa, ' / 10')}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">Cualitativo</p>
                <p className="mt-1 font-mono font-semibold text-[#0F172A] tabular-nums">
                  {formatearNota(detalleEval.notaCualitativa, ' / 10')}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">Consolidado</p>
                <p className="mt-1 font-mono font-semibold text-[#0F4C5C] tabular-nums">
                  {formatearNota(detalleEval.notaConsolidada, ' / 10')}
                </p>
              </div>
            </div>

            {detalleEval.detalles.length === 0 ? (
              <p className="text-sm text-[#64748B]">
                Esta evaluación aún no registra calificaciones.
              </p>
            ) : (
              <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-md">
                {detalleEval.detalles.map((det) => {
                  const crit = critMap.get(det.criterioId);
                  return (
                    <div key={det.criterioId} className="p-4 space-y-1.5">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-sm font-semibold text-[#0F172A]">
                            {crit?.nombre ?? det.criterioId}
                          </p>
                          <p className="text-xs text-[#64748B]">
                            {crit?.tipo === 'CUANTITATIVO' ? 'Cuantitativo' : 'Cualitativo'} · Peso {det.pesoAplicado}% ·{' '}
                            {det.origenDato === 'API_SIMULADA' ? 'API simulada' : 'Manual'}
                          </p>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <p className="text-sm font-semibold text-[#0F172A]">
                            {det.valorNormalizado10.toFixed(2)} / 10
                          </p>
                          <p className="text-xs text-[#64748B]">
                            Ingresado: {det.valorRaw} {crit?.unidad ?? ''}
                          </p>
                        </div>
                      </div>
                      {det.observacion && (
                        <p className="text-xs text-[#475569] bg-[#F8FAFC] px-3 py-2 rounded">
                          {det.observacion}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {detalleEval.comentarioGeneral && (
              <div>
                <p className="text-xs font-medium text-[#64748B] mb-1">
                  Comentario general del supervisor
                </p>
                <p className="text-sm text-[#0F172A] leading-relaxed">
                  {detalleEval.comentarioGeneral}
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              {session.rol === 'FUNCIONARIO' && detalleEval.estado !== 'PENDIENTE' && (
                <button
                  type="button"
                  onClick={() => {
                    const ev = detalleEval;
                    setDetalleEval(null);
                    abrirReclamo(ev);
                  }}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3945] cursor-pointer"
                >
                  Presentar inconformidad
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetalleEval(null)}
                className="px-4 py-2 text-sm font-medium text-[#475569] border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal: Registrar inconformidad (Funcionario) */}
      <Modal
        open={Boolean(reclamoEval)}
        onClose={() => setReclamoEval(null)}
        title="Registrar inconformidad o comentario"
        subtitle="Su solicitud quedará asociada a la evaluación seleccionada y será atendida por el supervisor responsable."
        size="md"
      >
        <form onSubmit={handleSubmitReclamo} className="space-y-4">
          {errorReclamo && (
            <div className="px-3.5 py-2.5 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
              {errorReclamo}
            </div>
          )}
          <div>
            <label htmlFor="rec-crit" className="block text-sm font-medium text-[#0F172A] mb-1">
              Criterio relacionado (opcional)
            </label>
            <select
              id="rec-crit"
              value={reclamoCriterioId}
              onChange={(e) => setReclamoCriterioId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white"
            >
              <option value="">Evaluación completa</option>
              {reclamoEval?.detalles.map((d) => (
                <option key={d.criterioId} value={d.criterioId}>
                  {critMap.get(d.criterioId)?.nombre ?? d.criterioId} ({d.valorNormalizado10.toFixed(1)}/10)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rec-asunto" className="block text-sm font-medium text-[#0F172A] mb-1">
              Asunto *
            </label>
            <input
              id="rec-asunto"
              type="text"
              required
              value={reclamoAsunto}
              onChange={(e) => setReclamoAsunto(e.target.value)}
              placeholder="Ej. Revisión de indicador de puntualidad"
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            />
          </div>
          <div>
            <label htmlFor="rec-desc" className="block text-sm font-medium text-[#0F172A] mb-1">
              Sustento / descripción *
            </label>
            <textarea
              id="rec-desc"
              rows={4}
              required
              value={reclamoDesc}
              onChange={(e) => setReclamoDesc(e.target.value)}
              placeholder="Explique brevemente el motivo de su observación o reclamo..."
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReclamoEval(null)}
              className="px-4 py-2 text-sm font-medium text-[#475569] border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3945] cursor-pointer"
            >
              Enviar inconformidad
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
