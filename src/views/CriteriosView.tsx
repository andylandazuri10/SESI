import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import type {
  Criterio,
  Empresa,
  FormulaNormalizacion,
  OrigenDato,
  TipoCriterio,
} from '../types/sesi';
import { FORMULA_LABELS, sumarPesosPorTipo } from '../utils/scoring';
import { Modal } from '../components/ui/Modal';
import { StatusRegistro } from '../components/ui/StatusLabel';

interface CriteriosViewProps {
  empresa: Empresa;
  criterios: Criterio[];
  onGuardarCriterio: (
    payload: Omit<Criterio, 'id' | 'empresaId'> & { id?: string }
  ) => void;
  onEliminarCriterio: (id: string) => void;
  onGuardarModelo: (
    formula: FormulaNormalizacion,
    pesoCuantitativo: number,
    pesoCualitativo: number,
    notasMetodologia: string
  ) => void;
}

export function CriteriosView({
  empresa,
  criterios,
  onGuardarCriterio,
  onEliminarCriterio,
  onGuardarModelo,
}: CriteriosViewProps) {
  const [tab, setTab] = useState<'TODOS' | TipoCriterio>('TODOS');
  const [modalOpen, setModalOpen] = useState(false);
  const [editando, setEditando] = useState<Criterio | null>(null);
  const [errorForm, setErrorForm] = useState<string | null>(null);

  const [pesoCuant, setPesoCuant] = useState(empresa.pesoCuantitativo);
  const [pesoCual, setPesoCual] = useState(empresa.pesoCualitativo);
  const [formula, setFormula] = useState<FormulaNormalizacion>(
    empresa.formulaNormalizacion
  );
  const [notasMet, setNotasMet] = useState(empresa.notasMetodologia);

  useEffect(() => {
    setPesoCuant(empresa.pesoCuantitativo);
    setPesoCual(empresa.pesoCualitativo);
    setFormula(empresa.formulaNormalizacion);
    setNotasMet(empresa.notasMetodologia);
  }, [empresa]);

  const [form, setForm] = useState({
    nombre: '',
    descripcion: '',
    tipo: 'CUANTITATIVO' as TipoCriterio,
    peso: 25,
    origen: 'MANUAL' as OrigenDato,
    unidad: '%',
    metaReferencia: 100,
    formulaDescripcion: '',
    estado: 'ACTIVO' as 'ACTIVO' | 'INACTIVO',
  });

  const sumaCuant = sumarPesosPorTipo(criterios, 'CUANTITATIVO');
  const sumaCual = sumarPesosPorTipo(criterios, 'CUALITATIVO');
  const filtrados =
    tab === 'TODOS' ? criterios : criterios.filter((c) => c.tipo === tab);

  const abrirNuevo = () => {
    setEditando(null);
    setErrorForm(null);
    setForm({
      nombre: '',
      descripcion: '',
      tipo: tab === 'CUALITATIVO' ? 'CUALITATIVO' : 'CUANTITATIVO',
      peso: 20,
      origen: 'MANUAL',
      unidad: tab === 'CUALITATIVO' ? 'pts' : '%',
      metaReferencia: tab === 'CUALITATIVO' ? 10 : 100,
      formulaDescripcion: '',
      estado: 'ACTIVO',
    });
    setModalOpen(true);
  };

  const abrirEditar = (c: Criterio) => {
    setEditando(c);
    setErrorForm(null);
    setForm({
      nombre: c.nombre,
      descripcion: c.descripcion,
      tipo: c.tipo,
      peso: c.peso,
      origen: c.origen,
      unidad: c.unidad,
      metaReferencia: c.metaReferencia,
      formulaDescripcion: c.formulaDescripcion,
      estado: c.estado,
    });
    setModalOpen(true);
  };

  const handleSubmitCriterio = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorForm(null);
    try {
      onGuardarCriterio({
        id: editando?.id,
        ...form,
      });
      setModalOpen(false);
    } catch (err) {
      setErrorForm(err instanceof Error ? err.message : 'Error al guardar el criterio.');
    }
  };

  const handleGuardarModelo = (e: React.FormEvent) => {
    e.preventDefault();
    onGuardarModelo(formula, Number(pesoCuant), Number(pesoCual), notasMet);
  };

  const sumaModelo = Number(pesoCuant) + Number(pesoCual);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#0F172A] tracking-tight">
            Criterios, ponderaciones y modelo
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Configure los indicadores cuantitativos y cualitativos propios de su organización y documente la fórmula aplicada.
          </p>
        </div>
        <button
          type="button"
          onClick={abrirNuevo}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3945] transition-colors whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nuevo criterio
        </button>
      </div>

      {/* Configuración global del modelo híbrido 60/40 */}
      <form
        onSubmit={handleGuardarModelo}
        className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <div>
            <h3 className="text-base font-semibold text-[#0F172A]">
              Ponderación global y fórmula documentada
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Los supuestos de cálculo son editables y se aplican automáticamente a todas las evaluaciones de la empresa.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-medium tabular-nums ${
              sumaModelo === 100 ? 'text-[#15803D]' : 'text-[#B91C1C]'
            }`}
          >
            {sumaModelo === 100 ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <AlertCircle className="w-4 h-4" />
            )}
            Suma global: {sumaModelo}%
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-3">
            <label htmlFor="peso-cuant" className="block text-sm font-medium text-[#0F172A] mb-1">
              Peso cuantitativo (%)
            </label>
            <input
              id="peso-cuant"
              type="number"
              min={0}
              max={100}
              value={pesoCuant}
              onChange={(e) => {
                const v = Number(e.target.value);
                setPesoCuant(v);
                if (Number.isFinite(v) && v >= 0 && v <= 100) {
                  setPesoCual(100 - v);
                }
              }}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            />
          </div>
          <div className="md:col-span-3">
            <label htmlFor="peso-cual" className="block text-sm font-medium text-[#0F172A] mb-1">
              Peso cualitativo (%)
            </label>
            <input
              id="peso-cual"
              type="number"
              min={0}
              max={100}
              value={pesoCual}
              onChange={(e) => setPesoCual(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            />
          </div>
          <div className="md:col-span-6">
            <label htmlFor="formula-norm" className="block text-sm font-medium text-[#0F172A] mb-1">
              Fórmula de normalización cuantitativa (a escala 0–10)
            </label>
            <select
              id="formula-norm"
              value={formula}
              onChange={(e) => setFormula(e.target.value as FormulaNormalizacion)}
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            >
              {(Object.keys(FORMULA_LABELS) as FormulaNormalizacion[]).map((key) => (
                <option key={key} value={key}>
                  {FORMULA_LABELS[key].titulo}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-[#64748B]">
              <span className="font-mono text-[#0F4C5C]">{FORMULA_LABELS[formula].expresion}</span>
              {' — '}
              {FORMULA_LABELS[formula].descripcion}
            </p>
          </div>
        </div>

        <div>
          <label htmlFor="notas-met" className="block text-sm font-medium text-[#0F172A] mb-1">
            Documentación de supuestos del modelo
          </label>
          <textarea
            id="notas-met"
            rows={2}
            value={notasMet}
            onChange={(e) => setNotasMet(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-[#64748B]">
            Nota: Cuando los pesos internos de criterios activos no suman 100%, el motor aplica normalización proporcional automática.
          </p>
          <button
            type="submit"
            disabled={sumaModelo !== 100}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3945] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Aplicar y recalcular
          </button>
        </div>
      </form>

      {/* Resumen de pesos por componente */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-lg px-5 py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#0F172A]">
              Componente cuantitativo ({empresa.pesoCuantitativo}%)
            </p>
            <p className="text-xs text-[#64748B] mt-0.5">
              {criterios.filter((c) => c.tipo === 'CUANTITATIVO' && c.estado === 'ACTIVO').length} criterios activos
            </p>
          </div>
          <span
            className={`font-mono text-lg font-semibold tabular-nums ${
              sumaCuant === 100 ? 'text-[#15803D]' : 'text-[#B45309]'
            }`}
          >
            {sumaCuant}%
          </span>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-lg px-5 py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#0F172A]">
              Componente cualitativo ({empresa.pesoCualitativo}%)
            </p>
            <p className="text-xs text-[#64748B] mt-0.5">
              {criterios.filter((c) => c.tipo === 'CUALITATIVO' && c.estado === 'ACTIVO').length} criterios activos
            </p>
          </div>
          <span
            className={`font-mono text-lg font-semibold tabular-nums ${
              sumaCual === 100 ? 'text-[#15803D]' : 'text-[#B45309]'
            }`}
          >
            {sumaCual}%
          </span>
        </div>
      </div>

      {/* Tabla de criterios con segmented tabs */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-6 py-3.5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-md">
            {(
              [
                ['TODOS', 'Todos'],
                ['CUANTITATIVO', 'Cuantitativos'],
                ['CUALITATIVO', 'Cualitativos'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  tab === key
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="text-xs text-[#64748B] tabular-nums">
            {filtrados.length} criterio{filtrados.length === 1 ? '' : 's'}
          </p>
        </div>

        {filtrados.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">
            No hay criterios registrados en esta categoría.
          </div>
        ) : (
          <div className="overflow-x-auto sesi-scroll">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="py-3 px-6">Criterio</th>
                  <th className="py-3 px-4">Tipo</th>
                  <th className="py-3 px-4">Origen</th>
                  <th className="py-3 px-4 text-right">Meta</th>
                  <th className="py-3 px-4 text-right">Peso</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-6 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtrados.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-6 max-w-md">
                      <p className="font-medium text-[#0F172A]">{c.nombre}</p>
                      <p className="text-xs text-[#64748B] mt-0.5 line-clamp-1">
                        {c.descripcion || c.formulaDescripcion}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-[#475569] whitespace-nowrap">
                      {c.tipo === 'CUANTITATIVO' ? 'Cuantitativo' : 'Cualitativo'}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#475569] whitespace-nowrap">
                      {c.origen === 'API_SIMULADA' ? 'API simulada' : 'Manual'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#475569] whitespace-nowrap">
                      {c.metaReferencia} {c.unidad}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#0F172A]">
                      {c.peso}%
                    </td>
                    <td className="py-3 px-4">
                      <StatusRegistro estado={c.estado} />
                    </td>
                    <td className="py-3 px-6">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => abrirEditar(c)}
                          aria-label={`Editar criterio ${c.nombre}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#475569] border border-[#CBD5E1] rounded hover:bg-white hover:text-[#0F172A] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => onEliminarCriterio(c.id)}
                          aria-label={`Eliminar criterio ${c.nombre}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#B91C1C] border border-[#FECACA] rounded hover:bg-[#FEF2F2] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editando ? 'Editar criterio de evaluación' : 'Nuevo criterio de evaluación'}
        subtitle="Si un criterio ya fue usado en evaluaciones, al eliminarlo se desactivará para preservar el histórico."
      >
        <form onSubmit={handleSubmitCriterio} className="space-y-4">
          {errorForm && (
            <div className="px-3.5 py-2.5 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
              {errorForm}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="crit-nombre" className="block text-sm font-medium text-[#0F172A] mb-1">
                Nombre del criterio *
              </label>
              <input
                id="crit-nombre"
                type="text"
                required
                value={form.nombre}
                onChange={(e) => setForm((p) => ({ ...p, nombre: e.target.value }))}
                placeholder="Ej. Resolución de incidencias"
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
              />
            </div>
            <div>
              <label htmlFor="crit-tipo" className="block text-sm font-medium text-[#0F172A] mb-1">
                Componente *
              </label>
              <select
                id="crit-tipo"
                value={form.tipo}
                onChange={(e) => {
                  const nuevoTipo = e.target.value as TipoCriterio;
                  setForm((p) => ({
                    ...p,
                    tipo: nuevoTipo,
                    origen: nuevoTipo === 'CUALITATIVO' ? 'MANUAL' : p.origen,
                    unidad: nuevoTipo === 'CUALITATIVO' ? 'pts' : '%',
                    metaReferencia: nuevoTipo === 'CUALITATIVO' ? 10 : 100,
                  }));
                }}
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
              >
                <option value="CUANTITATIVO">Cuantitativo</option>
                <option value="CUALITATIVO">Cualitativo (escala 1–10)</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="crit-desc" className="block text-sm font-medium text-[#0F172A] mb-1">
              Descripción
            </label>
            <textarea
              id="crit-desc"
              rows={2}
              value={form.descripcion}
              onChange={(e) => setForm((p) => ({ ...p, descripcion: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="crit-peso" className="block text-sm font-medium text-[#0F172A] mb-1">
                Peso interno (%) *
              </label>
              <input
                id="crit-peso"
                type="number"
                required
                min={1}
                max={100}
                value={form.peso}
                onChange={(e) => setForm((p) => ({ ...p, peso: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
              />
            </div>

            {form.tipo === 'CUANTITATIVO' ? (
              <>
                <div>
                  <label htmlFor="crit-meta" className="block text-sm font-medium text-[#0F172A] mb-1">
                    Meta referencia *
                  </label>
                  <input
                    id="crit-meta"
                    type="number"
                    required
                    min={1}
                    step="0.1"
                    value={form.metaReferencia}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, metaReferencia: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
                  />
                </div>
                <div>
                  <label htmlFor="crit-unidad" className="block text-sm font-medium text-[#0F172A] mb-1">
                    Unidad
                  </label>
                  <input
                    id="crit-unidad"
                    type="text"
                    value={form.unidad}
                    onChange={(e) => setForm((p) => ({ ...p, unidad: e.target.value }))}
                    placeholder="%, hrs, tickets"
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
                  />
                </div>
              </>
            ) : (
              <div className="sm:col-span-2 flex items-end pb-2">
                <p className="text-xs text-[#64748B]">
                  Los criterios cualitativos se califican siempre en escala de 1 a 10 puntos con observaciones.
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {form.tipo === 'CUANTITATIVO' && (
              <div>
                <label htmlFor="crit-origen" className="block text-sm font-medium text-[#0F172A] mb-1">
                  Origen del indicador
                </label>
                <select
                  id="crit-origen"
                  value={form.origen}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, origen: e.target.value as OrigenDato }))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white"
                >
                  <option value="MANUAL">Ingreso manual</option>
                  <option value="API_SIMULADA">API simulada (futura integración)</option>
                </select>
              </div>
            )}
            <div>
              <label htmlFor="crit-estado" className="block text-sm font-medium text-[#0F172A] mb-1">
                Estado
              </label>
              <select
                id="crit-estado"
                value={form.estado}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    estado: e.target.value as 'ACTIVO' | 'INACTIVO',
                  }))
                }
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white"
              >
                <option value="ACTIVO">Activo</option>
                <option value="INACTIVO">Inactivo</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="crit-formula" className="block text-sm font-medium text-[#0F172A] mb-1">
              Descripción de la fórmula / supuesto
            </label>
            <input
              id="crit-formula"
              type="text"
              value={form.formulaDescripcion}
              onChange={(e) =>
                setForm((p) => ({ ...p, formulaDescripcion: e.target.value }))
              }
              placeholder="Ej. (Entregas a tiempo / Total entregas) × 100"
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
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
              {editando ? 'Actualizar criterio' : 'Guardar criterio'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
