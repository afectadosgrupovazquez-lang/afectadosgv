import React, { useMemo, useState } from 'react';
import {
  Building2,
  Edit3,
  PlusCircle,
  Power,
  Search,
  X,
} from 'lucide-react';
import {
  createCompany,
  updateCompany,
} from '../../services/firestoreService';
import {
  Company,
  CompanyStatus,
  Invoice,
  UserAccount,
  WorkerProfile,
} from '../../types/domain';
import { formatDateTimePY, formatPYG, validateRUC } from '../../utils/formatters';
import { CompanyStatusLabel } from '../StatusBadge';

interface Props {
  companies: Company[];
  profiles: WorkerProfile[];
  invoices: Invoice[];
  adminUser: UserAccount;
  onRefresh: () => void;
}

export function AdminCompaniesPanel({
  companies,
  profiles,
  invoices,
  adminUser,
  onRefresh,
}: Props) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Company | null>(null);

  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [ruc, setRuc] = useState('');
  const [observations, setObservations] = useState('');
  const [status, setStatus] = useState<CompanyStatus>('active');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const statsByCompany = useMemo(() => {
    const map = new Map<
      string,
      { affectedCount: number; invoiceCount: number; pendingAmount: number }
    >();
    for (const c of companies) {
      map.set(c.id, { affectedCount: 0, invoiceCount: 0, pendingAmount: 0 });
    }
    for (const p of profiles) {
      const cur = map.get(p.employerId) || {
        affectedCount: 0,
        invoiceCount: 0,
        pendingAmount: 0,
      };
      cur.affectedCount += 1;
      map.set(p.employerId, cur);
    }
    for (const inv of invoices) {
      const cur = map.get(inv.companyId) || {
        affectedCount: 0,
        invoiceCount: 0,
        pendingAmount: 0,
      };
      cur.invoiceCount += 1;
      if (inv.status !== 'Rechazada') {
        cur.pendingAmount += inv.amount;
      }
      map.set(inv.companyId, cur);
    }
    return map;
  }, [companies, invoices, profiles]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter((c) => {
      const hay = `${c.name} ${c.businessName || ''} ${c.ruc || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [companies, search]);

  const openNew = () => {
    setEditing(null);
    setName('');
    setBusinessName('');
    setRuc('');
    setObservations('');
    setStatus('active');
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (c: Company) => {
    setEditing(c);
    setName(c.name);
    setBusinessName(c.businessName || '');
    setRuc(c.ruc || '');
    setObservations(c.observations || '');
    setStatus(c.status);
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (ruc.trim() && !validateRUC(ruc)) {
      setError('El RUC debe tener formato válido con dígito verificador (ej. 80012345-6).');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateCompany(
          editing.id,
          { name, businessName, ruc, observations, status },
          adminUser
        );
      } else {
        await createCompany({ name, businessName, ruc, observations }, adminUser);
      }
      setModalOpen(false);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar empresa.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (c: Company) => {
    const nextStatus: CompanyStatus = c.status === 'active' ? 'inactive' : 'active';
    await updateCompany(
      c.id,
      {
        name: c.name,
        businessName: c.businessName,
        ruc: c.ruc,
        observations: c.observations,
        status: nextStatus,
      },
      adminUser
    );
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Empresas / Empleadores
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Catálogo dinámico vinculado a fichas personales y facturas. Las empresas inactivas se
            conservan en registros históricos.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors cursor-pointer shrink-0"
        >
          <PlusCircle className="w-4 h-4" />
          Nueva empresa
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre comercial, razón social o RUC..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Empresa / Razón Social</th>
                <th className="py-3 px-4">RUC</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4 text-right">Afectados</th>
                <th className="py-3 px-4 text-right">Facturas</th>
                <th className="py-3 px-4 text-right">Monto Pendiente</th>
                <th className="py-3 px-4">Última Modificación</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((co) => {
                const st = statsByCompany.get(co.id) || {
                  affectedCount: 0,
                  invoiceCount: 0,
                  pendingAmount: 0,
                };
                return (
                  <tr key={co.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-slate-500 shrink-0" />
                        <div>
                          <p className="font-semibold text-slate-900">{co.name}</p>
                          {co.businessName && (
                            <p className="text-xs text-slate-500">{co.businessName}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700">
                      {co.ruc || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <CompanyStatusLabel status={co.status} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {st.affectedCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {st.invoiceCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatPYG(st.pendingAmount)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500">
                      <p className="font-mono tabular-nums">
                        {formatDateTimePY(co.updatedAt)}
                      </p>
                      <p className="truncate max-w-[160px]">{co.responsibleAdminEmail}</p>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(co)}
                          title="Editar empresa"
                          className="p-1.5 text-blue-700 hover:bg-blue-50 rounded-md cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(co)}
                          title={co.status === 'active' ? 'Dar de baja lógica' : 'Reactivar empresa'}
                          className={`p-1.5 rounded-md cursor-pointer ${
                            co.status === 'active'
                              ? 'text-red-700 hover:bg-red-50'
                              : 'text-emerald-700 hover:bg-emerald-50'
                          }`}
                        >
                          <Power className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editing ? `Editar Empresa: ${editing.name}` : 'Alta de Empresa / Empleador'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-800 mb-1">
                  Nombre comercial <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. MONCHIS"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-800 mb-1">
                  Razón social (opcional)
                </label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-800 mb-1">
                  RUC (opcional)
                </label>
                <input
                  type="text"
                  value={ruc}
                  onChange={(e) => setRuc(e.target.value)}
                  placeholder="Ej. 80012345-6"
                  className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                />
              </div>
              {editing && (
                <div>
                  <label className="block text-sm font-medium text-slate-800 mb-1">
                    Estado
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as CompanyStatus)}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="active">Activo (visible en formularios)</option>
                    <option value="inactive">Inactivo (baja lógica, mantiene historial)</option>
                  </select>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-slate-800 mb-1">
                  Observaciones
                </label>
                <textarea
                  rows={2}
                  value={observations}
                  onChange={(e) => setObservations(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm border border-slate-300 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Guardando...' : 'Guardar empresa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
