import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Edit3,
  Eye,
  PlusCircle,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { deleteInvoiceById } from '../services/firestoreService';
import { Invoice, InvoiceStatus } from '../types/domain';
import { formatDatePY, formatDateTimePY, formatPYG } from '../utils/formatters';
import { InvoiceStatusLabel } from './StatusBadge';

interface Props {
  invoices: Invoice[];
  userEmail: string;
  onNewInvoice: () => void;
  onEditInvoice: (invoice: Invoice) => void;
  onRefresh: () => void;
}

const ALL_STATUSES: InvoiceStatus[] = [
  'Pendiente de revisión',
  'En verificación',
  'Verificada',
  'Observada',
  'Rechazada',
];

export function MyInvoicesTable({
  invoices,
  userEmail,
  onNewInvoice,
  onEditInvoice,
  onRefresh,
}: Props) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [periodFrom, setPeriodFrom] = useState('');
  const [periodTo, setPeriodTo] = useState('');
  const [sortBy, setSortBy] = useState<'createdAt' | 'amount' | 'periodStart'>(
    'createdAt'
  );
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [detailInvoice, setDetailInvoice] = useState<Invoice | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Invoice | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = invoices.filter((inv) => {
      if (statusFilter !== 'ALL' && inv.status !== statusFilter) return false;
      if (periodFrom && inv.periodEnd < periodFrom) return false;
      if (periodTo && inv.periodStart > periodTo) return false;
      if (q) {
        const hay =
          `${inv.invoiceNumber} ${inv.companyName} ${inv.concept || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'amount') {
        cmp = a.amount - b.amount;
      } else if (sortBy === 'periodStart') {
        cmp = a.periodStart.localeCompare(b.periodStart);
      } else {
        const ta = (a.createdAt as { seconds?: number })?.seconds ?? 0;
        const tb = (b.createdAt as { seconds?: number })?.seconds ?? 0;
        cmp = ta - tb;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [invoices, periodFrom, periodTo, search, sortBy, sortDir, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const totalValidAmount = useMemo(
    () =>
      filtered
        .filter((i) => i.status !== 'Rechazada')
        .reduce((sum, i) => sum + i.amount, 0),
    [filtered]
  );

  const toggleSort = (col: 'createdAt' | 'amount' | 'periodStart') => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await deleteInvoiceById(confirmDelete, confirmDelete.uid, userEmail);
      setConfirmDelete(null);
      onRefresh();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Mis Facturas Registradas
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Consulte el estado documental, corrija facturas observadas y descargue comprobantes.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewInvoice}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          Cargar nueva factura
        </button>
      </div>

      {/* Filtros */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar por N° de factura, empresa o concepto..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
        >
          <option value="ALL">Todos los estados</option>
          {ALL_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={periodFrom}
          onChange={(e) => {
            setPeriodFrom(e.target.value);
            setPage(1);
          }}
          title="Periodo desde"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
        />

        <input
          type="date"
          value={periodTo}
          onChange={(e) => {
            setPeriodTo(e.target.value);
            setPage(1);
          }}
          title="Periodo hasta"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
        />
      </div>

      {/* Tabla */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-800">
              No se encontraron facturas con los criterios seleccionados.
            </p>
            <p className="text-xs text-slate-500">
              Registre su primera factura pendiente para iniciar el seguimiento documental.
            </p>
            <button
              type="button"
              onClick={onNewInvoice}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              Cargar factura
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">N°</th>
                    <th className="py-3 px-4">N° Factura</th>
                    <th className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('periodStart')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                      >
                        Periodo Desde
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3 px-4">Periodo Hasta</th>
                    <th className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('amount')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                      >
                        Monto (Gs.)
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3 px-4">Empresa</th>
                    <th className="py-3 px-4">Estado</th>
                    <th className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('createdAt')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                      >
                        Fecha de carga
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {paginated.map((inv, idx) => {
                    const orderNum = (page - 1) * pageSize + idx + 1;
                    const canEdit =
                      inv.status === 'Pendiente de revisión' ||
                      inv.status === 'Observada' ||
                      inv.modificationAuthorized;
                    const canDelete = inv.status === 'Pendiente de revisión';

                    return (
                      <tr key={inv.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500">
                          {orderNum}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                          {formatDatePY(inv.periodStart)}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                          {formatDatePY(inv.periodEnd)}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-right font-semibold text-slate-900 whitespace-nowrap">
                          {formatPYG(inv.amount)}
                        </td>
                        <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                          {inv.companyName}
                        </td>
                        <td className="py-3 px-4">
                          <InvoiceStatusLabel status={inv.status} />
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                          {formatDateTimePY(inv.createdAt)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDetailInvoice(inv)}
                              title="Ver detalle"
                              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => onEditInvoice(inv)}
                                title="Modificar factura"
                                className="p-1.5 text-blue-700 hover:bg-blue-50 rounded-md cursor-pointer"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setConfirmDelete(inv)}
                                title="Eliminar factura"
                                className="p-1.5 text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 border-t border-slate-200 text-sm font-semibold text-slate-900">
                    <td colSpan={4} className="py-3 px-4">
                      Totales filtrados ({filtered.length} facturas)
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatPYG(totalValidAmount)}
                    </td>
                    <td colSpan={4} className="py-3 px-4 text-xs font-normal text-slate-500">
                      Acumulado válido (excluye rechazadas)
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 text-xs text-slate-600">
                <span>
                  Página {page} de {totalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page === 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="px-3 py-1.5 border border-slate-300 rounded-md disabled:opacity-50 cursor-pointer"
                  >
                    Anterior
                  </button>
                  <button
                    type="button"
                    disabled={page === totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="px-3 py-1.5 border border-slate-300 rounded-md disabled:opacity-50 cursor-pointer"
                  >
                    Siguiente
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal detalle */}
      {detailInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Factura N° {detailInvoice.invoiceNumber}
              </h3>
              <button
                type="button"
                onClick={() => setDetailInvoice(null)}
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-slate-500">Empresa</p>
                <p className="font-medium text-slate-900">{detailInvoice.companyName}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Monto</p>
                <p className="font-mono tabular-nums font-semibold text-slate-900">
                  {formatPYG(detailInvoice.amount)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Periodo</p>
                <p className="font-mono tabular-nums text-slate-800">
                  {formatDatePY(detailInvoice.periodStart)} al{' '}
                  {formatDatePY(detailInvoice.periodEnd)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Estado</p>
                <div className="mt-0.5">
                  <InvoiceStatusLabel status={detailInvoice.status} />
                </div>
              </div>
              {detailInvoice.concept && (
                <div className="col-span-2">
                  <p className="text-xs text-slate-500">Concepto</p>
                  <p className="text-slate-800">{detailInvoice.concept}</p>
                </div>
              )}
              {detailInvoice.statusReason && (
                <div className="col-span-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                  <p className="text-xs font-semibold">
                    Observación / Motivo de revisión:
                  </p>
                  <p className="text-sm mt-1">{detailInvoice.statusReason}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal confirmar eliminación */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">
              Confirmar eliminación
            </h3>
            <p className="text-sm text-slate-600">
              ¿Está seguro de eliminar la factura N°{' '}
              <span className="font-mono font-semibold text-slate-900">
                {confirmDelete.invoiceNumber}
              </span>{' '}
              por {formatPYG(confirmDelete.amount)}? Esta acción no se puede deshacer.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 disabled:opacity-60 cursor-pointer"
              >
                {deleting ? 'Eliminando...' : 'Eliminar factura'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
