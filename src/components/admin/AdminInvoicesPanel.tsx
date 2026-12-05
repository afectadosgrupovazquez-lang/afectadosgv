import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  Search,
  X,
} from 'lucide-react';
import { reviewInvoiceByStaff } from '../../services/firestoreService';
import {
  Company,
  Invoice,
  InvoiceStatus,
  UserAccount,
  WorkerProfile,
} from '../../types/domain';
import { formatDatePY, formatDateTimePY, formatPYG } from '../../utils/formatters';
import { InvoiceStatusLabel } from '../StatusBadge';

interface Props {
  invoices: Invoice[];
  profiles: WorkerProfile[];
  companies: Company[];
  reviewer: UserAccount;
  onRefresh: () => void;
}

const STATUSES: InvoiceStatus[] = [
  'Pendiente de revisión',
  'En verificación',
  'Verificada',
  'Observada',
  'Rechazada',
];

export function AdminInvoicesPanel({
  invoices,
  profiles,
  companies,
  reviewer,
  onRefresh,
}: Props) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [companyFilter, setCompanyFilter] = useState<string>('ALL');

  const [reviewTarget, setReviewTarget] = useState<Invoice | null>(null);
  const [newStatus, setNewStatus] = useState<InvoiceStatus>('Verificada');
  const [reason, setReason] = useState('');
  const [authorizeMod, setAuthorizeMod] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const profileByUid = useMemo(
    () => new Map(profiles.map((p) => [p.uid, p])),
    [profiles]
  );

  const duplicateKeys = useMemo(() => {
    const counts = new Map<string, number>();
    for (const inv of invoices) {
      const k = `${inv.invoiceNumber.trim().toLowerCase()}__${inv.companyId}`;
      counts.set(k, (counts.get(k) || 0) + 1);
    }
    return counts;
  }, [invoices]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'ALL' && inv.status !== statusFilter) return false;
      if (companyFilter !== 'ALL' && inv.companyId !== companyFilter) return false;
      if (q) {
        const prof = profileByUid.get(inv.uid);
        const hay = `${inv.invoiceNumber} ${inv.companyName} ${prof?.ci || ''} ${prof?.ruc || ''} ${prof?.firstName || ''} ${prof?.lastName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [companyFilter, invoices, profileByUid, search, statusFilter]);

  const openReview = (inv: Invoice) => {
    setReviewTarget(inv);
    setNewStatus(inv.status);
    setReason(inv.statusReason || '');
    setAuthorizeMod(inv.modificationAuthorized);
    setError(null);
  };

  const handleSaveReview = async () => {
    if (!reviewTarget) return;
    setError(null);
    if ((newStatus === 'Observada' || newStatus === 'Rechazada') && reason.trim().length < 5) {
      setError('Debe indicar el motivo detallado al observar o rechazar una factura.');
      return;
    }
    setSaving(true);
    try {
      await reviewInvoiceByStaff(
        reviewTarget,
        newStatus,
        reason,
        authorizeMod,
        reviewer
      );
      setReviewTarget(null);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la revisión.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Revisión y Control de Facturas
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Busque por N° de factura, cédula o RUC, revise comprobantes adjuntos y registre su
          dictamen documental.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar N° factura, CI, RUC o nombre..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
        >
          <option value="ALL">Todos los estados</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={companyFilter}
          onChange={(e) => setCompanyFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
        >
          <option value="ALL">Todas las empresas</option>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">N° Factura</th>
                <th className="py-3 px-4">Afectado / CI</th>
                <th className="py-3 px-4">Empresa</th>
                <th className="py-3 px-4">Periodo</th>
                <th className="py-3 px-4 text-right">Monto (Gs.)</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4 text-right">Revisión</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((inv) => {
                const prof = profileByUid.get(inv.uid);
                const dupKey = `${inv.invoiceNumber.trim().toLowerCase()}__${inv.companyId}`;
                const isDup = (duplicateKeys.get(dupKey) || 0) > 1;
                return (
                  <tr key={inv.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span>{inv.invoiceNumber}</span>
                        {isDup && (
                          <span
                            title="Posible factura duplicada"
                            className="inline-flex items-center text-amber-700"
                          >
                            <AlertTriangle className="w-4 h-4" />
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">
                        {prof ? `${prof.firstName} ${prof.lastName}` : inv.uid}
                      </p>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">
                        CI {prof?.ci || '—'} {prof?.ruc ? `· RUC ${prof.ruc}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{inv.companyName}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                      {formatDatePY(inv.periodStart)} – {formatDatePY(inv.periodEnd)}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right font-semibold text-slate-900 whitespace-nowrap">
                      {formatPYG(inv.amount)}
                    </td>
                    <td className="py-3 px-4">
                      <InvoiceStatusLabel status={inv.status} />
                      {inv.reviewedByEmail && (
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Por {inv.reviewedByEmail}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openReview(inv)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                      >
                        <CheckSquare className="w-3.5 h-3.5" />
                        Dictaminar
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {reviewTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Revisión Documental · Factura {reviewTarget.invoiceNumber}
              </h3>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
              <p>
                Empresa: <strong className="text-slate-900">{reviewTarget.companyName}</strong> ·
                Monto: <strong className="text-slate-900">{formatPYG(reviewTarget.amount)}</strong>
              </p>
              <p>
                Carga: {formatDateTimePY(reviewTarget.createdAt)} · Timbrado:{' '}
                {reviewTarget.timbrado || '—'}
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
                {error}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-800 mb-1">
                  Nuevo estado
                </label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as InvoiceStatus)}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-800 mb-1">
                  Motivo de observación / rechazo o comentario de verificación
                </label>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Indique con claridad qué dato o documento debe subsanarse..."
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              {(reviewer.role === 'admin' || reviewer.role === 'superadmin') && (
                <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={authorizeMod}
                    onChange={(e) => setAuthorizeMod(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  Autorizar excepcionalmente que el titular edite esta factura
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewTarget(null)}
                  className="px-4 py-2 text-sm border border-slate-300 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveReview}
                  className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Guardando...' : 'Guardar dictamen'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
