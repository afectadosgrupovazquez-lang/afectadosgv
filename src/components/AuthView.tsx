import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  KeyRound,
  Lock,
  Mail,
  ShieldAlert,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { evaluatePasswordStrength } from '../utils/formatters';

export type AuthMode = 'login' | 'register' | 'reset';

interface Props {
  initialMode?: AuthMode;
  onBack: () => void;
}

export function AuthView({ initialMode = 'login', onBack }: Props) {
  const {
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    sendPasswordReset,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const strength = evaluatePasswordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (mode === 'reset') {
      if (!email.trim()) {
        setError('Ingrese su correo electrónico para recibir el enlace de recuperación.');
        return;
      }
      setSubmitting(true);
      try {
        await sendPasswordReset(email);
        setInfoMessage(
          'Se ha enviado un correo electrónico con instrucciones para restablecer su contraseña.'
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No se pudo enviar el correo.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'register') {
      if (fullName.trim().length < 3) {
        setError('Ingrese su nombre y apellido completo.');
        return;
      }
      if (!strength.valid) {
        setError('La contraseña debe cumplir con todos los criterios de seguridad.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Las contraseñas ingresadas no coinciden.');
        return;
      }
      setSubmitting(true);
      try {
        await registerWithEmail(email, password, fullName);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al registrar cuenta.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      await loginWithEmail(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setInfoMessage(null);
    setSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo ingresar con Google.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver al portal principal
          </button>
          <span className="text-sm font-semibold text-slate-900 truncate">
            Plataforma Gratuita Ex Empleados · Ex Grupo Vázquez
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="mb-6">
            <p className="text-xs font-medium text-blue-800 mb-1">
              Uso exclusivo y gratuito para ex empleados del ex Grupo Vázquez
            </p>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {mode === 'login' && 'Ingreso directo a la plataforma'}
              {mode === 'register' && 'Crear acceso de ex empleado'}
              {mode === 'reset' && 'Recuperar contraseña'}
            </h1>
            <p className="text-sm text-slate-600 mt-1.5">
              {mode === 'login' &&
                'Ingrese de forma inmediata con su cuenta de Google o con su correo y contraseña.'}
              {mode === 'register' &&
                'Acceso inmediato sin validación previa por correo. Al finalizar la carga de sus datos recibirá un correo de confirmación.'}
              {mode === 'reset' &&
                'Ingrese su correo electrónico para recibir un enlace de restablecimiento.'}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setInfoMessage(null);
              }}
              className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
                setInfoMessage(null);
              }}
              className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Registrarme
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('reset');
                setError(null);
                setInfoMessage(null);
              }}
              className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'reset'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Recuperar
            </button>
          </div>

          {mode !== 'reset' && (
            <>
              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogle}
                className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                Ingresar directamente con Google
              </button>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-xs text-slate-500">O ingresar con correo y clave</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>
            </>
          )}

          {error && (
            <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-red-800">
              <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0 text-red-700" />
              <span>{error}</span>
            </div>
          )}

          {infoMessage && (
            <div className="mb-5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
              {infoMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-sm font-medium text-slate-800 mb-1.5">
                  Nombre y apellido completo
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ej. María González"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-800 mb-1.5">
                Correo electrónico (para recibir confirmación final)
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nombre@correo.com"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div>
                <label className="block text-sm font-medium text-slate-800 mb-1.5">
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
              </div>
            )}

            {mode === 'register' && (
              <>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                  <p className="text-xs font-medium text-slate-700">
                    Requisitos de contraseña segura:
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 text-xs">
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
                        {item.ok ? (
                          <Check className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <X className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{item.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-800 mb-1.5">
                    Confirmar contraseña
                  </label>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repita su contraseña"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {mode === 'login' && <KeyRound className="w-4 h-4" />}
              {mode === 'register' && <UserPlus className="w-4 h-4" />}
              {mode === 'reset' && <Mail className="w-4 h-4" />}
              {submitting
                ? 'Procesando...'
                : mode === 'login'
                  ? 'Ingresar con correo y contraseña'
                  : mode === 'register'
                    ? 'Registrarme e ingresar ahora'
                    : 'Enviar enlace de recuperación'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
