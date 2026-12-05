import { useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  Download,
  FileSpreadsheet,
  FileText,
  KeyRound,
  LogOut,
  PlusCircle,
  UserCheck,
} from 'lucide-react';
import { markNotificationAsRead } from '../services/firestoreService';
import {
  exportIndividualExcel,
  exportIndividualPDF,
  exportUserManualPDF,
} from '../services/reportService';
import { Invoice, NotificationItem, WorkerProfile } from '../types/domain';
import { formatDatePY, formatDateTimePY, formatPYG } from '../utils/formatters';

interface Props {
  profile: WorkerProfile;
  invoices: Invoice[];
  notifications: NotificationItem[];
  onRefreshNotifications: () => void;
  onNavigate: (
    tab: 'new-invoice' | 'my-invoices' | 'profile' | 'change-password'
  ) => void;
  onLogout: () => void;
}

export function UserDashboard({
  profile,
  invoices,
  notifications,
  onRefreshNotifications,
  onNavigate,
  onLogout,
}: Props) {
  const [exporting, setExporting] = useState<'PDF' | 'EXCEL' | null>(null);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  const stats = useMemo(() => {
    const valid = invoices.filter((i) => i.status !== 'Rechazada');
    const totalAmount = valid.reduce((acc, i) => acc + i.amount, 0);
    const pendingCount = invoices.filter(
      (i) =>
        i.status === 'Pendiente de revisión' || i.status === 'En verificación'
    ).length;
    const verifiedCount = invoices.filter((i) => i.status === 'Verificada').length;

    const startDates = valid.map((i) => i.periodStart).sort();
    const endDates = valid.map((i) => i.periodEnd).sort();
    const oldestPeriod = startDates[0] ? formatDatePY(startDates[0]) : '—';
    const newestPeriod =
      endDates.length > 0 ? formatDatePY(endDates[endDates.length - 1]) : '—';

    const lastUpdatedSeconds = invoices.reduce((max, inv) => {
      const s = (inv.updatedAt as { seconds?: number })?.seconds ?? 0;
      return Math.max(max, s);
    }, (profile.updatedAt as { seconds?: number })?.seconds ?? 0);

    const lastUpdate = lastUpdatedSeconds
      ? formatDateTimePY(new Date(lastUpdatedSeconds * 1000))
      : formatDateTimePY(profile.updatedAt);

    return {
      totalCount: invoices.length,
      totalAmount,
      oldestPeriod,
      newestPeriod,
      pendingCount,
      verifiedCount,
      lastUpdate,
    };
  }, [invoices, profile.updatedAt]);

  const handleExport = async (format: 'PDF' | 'EXCEL') => {
    setExporting(format);
    setExportFeedback(null);
    try {
      const code =
        format === 'PDF'
          ? await exportIndividualPDF(profile, invoices, profile.email)
          : await exportIndividualExcel(profile, invoices, profile.email);
      setExportFeedback(
        `Informe ${format} generado correctamente (Código ${code}).`
      );
    } finally {
      setExporting(null);
    }
  };

  const handleMarkRead = async (id: string) => {
    await markNotificationAsRead(id);
    onRefreshNotifications();
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Panel del Afectado
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {profile.firstName} {profile.lastName} · CI {profile.ci} · Empresa principal:{' '}
            <span className="font-medium text-slate-900">{profile.employerName}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => exportUserManualPDF()}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 bg-white border border-slate-300 text-slate-800 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-blue-700" />
            Manual de uso (PDF)
          </button>
          <button
            type="button"
            onClick={() => onNavigate('new-invoice')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            Cargar nueva factura
          </button>
        </div>
      </div>

      {exportFeedback && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          {exportFeedback}
        </div>
      )}

      {/* Indicadores individuales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            Facturas registradas
          </p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-2">
            {stats.totalCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Pendientes: {stats.pendingCount} · Verificadas: {stats.verifiedCount}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            Monto total pendiente declarado
          </p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-2">
            {formatPYG(stats.totalAmount)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Excluye facturas rechazadas
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            Rango de periodos declarados
          </p>
          <p className="text-sm font-semibold text-slate-900 font-mono tabular-nums mt-2.5">
            {stats.oldestPeriod} al {stats.newestPeriod}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            Más antiguo / Más reciente
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            Última actualización
          </p>
          <p className="text-sm font-semibold text-slate-900 font-mono tabular-nums mt-2.5">
            {stats.lastUpdate}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            Zona horaria America/Asuncion
          </p>
        </div>
      </div>

      {/* Accesos rápidos */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-4">
          Accesos rápidos
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('new-invoice')}
            className="flex items-center gap-3 p-3.5 text-left border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <PlusCircle className="w-5 h-5 text-blue-700 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Cargar nueva factura
              </p>
              <p className="text-xs text-slate-500">
                Registrar comprobante pendiente
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('my-invoices')}
            className="flex items-center gap-3 p-3.5 text-left border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <FileText className="w-5 h-5 text-slate-700 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Mis facturas
              </p>
              <p className="text-xs text-slate-500">
                Consultar, corregir y filtrar
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="flex items-center gap-3 p-3.5 text-left border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <UserCheck className="w-5 h-5 text-slate-700 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Mis datos personales
              </p>
              <p className="text-xs text-slate-500">
                Actualizar contacto o empleador
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleExport('PDF')}
            className="flex items-center gap-3 p-3.5 text-left border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Download className="w-5 h-5 text-red-700 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {exporting === 'PDF' ? 'Generando PDF...' : 'Descargar mi informe (PDF)'}
              </p>
              <p className="text-xs text-slate-500">
                Documento con código único
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleExport('EXCEL')}
            className="flex items-center gap-3 p-3.5 text-left border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-5 h-5 text-emerald-700 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {exporting === 'EXCEL'
                  ? 'Generando Excel...'
                  : 'Descargar mi informe (Excel)'}
              </p>
              <p className="text-xs text-slate-500">
                Planilla detallada en PYG
              </p>
            </div>
          </button>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onNavigate('change-password')}
              className="flex-1 flex items-center gap-2 p-3.5 text-left border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <KeyRound className="w-4 h-4 text-slate-700 shrink-0" />
              <span className="text-xs font-semibold text-slate-900">
                Cambiar contraseña
              </span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-2 px-4 py-3.5 border border-slate-200 rounded-lg text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors cursor-pointer"
              title="Cerrar sesión"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span className="text-xs font-semibold">Salir</span>
            </button>
          </div>
        </div>
      </div>

      {/* Notificaciones internas */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-slate-700" />
            <h2 className="text-base font-semibold text-slate-900">
              Notificaciones e historial de avisos
            </h2>
          </div>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {unreadCount} sin leer
          </span>
        </div>

        {notifications.length === 0 ? (
          <p className="text-sm text-slate-500">
            No posee notificaciones pendientes en este momento.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.slice(0, 8).map((n) => (
              <div
                key={n.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {n.title}
                    {!n.read && (
                      <span className="ml-2 text-xs font-normal text-blue-700">
                        · Nueva
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {formatDateTimePY(n.createdAt)}
                  </p>
                </div>
                {!n.read && n.targetUid === profile.uid && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(n.id)}
                    className="self-start sm:self-center text-xs font-medium text-blue-700 hover:underline cursor-pointer shrink-0"
                  >
                    Marcar leída
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
