import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Calendar, Info, Pencil, Plus, Save, Sparkles } from 'lucide-react';
import type {
  Area,
  Criterio,
  Empresa,
  FrecuenciaPeriodo,
  IntegracionSimulada,
  Periodo,
} from '../types/sesi';
import {
  FRECUENCIAS_PERIODO,
  calcularFechaFinPeriodo,
  esFechaISOVálida,
  obtenerMetaFrecuencia,
  sugerirNombrePeriodo,
} from '../utils/period';
import { Modal } from '../components/ui/Modal';
import { StatusRegistro } from '../components/ui/StatusLabel';

const MESES_CORTOS_ES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

function formatearFechaCortaES(fechaISO: string): string | null {
  if (!esFechaISOVálida(fechaISO)) return null;
  const [y, m, d] = fechaISO.split('-').map(Number);
  return `${String(d).padStart(2, '0')} ${MESES_CORTOS_ES[m - 1] ?? ''} ${y}`;
}

interface EmpresaViewProps {
  empresa: Empresa;
  areas: Area[];
  periodos: Periodo[];
  criterios: Criterio[];
  integraciones: IntegracionSimulada[];
  onGuardarEmpresa: (patch: Partial<Empresa>) => void;
  onGuardarArea: (payload: Omit<Area, 'id' | 'empresaId'> & { id?: string }) => void;
  onActualizarPeriodo: (payload: {
    periodoId: string;
    nombre: string;
    frecuencia: FrecuenciaPeriodo;
    fechaInicio: string;
  }) => void;
}

