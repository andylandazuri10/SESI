import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { AsignacionSupervision, Criterio, Usuario } from '../types/sesi';
import { Modal } from '../components/ui/Modal';
import { StatusRegistro } from '../components/ui/StatusLabel';

interface AsignacionesViewProps {
  supervisores: Usuario[];
  funcionarios: Usuario[];
  criterios: Criterio[];
  asignaciones: AsignacionSupervision[];
  onGuardarAsignacion: (payload: {
    id?: string;
    supervisorId: string;
    funcionarioId: string;
    criterioIds: string[];
    estado: 'ACTIVA' | 'INACTIVA';
  }) => void;
  onEliminarAsignacion: (id: string) => void;
}

export function AsignacionesView({
  supervisores,
  funcionarios,
  criterios,
  asignaciones,
  onGuardarAsignacion,
  onEliminarAsignacion,
}: AsignacionesViewProps) {
  const [busqueda, setBusqueda] = useState('');
  const [filtroSup, setFiltroSup] = useState('TODOS');

  const [modalOpen, setModalOpen] = useState(false);
  const [editando, setEditando] = useState<AsignacionSupervision | null>(null);
  const [errorForm, setErrorForm] = useState<string | null>(null);

  const [supervisorId, setSupervisorId] = useState('');
  const [funcionarioId, setFuncionarioId] = useState('');
  const [criterioIds, setCriterioIds] = useState<string[]>([]);
  const [estado, setEstado] = useState<'ACTIVA' | 'INACTIVA'>('ACTIVA');

  const supMap = useMemo(() => new Map(supervisores.map((s) => [s.id, s])), [supervisores]);
  const funcMap = useMemo(() => new Map(funcionarios.map((f) => [f.id, f])), [funcionarios]);
  const critMap = useMemo(() => new Map(criterios.map((c) => [c.id, c])), [criterios]);

  const criteriosActivos = criterios.filter((c) => c.estado === 'ACTIVO');
  const quantCriterios = criteriosActivos.filter((c) => c.tipo === 'CUANTITATIVO');
  const qualCriterios = criteriosActivos.filter((c) => c.tipo === 'CUALITATIVO');

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return asignaciones.filter((a) => {
      if (filtroSup !== 'TODOS' && a.supervisorId !== filtroSup) return false;
      if (!q) return true;
      const sup = supMap.get(a.supervisorId);
      const func = funcMap.get(a.funcionarioId);
      const txt = `${sup?.nombre ?? ''} ${sup?.apellido ?? ''} ${func?.nombre ?? ''} ${func?.apellido ?? ''}`.toLowerCase();
      return txt.includes(q);
    });
  }, [asignaciones, busqueda, filtroSup, supMap, funcMap]);

  const abrirNueva = () => {
    setEditando(null);
    setErrorForm(null);
    setSupervisorId(
      supervisores.find((s) => s.estado === 'ACTIVO')?.id ?? supervisores[0]?.id ?? ''
    );
    setFuncionarioId(
      funcionarios.find((f) => f.estado === 'ACTIVO')?.id ?? funcionarios[0]?.id ?? ''
    );
    setCriterioIds([]);
    setEstado('ACTIVA');
    setModalOpen(true);
  };

  const abrirEditar = (a: AsignacionSupervision) => {
    setEditando(a);
    setErrorForm(null);
    setSupervisorId(a.supervisorId);
    setFuncionarioId(a.funcionarioId);
    setCriterioIds([...a.criterioIds]);
    setEstado(a.estado);
    setModalOpen(true);
  };

  const toggleCriterio = (id: string) => {
    setCriterioIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const seleccionarGrupo = (ids: string[]) => {
    setCriterioIds((prev) => Array.from(new Set([...prev, ...ids])));
  };

  const quitarGrupo = (ids: string[]) => {
    const setIds = new Set(ids);
    setCriterioIds((prev) => prev.filter((id) => !setIds.has(id)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorForm(null);
    if (criterioIds.length === 0) {
      setErrorForm('Seleccione al menos un criterio para asignar a este supervisor.');
      return;
    }
    try {
      onGuardarAsignacion({
        id: editando?.id,
        supervisorId,
        funcionarioId,
        criterioIds,
        estado,
      });
      setModalOpen(false);
    } catch (err) {
      setErrorForm(err instanceof Error ? err.message : 'No se pudo guardar la asignación.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#0F172A] tracking-tight">
            Asignación de funcionarios y criterios
          </h2>
          <p className="mt-1 text-sm text-[#64748B] max-w-2xl">
            Un mismo funcionario puede tener varios supervisores asignados evaluando distintos criterios. Cada supervisor solo podrá calificar los criterios marcados en su asignación.
          </p>
        </div>
        <button
          type="button"
          onClick={abrirNueva}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3945] transition-colors whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nueva asignación
        </button>
      </div>

      {/* Filtros */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por supervisor o funcionario..."
            aria-label="Buscar asignación"
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
          />
        </div>
        <select
          value={filtroSup}
          onChange={(e) => setFiltroSup(e.target.value)}
          aria-label="Filtrar por supervisor"
          className="px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
        >
          <option value="TODOS">Todos los supervisores</option>
          {supervisores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nombre} {s.apellido}
            </option>
          ))}
        </select>
      </div>

      {/* Tabla */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        {filtradas.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-[#0F172A]">No hay asignaciones registradas</p>
            <p className="text-xs text-[#64748B] mt-1">
              Asigne un funcionario y criterios específicos a un supervisor para habilitar la evaluación.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto sesi-scroll">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="py-3 px-6">Supervisor</th>
                  <th className="py-3 px-4">Funcionario</th>
                  <th className="py-3 px-4">Criterios asignados</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-6 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtradas.map((a) => {
                  const sup = supMap.get(a.supervisorId);
                  const func = funcMap.get(a.funcionarioId);
                  const nombresCriterios = a.criterioIds
                    .map((id) => critMap.get(id)?.nombre)
                    .filter(Boolean) as string[];
                  const numQuant = a.criterioIds.filter(
                    (id) => critMap.get(id)?.tipo === 'CUANTITATIVO'
                  ).length;
                  const numQual = a.criterioIds.filter(
                    (id) => critMap.get(id)?.tipo === 'CUALITATIVO'
                  ).length;

                  return (
                    <tr key={a.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-3.5 px-6 align-top">
                        <p className="font-medium text-[#0F172A]">
                          {sup ? `${sup.nombre} ${sup.apellido}` : '—'}
                        </p>
                        <p className="text-xs text-[#64748B]">{sup?.cargo ?? ''}</p>
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <p className="font-medium text-[#0F172A]">
                          {func ? `${func.nombre} ${func.apellido}` : '—'}
                        </p>
                        <p className="text-xs text-[#64748B]">{func?.cargo ?? ''}</p>
                      </td>
                      <td className="py-3.5 px-4 align-top max-w-md">
                        <p className="text-xs font-medium text-[#0F4C5C] tabular-nums">
                          {a.criterioIds.length} criterio{a.criterioIds.length === 1 ? '' : 's'} ({numQuant} cuant. · {numQual} cual.)
                        </p>
                        <p className="mt-1 text-xs text-[#475569] leading-relaxed">
                          {nombresCriterios.join(' · ')}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <StatusRegistro estado={a.estado} />
                      </td>
                      <td className="py-3.5 px-6 align-top">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => abrirEditar(a)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#475569] border border-[#CBD5E1] rounded hover:bg-white hover:text-[#0F172A] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => onEliminarAsignacion(a.id)}
                            aria-label="Eliminar asignación"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#B91C1C] border border-[#FECACA] rounded hover:bg-[#FEF2F2] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editando ? 'Editar asignación y criterios' : 'Nueva asignación de supervisión'}
        subtitle="Defina exactamente qué criterios evaluará este supervisor para el funcionario seleccionado."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {errorForm && (
            <div className="px-3.5 py-2.5 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
              {errorForm}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="asig-sup" className="block text-sm font-medium text-[#0F172A] mb-1">
                Supervisor *
              </label>
              <select
                id="asig-sup"
                required
                value={supervisorId}
                onChange={(e) => setSupervisorId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
              >
                {supervisores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre} {s.apellido} — {s.cargo}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="asig-func" className="block text-sm font-medium text-[#0F172A] mb-1">
                Funcionario *
              </label>
              <select
                id="asig-func"
                required
                value={funcionarioId}
                onChange={(e) => setFuncionarioId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
              >
                {funcionarios.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nombre} {f.apellido} — {f.cargo}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Cuantitativos */}
            <div className="border border-[#E2E8F0] rounded-md p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <p className="text-sm font-semibold text-[#0F172A]">Cuantitativos</p>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => seleccionarGrupo(quantCriterios.map((c) => c.id))}
                    className="text-[#0F4C5C] hover:underline cursor-pointer"
                  >
                    Todos
                  </button>
                  <button
                    type="button"
                    onClick={() => quitarGrupo(quantCriterios.map((c) => c.id))}
                    className="text-[#64748B] hover:underline cursor-pointer"
                  >
                    Ninguno
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                {quantCriterios.map((c) => (
                  <label
                    key={c.id}
                    className="flex items-start gap-2.5 text-sm cursor-pointer hover:bg-[#F8FAFC] p-1.5 -mx-1.5 rounded"
                  >
                    <input
                      type="checkbox"
                      checked={criterioIds.includes(c.id)}
                      onChange={() => toggleCriterio(c.id)}
                      className="mt-0.5 rounded border-[#CBD5E1] text-[#0F4C5C] focus:ring-[#0F4C5C]"
                    />
                    <span className="leading-snug">
                      <span className="font-medium text-[#0F172A]">{c.nombre}</span>
                      <span className="block text-xs text-[#64748B] tabular-nums">
                        Peso {c.peso}% · {c.origen === 'API_SIMULADA' ? 'API simulada' : 'Manual'}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Cualitativos */}
            <div className="border border-[#E2E8F0] rounded-md p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <p className="text-sm font-semibold text-[#0F172A]">Cualitativos</p>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => seleccionarGrupo(qualCriterios.map((c) => c.id))}
                    className="text-[#0F4C5C] hover:underline cursor-pointer"
                  >
                    Todos
                  </button>
                  <button
                    type="button"
                    onClick={() => quitarGrupo(qualCriterios.map((c) => c.id))}
                    className="text-[#64748B] hover:underline cursor-pointer"
                  >
                    Ninguno
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                {qualCriterios.map((c) => (
                  <label
                    key={c.id}
                    className="flex items-start gap-2.5 text-sm cursor-pointer hover:bg-[#F8FAFC] p-1.5 -mx-1.5 rounded"
                  >
                    <input
                      type="checkbox"
                      checked={criterioIds.includes(c.id)}
                      onChange={() => toggleCriterio(c.id)}
                      className="mt-0.5 rounded border-[#CBD5E1] text-[#0F4C5C] focus:ring-[#0F4C5C]"
                    />
                    <span className="leading-snug">
                      <span className="font-medium text-[#0F172A]">{c.nombre}</span>
                      <span className="block text-xs text-[#64748B] tabular-nums">
                        Peso {c.peso}% · Escala 1–10
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-[#E2E8F0] pt-4">
            <div className="flex items-center gap-3">
              <label htmlFor="asig-estado" className="text-sm font-medium text-[#0F172A]">
                Estado:
              </label>
              <select
                id="asig-estado"
                value={estado}
                onChange={(e) => setEstado(e.target.value as 'ACTIVA' | 'INACTIVA')}
                className="px-3 py-1.5 text-sm border border-[#CBD5E1] rounded-md bg-white"
              >
                <option value="ACTIVA">Activa</option>
                <option value="INACTIVA">Inactiva</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-sm font-medium text-[#475569] border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3945] cursor-pointer"
              >
                Guardar asignación ({criterioIds.length})
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
