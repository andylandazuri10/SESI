import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, ClipboardCheck, MessageSquareWarning } from 'lucide-react';
import type {
  Area,
  AsignacionSupervision,
  Criterio,
  Empresa,
  Evaluacion,
  Inconformidad,
  ModuloId,
  ResultadoConsolidadoFuncionario,
  SessionContext,
  Usuario,
} from '../types/sesi';
import { formatearNota } from '../utils/scoring';
import { StatusEvaluacion } from '../components/ui/StatusLabel';

interface DashboardViewProps {
  session: SessionContext;
  empresa: Empresa;
  usuario: Usuario;
  periodoNombre: string;
  areas: Area[];
  funcionarios: Usuario[];
  supervisores: Usuario[];
  criterios: Criterio[];
  asignaciones: AsignacionSupervision[];
  evaluaciones: Evaluacion[];
  inconformidades: Inconformidad[];
  resultadosPorFuncionario: Map<string, ResultadoConsolidadoFuncionario>;
  onNavigate: (modulo: ModuloId) => void;
}

export function DashboardView({
  session,
  empresa,
  usuario,
  periodoNombre,
  areas,
  funcionarios,
  supervisores,
  asignaciones,
  evaluaciones,
  inconformidades,
  resultadosPorFuncionario,
  onNavigate,
}: DashboardViewProps) {
  const usuariosById = new Map<string, Usuario>();
  for (const u of [...funcionarios, ...supervisores]) {
    usuariosById.set(u.id, u);
  }
  usuariosById.set(usuario.id, usuario);

  const areaById = new Map(areas.map((a) => [a.id, a]));

  const resultadosValidos = Array.from(resultadosPorFuncionario.values()).filter(
    (r) => r.notaFinal !== null
  );
  const promedioGeneral =
    resultadosValidos.length > 0
      ? resultadosValidos.reduce((acc, r) => acc + (r.notaFinal ?? 0), 0) /
        resultadosValidos.length
      : null;

  const evalCompletadas = evaluaciones.filter((e) => e.estado === 'COMPLETADA').length;
  const evalPendientes = evaluaciones.filter((e) => e.estado === 'PENDIENTE').length;
  const evalReclamadas = evaluaciones.filter((e) => e.estado === 'RECLAMADA').length;
  const incAbiertas = inconformidades.filter(
    (i) => i.estado === 'PENDIENTE' || i.estado === 'EN_REVISION'
  ).length;

  // Datos por área para Admin
  const datosPorArea = areas
    .filter((a) => a.estado === 'ACTIVO')
    .map((area) => {
      const funcsArea = funcionarios.filter((f) => f.areaId === area.id);
      const notasCuant: number[] = [];
      const notasCual: number[] = [];
      const notasFin: number[] = [];

      for (const f of funcsArea) {
        const res = resultadosPorFuncionario.get(f.id);
        if (!res) continue;
        if (res.notaCuantitativa !== null) notasCuant.push(res.notaCuantitativa);
        if (res.notaCualitativa !== null) notasCual.push(res.notaCualitativa);
        if (res.notaFinal !== null) notasFin.push(res.notaFinal);
      }
      const avg = (arr: number[]) =>
        arr.length > 0
          ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2))
          : 0;

      return {
        area: area.nombre.split(' ')[0],
        nombreCompleto: area.nombre,
        Cuantitativo: avg(notasCuant),
        Cualitativo: avg(notasCual),
        Consolidado: avg(notasFin),
      };
    })
    .filter((d) => d.Consolidado > 0 || d.Cuantitativo > 0 || d.Cualitativo > 0);

  // Datos por funcionario asignado para Supervisor
  const datosPorFuncionario = funcionarios.map((f) => {
    const res = resultadosPorFuncionario.get(f.id);
    return {
      nombre: f.nombre,
      Cuantitativo: res?.notaCuantitativa ?? 0,
      Cualitativo: res?.notaCualitativa ?? 0,
      Consolidado: res?.notaFinal ?? 0,
    };
  });

  // Datos personales para Funcionario
  const miResultado = resultadosPorFuncionario.get(usuario.id);
  const datosFuncionarioCriterios = (miResultado?.detallesPorCriterio ?? []).map((d) => ({
    criterio: d.criterioNombre.length > 16 ? `${d.criterioNombre.slice(0, 15)}…` : d.criterioNombre,
    nota: d.valorNormalizado10,
    tipo: d.tipo === 'CUANTITATIVO' ? 'Cuantitativo' : 'Cualitativo',
  }));

  const ultimasEvaluaciones = [...evaluaciones]
    .sort((a, b) => (b.fechaEvaluacion ?? b.fechaCreacion).localeCompare(a.fechaEvaluacion ?? a.fechaCreacion))
    .slice(0, 5);

  const datosComparativa =
    session.rol === 'ADMIN'
      ? datosPorArea.map((d) => ({
          etiqueta: d.area,
          Cuantitativo: d.Cuantitativo,
          Cualitativo: d.Cualitativo,
          Consolidado: d.Consolidado,
        }))
      : datosPorFuncionario.map((d) => ({
          etiqueta: d.nombre,
          Cuantitativo: d.Cuantitativo,
          Cualitativo: d.Cualitativo,
          Consolidado: d.Consolidado,
        }));

  const hasChartData =
    session.rol === 'FUNCIONARIO'
      ? datosFuncionarioCriterios.length > 0
      : datosComparativa.length > 0;

  return (
    <div className="space-y-6">
      {/* Encabezado contextual */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#64748B]">
            {periodoNombre} · Modelo híbrido {empresa.pesoCuantitativo}% cuantitativo /{' '}
            {empresa.pesoCualitativo}% cualitativo
          </p>
          <h2 className="mt-1 text-2xl font-bold text-[#0F172A] tracking-tight">
            Hola, {usuario.nombre} {usuario.apellido}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {session.rol === 'ADMIN' && (
            <button
              type="button"
              onClick={() => onNavigate('asignaciones')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3945] transition-colors whitespace-nowrap cursor-pointer"
            >
              Gestionar asignaciones
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
          {session.rol === 'SUPERVISOR' && (
            <button
              type="button"
              onClick={() => onNavigate('evaluaciones')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3945] transition-colors whitespace-nowrap cursor-pointer"
            >
              <ClipboardCheck className="w-4 h-4" />
              Realizar evaluación
            </button>
          )}
          {session.rol === 'FUNCIONARIO' && (
            <button
              type="button"
              onClick={() => onNavigate('inconformidades')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3945] transition-colors whitespace-nowrap cursor-pointer"
            >
              <MessageSquareWarning className="w-4 h-4" />
              Mis inconformidades
            </button>
          )}
        </div>
      </section>

      {/* Franja de indicadores principales (una sola elevación plana) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-[#E2E8F0] rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F0]">
        {session.rol === 'FUNCIONARIO' ? (
          <>
            <div className="p-5">
              <p className="text-xs font-medium text-[#64748B]">Resultado consolidado</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#0F4C5C] tabular-nums">
                {formatearNota(miResultado?.notaFinal ?? null, ' / 10')}
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                {miResultado?.nivelDesempeno ?? 'Sin evaluar'}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#64748B]">
                Cuantitativo ({empresa.pesoCuantitativo}%)
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                {formatearNota(miResultado?.notaCuantitativa ?? null)}
              </p>
              <p className="mt-1 text-xs text-[#64748B]">Indicadores numéricos</p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#64748B]">
                Cualitativo ({empresa.pesoCualitativo}%)
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                {formatearNota(miResultado?.notaCualitativa ?? null)}
              </p>
              <p className="mt-1 text-xs text-[#64748B]">Competencias 1–10</p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#64748B]">Criterios evaluados</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                {miResultado?.criteriosEvaluados ?? 0} / {miResultado?.criteriosAsignadosTotal ?? 0}
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                {incAbiertas} inconformidad{incAbiertas === 1 ? '' : 'es'} abierta{incAbiertas === 1 ? '' : 's'}
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="p-5">
              <p className="text-xs font-medium text-[#64748B]">
                {session.rol === 'ADMIN' ? 'Promedio organizacional' : 'Promedio de mis asignados'}
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#0F4C5C] tabular-nums">
                {formatearNota(promedioGeneral, ' / 10')}
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                {resultadosValidos.length} con calificación
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#64748B]">
                {session.rol === 'ADMIN' ? 'Funcionarios activos' : 'Funcionarios asignados'}
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                {funcionarios.filter((f) => f.estado === 'ACTIVO').length}
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                {session.rol === 'ADMIN'
                  ? `${supervisores.filter((s) => s.estado === 'ACTIVO').length} supervisores activos`
                  : `${asignaciones.reduce((acc, a) => acc + a.criterioIds.length, 0)} criterios asignados en total`}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#64748B]">Evaluaciones</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                {evalCompletadas}
                <span className="text-sm font-normal text-[#64748B]">
                  {' '}/ {evaluaciones.length}
                </span>
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                {evalPendientes} pendiente{evalPendientes === 1 ? '' : 's'} · {evalReclamadas} reclamada{evalReclamadas === 1 ? '' : 's'}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#64748B]">Reclamos abiertos</p>
              <p
                className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
                  incAbiertas > 0 ? 'text-[#B45309]' : 'text-[#0F172A]'
                }`}
              >
                {incAbiertas}
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                {inconformidades.length} registrados en total
              </p>
            </div>
          </>
        )}
      </section>

      {/* Gráfico principal + Resumen lateral */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-lg p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="text-base font-semibold text-[#0F172A]">
                {session.rol === 'ADMIN'
                  ? 'Desempeño promedio por área'
                  : session.rol === 'SUPERVISOR'
                    ? 'Calificaciones de funcionarios asignados'
                    : 'Calificación por criterio evaluado'}
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Escala normalizada de 0 a 10 puntos
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('resultados')}
              className="text-xs font-medium text-[#0F4C5C] hover:underline whitespace-nowrap cursor-pointer"
            >
              Ver detalle completo
            </button>
          </div>

          {!hasChartData ? (
            <div className="flex-1 min-h-[260px] flex items-center justify-center border border-dashed border-[#CBD5E1] rounded-md p-6 text-center text-sm text-[#64748B]">
              Aún no hay evaluaciones completadas para graficar en este periodo.
            </div>
          ) : (
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                {session.rol === 'FUNCIONARIO' ? (
                  <BarChart
                    data={datosFuncionarioCriterios}
                    margin={{ top: 8, right: 16, left: -12, bottom: 24 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="criterio"
                      tick={{ fontSize: 11, fill: '#475569' }}
                      angle={-20}
                      textAnchor="end"
                      height={54}
                    />
                    <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: '#475569' }} />
                    <Tooltip
                      cursor={{ fill: '#F1F5F9', opacity: 0.7 }}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E2E8F0',
                        borderRadius: '6px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="nota"
                      name="Nota (0–10)"
                      fill="#0F4C5C"
                      maxBarSize={44}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                ) : (
                  <BarChart
                    data={datosComparativa}
                    margin={{ top: 8, right: 16, left: -12, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="etiqueta"
                      tick={{ fontSize: 12, fill: '#475569' }}
                    />
                    <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: '#475569' }} />
                    <Tooltip
                      cursor={{ fill: '#F1F5F9', opacity: 0.7 }}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E2E8F0',
                        borderRadius: '6px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                    <Bar
                      dataKey="Cuantitativo"
                      name={`Cuantitativo (${empresa.pesoCuantitativo}%)`}
                      fill="#0F4C5C"
                      maxBarSize={56}
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="Cualitativo"
                      name={`Cualitativo (${empresa.pesoCualitativo}%)`}
                      fill="#64748B"
                      maxBarSize={56}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-lg p-6 flex flex-col justify-between gap-5">
          <div>
            <h3 className="text-base font-semibold text-[#0F172A]">
              Estado del proceso
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Resumen operativo para su rol
            </p>

            <dl className="mt-5 divide-y divide-[#E2E8F0] text-sm">
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#475569]">Completadas</dt>
                <dd className="font-mono font-semibold text-[#15803D] tabular-nums">
                  {evalCompletadas}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#475569]">Pendientes</dt>
                <dd className="font-mono font-semibold text-[#B45309] tabular-nums">
                  {evalPendientes}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#475569]">En reclamo</dt>
                <dd className="font-mono font-semibold text-[#B91C1C] tabular-nums">
                  {evalReclamadas}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#475569]">Asignaciones activas</dt>
                <dd className="font-mono font-semibold text-[#0F172A] tabular-nums">
                  {asignaciones.filter((a) => a.estado === 'ACTIVA').length}
                </dd>
              </div>
            </dl>
          </div>

          <div className="border-t border-[#E2E8F0] pt-4">
            <p className="text-xs text-[#64748B] leading-relaxed">
              {session.rol === 'ADMIN' &&
                'Los resultados se recalculan automáticamente cuando actualiza ponderaciones o fórmulas del modelo.'}
              {session.rol === 'SUPERVISOR' &&
                'Solo se listan los funcionarios y criterios expresamente asignados por el administrador de su empresa.'}
              {session.rol === 'FUNCIONARIO' &&
                'Su perfil es de solo lectura sobre las notas. Puede registrar comentarios o reclamos en cualquier evaluación completada.'}
            </p>
          </div>
        </div>
      </section>

      {/* Tabla de evaluaciones recientes */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-4">
          <h3 className="text-base font-semibold text-[#0F172A]">
            Evaluaciones recientes
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('evaluaciones')}
            className="text-xs font-medium text-[#0F4C5C] hover:underline whitespace-nowrap cursor-pointer"
          >
            Ir a Evaluaciones
          </button>
        </div>

        {ultimasEvaluaciones.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748B]">
            No existen evaluaciones registradas todavía.
          </div>
        ) : (
          <div className="overflow-x-auto sesi-scroll">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="py-3 px-6">Funcionario</th>
                  <th className="py-3 px-4">Supervisor</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Cuantitativo</th>
                  <th className="py-3 px-4 text-right">Cualitativo</th>
                  <th className="py-3 px-6 text-right">Resultado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {ultimasEvaluaciones.map((ev) => {
                  const func = usuariosById.get(ev.funcionarioId);
                  const sup = usuariosById.get(ev.supervisorId);
                  const area = func ? areaById.get(func.areaId) : undefined;
                  return (
                    <tr key={ev.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-3 px-6">
                        <p className="font-medium text-[#0F172A]">
                          {func ? `${func.nombre} ${func.apellido}` : '—'}
                        </p>
                        <p className="text-xs text-[#64748B]">{area?.nombre ?? 'General'}</p>
                      </td>
                      <td className="py-3 px-4 text-[#475569]">
                        {sup ? `${sup.nombre} ${sup.apellido}` : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <StatusEvaluacion estado={ev.estado} />
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#475569] whitespace-nowrap">
                        {formatearNota(ev.notaCuantitativa)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#475569] whitespace-nowrap">
                        {formatearNota(ev.notaCualitativa)}
                      </td>
                      <td className="py-3 px-6 text-right font-mono font-semibold tabular-nums text-[#0F172A] whitespace-nowrap">
                        {formatearNota(ev.notaConsolidada, ' / 10')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
