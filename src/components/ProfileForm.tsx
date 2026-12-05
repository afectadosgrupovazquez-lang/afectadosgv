import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Building2, CheckCircle2, Save } from 'lucide-react';
import {
  getDepartmentByCode,
  getDistrictByCode,
  getDistrictsByDepartment,
  PARAGUAY_DEPARTMENTS,
} from '../data/paraguayGeography';
import {
  getActiveCompanies,
  saveWorkerProfile,
  sendRegistrationConfirmationEmail,
} from '../services/firestoreService';
import { AffectedType, Company, WorkerProfile } from '../types/domain';
import {
  formatDateTimePY,
  normalizeCI,
  normalizePhone,
  validateCI,
  validateParaguayPhone,
  validateRUC,
} from '../utils/formatters';

const AFFECTED_TYPES: AffectedType[] = [
  'Trabajador',
  'Tercerizado',
  'Prestador de servicios',
  'Empresa',
  'Otro',
];

interface Props {
  uid: string;
  email: string;
  existingProfile: WorkerProfile | null;
  onSaved: (profile: WorkerProfile) => void;
}

export function ProfileForm({ uid, email, existingProfile, onSaved }: Props) {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loadingCompanies, setLoadingCompanies] = useState(true);

  const [firstName, setFirstName] = useState(existingProfile?.firstName || '');
  const [lastName, setLastName] = useState(existingProfile?.lastName || '');
  const [ci, setCi] = useState(existingProfile?.ci || '');
  const [departmentCode, setDepartmentCode] = useState(
    existingProfile?.departmentCode || '00'
  );
  const [districtCode, setDistrictCode] = useState(
    existingProfile?.districtCode || '0001'
  );
  const [ruc, setRuc] = useState(existingProfile?.ruc || '');
  const [businessName, setBusinessName] = useState(
    existingProfile?.businessName || ''
  );
  const [phone, setPhone] = useState(existingProfile?.phone || '');
  const [affectedType, setAffectedType] = useState<AffectedType>(
    existingProfile?.affectedType || 'Trabajador'
  );
  const [employerId, setEmployerId] = useState(
    existingProfile?.employerId || ''
  );
  const [observations, setObservations] = useState(
    existingProfile?.observations || ''
  );
  const [privacyAccepted, setPrivacyAccepted] = useState(
    existingProfile?.privacyAccepted ?? false
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await getActiveCompanies();
        if (!active) return;
        setCompanies(list);
        if (!existingProfile?.employerId && list.length > 0) {
          setEmployerId('');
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
  }, [existingProfile?.employerId]);

  const availableDistricts = useMemo(
    () => getDistrictsByDepartment(departmentCode),
    [departmentCode]
  );

  const handleDepartmentChange = (newDept: string) => {
    setDepartmentCode(newDept);
    const firstDist = getDistrictsByDepartment(newDept)[0];
    setDistrictCode(firstDist ? firstDist.code : '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (firstName.trim().length < 2 || lastName.trim().length < 2) {
      setError('Ingrese nombres y apellidos válidos.');
      return;
    }
    if (!validateCI(ci)) {
      setError(
        'Ingrese un número de Cédula de Identidad válido (entre 5 y 12 dígitos numéricos, sin puntos).'
      );
      return;
    }
    if (!validateRUC(ruc)) {
      setError('El formato del RUC debe incluir dígito verificador (ej. 80012345-6).');
      return;
    }
    if (
      (affectedType === 'Empresa' || affectedType === 'Prestador de servicios') &&
      !ruc.trim()
    ) {
      setError(
        'Para Prestador de servicios o Empresa, complete el campo RUC/Número y Razón social.'
      );
      return;
    }
    if (!validateParaguayPhone(phone)) {
      setError(
        'Ingrese un número de teléfono celular de Paraguay válido (ej. 0981123456 o +595981123456).'
      );
      return;
    }
    if (!departmentCode || !districtCode) {
      setError('Seleccione Departamento y Distrito/Ciudad.');
      return;
    }
    if (!employerId) {
      setError('Seleccione su Empresa/Empleador.');
      return;
    }
    if (!privacyAccepted) {
      setError('Debe aceptar la Política de Privacidad para continuar.');
      return;
    }

    const dept = getDepartmentByCode(departmentCode);
    const dist = getDistrictByCode(districtCode);
    const selectedCompany = companies.find((c) => c.id === employerId);
    const employerName =
      selectedCompany?.name ||
      (existingProfile?.employerId === employerId
        ? existingProfile.employerName
        : '');

    if (!dept || !dist || !employerName) {
      setError('Verifique la selección de ubicación y Empresa/Empleador.');
      return;
    }

    setSaving(true);
    try {
      const saved = await saveWorkerProfile(uid, email, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        ci: normalizeCI(ci),
        departmentCode: dept.code,
        departmentName: dept.name,
        districtCode: dist.code,
        districtName: dist.name,
        ruc: ruc.trim(),
        businessName: businessName.trim(),
        phone: normalizePhone(phone),
        affectedType,
        employerId,
        employerName,
        observations: observations.trim(),
        privacyAccepted: true,
      });

      const emailRes = await sendRegistrationConfirmationEmail({
        fullName: `${saved.firstName} ${saved.lastName}`,
        ci: saved.ci,
        employerName: saved.employerName,
        departmentName: saved.departmentName,
        districtName: saved.districtName,
        eventType: 'profile',
      });

      setSuccessMsg(
        emailRes.sent
          ? `Todos sus datos fueron cargados satisfactoriamente. Enviamos una confirmación a ${email}.`
          : 'Todos sus datos fueron cargados satisfactoriamente en el sistema.'
      );
      onSaved(saved);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar su ficha de datos personales.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          {existingProfile
            ? 'Mis Datos Personales y Comerciales'
            : 'Completar Ficha Obligatoria de Registro'}
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Plataforma de uso exclusivo y gratuito para ex empleados del ex Grupo Vázquez.{' '}
          {existingProfile
            ? `Última actualización: ${formatDateTimePY(existingProfile.updatedAt)}`
            : 'Complete todos los campos obligatorios para habilitar la carga de facturas.'}
        </p>
      </div>

      {!existingProfile && (
        <div className="mb-6 p-4 rounded-xl bg-blue-50 border border-blue-200 text-sm text-blue-900">
          La carga de facturas permanecerá deshabilitada hasta completar y guardar esta ficha con
          su Cédula de Identidad, ubicación geográfica y Empresa/Empleador.
        </div>
      )}

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-red-800">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-sm text-emerald-900">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
      >
        <div className="grid sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-sm font-medium text-slate-800 mb-1.5">
              Nombres <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Ej. Carlos Alberto"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-800 mb-1.5">
              Apellidos <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Ej. Benítez Gómez"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800 mb-1.5">
              Cédula de identidad (sin puntos) <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              disabled={Boolean(existingProfile)}
              value={ci}
              onChange={(e) => setCi(e.target.value.replace(/\D/g, ''))}
              placeholder="Ej. 4521890"
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 disabled:bg-slate-100 disabled:text-slate-600"
            />
            {existingProfile && (
              <p className="text-xs text-slate-500 mt-1">
                La cédula queda bloqueada para evitar duplicidad de identidad.
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800 mb-1.5">
              Teléfono celular <span className="text-red-600">*</span>
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Ej. 0981123456"
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800 mb-1.5">
              Departamento (Codificación ANR Paraguay) <span className="text-red-600">*</span>
            </label>
            <select
              required
              value={departmentCode}
              onChange={(e) => handleDepartmentChange(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            >
              {PARAGUAY_DEPARTMENTS.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.code} - {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800 mb-1.5">
              Distrito / Ciudad <span className="text-red-600">*</span>
            </label>
            <select
              required
              value={districtCode}
              onChange={(e) => setDistrictCode(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            >
              {availableDistricts.map((dist) => (
                <option key={dist.code} value={dist.code}>
                  {dist.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800 mb-1.5">
              Tipo de afectado <span className="text-red-600">*</span>
            </label>
            <select
              required
              value={affectedType}
              onChange={(e) => setAffectedType(e.target.value as AffectedType)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            >
              {AFFECTED_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800 mb-1.5">
              Empresa / Empleador <span className="text-red-600">*</span>
            </label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
              <select
                required
                disabled={loadingCompanies}
                value={employerId}
                onChange={(e) => setEmployerId(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 disabled:bg-slate-100"
              >
                <option value="">
                  {loadingCompanies
                    ? 'Cargando catálogo de empresas...'
                    : companies.length === 0
                      ? 'Sin empresas activas disponibles'
                      : 'Seleccione una empresa...'}
                </option>
                {existingProfile?.employerId &&
                  !companies.some((c) => c.id === existingProfile.employerId) && (
                    <option value={existingProfile.employerId}>
                      {existingProfile.employerName} (histórica / inactiva)
                    </option>
                  )}
                {companies.map((co) => (
                  <option key={co.id} value={co.id}>
                    {co.name}
                    {co.ruc ? ` (RUC ${co.ruc})` : ''}
                  </option>
                ))}
              </select>
            </div>
            {!loadingCompanies && companies.length === 0 && (
              <p className="text-xs text-amber-700 mt-1">
                No hay empresas activas en el catálogo. Un administrador debe habilitarlas desde el
                panel de Empresas/Empleadores.
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800 mb-1.5">
              RUC / Número (con dígito verificador)
            </label>
            <input
              type="text"
              value={ruc}
              onChange={(e) => setRuc(e.target.value)}
              placeholder="Ej. 4521890-3 o 80012345-6"
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800 mb-1.5">
              Razón social
            </label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Razón social si corresponde"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-800 mb-1.5">
              Correo electrónico asociado a la cuenta
            </label>
            <input
              type="email"
              disabled
              value={email}
              className="w-full px-3.5 py-2.5 text-sm bg-slate-100 text-slate-600 border border-slate-200 rounded-lg"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-800 mb-1.5">
              Observaciones opcionales
            </label>
            <textarea
              rows={3}
              maxLength={600}
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              placeholder="Aclaraciones sobre su vínculo laboral o comercial (opcional)..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-200">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              required
              checked={privacyAccepted}
              onChange={(e) => setPrivacyAccepted(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
            />
            <span className="text-sm text-slate-700 leading-relaxed">
              Acepto la Política de Privacidad y declaro que los datos consignados en esta ficha
              son fidedignos y corresponden a mi situación real frente al ex Grupo Vázquez / UENO
              BANK.
            </span>
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || loadingCompanies}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Guardando ficha...' : 'Guardar datos personales'}
          </button>
        </div>
      </form>
    </div>
  );
}
