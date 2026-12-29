import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell, NAV_ITEMS } from './components/AppShell';
import { LoginScreen } from './components/LoginScreen';
import { Modal } from './components/ui/Modal';
import { ToastBanner, type ToastMessage } from './components/ui/ToastBanner';
import {
  actualizarEmpresa,
  actualizarFormulaEmpresaLocal,
  actualizarPeriodoActivo,
  cambiarEstadoUsuario,
  crearInconformidad,
  eliminarAsignacion,
  eliminarCriterio,
  guardarArea,
  guardarAsignacion,
  guardarCriterio,
  guardarUsuario,
  obtenerDatosVisibles,
  obtenerResultadoFuncionario,
  registrarEvaluacion,
  registrarNuevaEmpresaDemo,
  responderInconformidad,
} from './services/sesiService';
import {
  cargarDatabase,
  cargarSesion,
  guardarDatabase,
  guardarSesion,
  restaurarDatabaseInicial,
} from './services/storage';
import type {
  Area,
  Criterio,
  Empresa,
  EstadoInconformidad,
  FormulaNormalizacion,
  FrecuenciaPeriodo,
  ModuloId,
  OrigenDato,
  ResultadoConsolidadoFuncionario,
  SesiDatabase,
  SessionContext,
  Usuario,
} from './types/sesi';
import { obtenerMetaFrecuencia } from './utils/period';
import { AsignacionesView } from './views/AsignacionesView';
import { CriteriosView } from './views/CriteriosView';
import { DashboardView } from './views/DashboardView';
import { EmpresaView } from './views/EmpresaView';
import { EvaluacionesView } from './views/EvaluacionesView';
import { InconformidadesView } from './views/InconformidadesView';
import { ResultadosView } from './views/ResultadosView';
import { UsuariosView } from './views/UsuariosView';

