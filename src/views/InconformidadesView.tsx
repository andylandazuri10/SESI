import { useMemo, useState } from 'react';
import { MessageSquarePlus, Plus, Send } from 'lucide-react';
import type {
  Criterio,
  EstadoInconformidad,
  Evaluacion,
  Inconformidad,
  SessionContext,
  Usuario,
} from '../types/sesi';
import { Modal } from '../components/ui/Modal';
import { StatusInconformidad } from '../components/ui/StatusLabel';

interface InconformidadesViewProps {
  session: SessionContext;
  funcionarios: Usuario[];
  supervisores: Usuario[];
  criterios: Criterio[];
  evaluaciones: Evaluacion[];
  inconformidades: Inconformidad[];
  onCrearInconformidad: (payload: {
    evaluacionId: string;
    criterioId?: string;
    asunto: string;
    descripcion: string;
  }) => void;
  onResponderInconformidad: (payload: {
    inconformidadId: string;
    mensaje: string;
    nuevoEstado?: EstadoInconformidad;
  }) => void;
}

export function InconformidadesView({
  session,
  funcionarios,
  supervisores,
  criterios,
  evaluaciones,
  inconformidades,
  onCrearInconformidad,
  onResponderInconformidad,
}: InconformidadesViewProps) {
  const [filtroEstado, setFiltroEstado] = useState<'TODAS' | EstadoInconformidad>('TODAS');
  const [seleccionadaId, setSeleccionadaId] = useState<string>(inconformidades[0]?.id ?? '');

  // Nuevo reclamo (solo funcionario)
  const [nuevoOpen, setNuevoOpen] = useState(false);
  const [evalId, setEvalId] = useState('');
  const [criterioId, setCriterioId] = useState('');
  const [asunto, setAsunto] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [errorForm, setErrorForm] = useState<string | null>(null);

  // Respuesta
  const [mensaje, setMensaje] = useState('');
  const [nuevoEstado, setNuevoEstado] = useState<EstadoInconformidad>('EN_REVISION');

  const funcMap = useMemo(() => new Map(funcionarios.map((f) => [f.id, f])), [funcionarios]);
  const supMap = useMemo(() => new Map(supervisores.map((s) => [s.id, s])), [supervisores]);
  const critMap = useMemo(() => new Map(criterios.map((c) => [c.id, c])), [criterios]);
  const evalMap = useMemo(() => new Map(evaluaciones.map((e) => [e.id, e])), [evaluaciones]);

  const filtradas = useMemo(
    () =>
      inconformidades.filter(
        (i) => filtroEstado === 'TODAS' || i.estado === filtroEstado
      ),
    [inconformidades, filtroEstado]
  );

  const seleccionada =
    filtradas.find((i) => i.id === seleccionadaId) ?? filtradas[0] ?? null;

  const evalsReclamables = evaluaciones.filter(
    (e) => e.funcionarioId === session.usuarioId && e.estado !== 'PENDIENTE'
  );

  const abrirNuevo = () => {
    setErrorForm(null);
    setEvalId(evalsReclamables[0]?.id ?? '');
    setCriterioId('');
    setAsunto('');
    setDescripcion('');
    setNuevoOpen(true);
  };

  const handleCrear = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorForm(null);
    try {
      onCrearInconformidad({
        evaluacionId: evalId,
        criterioId: criterioId || undefined,
        asunto,
        descripcion,
      });
      setNuevoOpen(false);
    } catch (err) {
      setErrorForm(err instanceof Error ? err.message : 'No se pudo enviar la inconformidad.');
    }
  };

  const handleResponder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!seleccionada || !mensaje.trim()) return;
    onResponderInconformidad({
      inconformidadId: seleccionada.id,
      mensaje,
      nuevoEstado: session.rol === 'FUNCIONARIO' ? undefined : nuevoEstado,
    });
    setMensaje('');
  };

  const evalDelForm = evalsReclamables.find((e) => e.id === evalId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#0F172A] tracking-tight">
            Inconformidades y reclamos
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Canal formal de retroalimentación vinculado directamente a cada evaluación y criterio.
          </p>
        </div>
        {session.rol === 'FUNCIONARIO' && evalsReclamables.length > 0 && (
          <button
            type="button"
            onClick={abrirNuevo}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3945] whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nueva inconformidad
          </button>
        )}
      </div>

      {/* Filtro de estado */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E8F0]/60 rounded-md w-fit">
        {(
          [
            ['TODAS', 'Todas'],
            ['PENDIENTE', 'Pendientes'],
            ['EN_REVISION', 'En revisión'],
            ['RESUELTA', 'Resueltas'],
            ['RECHAZADA', 'Rechazadas'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFiltroEstado(key)}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              filtroEstado === key
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {filtradas.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-10 text-center">
          <p className="text-sm font-medium text-[#0F172A]">
            No hay inconformidades registradas en esta vista
          </p>
          <p className="text-xs text-[#64748B] mt-1">
            {session.rol === 'FUNCIONARIO'
              ? 'Si necesita aclarar una calificación, utilice el botón "Nueva inconformidad".'
              : 'Cuando un funcionario presente un reclamo sobre su evaluación, aparecerá aquí.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Lista izquierda */}
          <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0] overflow-hidden">
            {filtradas.map((inc) => {
              const func = funcMap.get(inc.funcionarioId);
              const active = seleccionada?.id === inc.id;
              return (
                <button
                  key={inc.id}
                  type="button"
                  onClick={() => {
                    setSeleccionadaId(inc.id);
                    setNuevoEstado(inc.estado);
                  }}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    active ? 'bg-[#F0F7F9]' : 'bg-white hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-semibold text-[#0F172A] leading-snug">
                      {inc.asunto}
                    </p>
                    <StatusInconformidad estado={inc.estado} />
                  </div>
                  <p className="mt-1 text-xs text-[#64748B]">
                    {func ? `${func.nombre} ${func.apellido}` : '—'} · {inc.fechaCreacion} ·{' '}
                    {inc.respuestas.length} respuesta{inc.respuestas.length === 1 ? '' : 's'}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Detalle e hilo derecha */}
          {seleccionada && (
            <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5">
              <div className="border-b border-[#E2E8F0] pb-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h3 className="text-lg font-semibold text-[#0F172A]">
                    {seleccionada.asunto}
                  </h3>
                  <StatusInconformidad estado={seleccionada.estado} />
                </div>
                <p className="mt-1.5 text-xs text-[#64748B]">
                  Presentado por{' '}
                  <span className="font-medium text-[#0F172A]">
                    {funcMap.get(seleccionada.funcionarioId)?.nombre}{' '}
                    {funcMap.get(seleccionada.funcionarioId)?.apellido}
                  </span>{' '}
                  el {seleccionada.fechaCreacion}
                  {seleccionada.criterioId && (
                    <>
                      {' '}· Criterio:{' '}
                      <span className="font-medium text-[#0F172A]">
                        {critMap.get(seleccionada.criterioId)?.nombre ?? seleccionada.criterioId}
                      </span>
                    </>
                  )}
                  {evalMap.get(seleccionada.evaluacionId) && (
                    <>
                      {' '}· Supervisor:{' '}
                      {supMap.get(evalMap.get(seleccionada.evaluacionId)!.supervisorId)?.nombre}{' '}
                      {supMap.get(evalMap.get(seleccionada.evaluacionId)!.supervisorId)?.apellido}
                    </>
                  )}
                </p>
                <p className="mt-3 text-sm text-[#334155] leading-relaxed">
                  {seleccionada.descripcion}
                </p>
              </div>

              {/* Hilo de respuestas */}
              <div className="space-y-3">
                <p className="text-xs font-medium text-[#64748B]">
                  Seguimiento y respuestas ({seleccionada.respuestas.length})
                </p>
                {seleccionada.respuestas.length === 0 ? (
                  <p className="text-xs text-[#64748B] border border-dashed border-[#CBD5E1] rounded-md p-4">
                    Aún no se han registrado respuestas para esta solicitud.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {seleccionada.respuestas.map((r) => (
                      <div
                        key={r.id}
                        className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-md p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#0F172A]">
                            {r.autorNombre}{' '}
                            <span className="font-normal text-[#64748B]">
                              ·{' '}
                              {r.autorRol === 'ADMIN'
                                ? 'Administrador'
                                : r.autorRol === 'SUPERVISOR'
                                  ? 'Supervisor'
                                  : 'Funcionario'}
                            </span>
                          </span>
                          <span className="font-mono text-[#64748B] tabular-nums">{r.fecha}</span>
                        </div>
                        <p className="mt-1.5 text-sm text-[#334155] leading-relaxed">
                          {r.mensaje}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Formulario de respuesta */}
              <form onSubmit={handleResponder} className="border-t border-[#E2E8F0] pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label htmlFor="resp-msg" className="text-sm font-medium text-[#0F172A] flex items-center gap-1.5">
                    <MessageSquarePlus className="w-4 h-4 text-[#0F4C5C]" />
                    Agregar respuesta
                  </label>
                  {session.rol !== 'FUNCIONARIO' && (
                    <div className="flex items-center gap-2 text-xs">
                      <label htmlFor="resp-estado" className="text-[#64748B]">
                        Actualizar estado:
                      </label>
                      <select
                        id="resp-estado"
                        value={nuevoEstado}
                        onChange={(e) =>
                          setNuevoEstado(e.target.value as EstadoInconformidad)
                        }
                        className="px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded bg-white"
                      >
                        <option value="PENDIENTE">Pendiente</option>
                        <option value="EN_REVISION">En revisión</option>
                        <option value="RESUELTA">Resuelta</option>
                        <option value="RECHAZADA">Rechazada</option>
                      </select>
                    </div>
                  )}
                </div>
                <textarea
                  id="resp-msg"
                  rows={3}
                  required
                  value={mensaje}
                  onChange={(e) => setMensaje(e.target.value)}
                  placeholder="Escriba su respuesta o comentario de seguimiento..."
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3945] cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    Enviar respuesta
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* Modal: nueva inconformidad */}
      <Modal
        open={nuevoOpen}
        onClose={() => setNuevoOpen(false)}
        title="Registrar nueva inconformidad"
        subtitle="La evaluación quedará marcada como Reclamada hasta que sea atendida."
        size="md"
      >
        <form onSubmit={handleCrear} className="space-y-4">
          {errorForm && (
            <div className="px-3.5 py-2.5 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
              {errorForm}
            </div>
          )}
          <div>
            <label htmlFor="inc-eval" className="block text-sm font-medium text-[#0F172A] mb-1">
              Evaluación *
            </label>
            <select
              id="inc-eval"
              required
              value={evalId}
              onChange={(e) => {
                setEvalId(e.target.value);
                setCriterioId('');
              }}
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white"
            >
              {evalsReclamables.map((ev) => {
                const sup = supMap.get(ev.supervisorId);
                return (
                  <option key={ev.id} value={ev.id}>
                    Evaluada por {sup ? `${sup.nombre} ${sup.apellido}` : 'Supervisor'} ({ev.fechaEvaluacion ?? '—'}) · Nota {ev.notaConsolidada?.toFixed(2) ?? '—'}
                  </option>
                );
              })}
            </select>
          </div>
          <div>
            <label htmlFor="inc-crit" className="block text-sm font-medium text-[#0F172A] mb-1">
              Criterio específico (opcional)
            </label>
            <select
              id="inc-crit"
              value={criterioId}
              onChange={(e) => setCriterioId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white"
            >
              <option value="">Evaluación general</option>
              {evalDelForm?.detalles.map((d) => (
                <option key={d.criterioId} value={d.criterioId}>
                  {critMap.get(d.criterioId)?.nombre ?? d.criterioId}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="inc-asunto" className="block text-sm font-medium text-[#0F172A] mb-1">
              Asunto *
            </label>
            <input
              id="inc-asunto"
              type="text"
              required
              value={asunto}
              onChange={(e) => setAsunto(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            />
          </div>
          <div>
            <label htmlFor="inc-desc" className="block text-sm font-medium text-[#0F172A] mb-1">
              Descripción *
            </label>
            <textarea
              id="inc-desc"
              rows={4}
              required
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setNuevoOpen(false)}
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
