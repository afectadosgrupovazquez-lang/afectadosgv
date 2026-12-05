import React, { useMemo, useState } from 'react';
import {
  Edit3,
  FileSpreadsheet,
  KeyRound,
  Lock,
  Search,
  Unlock,
  X,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { sendPasswordResetEmail } from 'firebase/auth';
import {
  getDepartmentByCode,
  getDistrictByCode,
  getDistrictsByDepartment,
  PARAGUAY_DEPARTMENTS,
} from '../../data/paraguayGeography';
import { auth } from '../../lib/firebase';
import {
  adminUpdateUserAccount,
  saveWorkerProfile,
} from '../../services/firestoreService';
import {
  AffectedType,
  Company,
  UserAccount,
  UserRole,
  UserStatus,
  WorkerProfile,
} from '../../types/domain';
import { formatDateTimePY } from '../../utils/formatters';
import { RoleLabel, UserStatusLabel } from '../StatusBadge';

interface Props {
  users: UserAccount[];
  profiles: WorkerProfile[];
  companies: Company[];
  adminUser: UserAccount;
  onRefresh: () => void;
}

export function AdminUsersPanel({
  users,
  profiles,
  companies,
  adminUser,
  onRefresh,
}: Props) {
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [districtFilter, setDistrictFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');

  const [editingUser, setEditingUser] = useState<{
    account: UserAccount;
    profile?: WorkerProfile;
  } | null>(null);
  const [editRole, setEditRole] = useState<UserRole>('user');
  const [editStatus, setEditStatus] = useState<UserStatus>('active');
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editDept, setEditDept] = useState('00');
  const [editDist, setEditDist] = useState('0001');
  const [editEmployerId, setEditEmployerId] = useState('');
  const [editAffectedType, setEditAffectedType] = useState<AffectedType>('Trabajador');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [bulkPreview, setBulkPreview] = useState<
    { row: number; email: string; ci: string; fullName: string; valid: boolean; note: string }[]
  >([]);

  const profileByUid = useMemo(
    () => new Map(profiles.map((p) => [p.uid, p])),
    [profiles]
  );

  const filterDistricts = useMemo(
    () => (deptFilter === 'ALL' ? [] : getDistrictsByDepartment(deptFilter)),
    [deptFilter]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const prof = profileByUid.get(u.uid);
      if (statusFilter !== 'ALL' && u.status !== statusFilter) return false;
      if (deptFilter !== 'ALL' && prof?.departmentCode !== deptFilter) return false;
      if (districtFilter !== 'ALL' && prof?.districtCode !== districtFilter) return false;
      if (typeFilter !== 'ALL' && prof?.affectedType !== typeFilter) return false;
      if (q) {
        const hay = `${u.displayName} ${u.email} ${prof?.firstName || ''} ${prof?.lastName || ''} ${prof?.ci || ''} ${prof?.ruc || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [deptFilter, districtFilter, profileByUid, search, statusFilter, typeFilter, users]);

  const openEdit = (account: UserAccount) => {
    const prof = profileByUid.get(account.uid);
    setEditingUser({ account, profile: prof });
    setEditRole(account.role);
    setEditStatus(account.status);
    setEditFirstName(prof?.firstName || '');
    setEditLastName(prof?.lastName || '');
    setEditPhone(prof?.phone || '');
    setEditDept(prof?.departmentCode || '00');
    setEditDist(prof?.districtCode || '0001');
    setEditEmployerId(prof?.employerId || '');
    setEditAffectedType(prof?.affectedType || 'Trabajador');
    setFeedback(null);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSaving(true);
    setFeedback(null);
    try {
      await adminUpdateUserAccount(
        editingUser.account.uid,
        { role: editRole, status: editStatus },
        adminUser
      );

      if (editingUser.profile) {
        const dept = getDepartmentByCode(editDept);
        const dist = getDistrictByCode(editDist);
        const co = companies.find((c) => c.id === editEmployerId);
        if (dept && dist) {
          await saveWorkerProfile(
            editingUser.account.uid,
            editingUser.account.email,
            {
              firstName: editFirstName.trim(),
              lastName: editLastName.trim(),
              ci: editingUser.profile.ci,
              departmentCode: dept.code,
              departmentName: dept.name,
              districtCode: dist.code,
              districtName: dist.name,
              ruc: editingUser.profile.ruc,
              businessName: editingUser.profile.businessName,
              phone: editPhone,
              affectedType: editAffectedType,
              employerId: editEmployerId || editingUser.profile.employerId,
              employerName: co?.name || editingUser.profile.employerName,
              observations: editingUser.profile.observations,
              privacyAccepted: true,
            },
            true
          );
        }
      }
      setEditingUser(null);
      setFeedback('Usuario actualizado correctamente.');
      onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleQuickBlock = async (u: UserAccount) => {
    const nextStatus: UserStatus = u.status === 'blocked' ? 'active' : 'blocked';
    await adminUpdateUserAccount(u.uid, { status: nextStatus }, adminUser);
    onRefresh();
  };

  const handleSendReset = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
    setFeedback(`Enlace de restablecimiento enviado a ${email}.`);
  };

  const handleBulkFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf);
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
    const existingCIs = new Set(profiles.map((p) => p.ci));
    const parsed = rows.slice(0, 100).map((r, idx) => {
      const email = String(r.email || r.Correo || '').trim();
      const ci = String(r.ci || r.Cedula || '').replace(/\D/g, '');
      const fullName = String(r.nombre || r.Nombre || '').trim();
      const dup = existingCIs.has(ci);
      const valid = Boolean(email.includes('@') && ci.length >= 5 && !dup);
      return {
        row: idx + 1,
        email,
        ci,
        fullName,
        valid,
        note: dup ? 'CI duplicada en el padrón' : valid ? 'Listo para invitación' : 'Datos incompletos',
      };
    });
    setBulkPreview(parsed);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Administración de Usuarios y Fichas
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Control de cuentas, roles, bloqueos, restablecimiento de contraseñas y consulta de
            accesos. Nunca se exponen contraseñas.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50 cursor-pointer shrink-0">
          <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
          Validar planilla Excel/CSV
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleBulkFile}
            className="hidden"
          />
        </label>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          {feedback}
        </div>
      )}

      {bulkPreview.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Validación de importación masiva ({bulkPreview.length} filas)
            </h3>
            <button
              type="button"
              onClick={() => setBulkPreview([])}
              className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Cerrar vista previa
            </button>
          </div>
          <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 text-xs">
            {bulkPreview.map((r) => (
              <div key={r.row} className="py-2 flex items-center justify-between gap-3">
                <span className="font-mono">
                  #{r.row} · {r.ci} · {r.email} ({r.fullName})
                </span>
                <span className={r.valid ? 'text-emerald-700 font-medium' : 'text-red-700'}>
                  {r.note}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filtros */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nombre, CI, RUC o correo..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => {
            setDeptFilter(e.target.value);
            setDistrictFilter('ALL');
          }}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
        >
          <option value="ALL">Todos los departamentos</option>
          {PARAGUAY_DEPARTMENTS.map((d) => (
            <option key={d.code} value={d.code}>
              {d.name}
            </option>
          ))}
        </select>
        <select
          value={districtFilter}
          disabled={deptFilter === 'ALL'}
          onChange={(e) => setDistrictFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
        >
          <option value="ALL">Todos los distritos</option>
          {filterDistricts.map((dist) => (
            <option key={dist.code} value={dist.code}>
              {dist.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
        >
          <option value="ALL">Todos los estados</option>
          <option value="active">Activos</option>
          <option value="inactive">Inactivos</option>
          <option value="blocked">Bloqueados</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
        >
          <option value="ALL">Todos los tipos</option>
          <option value="Trabajador">Trabajador</option>
          <option value="Tercerizado">Tercerizado</option>
          <option value="Prestador de servicios">Prestador de servicios</option>
          <option value="Empresa">Empresa</option>
          <option value="Otro">Otro</option>
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Titular / Correo</th>
                <th className="py-3 px-4">CI / RUC</th>
                <th className="py-3 px-4">Empresa / Ubicación</th>
                <th className="py-3 px-4">Rol</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4">Último Acceso</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((u) => {
                const prof = profileByUid.get(u.uid);
                return (
                  <tr key={u.uid} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">
                        {prof ? `${prof.firstName} ${prof.lastName}` : u.displayName}
                      </p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700">
                      <p>CI: {prof?.ci || 'Sin ficha'}</p>
                      {prof?.ruc && <p className="text-slate-500">RUC: {prof.ruc}</p>}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      <p className="font-medium">{prof?.employerName || '—'}</p>
                      <p className="text-slate-500">
                        {prof ? `${prof.departmentName} / ${prof.districtName}` : '—'}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <RoleLabel role={u.role} />
                    </td>
                    <td className="py-3 px-4">
                      <UserStatusLabel status={u.status} />
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                      <p>{formatDateTimePY(u.lastLoginAt)}</p>
                      <p className="text-[11px] text-slate-400">
                        Alta: {formatDateTimePY(u.createdAt)}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          title="Editar rol, estado o ficha"
                          className="p-1.5 text-blue-700 hover:bg-blue-50 rounded-md cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSendReset(u.email)}
                          title="Enviar enlace de restablecimiento de contraseña"
                          className="p-1.5 text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer"
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>
                        {u.uid !== adminUser.uid && (
                          <button
                            type="button"
                            onClick={() => handleQuickBlock(u)}
                            title={u.status === 'blocked' ? 'Desbloquear usuario' : 'Bloquear usuario'}
                            className={`p-1.5 rounded-md cursor-pointer ${
                              u.status === 'blocked'
                                ? 'text-emerald-700 hover:bg-emerald-50'
                                : 'text-red-700 hover:bg-red-50'
                            }`}
                          >
                            {u.status === 'blocked' ? (
                              <Unlock className="w-4 h-4" />
                            ) : (
                              <Lock className="w-4 h-4" />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {editingUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Gestionar Cuenta: {editingUser.account.email}
              </h3>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Rol asignado
                  </label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="user">Usuario registrado</option>
                    <option value="verifier">Verificador</option>
                    {adminUser.role === 'superadmin' && (
                      <>
                        <option value="admin">Administrador</option>
                        <option value="superadmin">Superadministrador</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Estado de cuenta
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as UserStatus)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="active">Activo</option>
                    <option value="inactive">Inactivo (Baja lógica)</option>
                    <option value="blocked">Bloqueado</option>
                  </select>
                </div>
              </div>

              {editingUser.profile && (
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <p className="text-xs font-semibold text-slate-700">
                    Datos de ficha personal (CI {editingUser.profile.ci})
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={editFirstName}
                      onChange={(e) => setEditFirstName(e.target.value)}
                      placeholder="Nombres"
                      className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      value={editLastName}
                      onChange={(e) => setEditLastName(e.target.value)}
                      placeholder="Apellidos"
                      className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      placeholder="Teléfono"
                      className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <select
                      value={editAffectedType}
                      onChange={(e) => setEditAffectedType(e.target.value as AffectedType)}
                      className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    >
                      <option value="Trabajador">Trabajador</option>
                      <option value="Tercerizado">Tercerizado</option>
                      <option value="Prestador de servicios">Prestador de servicios</option>
                      <option value="Empresa">Empresa</option>
                      <option value="Otro">Otro</option>
                    </select>
                    <select
                      value={editDept}
                      onChange={(e) => {
                        setEditDept(e.target.value);
                        const first = getDistrictsByDepartment(e.target.value)[0];
                        if (first) setEditDist(first.code);
                      }}
                      className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    >
                      {PARAGUAY_DEPARTMENTS.map((d) => (
                        <option key={d.code} value={d.code}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={editDist}
                      onChange={(e) => setEditDist(e.target.value)}
                      className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    >
                      {getDistrictsByDepartment(editDept).map((d) => (
                        <option key={d.code} value={d.code}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={editEmployerId}
                      onChange={(e) => setEditEmployerId(e.target.value)}
                      className="col-span-2 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    >
                      {companies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.status === 'active' ? 'Activa' : 'Inactiva'})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 text-sm border border-slate-300 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
