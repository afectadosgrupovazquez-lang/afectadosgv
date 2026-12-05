import React, { useState } from 'react';
import { Check, KeyRound, ShieldAlert, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { evaluatePasswordStrength } from '../utils/formatters';

export function ChangePasswordView() {
  const { firebaseUser, userAccount, changePassword } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const hasPasswordProvider = firebaseUser?.providerData.some(
    (p) => p.providerId === 'password'
  );
  const strength = evaluatePasswordStrength(newPassword);
  const isStaff =
    userAccount?.role === 'superadmin' ||
    userAccount?.role === 'admin' ||
    userAccount?.role === 'verifier';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!strength.valid) {
      setError('La nueva contraseña debe cumplir todos los criterios de seguridad.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('La confirmación de contraseña no coincide.');
      return;
    }
    setSaving(true);
    try {
      await changePassword(currentPassword, newPassword);
      setSuccess('Contraseña actualizada correctamente.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar la contraseña.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Seguridad de la Cuenta y Contraseña
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Mantenga credenciales seguras y proteja el acceso a su ficha documental.
        </p>
      </div>

      {isStaff && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
            <ShieldAlert className="w-4 h-4 text-blue-700" />
            Autenticación Multifactor (MFA) para Administradores y Verificadores
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Estado actual:{' '}
            <strong>
              {userAccount?.mfaEnrolled
                ? 'Segundo factor activo en la cuenta'
                : 'Pendiente de activación de segundo factor (2FA)'}
            </strong>
            . Para cumplimiento institucional en cuentas administrativas, mantenga habilitado
            MFA/2FA por SMS o TOTP tanto en Google Workspace como en Firebase Authentication
            (Identity Platform).
          </p>
        </div>
      )}

      {!hasPasswordProvider ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-700">
          Su sesión está vinculada mediante <strong>Google Sign-In</strong>. La contraseña y la
          verificación en dos pasos se administran directamente desde la configuración de seguridad
          de su cuenta de Google.
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}
          {success && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
              {success}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-800 mb-1">
              Contraseña actual
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800 mb-1">
              Nueva contraseña
            </label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg grid grid-cols-2 gap-1.5 text-xs">
            {[
              { ok: strength.checks.length, label: 'Mínimo 8 caracteres' },
              { ok: strength.checks.upper, label: 'Una mayúscula' },
              { ok: strength.checks.lower, label: 'Una minúscula' },
              { ok: strength.checks.number, label: 'Un número' },
              { ok: strength.checks.special, label: 'Un símbolo (!@#...)' },
            ].map((item) => (
              <div
                key={item.label}
                className={`flex items-center gap-1.5 ${
                  item.ok ? 'text-emerald-700' : 'text-slate-500'
                }`}
              >
                {item.ok ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                <span>{item.label}</span>
              </div>
            ))}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800 mb-1">
              Confirmar nueva contraseña
            </label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              {saving ? 'Actualizando...' : 'Actualizar contraseña'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
