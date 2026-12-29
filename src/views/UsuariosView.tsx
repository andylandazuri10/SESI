import { useMemo, useState } from 'react';
import { Pencil, Plus, Power, Search } from 'lucide-react';
import type { Area, AsignacionSupervision, RolUsuario, Usuario } from '../types/sesi';
import { Modal } from '../components/ui/Modal';
import { StatusRegistro } from '../components/ui/StatusLabel';

interface UsuariosViewProps {
  rolObjetivo: Extract<RolUsuario, 'FUNCIONARIO' | 'SUPERVISOR'>;
  usuarios: Usuario[];
  areas: Area[];
  asignaciones: AsignacionSupervision[];
  onGuardarUsuario: (
    payload: Omit<Usuario, 'id' | 'empresaId'> & { id?: string }
  ) => void;
  onCambiarEstado: (usuarioId: string, estado: 'ACTIVO' | 'INACTIVO') => void;
}

export function UsuariosView({
  rolObjetivo,
  usuarios,
  areas,
  asignaciones,
  onGuardarUsuario,
  onCambiarEstado,
}: UsuariosViewProps) {
  const esFuncionario = rolObjetivo === 'FUNCIONARIO';
  const titulo = esFuncionario ? 'Gestión de funcionarios' : 'Gestión de supervisores';
  const singular = esFuncionario ? 'funcionario' : 'supervisor';

  const [busqueda, setBusqueda] = useState('');
  const [filtroArea, setFiltroArea] = useState('TODAS');
  const [filtroEstado, setFiltroEstado] = useState('TODOS');

  const [modalOpen, setModalOpen] = useState(false);
  const [editando, setEditando] = useState<Usuario | null>(null);
  const [errorForm, setErrorForm] = useState<string | null>(null);

  const [form, setForm] = useState({
    nombre: '',
    apellido: '',
    email: '',
    documento: '',
    cargo: '',
    areaId: areas[0]?.id ?? '',
    fechaIngreso: new Date().toISOString().slice(0, 10),
    estado: 'ACTIVO' as 'ACTIVO' | 'INACTIVO',
  });

  const areaById = useMemo(() => new Map(areas.map((a) => [a.id, a])), [areas]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return usuarios.filter((u) => {
      if (filtroArea !== 'TODAS' && u.areaId !== filtroArea) return false;
      if (filtroEstado !== 'TODOS' && u.estado !== filtroEstado) return false;
      if (!q) return true;
      return (
        `${u.nombre} ${u.apellido}`.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.cargo.toLowerCase().includes(q) ||
        u.documento.toLowerCase().includes(q)
      );
    });
  }, [usuarios, busqueda, filtroArea, filtroEstado]);

  const abrirNuevo = () => {
    setEditando(null);
    setErrorForm(null);
    setForm({
      nombre: '',
      apellido: '',
      email: '',
      documento: '',
      cargo: '',
      areaId: areas.find((a) => a.estado === 'ACTIVO')?.id ?? areas[0]?.id ?? '',
      fechaIngreso: new Date().toISOString().slice(0, 10),
      estado: 'ACTIVO',
    });
    setModalOpen(true);
  };

  const abrirEditar = (usr: Usuario) => {
    setEditando(usr);
    setErrorForm(null);
    setForm({
      nombre: usr.nombre,
      apellido: usr.apellido,
      email: usr.email,
      documento: usr.documento,
      cargo: usr.cargo,
      areaId: usr.areaId,
      fechaIngreso: usr.fechaIngreso,
      estado: usr.estado,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorForm(null);
    try {
      onGuardarUsuario({
        id: editando?.id,
        ...form,
        rol: rolObjetivo,
      });
      setModalOpen(false);
    } catch (err) {
      setErrorForm(err instanceof Error ? err.message : 'No se pudo guardar el registro.');
    }
  };

  const contarAsignaciones = (usrId: string) => {
    if (esFuncionario) {
      return asignaciones.filter((a) => a.funcionarioId === usrId && a.estado === 'ACTIVA')
        .length;
    }
    return asignaciones.filter((a) => a.supervisorId === usrId && a.estado === 'ACTIVA')
      .length;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#0F172A] tracking-tight">{titulo}</h2>
          <p className="mt-1 text-sm text-[#64748B]">
            {esFuncionario
              ? 'Registre, edite o desactive los funcionarios evaluados dentro de su organización.'
              : 'Administre los supervisores responsables de evaluar funcionarios y criterios específicos.'}
          </p>
        </div>
        <button
          type="button"
          onClick={abrirNuevo}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3945] transition-colors whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Registrar {singular}
        </button>
      </div>

      {/* Filtros y búsqueda */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder={`Buscar ${singular} por nombre, correo, cargo o cédula...`}
            aria-label={`Buscar ${singular}`}
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
          />
        </div>
        <select
          value={filtroArea}
          onChange={(e) => setFiltroArea(e.target.value)}
          aria-label="Filtrar por área"
          className="px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
        >
          <option value="TODAS">Todas las áreas</option>
          {areas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.nombre}
            </option>
          ))}
        </select>
        <select
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
          aria-label="Filtrar por estado"
          className="px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
        >
          <option value="TODOS">Todos los estados</option>
          <option value="ACTIVO">Activos</option>
          <option value="INACTIVO">Inactivos</option>
        </select>
      </div>

      {/* Tabla */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        {filtrados.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-[#0F172A]">
              No se encontraron {esFuncionario ? 'funcionarios' : 'supervisores'}
            </p>
            <p className="text-xs text-[#64748B] mt-1">
              Ajuste los filtros de búsqueda o registre un nuevo {singular}.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto sesi-scroll">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="py-3 px-6">Nombre y correo</th>
                  <th className="py-3 px-4">Cargo</th>
                  <th className="py-3 px-4">Área</th>
                  <th className="py-3 px-4 text-right">
                    {esFuncionario ? 'Supervisores' : 'Asignados'}
                  </th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-6 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtrados.map((usr) => {
                  const area = areaById.get(usr.areaId);
                  const countAsig = contarAsignaciones(usr.id);
                  return (
                    <tr key={usr.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-3 px-6">
                        <p className="font-medium text-[#0F172A]">
                          {usr.nombre} {usr.apellido}
                        </p>
                        <p className="text-xs text-[#64748B]">{usr.email}</p>
                      </td>
                      <td className="py-3 px-4 text-[#475569]">{usr.cargo}</td>
                      <td className="py-3 px-4 text-[#475569]">
                        {area?.nombre ?? 'Sin área'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0F172A]">
                        {countAsig}
                      </td>
                      <td className="py-3 px-4">
                        <StatusRegistro estado={usr.estado} />
                      </td>
                      <td className="py-3 px-6">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => abrirEditar(usr)}
                            aria-label={`Editar ${usr.nombre} ${usr.apellido}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#475569] border border-[#CBD5E1] rounded hover:bg-white hover:text-[#0F172A] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onCambiarEstado(
                                usr.id,
                                usr.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO'
                              )
                            }
                            aria-label={`${usr.estado === 'ACTIVO' ? 'Desactivar' : 'Activar'} ${usr.nombre} ${usr.apellido}`}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border rounded cursor-pointer ${
                              usr.estado === 'ACTIVO'
                                ? 'text-[#B91C1C] border-[#FECACA] hover:bg-[#FEF2F2]'
                                : 'text-[#15803D] border-[#BBF7D0] hover:bg-[#F0FDF4]'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                            {usr.estado === 'ACTIVO' ? 'Desactivar' : 'Activar'}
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
        title={editando ? `Editar ${singular}` : `Registrar nuevo ${singular}`}
        subtitle="El registro pertenecerá exclusivamente a su organización actual."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorForm && (
            <div className="px-3.5 py-2.5 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
              {errorForm}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="usr-nombre" className="block text-sm font-medium text-[#0F172A] mb-1">
                Nombre *
              </label>
              <input
                id="usr-nombre"
                type="text"
                required
                value={form.nombre}
                onChange={(e) => setForm((p) => ({ ...p, nombre: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
              />
            </div>
            <div>
              <label htmlFor="usr-apellido" className="block text-sm font-medium text-[#0F172A] mb-1">
                Apellido *
              </label>
              <input
                id="usr-apellido"
                type="text"
                required
                value={form.apellido}
                onChange={(e) => setForm((p) => ({ ...p, apellido: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="usr-email" className="block text-sm font-medium text-[#0F172A] mb-1">
                Correo electrónico *
              </label>
              <input
                id="usr-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="nombre@empresa.ec"
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
              />
            </div>
            <div>
              <label htmlFor="usr-doc" className="block text-sm font-medium text-[#0F172A] mb-1">
                Documento / Cédula
              </label>
              <input
                id="usr-doc"
                type="text"
                value={form.documento}
                onChange={(e) => setForm((p) => ({ ...p, documento: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="usr-cargo" className="block text-sm font-medium text-[#0F172A] mb-1">
                Cargo *
              </label>
              <input
                id="usr-cargo"
                type="text"
                required
                value={form.cargo}
                onChange={(e) => setForm((p) => ({ ...p, cargo: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
              />
            </div>
            <div>
              <label htmlFor="usr-area" className="block text-sm font-medium text-[#0F172A] mb-1">
                Área de trabajo *
              </label>
              <select
                id="usr-area"
                required
                value={form.areaId}
                onChange={(e) => setForm((p) => ({ ...p, areaId: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
              >
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="usr-fecha" className="block text-sm font-medium text-[#0F172A] mb-1">
                Fecha de ingreso
              </label>
              <input
                id="usr-fecha"
                type="date"
                value={form.fechaIngreso}
                onChange={(e) => setForm((p) => ({ ...p, fechaIngreso: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
              />
            </div>
            <div>
              <label htmlFor="usr-estado" className="block text-sm font-medium text-[#0F172A] mb-1">
                Estado
              </label>
              <select
                id="usr-estado"
                value={form.estado}
                onChange={(e) =>
                  setForm((p) => ({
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
              {editando ? 'Guardar cambios' : `Crear ${singular}`}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
