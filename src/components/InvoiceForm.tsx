import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Building2, CheckCircle2, Save, X } from 'lucide-react';
import {
  createInvoice,
  getActiveCompanies,
  sendRegistrationConfirmationEmail,
  updateInvoiceByOwner,
} from '../services/firestoreService';
import { Company, Invoice, WorkerProfile } from '../types/domain';
import { formatPYG } from '../utils/formatters';

interface Props {
  profile: WorkerProfile;
  existingInvoices: Invoice[];
  editingInvoice?: Invoice | null;
  onSaved: () => void;
  onCancel?: () => void;
}

export function InvoiceForm({
  profile,
  existingInvoices,
  editingInvoice,
  onSaved,
  onCancel,
}: Props) {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loadingCompanies, setLoadingCompanies] = useState(true);

  const [invoiceNumber, setInvoiceNumber] = useState(
    editingInvoice?.invoiceNumber || ''
  );
  const [amountInput, setAmountInput] = useState(
    editingInvoice ? String(editingInvoice.amount) : ''
  );
  const [periodStart, setPeriodStart] = useState(
    editingInvoice?.periodStart || ''
  );
  const [periodEnd, setPeriodEnd] = useState(editingInvoice?.periodEnd || '');
  const [issueDate, setIssueDate] = useState(editingInvoice?.issueDate || '');
  const [companyId, setCompanyId] = useState(
    editingInvoice?.companyId || profile.employerId
  );
  const [concept, setConcept] = useState(editingInvoice?.concept || '');
  const [timbrado, setTimbrado] = useState(editingInvoice?.timbrado || '');
  const [observations, setObservations] = useState(
    editingInvoice?.observations || ''
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await getActiveCompanies();
        if (!active) return;
        setCompanies(list);
        if (!editingInvoice) {
          const defaultActive = list.find((c) => c.id === profile.employerId);
          setCompanyId(defaultActive ? defaultActive.id : list[0]?.id || '');
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'No se pudo cargar el catálogo de empresas.'
          );
        }
      } finally {
        if (active) setLoadingCompanies(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [editingInvoice, profile.employerId]);

  const parsedAmount = useMemo(() => {
    const clean = amountInput.replace(/\D/g, '');
    return clean ? parseInt(clean, 10) : 0;
  }, [amountInput]);

  const duplicateWarning = useMemo(() => {
    const norm = invoiceNumber.trim().toLowerCase();
    if (!norm) return null;
    const match = existingInvoices.find(
      (inv) =>
        inv.id !== editingInvoice?.id &&
        inv.invoiceNumber.trim().toLowerCase() === norm &&
        inv.companyId === companyId
    );
    if (match) {
      return `Advertencia: ya existe una factura con el número "${match.invoiceNumber}" para esta misma empresa (${match.status}).`;
    }
    return null;
  }, [companyId, editingInvoice?.id, existingInvoices, invoiceNumber]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (invoiceNumber.trim().length < 3) {
      setError('Ingrese un número de factura válido (mínimo 3 caracteres).');
      return;
    }
    if (!parsedAmount || parsedAmount <= 0) {
      setError('El monto total de la factura en Guaraníes debe ser mayor a cero.');
      return;
    }
    if (!periodStart || !periodEnd) {
      setError('Complete las fechas Desde y Hasta del periodo adeudado.');
      return;
    }
    if (periodEnd < periodStart) {
      setError('La fecha final del periodo no puede ser anterior a la fecha inicial.');
      return;
    }
    if (!companyId) {
      setError('Seleccione la empresa correspondiente a esta factura.');
      return;
    }

    const selectedCo = companies.find((c) => c.id === companyId);
    const companyName =
      selectedCo?.name ||
      (editingInvoice?.companyId === companyId
        ? editingInvoice.companyName
        : profile.employerName);

    setSubmitting(true);
    try {
      if (editingInvoice) {
        await updateInvoiceByOwner(editingInvoice, profile.email, {
          invoiceNumber: invoiceNumber.trim(),
          amount: parsedAmount,
          periodStart,
          periodEnd,
          issueDate: issueDate || undefined,
          companyId,
          companyName,
          concept: concept.trim() || undefined,
          timbrado: timbrado.trim() || undefined,
          observations: observations.trim() || undefined,
        });
        setSuccess(
          'Factura actualizada correctamente y enviada nuevamente a revisión.'
        );
      } else {
        await createInvoice(profile.uid, profile.email, {
          invoiceNumber: invoiceNumber.trim(),
          amount: parsedAmount,
          periodStart,
          periodEnd,
          issueDate: issueDate || undefined,
          companyId,
          companyName,
          concept: concept.trim() || undefined,
          timbrado: timbrado.trim() || undefined,
          observations: observations.trim() || undefined,
        });

        const emailRes = await sendRegistrationConfirmationEmail({
          fullName: `${profile.firstName} ${profile.lastName}`,
          ci: profile.ci,
          employerName: companyName,
          departmentName: profile.departmentName,
          districtName: profile.districtName,
          eventType: 'invoice',
          invoiceNumber: invoiceNumber.trim(),
          amountFormatted: formatPYG(parsedAmount),
        });

        setSuccess(
          emailRes.sent
            ? `Todos sus datos fueron cargados satisfactoriamente. Enviamos una confirmación a ${profile.email}.`
            : 'Todos sus datos fueron cargados satisfactoriamente en el sistema.'
        );
        setInvoiceNumber('');
        setAmountInput('');
        setPeriodStart('');
        setPeriodEnd('');
        setIssueDate('');
        setConcept('');
        setTimbrado('');
        setObservations('');
      }
      onSaved();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar la factura. Verifique los datos.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {editingInvoice
              ? `Editar Factura N° ${editingInvoice.invoiceNumber}`
              : 'Cargar Datos de Factura Pendiente'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Solo complete los datos requeridos en Guaraníes enteros (PYG). No es necesario adjuntar
            fotos ni archivos PDF.
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <X className="w-4 h-4" />
            Cancelar
          </button>
        )}
      </div>

      {editingInvoice?.status === 'Observada' && editingInvoice.statusReason && (
        <div className="mb-5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
          <p className="font-semibold">Motivo de observación del verificador:</p>
          <p className="mt-1">{editingInvoice.statusReason}</p>
        </div>
      )}

      {duplicateWarning && (
        <div className="mb-5 p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-sm text-amber-900">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{duplicateWarning}</span>
        </div>
      )}

      {error && (
        <div className="mb-5 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {success && (
        <div className="mb-5 p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-sm text-emerald-900">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5"
      >
        <div className="grid sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-sm font-medium text-slate-800 mb-1.5">
              Número de factura <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={40}
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              placeholder="Ej. 001-001-0001234"
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800 mb-1.5">
              Monto total en Guaraníes (PYG) <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              inputMode="numeric"
              required
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value.replace(/\D/g, ''))}
              placeholder="Ej. 4500000"
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
            {parsedAmount > 0 && (
              <p className="text-xs text-slate-600 font-mono tabular-nums mt-1">
                Importe formateado: {formatPYG(parsedAmount)}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800 mb-1.5">
              Periodo desde <span className="text-red-600">*</span>
            </label>
            <input
              type="date"
              required
              value={periodStart}
              onChange={(e) => setPeriodStart(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800 mb-1.5">
              Periodo hasta <span className="text-red-600">*</span>
            </label>
            <input
              type="date"
              required
              value={periodEnd}
              onChange={(e) => setPeriodEnd(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800 mb-1.5">
              Empresa del grupo / Empleador <span className="text-red-600">*</span>
            </label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
              <select
                required
                disabled={loadingCompanies}
                value={companyId}
                onChange={(e) => setCompanyId(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              >
                {editingInvoice?.companyId &&
                  !companies.some((c) => c.id === editingInvoice.companyId) && (
                    <option value={editingInvoice.companyId}>
                      {editingInvoice.companyName} (histórica)
                    </option>
                  )}
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.id === profile.employerId ? ' (Empresa principal)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800 mb-1.5">
              Fecha de emisión de la factura
            </label>
            <input
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800 mb-1.5">
              Timbrado (si corresponde)
            </label>
            <input
              type="text"
              maxLength={20}
              value={timbrado}
              onChange={(e) => setTimbrado(e.target.value.replace(/\D/g, ''))}
              placeholder="Ej. 16543210"
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800 mb-1.5">
              Concepto del servicio prestado
            </label>
            <input
              type="text"
              maxLength={300}
              value={concept}
              onChange={(e) => setConcept(e.target.value)}
              placeholder="Ej. Servicios tercerizados de reparto / soporte"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-800 mb-1.5">
              Observaciones
            </label>
            <textarea
              rows={2}
              maxLength={600}
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              placeholder="Detalles adicionales relevantes para la revisión..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={submitting || loadingCompanies}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {submitting
              ? 'Guardando...'
              : editingInvoice
                ? 'Guardar correcciones'
                : 'Guardar datos de factura'}
          </button>
        </div>
      </form>
    </div>
  );
}
