import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  FileDown,
  Info,
  KeyRound,
  Lock,
  Mail,
  ShieldAlert,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { exportUserManualPDF } from '../services/reportService';
import { evaluatePasswordStrength } from '../utils/formatters';
import { AuthMode } from './AuthView';

interface Props {
  onNavigateAuth?: (mode: AuthMode) => void;
}

const FAQS = [
  {
    q: '¿Quiénes pueden utilizar esta plataforma?',
    a: 'Esta herramienta es de uso exclusivo y totalmente gratuito para ex empleados, colaboradores, prestadores de servicios y personal tercerizado del ex Grupo Vázquez (incluyendo Monchis, MUV y otras empresas del grupo) que registren facturas pendientes de cobro.',
  },
  {
    q: '¿Tiene algún costo registrarse o cargar facturas?',
    a: 'No. La plataforma es 100% gratuita, sin aranceles, comisiones ni intermediarios. Ninguna persona está autorizada a cobrar por el registro.',
  },
  {
    q: '¿Debo adjuntar fotos o archivos PDF de mis facturas?',
    a: 'No. Para agilizar la carga desde cualquier teléfono o computadora, no se solicita adjuntar fotografías ni documentos en PDF. Solo deberá completar correctamente los datos de cada factura (número, monto en Guaraníes, periodo adeudado y empresa).',
  },
  {
    q: '¿Necesito validar mi correo electrónico antes de ingresar?',
    a: 'No. El acceso es directo e inmediato mediante su cuenta de Google o con usuario y contraseña. Una vez que complete sus datos, el sistema le enviará automáticamente un correo electrónico confirmando que toda su información fue cargada satisfactoriamente.',
  },
];