export function EmpresaView({
  empresa,
  areas,
  periodos,
  criterios,
  integraciones,
  onGuardarEmpresa,
  onGuardarArea,
  onActualizarPeriodo,
}: EmpresaViewProps) {
  const [form, setForm] = useState({
    nombre: empresa.nombre,
    identificacionFiscal: empresa.identificacionFiscal,
    sector: empresa.sector,
    direccion: empresa.direccion,
    correo: empresa.correo,
    telefono: empresa.telefono,
  });

  const periodoActivo = useMemo(
    () => periodos.find((p) => p.estado === 'ACTIVO') ?? periodos[0] ?? null,
    [periodos]
  );

  const [periodoForm, setPeriodoForm] = useState({
    nombre: periodoActivo?.nombre ?? '',
    frecuencia: (periodoActivo?.frecuencia ?? 'SEMESTRAL') as FrecuenciaPeriodo,
    fechaInicio: periodoActivo?.fechaInicio ?? '',
  });
  const [periodoError, setPeriodoError] = useState<string | null>(null);

  useEffect(() => {
    if (!periodoActivo) return;
    setPeriodoForm({
      nombre: periodoActivo.nombre,
      frecuencia: periodoActivo.frecuencia ?? 'SEMESTRAL',
      fechaInicio: periodoActivo.fechaInicio,
    });
    setPeriodoError(null);
  }, [periodoActivo]);

  const fechaFinCalculada = useMemo(() => {
    if (!esFechaISOVálida(periodoForm.fechaInicio)) return null;
    try {
      return calcularFechaFinPeriodo(periodoForm.fechaInicio, periodoForm.frecuencia);
    } catch {
      return null;
    }
  }, [periodoForm.fechaInicio, periodoForm.frecuencia]);

  const metaFrecuencia = obtenerMetaFrecuencia(periodoForm.frecuencia);

  const criteriosCuantitativosNoPorcentaje = useMemo(
    () =>
      criterios.filter(
        (c) =>
          c.estado === 'ACTIVO' &&
          c.tipo === 'CUANTITATIVO' &&
          c.unidad.trim() !== '%'
      ),
    [criterios]
  );

  const frecuenciaCambio =
    periodoActivo !== null &&
    periodoForm.frecuencia !== (periodoActivo.frecuencia ?? 'SEMESTRAL');

  const submitPeriodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!periodoActivo) return;
    if (!periodoForm.nombre.trim()) {
      setPeriodoError('El nombre del periodo es obligatorio.');
      return;
    }
    if (!esFechaISOVálida(periodoForm.fechaInicio)) {
      setPeriodoError('Ingrese una fecha de inicio válida (AAAA-MM-DD).');
      return;
    }
    setPeriodoError(null);
    onActualizarPeriodo({
      periodoId: periodoActivo.id,
      nombre: periodoForm.nombre.trim(),
      frecuencia: periodoForm.frecuencia,
      fechaInicio: periodoForm.fechaInicio,
    });
  };

  const [areaModalOpen, setAreaModalOpen] = useState(false);
  const [areaEdit, setAreaEdit] = useState<Area | null>(null);
  const [areaForm, setAreaForm] = useState({
    nombre: '',
    descripcion: '',
    estado: 'ACTIVO' as 'ACTIVO' | 'INACTIVO',
  });

  useEffect(() => {
    setForm({
      nombre: empresa.nombre,
      identificacionFiscal: empresa.identificacionFiscal,
      sector: empresa.sector,
      direccion: empresa.direccion,
      correo: empresa.correo,
      telefono: empresa.telefono,
    });
  }, [empresa]);

  const abrirNuevaArea = () => {
    setAreaEdit(null);
    setAreaForm({ nombre: '', descripcion: '', estado: 'ACTIVO' });
    setAreaModalOpen(true);
  };

  const abrirEditarArea = (area: Area) => {
    setAreaEdit(area);
    setAreaForm({
      nombre: area.nombre,
      descripcion: area.descripcion,
      estado: area.estado,
    });
    setAreaModalOpen(true);
  };

  const submitEmpresa = (e: React.FormEvent) => {
    e.preventDefault();
    onGuardarEmpresa(form);
  };

  const submitArea = (e: React.FormEvent) => {
    e.preventDefault();
    onGuardarArea({
      id: areaEdit?.id,
      ...areaForm,
    });
    setAreaModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#0F172A] tracking-tight">
            Gestión de empresa y áreas
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Información institucional aislada bajo identificador{' '}
            <span className="font-mono text-xs text-[#0F172A]">{empresa.id}</span>
          </p>
        </div>
      </div>

      {/* Datos de la empresa */}
      <form
        onSubmit={submitEmpresa}
        className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5"
      >
        <div className="border-b border-[#E2E8F0] pb-4">
          <h3 className="text-base font-semibold text-[#0F172A]">
            Datos de la organización
          </h3>
          <p className="text-xs text-[#64748B] mt-0.5">
            Solo el administrador de esta empresa puede actualizar esta información.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="e-nombre" className="block text-sm font-medium text-[#0F172A] mb-1">
              Razón social *
            </label>
            <input
              id="e-nombre"
              type="text"
              required
              value={form.nombre}
              onChange={(e) => setForm((p) => ({ ...p, nombre: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            />
          </div>
          <div>
            <label htmlFor="e-ruc" className="block text-sm font-medium text-[#0F172A] mb-1">
              Identificación fiscal (RUC / NIT)
            </label>
            <input
              id="e-ruc"
              type="text"
              value={form.identificacionFiscal}
              onChange={(e) =>
                setForm((p) => ({ ...p, identificacionFiscal: e.target.value }))
              }
              className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            />
          </div>
          <div>
            <label htmlFor="e-sector" className="block text-sm font-medium text-[#0F172A] mb-1">
              Sector
            </label>
            <input
              id="e-sector"
              type="text"
              value={form.sector}
              onChange={(e) => setForm((p) => ({ ...p, sector: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            />
          </div>
          <div>
            <label htmlFor="e-correo" className="block text-sm font-medium text-[#0F172A] mb-1">
              Correo de contacto
            </label>
            <input
              id="e-correo"
              type="email"
              value={form.correo}
              onChange={(e) => setForm((p) => ({ ...p, correo: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            />
          </div>
          <div>
            <label htmlFor="e-dir" className="block text-sm font-medium text-[#0F172A] mb-1">
              Dirección
            </label>
            <input
              id="e-dir"
              type="text"
              value={form.direccion}
              onChange={(e) => setForm((p) => ({ ...p, direccion: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            />
          </div>
          <div>
            <label htmlFor="e-tel" className="block text-sm font-medium text-[#0F172A] mb-1">
              Teléfono
            </label>
            <input
              id="e-tel"
              type="text"
              value={form.telefono}
              onChange={(e) => setForm((p) => ({ ...p, telefono: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3945] transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Guardar cambios de empresa
          </button>
        </div>
      </form>

      {/* Áreas de trabajo */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-[#0F172A]">Áreas de trabajo</h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Estructura organizacional para agrupar funcionarios y reportes.
            </p>
          </div>
          <button
            type="button"
            onClick={abrirNuevaArea}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3945] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Registrar área
          </button>
        </div>

        <div className="overflow-x-auto sesi-scroll">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                <th className="py-3 px-6">Área</th>
                <th className="py-3 px-4">Descripción</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-6 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {areas.map((area) => (
                <tr key={area.id} className="hover:bg-[#F8FAFC]">
                  <td className="py-3 px-6 font-medium text-[#0F172A]">{area.nombre}</td>
                  <td className="py-3 px-4 text-[#475569]">{area.descripcion || '—'}</td>
                  <td className="py-3 px-4">
                    <StatusRegistro estado={area.estado} />
                  </td>
                  <td className="py-3 px-6 text-right">
                    <button
                      type="button"
                      onClick={() => abrirEditarArea(area)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#475569] border border-[#CBD5E1] rounded hover:bg-white hover:text-[#0F172A] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Editar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Periodo activo y estructura de integraciones API futuras */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-lg p-6">
          <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4 mb-5">
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-[#0F172A] flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#0F4C5C] shrink-0" />
                Configuración del periodo activo
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Ajuste la duración y fechas del periodo vigente. Los registros creados previamente permanecen intactos.
              </p>
            </div>
            {periodoActivo && (
              <span className="text-xs font-medium text-[#15803D] whitespace-nowrap shrink-0 mt-0.5">
                {periodoActivo.estado === 'ACTIVO' ? 'Activo' : 'Cerrado'}
              </span>
            )}
          </div>

          {!periodoActivo ? (
            <p className="text-sm text-[#64748B] border border-dashed border-[#CBD5E1] rounded-md p-4">
              No hay un periodo registrado para esta organización.
            </p>
          ) : (
            <form onSubmit={submitPeriodo} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="periodo-frecuencia"
                    className="block text-sm font-medium text-[#0F172A] mb-1"
                  >
                    Frecuencia de evaluación *
                  </label>
                  <select
                    id="periodo-frecuencia"
                    value={periodoForm.frecuencia}
                    onChange={(e) => {
                      setPeriodoForm((p) => ({
                        ...p,
                        frecuencia: e.target.value as FrecuenciaPeriodo,
                      }));
                      setPeriodoError(null);
                    }}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
                  >
                    {FRECUENCIAS_PERIODO.map((freq) => (
                      <option key={freq.id} value={freq.id}>
                        {freq.etiqueta}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-[#64748B] mt-1">
                    {metaFrecuencia.descripcion}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="periodo-inicio"
                    className="block text-sm font-medium text-[#0F172A] mb-1"
                  >
                    Fecha de inicio *
                  </label>
                  <input
                    id="periodo-inicio"
                    type="date"
                    required
                    value={periodoForm.fechaInicio}
                    onChange={(e) => {
                      setPeriodoForm((p) => ({
                        ...p,
                        fechaInicio: e.target.value,
                      }));
                      setPeriodoError(null);
                    }}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
                  />
                  <p className="text-xs text-[#64748B] mt-1">
                    {formatearFechaCortaES(periodoForm.fechaInicio)
                      ? `Inicio: ${formatearFechaCortaES(periodoForm.fechaInicio)}`
                      : 'Selección manual del inicio del ciclo.'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                <div>
                  <label
                    htmlFor="periodo-nombre"
                    className="block text-sm font-medium text-[#0F172A] mb-1"
                  >
                    Nombre del periodo *
                  </label>
                  <input
                    id="periodo-nombre"
                    type="text"
                    required
                    value={periodoForm.nombre}
                    onChange={(e) => {
                      setPeriodoForm((p) => ({ ...p, nombre: e.target.value }));
                      setPeriodoError(null);
                    }}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setPeriodoForm((p) => ({
                        ...p,
                        nombre: sugerirNombrePeriodo(p.fechaInicio, p.frecuencia),
                      }))
                    }
                    className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[#0F4C5C] hover:text-[#0B3945] cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Usar nombre sugerido
                  </button>
                </div>

                <div>
                  <span className="block text-sm font-medium text-[#0F172A] mb-1">
                    Fecha de fin (calculada)
                  </span>
                  <div
                    id="periodo-fin-calculada"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A]"
                  >
                    {fechaFinCalculada ?? '—'}
                  </div>
                  <p className="text-xs text-[#64748B] mt-1">
                    {fechaFinCalculada && formatearFechaCortaES(fechaFinCalculada)
                      ? `Cierre: ${formatearFechaCortaES(fechaFinCalculada)} (inclusive)`
                      : 'Se calcula automáticamente de forma inclusive.'}
                  </p>
                </div>
              </div>

              {/* Aviso sobre metas cuantitativas */}
              <div
                role="note"
                className="flex items-start gap-2.5 p-3.5 bg-[#FFFBEB] border border-[#FDE68A] rounded-md text-xs text-[#92400E]"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
                <div className="space-y-1">
                  <p className="font-semibold">
                    Revise las metas de los criterios cuantitativos
                  </p>
                  <p className="leading-relaxed">
                    Al cambiar la duración del periodo
                    {frecuenciaCambio
                      ? ` de ${obtenerMetaFrecuencia(periodoActivo.frecuencia ?? 'SEMESTRAL').etiqueta} a ${metaFrecuencia.etiqueta}`
                      : ''}
                    , verifique que las metas de referencia en el módulo{' '}
                    <span className="font-medium">Criterios y modelo</span> sean
                    acordes al nuevo ciclo.
                    {criteriosCuantitativosNoPorcentaje.length > 0 && (
                      <>
                        {' '}
                        Actualmente hay{' '}
                        <span className="font-semibold tabular-nums">
                          {criteriosCuantitativosNoPorcentaje.length}
                        </span>{' '}
                        {criteriosCuantitativosNoPorcentaje.length === 1
                          ? 'criterio cuantitativo activo con unidad distinta a porcentaje'
                          : 'criterios cuantitativos activos con unidad distinta a porcentaje'}
                        .
                      </>
                    )}
                  </p>
                </div>
              </div>

              {/* Nota sobre preservación de datos e inconformidades */}
              <div className="flex items-start gap-2 text-xs text-[#475569]">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#64748B]" />
                <p className="leading-relaxed">
                  Las calificaciones, observaciones e inconformidades ya registradas se
                  mantienen en este periodo sin borrarse. Las inconformidades abiertas
                  permanecen abiertas hasta que el supervisor o administrador las cierre.
                </p>
              </div>

              {periodoError && (
                <p className="text-xs font-medium text-[#B91C1C]" role="alert">
                  {periodoError}
                </p>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3945] transition-colors cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  Guardar configuración del periodo
                </button>
              </div>
            </form>
          )}
        </section>

        <section className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-lg p-6">
          <h3 className="text-base font-semibold text-[#0F172A]">
            Conectores API (preparación futura)
          </h3>
          <p className="text-xs text-[#64748B] mt-0.5 mb-4">
            Estructura prevista para alimentación automática de indicadores cuantitativos. En esta demostración los valores se simulan localmente.
          </p>
          {integraciones.length === 0 ? (
            <p className="text-sm text-[#64748B] border border-dashed border-[#CBD5E1] rounded-md p-4">
              Sin conectores configurados. Los indicadores se ingresan manualmente.
            </p>
          ) : (
            <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-md">
              {integraciones.map((int) => (
                <div key={int.id} className="px-4 py-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-[#0F172A]">{int.nombre}</p>
                    <span className="text-xs font-medium text-[#0F4C5C]">Simulada</span>
                  </div>
                  <p className="text-xs font-mono text-[#64748B] mt-0.5 truncate">
                    {int.endpointSimulado}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <Modal
        open={areaModalOpen}
        onClose={() => setAreaModalOpen(false)}
        title={areaEdit ? 'Editar área de trabajo' : 'Registrar área de trabajo'}
        size="md"
      >
        <form onSubmit={submitArea} className="space-y-4">
          <div>
            <label htmlFor="area-nombre" className="block text-sm font-medium text-[#0F172A] mb-1">
              Nombre del área *
            </label>
            <input
              id="area-nombre"
              type="text"
              required
              value={areaForm.nombre}
              onChange={(e) => setAreaForm((p) => ({ ...p, nombre: e.target.value }))}
              placeholder="Ej. Finanzas y Contabilidad"
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            />
          </div>
          <div>
            <label htmlFor="area-desc" className="block text-sm font-medium text-[#0F172A] mb-1">
              Descripción
            </label>
            <textarea
              id="area-desc"
              rows={3}
              value={areaForm.descripcion}
              onChange={(e) => setAreaForm((p) => ({ ...p, descripcion: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            />
          </div>
          <div>
            <label htmlFor="area-estado" className="block text-sm font-medium text-[#0F172A] mb-1">
              Estado
            </label>
            <select
              id="area-estado"
              value={areaForm.estado}
              onChange={(e) =>
                setAreaForm((p) => ({
                  ...p,
                  estado: e.target.value as 'ACTIVO' | 'INACTIVO',
                }))
              }
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            >
              <option value="ACTIVO">Activo</option>
              <option value="INACTIVO">Inactivo</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAreaModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#475569] border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3945] cursor-pointer"
            >
              {areaEdit ? 'Actualizar área' : 'Crear área'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