export default function App() {
  const [db, setDb] = useState<SesiDatabase>(() => cargarDatabase());
  const [session, setSession] = useState<SessionContext | null>(() => {
    const initialDb = cargarDatabase();
    const stored = cargarSesion();
    if (!stored) return null;
    const usr = initialDb.usuarios.find(
      (u) => u.id === stored.usuarioId && u.empresaId === stored.empresaId
    );
    if (!usr) return null;
    return {
      usuarioId: usr.id,
      empresaId: usr.empresaId,
      rol: usr.rol,
    };
  });

  const [moduloActivo, setModuloActivo] = useState<ModuloId>('dashboard');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);

  const showToast = useCallback((tipo: ToastMessage['tipo'], texto: string) => {
    setToast({ tipo, texto });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persistir cada cambio de la base local en localStorage
  const commitDb = useCallback((nextDb: SesiDatabase) => {
    setDb(nextDb);
    guardarDatabase(nextDb);
  }, []);

  const handleLogin = (usuario: Usuario) => {
    const nextSession: SessionContext = {
      usuarioId: usuario.id,
      empresaId: usuario.empresaId,
      rol: usuario.rol,
    };
    setSession(nextSession);
    guardarSesion({ usuarioId: usuario.id, empresaId: usuario.empresaId });
    setModuloActivo('dashboard');
    showToast('exito', `Sesión iniciada como ${usuario.nombre} ${usuario.apellido}.`);
  };

  const handleLogout = () => {
    setSession(null);
    guardarSesion(null);
    setModuloActivo('dashboard');
  };

  const handleConfirmarRestaurar = () => {
    const seed = restaurarDatabaseInicial();
    setDb(seed);
    setSession(null);
    guardarSesion(null);
    setModuloActivo('dashboard');
    setConfirmRestoreOpen(false);
    showToast('exito', 'Datos de demostración restaurados al estado inicial.');
  };

  const handleRegistrarEmpresa = (payload: {
    nombre: string;
    identificacionFiscal: string;
    sector: string;
    adminNombre: string;
    adminApellido: string;
    adminEmail: string;
  }) => {
    const { db: nextDb, empresaId, adminId } = registrarNuevaEmpresaDemo(db, payload);
    commitDb(nextDb);
    const nextSession: SessionContext = {
      usuarioId: adminId,
      empresaId,
      rol: 'ADMIN',
    };
    setSession(nextSession);
    guardarSesion({ usuarioId: adminId, empresaId });
    setModuloActivo('empresa');
    showToast('exito', `Empresa "${payload.nombre}" creada en espacio aislado.`);
  };

  // Derivar vistas protegidas por empresaId y rol desde la capa de servicio
  const visibles = useMemo(() => {
    if (!session) return null;
    try {
      return obtenerDatosVisibles(db, session);
    } catch {
      return null;
    }
  }, [db, session]);

  const usuarioActual = useMemo(() => {
    if (!session || !visibles) return null;
    return visibles.usuarios.find((u) => u.id === session.usuarioId) ?? null;
  }, [session, visibles]);

  // Calcular consolidados por funcionario visible
  const resultadosPorFuncionario = useMemo(() => {
    const map = new Map<string, ResultadoConsolidadoFuncionario>();
    if (!session || !visibles) return map;
    for (const f of visibles.funcionarios) {
      try {
        map.set(
          f.id,
          obtenerResultadoFuncionario(
            db,
            session,
            f.id,
            visibles.periodoActivo?.id
          )
        );
      } catch {
        // Ignorar si no tiene permisos
      }
    }
    return map;
  }, [db, session, visibles]);

  // Garantizar que el módulo activo sea válido para el rol actual
  const moduloPermitido: ModuloId = useMemo(() => {
    if (!session) return 'dashboard';
    const item = NAV_ITEMS.find((i) => i.id === moduloActivo);
    if (!item || !item.roles.includes(session.rol)) return 'dashboard';
    return moduloActivo;
  }, [session, moduloActivo]);

  const ejecutarMutacion = (fn: () => SesiDatabase, mensajeExito: string) => {
    try {
      const nextDb = fn();
      commitDb(nextDb);
      showToast('exito', mensajeExito);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Ocurrió un error al procesar la solicitud.';
      showToast('error', msg);
      throw err;
    }
  };

  if (!session || !visibles || !usuarioActual) {
    return (
      <>
        <LoginScreen
          db={db}
          onLogin={handleLogin}
          onRegistrarEmpresa={handleRegistrarEmpresa}
          onRestaurarSeed={() => setConfirmRestoreOpen(true)}
        />
        <Modal
          open={confirmRestoreOpen}
          onClose={() => setConfirmRestoreOpen(false)}
          title="Restaurar datos de demostración"
          subtitle="Se reemplazarán los cambios guardados localmente en el navegador por los registros iniciales."
          size="md"
        >
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setConfirmRestoreOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#475569] border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirmarRestaurar}
              className="px-4 py-2 text-sm font-medium text-white bg-[#B91C1C] rounded-md hover:bg-[#991B1B] cursor-pointer"
            >
              Restaurar ahora
            </button>
          </div>
        </Modal>
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  const pendientesInconformidades = visibles.inconformidades.filter(
    (i) => i.estado === 'PENDIENTE' || i.estado === 'EN_REVISION'
  ).length;

  const periodoMeta = visibles.periodoActivo
    ? obtenerMetaFrecuencia(visibles.periodoActivo.frecuencia ?? 'SEMESTRAL')
    : null;
  const periodoNombreBase = visibles.periodoActivo?.nombre ?? 'Periodo activo';
  const periodoNombre =
    visibles.periodoActivo && periodoMeta
      ? `${visibles.periodoActivo.nombre} · ${periodoMeta.etiqueta}`
      : 'Periodo activo';
  const periodoDetalle =
    visibles.periodoActivo && periodoMeta
      ? `${periodoMeta.etiqueta} · ${visibles.periodoActivo.fechaInicio} a ${visibles.periodoActivo.fechaFin}`
      : undefined;

  return (
    <>
      <AppShell
        empresa={visibles.empresa}
        usuario={usuarioActual}
        periodoNombre={periodoNombreBase}
        periodoDetalle={periodoDetalle}
        moduloActivo={moduloPermitido}
        pendientesInconformidades={pendientesInconformidades}
        onSelectModulo={setModuloActivo}
        onLogout={handleLogout}
        onRestaurarSeed={() => setConfirmRestoreOpen(true)}
      >
        {moduloPermitido === 'dashboard' && (
          <DashboardView
            session={session}
            empresa={visibles.empresa}
            usuario={usuarioActual}
            periodoNombre={periodoNombre}
            areas={visibles.areas}
            funcionarios={visibles.funcionarios}
            supervisores={visibles.supervisores}
            criterios={visibles.criterios}
            asignaciones={visibles.asignaciones}
            evaluaciones={visibles.evaluaciones}
            inconformidades={visibles.inconformidades}
            resultadosPorFuncionario={resultadosPorFuncionario}
            onNavigate={setModuloActivo}
          />
        )}

        {moduloPermitido === 'empresa' && (
          <EmpresaView
            empresa={visibles.empresa}
            areas={visibles.areas}
            periodos={visibles.periodos}
            criterios={visibles.criterios}
            integraciones={visibles.integraciones}
            onGuardarEmpresa={(patch: Partial<Empresa>) =>
              ejecutarMutacion(
                () => actualizarEmpresa(db, session, patch),
                'Información de la empresa actualizada.'
              )
            }
            onGuardarArea={(payload: Omit<Area, 'id' | 'empresaId'> & { id?: string }) =>
              ejecutarMutacion(
                () => guardarArea(db, session, payload),
                payload.id ? 'Área actualizada.' : 'Área registrada correctamente.'
              )
            }
            onActualizarPeriodo={(payload: {
              periodoId: string;
              nombre: string;
              frecuencia: FrecuenciaPeriodo;
              fechaInicio: string;
            }) =>
              ejecutarMutacion(
                () => actualizarPeriodoActivo(db, session, payload),
                'Configuración del periodo actualizada. Las evaluaciones e inconformidades existentes se conservaron.'
              )
            }
          />
        )}

        {moduloPermitido === 'funcionarios' && (
          <UsuariosView
            rolObjetivo="FUNCIONARIO"
            usuarios={visibles.funcionarios}
            areas={visibles.areas}
            asignaciones={visibles.asignaciones}
            onGuardarUsuario={(payload) =>
              ejecutarMutacion(
                () => guardarUsuario(db, session, payload),
                payload.id ? 'Funcionario actualizado.' : 'Funcionario registrado.'
              )
            }
            onCambiarEstado={(id, estado) =>
              ejecutarMutacion(
                () => cambiarEstadoUsuario(db, session, id, estado),
                estado === 'ACTIVO' ? 'Funcionario activado.' : 'Funcionario desactivado.'
              )
            }
          />
        )}

        {moduloPermitido === 'supervisores' && (
          <UsuariosView
            rolObjetivo="SUPERVISOR"
            usuarios={visibles.supervisores}
            areas={visibles.areas}
            asignaciones={visibles.asignaciones}
            onGuardarUsuario={(payload) =>
              ejecutarMutacion(
                () => guardarUsuario(db, session, payload),
                payload.id ? 'Supervisor actualizado.' : 'Supervisor registrado.'
              )
            }
            onCambiarEstado={(id, estado) =>
              ejecutarMutacion(
                () => cambiarEstadoUsuario(db, session, id, estado),
                estado === 'ACTIVO' ? 'Supervisor activado.' : 'Supervisor desactivado.'
              )
            }
          />
        )}

        {moduloPermitido === 'asignaciones' && (
          <AsignacionesView
            supervisores={visibles.supervisores}
            funcionarios={visibles.funcionarios}
            criterios={visibles.criterios}
            asignaciones={visibles.asignaciones}
            onGuardarAsignacion={(payload) =>
              ejecutarMutacion(
                () => guardarAsignacion(db, session, payload),
                'Asignación de supervisión y criterios guardada.'
              )
            }
            onEliminarAsignacion={(id) =>
              ejecutarMutacion(
                () => eliminarAsignacion(db, session, id),
                'Asignación eliminada.'
              )
            }
          />
        )}

        {moduloPermitido === 'criterios' && (
          <CriteriosView
            empresa={visibles.empresa}
            criterios={visibles.criterios}
            onGuardarCriterio={(
              payload: Omit<Criterio, 'id' | 'empresaId'> & { id?: string }
            ) =>
              ejecutarMutacion(
                () => guardarCriterio(db, session, payload),
                payload.id ? 'Criterio actualizado.' : 'Criterio registrado.'
              )
            }
            onEliminarCriterio={(id) =>
              ejecutarMutacion(
                () => eliminarCriterio(db, session, id),
                'Criterio actualizado o eliminado correctamente.'
              )
            }
            onGuardarModelo={(
              formula: FormulaNormalizacion,
              pesoCuant: number,
              pesoCual: number,
              notas: string
            ) =>
              ejecutarMutacion(
                () =>
                  actualizarFormulaEmpresaLocal(
                    db,
                    session,
                    formula,
                    pesoCuant,
                    pesoCual,
                    notas
                  ),
                'Modelo de ponderación actualizado y resultados recalculados.'
              )
            }
          />
        )}

        {moduloPermitido === 'evaluaciones' && (
          <EvaluacionesView
            session={session}
            empresa={visibles.empresa}
            areas={visibles.areas}
            funcionarios={visibles.funcionarios}
            supervisores={visibles.supervisores}
            criterios={visibles.criterios}
            asignaciones={visibles.asignaciones}
            evaluaciones={visibles.evaluaciones}
            onRegistrarEvaluacion={(payload: {
              evaluacionId?: string;
              funcionarioId: string;
              comentarioGeneral: string;
              detalles: Array<{
                criterioId: string;
                valorRaw: number;
                observacion: string;
                origenDato?: OrigenDato;
              }>;
            }) =>
              ejecutarMutacion(
                () => registrarEvaluacion(db, session, payload).db,
                'Evaluación guardada y resultado calculado automáticamente.'
              )
            }
            onCrearInconformidadDesdeEval={(payload) =>
              ejecutarMutacion(
                () => crearInconformidad(db, session, payload).db,
                'Inconformidad registrada y evaluación marcada como reclamada.'
              )
            }
          />
        )}

        {moduloPermitido === 'resultados' && (
          <ResultadosView
            session={session}
            empresa={visibles.empresa}
            areas={visibles.areas}
            funcionarios={visibles.funcionarios}
            supervisores={visibles.supervisores}
            resultadosPorFuncionario={resultadosPorFuncionario}
          />
        )}

        {moduloPermitido === 'inconformidades' && (
          <InconformidadesView
            session={session}
            funcionarios={visibles.funcionarios}
            supervisores={visibles.supervisores}
            criterios={visibles.criterios}
            evaluaciones={visibles.evaluaciones}
            inconformidades={visibles.inconformidades}
            onCrearInconformidad={(payload) =>
              ejecutarMutacion(
                () => crearInconformidad(db, session, payload).db,
                'Inconformidad registrada correctamente.'
              )
            }
            onResponderInconformidad={(payload: {
              inconformidadId: string;
              mensaje: string;
              nuevoEstado?: EstadoInconformidad;
            }) =>
              ejecutarMutacion(
                () => responderInconformidad(db, session, payload),
                'Respuesta registrada correctamente.'
              )
            }
          />
        )}
      </AppShell>

      <Modal
        open={confirmRestoreOpen}
        onClose={() => setConfirmRestoreOpen(false)}
        title="Restaurar datos de demostración"
        subtitle="Se eliminarán los cambios locales guardados en localStorage y se volverá a los registros iniciales de demostración."
        size="md"
      >
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setConfirmRestoreOpen(false)}
            className="px-4 py-2 text-sm font-medium text-[#475569] border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirmarRestaurar}
            className="px-4 py-2 text-sm font-medium text-white bg-[#B91C1C] rounded-md hover:bg-[#991B1B] cursor-pointer"
          >
            Restaurar ahora
          </button>
        </div>
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}
