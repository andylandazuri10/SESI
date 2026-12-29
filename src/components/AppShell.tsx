import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  Building2,
  ClipboardCheck,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareWarning,
  RotateCcw,
  SlidersHorizontal,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { Empresa, ModuloId, RolUsuario, Usuario } from '../types/sesi';

interface NavItem {
  id: ModuloId;
  label: string;
  icono: typeof LayoutDashboard;
  roles: RolUsuario[];
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Panel principal',
    icono: LayoutDashboard,
    roles: ['ADMIN', 'SUPERVISOR', 'FUNCIONARIO'],
  },
  {
    id: 'empresa',
    label: 'Empresa y áreas',
    icono: Building2,
    roles: ['ADMIN'],
  },
  {
    id: 'funcionarios',
    label: 'Funcionarios',
    icono: Users,
    roles: ['ADMIN'],
  },
  {
    id: 'supervisores',
    label: 'Supervisores',
    icono: UserCheck,
    roles: ['ADMIN'],
  },
  {
    id: 'asignaciones',
    label: 'Asignaciones',
    icono: GitBranch,
    roles: ['ADMIN'],
  },
  {
    id: 'criterios',
    label: 'Criterios y modelo',
    icono: SlidersHorizontal,
    roles: ['ADMIN'],
  },
  {
    id: 'evaluaciones',
    label: 'Evaluaciones',
    icono: ClipboardCheck,
    roles: ['ADMIN', 'SUPERVISOR', 'FUNCIONARIO'],
  },
  {
    id: 'resultados',
    label: 'Resultados',
    icono: BarChart3,
    roles: ['ADMIN', 'SUPERVISOR', 'FUNCIONARIO'],
  },
  {
    id: 'inconformidades',
    label: 'Inconformidades',
    icono: MessageSquareWarning,
    roles: ['ADMIN', 'SUPERVISOR', 'FUNCIONARIO'],
  },
];

const ROL_LABEL: Record<RolUsuario, string> = {
  ADMIN: 'Administrador',
  SUPERVISOR: 'Supervisor',
  FUNCIONARIO: 'Funcionario',
};

interface AppShellProps {
  empresa: Empresa;
  usuario: Usuario;
  periodoNombre: string;
  periodoDetalle?: string;
  moduloActivo: ModuloId;
  pendientesInconformidades: number;
  onSelectModulo: (id: ModuloId) => void;
  onLogout: () => void;
  onRestaurarSeed: () => void;
  children: ReactNode;
}

export function AppShell({
  empresa,
  usuario,
  periodoNombre,
  periodoDetalle,
  moduloActivo,
  pendientesInconformidades,
  onSelectModulo,
  onLogout,
  onRestaurarSeed,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const itemsPermitidos = NAV_ITEMS.filter((i) => i.roles.includes(usuario.rol));
  const moduloActual =
    NAV_ITEMS.find((i) => i.id === moduloActivo)?.label ?? 'Panel principal';

  const handleNav = (id: ModuloId) => {
    onSelectModulo(id);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="h-full flex flex-col bg-white border-r border-[#E2E8F0]">
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#E2E8F0] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-[#0F4C5C] text-white font-display font-bold text-sm shrink-0">
            S
          </span>
          <span className="font-display font-bold text-lg tracking-tight text-[#0F172A] truncate">
            SESI
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Cerrar menú"
          className="lg:hidden p-1.5 text-[#64748B] hover:text-[#0F172A] rounded-md cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-5 py-3.5 border-b border-[#E2E8F0]">
        <p className="text-xs font-medium text-[#64748B]">Organización</p>
        <p className="text-sm font-semibold text-[#0F172A] truncate mt-0.5">
          {empresa.nombre}
        </p>
        <p className="text-xs text-[#64748B] truncate mt-0.5" title={periodoNombre}>
          {periodoNombre}
        </p>
        {periodoDetalle && (
          <p className="text-[11px] font-medium text-[#0F4C5C] truncate mt-0.5">
            {periodoDetalle}
          </p>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Navegación principal">
        {itemsPermitidos.map((item) => {
          const Icon = item.icono;
          const active = item.id === moduloActivo;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#F0F7F9] text-[#0F4C5C]'
                  : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-[#0F4C5C]' : 'text-[#64748B]'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'inconformidades' && pendientesInconformidades > 0 && (
                <span className="font-mono text-xs font-semibold text-[#B45309] tabular-nums">
                  {pendientesInconformidades}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#E2E8F0] space-y-3 shrink-0">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#0F172A] truncate">
            {usuario.nombre} {usuario.apellido}
          </p>
          <p className="text-xs text-[#64748B] truncate">
            {ROL_LABEL[usuario.rol]} · {usuario.cargo}
          </p>
        </div>
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            onClick={onRestaurarSeed}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded-md hover:bg-[#F1F5F9] hover:text-[#0F172A] transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar datos demo
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Cambiar rol / salir
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F6F7F9]">
      {/* Sidebar escritorio */}
      <aside className="hidden lg:block w-[252px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Drawer móvil */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-[264px] max-w-[82vw] h-full z-50">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Contenido principal */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menú de navegación"
              className="lg:hidden p-2 -ml-2 text-[#475569] hover:text-[#0F172A] rounded-md cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-[#64748B] truncate max-w-[200px]">
                {empresa.nombre}
              </span>
              <span className="hidden sm:inline text-[#CBD5E1]" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-[#0F172A] truncate">
                {moduloActual}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs text-[#64748B] whitespace-nowrap">
              {ROL_LABEL[usuario.rol]}
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#475569] border border-[#CBD5E1] rounded-md bg-white hover:bg-[#F8FAFC] hover:text-[#0F172A] transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cambiar sesión</span>
              <span className="sm:hidden">Salir</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1320px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
