import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import {
  getDistrictsByDepartment,
  PARAGUAY_DEPARTMENTS,
} from '../../data/paraguayGeography';
import {
  buildConsolidatedRows,
  CONSOLIDATED_COLUMNS,
  ConsolidatedColumnOption,
  exportConsolidatedReport,
} from '../../services/reportService';
import {
  Company,
  Invoice,
  ReportRecord,
  UserAccount,
  WorkerProfile,
} from '../../types/domain';
import { formatDateTimePY, formatPYG } from '../../utils/formatters';

interface Props {
  profiles: WorkerProfile[];
  invoices: Invoice[];
  companies: Company[];
  reportsHistory: ReportRecord[];
  adminUser: UserAccount;
  onRefresh: () => void;
}

export function AdminReportsPanel({
  profiles,
  invoices,
  companies,
  reportsHistory,
  adminUser,
  onRefresh,
}: Props) {
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [districtFilter, setDistrictFilter] = useState('ALL');
  const [companyFilter, setCompanyFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [yearMonthFilter, setYearMonthFilter] = useState('');
  const [periodFrom, setPeriodFrom] = useState('');
  const [periodTo, setPeriodTo] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');

  const [selectedCols, setSelectedCols] = useState<
    ConsolidatedColumnOption['key'][]
  >(CONSOLIDATED_COLUMNS.map((c) => c.key));

  const [exporting, setExporting] = useState<'PDF' | 'EXCEL' | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filterDistricts = useMemo(
    () => (deptFilter === 'ALL' ? [] : getDistrictsByDepartment(deptFilter)),
    [deptFilter]
  );

  const filteredData = useMemo(() => {
    const filteredProfiles = profiles.filter((p) => {
      if (deptFilter !== 'ALL' && p.departmentCode !== deptFilter) return false;
      if (districtFilter !== 'ALL' && p.districtCode !== districtFilter) return false;
      if (typeFilter !== 'ALL' && p.affectedType !== typeFilter) return false;
      return true;
    });

    const filteredInvoices = invoices.filter((inv) => {
      if (companyFilter !== 'ALL' && inv.companyId !== companyFilter) return false;
      if (statusFilter !== 'ALL' && inv.status !== statusFilter) return false;
      if (yearMonthFilter && !inv.periodStart.startsWith(yearMonthFilter)) return false;
      if (periodFrom && inv.periodEnd < periodFrom) return false;
      if (periodTo && inv.periodStart > periodTo) return false;
      return true;
    });

    const rows = buildConsolidatedRows(filteredProfiles, filteredInvoices).filter(
      (r) => {
        if (companyFilter !== 'ALL' && r.invoiceCount === 0) return false;
        if (minAmount && r.declaredAmount < Number(minAmount)) return false;
        if (maxAmount && r.declaredAmount > Number(maxAmount)) return false;
        return r.invoiceCount > 0;
      }
    );

    return rows.map((r, i) => ({ ...r, order: i + 1 }));
  }, [
    companyFilter,
    deptFilter,
    districtFilter,
    invoices,
    maxAmount,
    minAmount,
    periodFrom,
    periodTo,
    profiles,
    statusFilter,
    typeFilter,
    yearMonthFilter,
  ]);

  const totals = useMemo(
    () => ({
      invoices: filteredData.reduce((s, r) => s + r.invoiceCount, 0),
      declared: filteredData.reduce((s, r) => s + r.declaredAmount, 0),
      verified: filteredData.reduce((s, r) => s + r.verifiedAmount, 0),
    }),
    [filteredData]
  );

  const toggleCol = (key: ConsolidatedColumnOption['key']) => {
    setSelectedCols((prev) =>
      prev.includes(key) ? prev.filter((c) => c !== key) : [...prev, key]
    );
  };

  const handleExport = async (format: 'PDF' | 'EXCEL') => {
    if (selectedCols.length === 0) return;
    setExporting(format);
    setFeedback(null);
    const filtersSummary = [
      deptFilter !== 'ALL' ? `Depto ${deptFilter}` : null,
      companyFilter !== 'ALL' ? `Empresa ${companyFilter}` : null,
      typeFilter !== 'ALL' ? `Tipo ${typeFilter}` : null,
      statusFilter !== 'ALL' ? `Estado ${statusFilter}` : null,
      yearMonthFilter ? `Mes ${yearMonthFilter}` : null,
    ]
      .filter(Boolean)
      .join(', ') || 'Consolidado general';

    try {
      const code = await exportConsolidatedReport({
        format,
        rows: filteredData,
        selectedColumns: selectedCols,
        filtersSummary,
        actorUid: adminUser.uid,
        actorEmail: adminUser.email,
        reportType: filtersSummary === 'Consolidado general' ? 'consolidado' : 'especifico',
      });
      setFeedback(`Reporte ${format} generado con código ${code}.`);
      onRefresh();
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Reportes Consolidados y Específicos
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Exporte listados ordenados por empresa, departamento, periodo, estado o rango de montos.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={exporting !== null || filteredData.length === 0}
            onClick={() => handleExport('PDF')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Exportar PDF
          </button>
          <button
            type="button"
            disabled={exporting !== null || filteredData.length === 0}
            onClick={() => handleExport('EXCEL')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Exportar Excel
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          {feedback}
        </div>
      )}

      {/* Filtros avanzados */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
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
            {filterDistricts.map((d) => (
              <option key={d.code} value={d.code}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          >
            <option value="ALL">Todos los tipos de afectado</option>
            <option value="Trabajador">Trabajador</option>
            <option value="Tercerizado">Tercerizado</option>
            <option value="Prestador de servicios">Prestador de servicios</option>
            <option value="Empresa">Empresa</option>
            <option value="Otro">Otro</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          >
            <option value="ALL">Todos los estados de factura</option>
            <option value="Pendiente de revisión">Pendiente de revisión</option>
            <option value="En verificación">En verificación</option>
            <option value="Verificada">Verificada</option>
            <option value="Observada">Observada</option>
            <option value="Rechazada">Rechazada</option>
          </select>

          <input
            type="month"
            value={yearMonthFilter}
            onChange={(e) => setYearMonthFilter(e.target.value)}
            title="Año y mes"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="date"
            value={periodFrom}
            onChange={(e) => setPeriodFrom(e.target.value)}
            title="Periodo desde"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="date"
            value={periodTo}
            onChange={(e) => setPeriodTo(e.target.value)}
            title="Periodo hasta"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="number"
            value={minAmount}
            onChange={(e) => setMinAmount(e.target.value)}
            placeholder="Monto mín. (Gs.)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="number"
            value={maxAmount}
            onChange={(e) => setMaxAmount(e.target.value)}
            placeholder="Monto máx. (Gs.)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        {/* Selección de columnas */}
        <div className="pt-3 border-t border-slate-200">
          <p className="text-xs font-semibold text-slate-700 mb-2">
            Columnas a incluir en la exportación:
          </p>
          <div className="flex flex-wrap gap-3">
            {CONSOLIDATED_COLUMNS.map((col) => (
              <label
                key={col.key}
                className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={selectedCols.includes(col.key)}
                  onChange={() => toggleCol(col.key)}
                  className="rounded border-slate-300"
                />
                {col.label}
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Vista previa consolidada */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">N°</th>
                <th className="py-3 px-4">Afectado</th>
                <th className="py-3 px-4">CI / Tipo</th>
                <th className="py-3 px-4">Empresa</th>
                <th className="py-3 px-4 text-right">Facturas</th>
                <th className="py-3 px-4">Periodos</th>
                <th className="py-3 px-4 text-right">Declarado Válido</th>
                <th className="py-3 px-4 text-right">Verificado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredData.map((r) => (
                <tr key={r.ci}>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-500">
                    {r.order}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-slate-900">{r.fullName}</td>
                  <td className="py-2.5 px-4 text-xs text-slate-600 font-mono tabular-nums">
                    {r.ci} · {r.affectedType}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700">{r.employerName}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                    {r.invoiceCount}
                  </td>
                  <td className="py-2.5 px-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {r.periods}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                    {formatPYG(r.declaredAmount)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-800 whitespace-nowrap">
                    {formatPYG(r.verifiedAmount)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 border-t border-slate-200 text-sm font-semibold text-slate-900">
                <td colSpan={4} className="py-3 px-4">
                  Total General ({filteredData.length} afectados)
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">
                  {totals.invoices}
                </td>
                <td className="py-3 px-4" />
                <td className="py-3 px-4 text-right font-mono tabular-nums">
                  {formatPYG(totals.declared)}
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-800">
                  {formatPYG(totals.verified)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Historial de informes emitidos */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">
          Historial reciente de informes emitidos
        </h2>
        {reportsHistory.length === 0 ? (
          <p className="text-xs text-slate-500">Aún no se emitieron informes.</p>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {reportsHistory.slice(0, 10).map((rep) => (
              <div
                key={rep.id}
                className="py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <span className="font-mono font-semibold text-slate-900">
                  {rep.reportCode} · {rep.format} ({rep.reportType})
                </span>
                <span className="text-slate-600">{rep.filtersSummary}</span>
                <span className="font-mono tabular-nums text-slate-700">
                  {rep.totalInvoices} fact. · {formatPYG(rep.totalAmount)} ·{' '}
                  {formatDateTimePY(rep.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
