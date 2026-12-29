import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  Area,
  Empresa,
  ResultadoConsolidadoFuncionario,
  SessionContext,
  Usuario,
} from '../types/sesi';
import { FORMULA_LABELS, formatearNota } from '../utils/scoring';

interface ResultadosViewProps {
  session: SessionContext;
  empresa: Empresa;
  areas: Area[];
  funcionarios: Usuario[];
  supervisores: Usuario[];
  resultadosPorFuncionario: Map<string, ResultadoConsolidadoFuncionario>;
}

export function ResultadosView({
  session,
  empresa,
  areas,
  funcionarios,
  supervisores,
  resultadosPorFuncionario,
}: ResultadosViewProps) {
  const [selectedFuncId, setSelectedFuncId] = useState<string>(
    session.rol === 'FUNCIONARIO'
      ? session.usuarioId
      : funcionarios[0]?.id ?? ''
  );

  const areaMap = useMemo(() => new Map(areas.map((a) => [a.id, a])), [areas]);
  const supMap = useMemo(() => new Map(supervisores.map((s) => [s.id, s])), [supervisores]);

  const activoFuncId =
    session.rol === 'FUNCIONARIO'
      ? session.usuarioId
      : funcionarios.some((f) => f.id === selectedFuncId)
        ? selectedFuncId
        : funcionarios[0]?.id ?? '';

  const resultadoSeleccionado = activoFuncId
    ? resultadosPorFuncionario.get(activoFuncId)
    : undefined;
  const funcionarioSeleccionado = funcionarios.find((f) => f.id === activoFuncId);

  const chartData = (resultadoSeleccionado?.detallesPorCriterio ?? []).map((d) => ({
    nombre:
      d.criterioNombre.length > 22
        ? `${d.criterioNombre.slice(0, 21)}…`
        : d.criterioNombre,
    nota: d.valorNormalizado10,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-[#0F172A] tracking-tight">
          Resultados consolidados
        </h2>
        <p className="mt-1 text-sm text-[#64748B]">
          Consolidado híbrido: {empresa.pesoCuantitativo}% cuantitativo +{' '}
          {empresa.pesoCualitativo}% cualitativo · Fórmula:{' '}
          <span className="font-mono text-xs text-[#0F172A]">
            {FORMULA_LABELS[empresa.formulaNormalizacion].expresion}
          </span>
        </p>
      </div>

      {/* Tabla consolidada (solo Admin y Supervisor) */}
      {session.rol !== 'FUNCIONARIO' && (
        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8F0]">
            <h3 className="text-base font-semibold text-[#0F172A]">
              {session.rol === 'ADMIN'
                ? 'Resultados por funcionario (todos los supervisores consolidados)'
                : 'Resultados de sus funcionarios asignados (según sus criterios evaluados)'}
            </h3>
          </div>
          {funcionarios.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#64748B]">
              No hay funcionarios disponibles para mostrar resultados.
            </div>
          ) : (
            <div className="overflow-x-auto sesi-scroll">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                    <th className="py-3 px-6">Funcionario</th>
                    <th className="py-3 px-4">Área</th>
                    <th className="py-3 px-4 text-right">Criterios</th>
                    <th className="py-3 px-4 text-right">
                      Cuant. ({empresa.pesoCuantitativo}%)
                    </th>
                    <th className="py-3 px-4 text-right">
                      Cual. ({empresa.pesoCualitativo}%)
                    </th>
                    <th className="py-3 px-4 text-right">Final (0–10)</th>
                    <th className="py-3 px-6">Nivel</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {funcionarios.map((f) => {
                    const res = resultadosPorFuncionario.get(f.id);
                    const selected = f.id === activoFuncId;
                    return (
                      <tr
                        key={f.id}
                        onClick={() => setSelectedFuncId(f.id)}
                        className={`cursor-pointer transition-colors ${
                          selected ? 'bg-[#F0F7F9]' : 'hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <td className="py-3 px-6">
                          <p className="font-medium text-[#0F172A]">
                            {f.nombre} {f.apellido}
                          </p>
                          <p className="text-xs text-[#64748B]">{f.cargo}</p>
                        </td>
                        <td className="py-3 px-4 text-[#475569]">
                          {areaMap.get(f.areaId)?.nombre ?? '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#475569]">
                          {res?.criteriosEvaluados ?? 0} / {res?.criteriosAsignadosTotal ?? 0}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#475569]">
                          {formatearNota(res?.notaCuantitativa ?? null)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#475569]">
                          {formatearNota(res?.notaCualitativa ?? null)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#0F4C5C]">
                          {formatearNota(res?.notaFinal ?? null)}
                        </td>
                        <td className="py-3 px-6 text-xs font-medium text-[#475569] whitespace-nowrap">
                          {res?.nivelDesempeno ?? 'Sin evaluar'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Desglose individual */}
      {funcionarioSeleccionado && resultadoSeleccionado && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-lg p-6 flex flex-col justify-between gap-5">
            <div>
              <p className="text-xs font-medium text-[#64748B]">Desglose individual</p>
              <h3 className="mt-1 text-xl font-bold text-[#0F172A]">
                {funcionarioSeleccionado.nombre} {funcionarioSeleccionado.apellido}
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                {funcionarioSeleccionado.cargo} ·{' '}
                {areaMap.get(funcionarioSeleccionado.areaId)?.nombre ?? 'General'}
              </p>

              <div className="mt-6 grid grid-cols-2 gap-4 pt-5 border-t border-[#E2E8F0]">
                <div>
                  <p className="text-xs text-[#64748B]">Resultado final</p>
                  <p className="mt-1 font-mono text-3xl font-semibold text-[#0F4C5C] tabular-nums">
                    {formatearNota(resultadoSeleccionado.notaFinal)}
                  </p>
                  <p className="text-xs text-[#64748B] tabular-nums mt-0.5">
                    {resultadoSeleccionado.porcentajeFinal !== null
                      ? `${resultadoSeleccionado.porcentajeFinal}% · ${resultadoSeleccionado.nivelDesempeno}`
                      : 'Pendiente de evaluación'}
                  </p>
                </div>
                <div className="space-y-3">
                  <div>
                    <p className="text-xs text-[#64748B]">
                      Cuantitativo ({empresa.pesoCuantitativo}%)
                    </p>
                    <p className="font-mono text-lg font-semibold text-[#0F172A] tabular-nums">
                      {formatearNota(resultadoSeleccionado.notaCuantitativa, ' / 10')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#64748B]">
                      Cualitativo ({empresa.pesoCualitativo}%)
                    </p>
                    <p className="font-mono text-lg font-semibold text-[#0F172A] tabular-nums">
                      {formatearNota(resultadoSeleccionado.notaCualitativa, ' / 10')}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-[#E2E8F0] pt-4 text-xs text-[#64748B] leading-relaxed">
              Escala de referencia documentada: Sobresaliente ≥ 9.0 · Satisfactorio ≥ 7.5 · En desarrollo ≥ 6.0 · Requiere mejora &lt; 6.0.
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-lg p-6">
            <h3 className="text-base font-semibold text-[#0F172A] mb-4">
              Perfil por criterio evaluado (0–10)
            </h3>
            {chartData.length === 0 ? (
              <div className="h-[240px] flex items-center justify-center border border-dashed border-[#CBD5E1] rounded-md text-sm text-[#64748B]">
                Aún no existen criterios evaluados para este funcionario.
              </div>
            ) : (
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                    <XAxis type="number" domain={[0, 10]} tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis
                      type="category"
                      dataKey="nombre"
                      width={138}
                      tick={{ fontSize: 11, fill: '#475569' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E2E8F0',
                        borderRadius: '6px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="nota" name="Nota (0–10)" fill="#0F4C5C" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Observaciones consolidadas por criterio */}
      {resultadoSeleccionado && resultadoSeleccionado.detallesPorCriterio.length > 0 && (
        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8F0]">
            <h3 className="text-base font-semibold text-[#0F172A]">
              Observaciones registradas por criterio
            </h3>
          </div>
          <div className="overflow-x-auto sesi-scroll">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="py-3 px-6">Criterio</th>
                  <th className="py-3 px-4">Evaluador</th>
                  <th className="py-3 px-4 text-right">Valor</th>
                  <th className="py-3 px-4 text-right">Nota</th>
                  <th className="py-3 px-6">Observación</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {resultadoSeleccionado.detallesPorCriterio.map((det, idx) => {
                  const sup = supMap.get(det.supervisorId);
                  return (
                    <tr key={`${det.evaluacionId}-${det.criterioId}-${idx}`}>
                      <td className="py-3 px-6 align-top">
                        <p className="font-medium text-[#0F172A]">{det.criterioNombre}</p>
                        <p className="text-xs text-[#64748B]">
                          {det.tipo === 'CUANTITATIVO' ? 'Cuantitativo' : 'Cualitativo'} · Peso {det.peso}%
                        </p>
                      </td>
                      <td className="py-3 px-4 align-top text-xs text-[#475569] whitespace-nowrap">
                        {sup ? `${sup.nombre} ${sup.apellido}` : '—'}
                      </td>
                      <td className="py-3 px-4 align-top text-right font-mono text-xs tabular-nums text-[#64748B] whitespace-nowrap">
                        {det.valorRaw} {det.unidad}
                      </td>
                      <td className="py-3 px-4 align-top text-right font-mono font-semibold tabular-nums text-[#0F172A]">
                        {det.valorNormalizado10.toFixed(2)}
                      </td>
                      <td className="py-3 px-6 align-top text-xs text-[#475569] max-w-md leading-relaxed">
                        {det.observacion || 'Sin observación registrada.'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
