import { useState } from 'react';
import {
  ArrowRight,
  Building2,
  Plus,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import type { Empresa, RolUsuario, SesiDatabase, Usuario } from '../types/sesi';
import { Modal } from './ui/Modal';

interface LoginScreenProps {
  db: SesiDatabase;
  onLogin: (usuario: Usuario) => void;
  onRegistrarEmpresa: (payload: {
    nombre: string;
    identificacionFiscal: string;
    sector: string;
    adminNombre: string;
    adminApellido: string;
    adminEmail: string;
  }) => void;
  onRestaurarSeed: () => void;
}

const ROL_META: Record<
  RolUsuario,
  { titulo: string; descripcion: string; icono: typeof ShieldCheck }
> = {
  ADMIN: {
    titulo: 'Administrador',
    descripcion: 'Gestiona la empresa, áreas, criterios, ponderaciones y asignaciones.',
    icono: ShieldCheck,
  },
  SUPERVISOR: {
    titulo: 'Supervisor',
    descripcion: 'Evalúa únicamente funcionarios y criterios que tiene asignados.',
    icono: UserCheck,
  },
  FUNCIONARIO: {
    titulo: 'Funcionario',
    descripcion: 'Consulta sus resultados, observaciones y registra inconformidades.',
    icono: Users,
  },
};

export function LoginScreen({
  db,
  onLogin,
  onRegistrarEmpresa,
  onRestaurarSeed,
}: LoginScreenProps) {
  const [empresaId, setEmpresaId] = useState<string>(db.empresas[0]?.id ?? '');
  const [rolFiltro, setRolFiltro] = useState<RolUsuario>('ADMIN');
  const [showNuevaEmpresa, setShowNuevaEmpresa] = useState(false);

  const [formEmp, setFormEmp] = useState({
    nombre: '',
    identificacionFiscal: '',
    sector: '',
    adminNombre: '',
    adminApellido: '',
    adminEmail: '',
  });
  const [errorForm, setErrorForm] = useState<string | null>(null);

  const empresaSeleccionada: Empresa | undefined =
    db.empresas.find((e) => e.id === empresaId) ?? db.empresas[0];

  const usuariosEmpresa = db.usuarios.filter(
    (u) => u.empresaId === empresaSeleccionada?.id && u.estado === 'ACTIVO'
  );
  const usuariosDelRol = usuariosEmpresa.filter((u) => u.rol === rolFiltro);

  const handleCrearEmpresa = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorForm(null);
    if (!formEmp.nombre.trim() || !formEmp.adminNombre.trim() || !formEmp.adminEmail.trim()) {
      setErrorForm('Complete el nombre de la empresa, el nombre y correo del administrador.');
      return;
    }
    try {
      onRegistrarEmpresa(formEmp);
      setShowNuevaEmpresa(false);
      setFormEmp({
        nombre: '',
        identificacionFiscal: '',
        sector: '',
        adminNombre: '',
        adminApellido: '',
        adminEmail: '',
      });
    } catch (err) {
      setErrorForm(err instanceof Error ? err.message : 'No se pudo registrar la empresa.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col">
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-[#0F4C5C] text-white font-display font-bold text-sm">
              S
            </span>
            <span className="font-display font-bold text-lg tracking-tight text-[#0F172A]">
              SESI
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm text-[#475569]">
            <span className="whitespace-nowrap">Sistema de Evaluación y Seguimiento Integral</span>
          </nav>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onRestaurarSeed}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#475569] border border-[#CBD5E1] rounded-md bg-white hover:bg-[#F8FAFC] hover:text-[#0F172A] transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restaurar datos demo
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        {/* Columna izquierda: Presentación sobria y resumen del modelo */}
        <section className="lg:col-span-5 flex flex-col justify-between gap-8">
          <div>
            <p className="text-xs font-medium tracking-wide text-[#0F4C5C] mb-3">
              Arquitectura multiempresa · MVP funcional
            </p>
            <h1 className="text-3xl lg:text-4xl font-bold text-[#0F172A] leading-tight text-balance">
              Evaluación integral del desempeño con aislamiento por organización
            </h1>
            <p className="mt-4 text-[15px] text-[#475569] leading-relaxed max-w-prose">
              Gestione funcionarios, supervisores y criterios con ponderaciones
              configurables. Cada supervisor evalúa únicamente las personas y
              competencias asignadas bajo su responsabilidad.
            </p>
          </div>

          <div className="border-t border-[#E2E8F0] pt-6 grid grid-cols-2 gap-6">
            <div>
              <p className="font-mono text-3xl font-semibold text-[#0F4C5C] tabular-nums">
                60%
              </p>
              <p className="mt-1 text-sm font-medium text-[#0F172A]">
                Componente cuantitativo
              </p>
              <p className="mt-0.5 text-xs text-[#64748B] leading-relaxed">
                Metas, productividad, plazos y eficiencia. Ingreso manual o API simulada.
              </p>
            </div>
            <div>
              <p className="font-mono text-3xl font-semibold text-[#0F4C5C] tabular-nums">
                40%
              </p>
              <p className="mt-1 text-sm font-medium text-[#0F172A]">
                Componente cualitativo
              </p>
              <p className="mt-0.5 text-xs text-[#64748B] leading-relaxed">
                Competencias en escala 1–10 con observaciones por criterio.
              </p>
            </div>
          </div>

          <div className="border-t border-[#E2E8F0] pt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
            <span>{db.empresas.length} empresas registradas</span>
            <span aria-hidden="true">·</span>
            <span>Almacenamiento local (localStorage)</span>
            <span aria-hidden="true">·</span>
            <span>Permisos verificados en lógica</span>
          </div>
        </section>

        {/* Columna derecha: Selector de empresa y rol para demostración */}
        <section className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-lg p-6 lg:p-8 flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold text-[#0F172A]">
                Iniciar sesión de demostración
              </h2>
              <p className="mt-1 text-sm text-[#64748B]">
                Seleccione una organización y un perfil para probar el aislamiento y los permisos del sistema.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNuevaEmpresa(true)}
              className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F4C5C] bg-[#F0F7F9] border border-[#DCECEF] rounded-md hover:bg-[#DCECEF]/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nueva empresa demo
            </button>
          </div>

          {/* 1. Organización */}
          <div>
            <label
              htmlFor="select-empresa-login"
              className="block text-sm font-medium text-[#0F172A] mb-2"
            >
              1. Organización (empresaId aislado)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {db.empresas.map((emp) => {
                const selected = emp.id === empresaSeleccionada?.id;
                const totalUsers = db.usuarios.filter(
                  (u) => u.empresaId === emp.id && u.estado === 'ACTIVO'
                ).length;
                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => setEmpresaId(emp.id)}
                    className={`text-left px-4 py-3 rounded-md border transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#0F4C5C] bg-[#F0F7F9]'
                        : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                      <Building2 className={`w-4 h-4 shrink-0 ${selected ? 'text-[#0F4C5C]' : 'text-[#64748B]'}`} />
                      <span className="truncate">{emp.nombre}</span>
                    </div>
                    <p className="mt-1 text-xs text-[#64748B] truncate">
                      {emp.sector}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-[#475569] tabular-nums">
                      {totalUsers} usuarios activos
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Selector de rol */}
          <div>
            <p className="text-sm font-medium text-[#0F172A] mb-2">
              2. Rol de acceso
            </p>
            <div
              className="grid grid-cols-3 gap-1 p-1 bg-[#F1F5F9] rounded-md"
              role="tablist"
              aria-label="Seleccionar rol"
            >
              {(['ADMIN', 'SUPERVISOR', 'FUNCIONARIO'] as RolUsuario[]).map((rol) => {
                const active = rolFiltro === rol;
                const Icon = ROL_META[rol].icono;
                return (
                  <button
                    key={rol}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setRolFiltro(rol)}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white text-[#0F172A] shadow-sm'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {ROL_META[rol].titulo}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-[#64748B]">
              {ROL_META[rolFiltro].descripcion}
            </p>
          </div>

          {/* 3. Cuentas de demostración del rol */}
          <div className="flex-1 flex flex-col">
            <p className="text-sm font-medium text-[#0F172A] mb-2">
              3. Seleccione una cuenta para ingresar
            </p>
            {usuariosDelRol.length === 0 ? (
              <div className="border border-dashed border-[#CBD5E1] rounded-md p-6 text-center text-sm text-[#64748B]">
                Esta empresa aún no tiene usuarios activos con rol {ROL_META[rolFiltro].titulo}. Ingrese como Administrador para registrarlos.
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-md overflow-hidden">
                {usuariosDelRol.map((usr) => {
                  const area = db.areas.find((a) => a.id === usr.areaId);
                  const asigsSup =
                    usr.rol === 'SUPERVISOR'
                      ? db.asignaciones.filter(
                          (a) => a.supervisorId === usr.id && a.estado === 'ACTIVA'
                        )
                      : [];
                  return (
                    <button
                      key={usr.id}
                      type="button"
                      onClick={() => onLogin(usr)}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-4 text-left bg-white hover:bg-[#F8FAFC] transition-colors group cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0F172A] truncate">
                          {usr.nombre} {usr.apellido}
                        </p>
                        <p className="text-xs text-[#64748B] truncate mt-0.5">
                          {usr.cargo} · {area?.nombre ?? 'General'}
                          {usr.rol === 'SUPERVISOR' && (
                            <> · {asigsSup.length} funcionario{asigsSup.length === 1 ? '' : 's'} asignado{asigsSup.length === 1 ? '' : 's'}</>
                          )}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0F4C5C] rounded-md group-hover:bg-[#0B3945] transition-colors whitespace-nowrap shrink-0">
                        Ingresar
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </main>

      <Modal
        open={showNuevaEmpresa}
        onClose={() => setShowNuevaEmpresa(false)}
        title="Registrar nueva empresa de demostración"
        subtitle="Se creará un espacio completamente aislado con su propio empresaId y administrador."
        size="md"
      >
        <form onSubmit={handleCrearEmpresa} className="space-y-4">
          {errorForm && (
            <div className="px-3.5 py-2.5 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
              {errorForm}
            </div>
          )}
          <div>
            <label htmlFor="emp-nombre" className="block text-sm font-medium text-[#0F172A] mb-1">
              Nombre de la empresa *
            </label>
            <input
              id="emp-nombre"
              type="text"
              required
              value={formEmp.nombre}
              onChange={(e) => setFormEmp((p) => ({ ...p, nombre: e.target.value }))}
              placeholder="Ej. Constructora Altura S.A."
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="emp-ruc" className="block text-sm font-medium text-[#0F172A] mb-1">
                RUC / Identificación fiscal
              </label>
              <input
                id="emp-ruc"
                type="text"
                value={formEmp.identificacionFiscal}
                onChange={(e) =>
                  setFormEmp((p) => ({ ...p, identificacionFiscal: e.target.value }))
                }
                placeholder="1790000000001"
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
              />
            </div>
            <div>
              <label htmlFor="emp-sector" className="block text-sm font-medium text-[#0F172A] mb-1">
                Sector económico
              </label>
              <input
                id="emp-sector"
                type="text"
                value={formEmp.sector}
                onChange={(e) => setFormEmp((p) => ({ ...p, sector: e.target.value }))}
                placeholder="Ej. Ingeniería y Construcción"
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
              />
            </div>
          </div>
          <div className="border-t border-[#E2E8F0] pt-4">
            <p className="text-xs font-medium text-[#64748B] mb-3">
              Administrador inicial de la empresa
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="adm-nombre" className="block text-sm font-medium text-[#0F172A] mb-1">
                  Nombre *
                </label>
                <input
                  id="adm-nombre"
                  type="text"
                  required
                  value={formEmp.adminNombre}
                  onChange={(e) =>
                    setFormEmp((p) => ({ ...p, adminNombre: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
                />
              </div>
              <div>
                <label htmlFor="adm-apellido" className="block text-sm font-medium text-[#0F172A] mb-1">
                  Apellido
                </label>
                <input
                  id="adm-apellido"
                  type="text"
                  value={formEmp.adminApellido}
                  onChange={(e) =>
                    setFormEmp((p) => ({ ...p, adminApellido: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
                />
              </div>
            </div>
            <div className="mt-3">
              <label htmlFor="adm-email" className="block text-sm font-medium text-[#0F172A] mb-1">
                Correo electrónico *
              </label>
              <input
                id="adm-email"
                type="email"
                required
                value={formEmp.adminEmail}
                onChange={(e) => setFormEmp((p) => ({ ...p, adminEmail: e.target.value }))}
                placeholder="admin@empresa.ec"
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowNuevaEmpresa(false)}
              className="px-4 py-2 text-sm font-medium text-[#475569] border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3945] cursor-pointer"
            >
              Crear e ingresar
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