export function PublicLanding(_props: Props) {
  const {
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    sendPasswordReset,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<'portal' | 'info'>('portal');
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [legalTab, setLegalTab] = useState<'privacy' | 'terms'>('privacy');

  const strength = evaluatePasswordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (authMode === 'reset') {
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

    if (authMode === 'register') {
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
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Encabezado limpio de 3 zonas */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-6 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('portal')}
            className="text-sm sm:text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer text-left"
          >
            Portal Ex Grupo Vázquez
          </button>

          <nav className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('portal')}
              className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'portal'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Acceso al Portal
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('info')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'info'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Info className="w-3.5 h-3.5 shrink-0" />
              Información del Portal
            </button>
          </nav>
        </div>
      </header>

      <main className="flex-1 flex flex-col">
        {activeTab === 'portal' ? (
          /* Página principal: únicamente acceso al portal (sin banner) */
          <section className="flex-1 flex items-center py-8 sm:py-12 px-4 sm:px-6">
            <div className="max-w-lg mx-auto w-full">
              <div className="mb-6">
                <p className="text-xs font-semibold text-blue-800 mb-2">
                  Plataforma de uso exclusivo y gratuito para ex empleados del ex Grupo Vázquez
                </p>
                <h1
                  className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight leading-snug mb-3"
                  style={{ textWrap: 'balance' }}
                >
                  Registro y Acceso al Portal de ex Empleados/Tercierizados del Grupo Vazquez. (Monchis y MUV).
                </h1>
                <p className="text-sm text-slate-600 mb-4">
                  Ingrese de forma directa con su cuenta de Google o con su correo electrónico y contraseña.
                </p>
                <button
                  type="button"
                  onClick={() => exportUserManualPDF()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <FileDown className="w-4 h-4 text-blue-700 shrink-0" />
                  Descargar manual paso a paso (PDF)
                </button>
              </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-5">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('login');
                        setError(null);
                        setInfoMessage(null);
                      }}
                      className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        authMode === 'login'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Iniciar sesión
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('register');
                        setError(null);
                        setInfoMessage(null);
                      }}
                      className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        authMode === 'register'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Registrarme
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('reset');
                        setError(null);
                        setInfoMessage(null);
                      }}
                      className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        authMode === 'reset'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Recuperar clave
                    </button>
                  </div>

                  {authMode !== 'reset' && (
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
                        Ingresar con cuenta de Google
                      </button>

                      <div className="my-4 flex items-center gap-3">
                        <div className="h-px flex-1 bg-slate-200" />
                        <span className="text-xs text-slate-500">O con correo y contraseña</span>
                        <div className="h-px flex-1 bg-slate-200" />
                      </div>
                    </>
                  )}

                  {error && (
                    <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2 text-xs sm:text-sm text-red-800">
                      <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0 text-red-700" />
                      <span>{error}</span>
                    </div>
                  )}

                  {infoMessage && (
                    <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-900">
                      {infoMessage}
                    </div>
                  )}

                  <form onSubmit={handleSubmit} className="space-y-3.5">
                    {authMode === 'register' && (
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Nombre y apellido completo
                        </label>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Ej. María González"
                          className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Correo electrónico
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="nombre@correo.com"
                          className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                        />
                      </div>
                    </div>

                    {authMode !== 'reset' && (
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Contraseña
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                          <input
                            type="password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                          />
                        </div>
                      </div>
                    )}

                    {authMode === 'register' && (
                      <>
                        <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg grid grid-cols-2 gap-1 text-[11px]">
                          {[
                            { ok: strength.checks.length, label: 'Mínimo 8 caracteres' },
                            { ok: strength.checks.upper, label: 'Una mayúscula' },
                            { ok: strength.checks.lower, label: 'Una minúscula' },
                            { ok: strength.checks.number, label: 'Un número' },
                            { ok: strength.checks.special, label: 'Un símbolo (!@#...)' },
                          ].map((item) => (
                            <div
                              key={item.label}
                              className={`flex items-center gap-1 ${
                                item.ok ? 'text-emerald-700' : 'text-slate-500'
                              }`}
                            >
                              {item.ok ? (
                                <Check className="w-3 h-3 shrink-0" />
                              ) : (
                                <X className="w-3 h-3 shrink-0" />
                              )}
                              <span>{item.label}</span>
                            </div>
                          ))}
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Confirmar contraseña
                          </label>
                          <input
                            type="password"
                            required
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Repita su contraseña"
                            className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                          />
                        </div>
                      </>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {authMode === 'login' && <KeyRound className="w-4 h-4" />}
                      {authMode === 'register' && <UserPlus className="w-4 h-4" />}
                      {authMode === 'reset' && <Mail className="w-4 h-4" />}
                      {submitting
                        ? 'Procesando...'
                        : authMode === 'login'
                          ? 'Ingresar al portal'
                          : authMode === 'register'
                            ? 'Crear cuenta e ingresar'
                            : 'Enviar enlace de recuperación'}
                    </button>
                  </form>
                </div>
            </div>
          </section>
        ) : (
          /* Pestaña secundaria: Toda la información del portal */
          <div className="flex-1">
            <section className="max-w-7xl mx-auto px-6 py-12">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-10">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                    Información del Portal y Guía de Registro
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Plataforma de uso exclusivo y gratuito para ex empleados y tercerizados del ex Grupo Vázquez (Monchis y MUV).
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => exportUserManualPDF()}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <FileDown className="w-4 h-4 text-blue-700 shrink-0" />
                    Manual en PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('portal')}
                    className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Ir al acceso al portal
                  </button>
                </div>
              </div>

              <div className="grid md:grid-cols-3 gap-6 mb-12">
                <div className="bg-white border border-slate-200 rounded-xl p-6">
                  <p className="text-xs font-medium text-slate-500 mb-2">
                    01. Uso exclusivo y gratuito
                  </p>
                  <h3 className="text-lg font-semibold text-slate-900 mb-2">
                    Exclusivo para ex empleados
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Herramienta sin costo alguno destinada únicamente a ex colaboradores, prestadores
                    de servicios y personal tercerizado vinculados al ex Grupo Vázquez.
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-6">
                  <p className="text-xs font-medium text-slate-500 mb-2">
                    02. Carga ágil sin archivos
                  </p>
                  <h3 className="text-lg font-semibold text-slate-900 mb-2">
                    Solo datos de sus facturas
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    No necesita subir fotos ni archivos PDF. Ingrese únicamente el número de factura,
                    el monto en Guaraníes, el periodo adeudado y la empresa correspondiente.
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-6">
                  <p className="text-xs font-medium text-slate-500 mb-2">
                    03. Confirmación automática
                  </p>
                  <h3 className="text-lg font-semibold text-slate-900 mb-2">
                    Resguardo y correo final
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Sus datos personales nunca son públicos. Al completar su registro recibirá un
                    correo electrónico confirmando que toda su información fue cargada satisfactoriamente.
                  </p>
                </div>
              </div>

              {/* Cómo registrarse en 4 pasos */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 mb-12">
                <h3 className="text-xl font-bold text-slate-900 mb-6">
                  Cómo completar su registro en 4 pasos
                </h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {[
                    {
                      step: '01. Ingreso directo al sistema',
                      desc: 'Acceda con su cuenta de Google o cree su usuario con correo y contraseña sin esperar validaciones previas de email.',
                    },
                    {
                      step: '02. Ficha personal y empleador',
                      desc: 'Complete sus nombres, cédula de identidad, teléfono, departamento, distrito y seleccione su Empresa/Empleador (Monchis, MUV u otras).',
                    },
                    {
                      step: '03. Datos de facturas pendientes',
                      desc: 'Cargue únicamente los datos de cada factura (número, monto en Guaraníes y periodo desde/hasta), sin subir fotos ni archivos PDF.',
                    },
                    {
                      step: '04. Correo de confirmación',
                      desc: 'Una vez completados sus datos, recibirá un correo electrónico confirmando que fueron cargados satisfactoriamente y podrá descargar su informe.',
                    },
                  ].map((item) => (
                    <div
                      key={item.step}
                      className="p-4 bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      <h4 className="text-sm font-semibold text-slate-900 mb-1.5">
                        {item.step}
                      </h4>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Preguntas frecuentes */}
              <div className="mb-12">
                <h3 className="text-xl font-bold text-slate-900 mb-4">
                  Preguntas frecuentes
                </h3>
                <div className="divide-y divide-slate-200 bg-white border border-slate-200 rounded-xl">
                  {FAQS.map((item, idx) => {
                    const isOpen = openFaq === idx;
                    return (
                      <div key={item.q} className="p-5">
                        <button
                          type="button"
                          onClick={() => setOpenFaq(isOpen ? null : idx)}
                          className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                        >
                          <span className="text-sm sm:text-base font-semibold text-slate-900">
                            {item.q}
                          </span>
                          {isOpen ? (
                            <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                          )}
                        </button>
                        {isOpen && (
                          <p className="text-sm text-slate-600 leading-relaxed mt-3">
                            {item.a}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Privacidad y Términos */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                  <h3 className="text-xl font-bold text-slate-900">
                    Privacidad y Condiciones de Uso
                  </h3>
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setLegalTab('privacy')}
                      className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        legalTab === 'privacy'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Política de privacidad
                    </button>
                    <button
                      type="button"
                      onClick={() => setLegalTab('terms')}
                      className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        legalTab === 'terms'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Términos y condiciones
                    </button>
                  </div>
                </div>

                {legalTab === 'privacy' ? (
                  <div className="space-y-3 text-sm text-slate-700 leading-relaxed">
                    <p>
                      Toda información registrada en esta plataforma es de uso confidencial y
                      exclusivo para el padrón de ex empleados y tercerizados del ex Grupo Vázquez.
                      No se exponen públicamente nombres, números de cédula, RUC ni montos
                      individuales.
                    </p>
                    <p>
                      Cada usuario accede únicamente a sus propios datos y facturas mediante control
                      estricto en base de datos, y recibe una notificación por correo electrónico una
                      vez completada la carga.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 text-sm text-slate-700 leading-relaxed">
                    <p>
                      El acceso y utilización del portal es completamente gratuito para ex empleados
                      y prestadores vinculados al ex Grupo Vázquez. El declarante manifiesta que los
                      datos consignados sobre facturas y periodos adeudados son fidedignos.
                    </p>
                    <p>
                      La verificación en plataforma representa una revisión de consistencia de los
                      datos cargados y no constituye reconocimiento judicial automático de deuda.
                    </p>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </main>

      <footer className="bg-slate-900 text-slate-300 px-6 py-5 border-t border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <p className="font-medium text-white">
            Registro y Acceso al Portal de ex Empleados/Tercierizados del Grupo Vazquez. (Monchis y MUV).
          </p>
          <p className="text-slate-400">
            Uso exclusivo y gratuito · afectadosgrupovazquez@gmail.com
          </p>
        </div>
      </footer>
    </div>
  );
}
