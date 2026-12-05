import { useState } from 'react';
import { Lock, ShieldAlert } from 'lucide-react';
import { AuthMode, AuthView } from './components/AuthView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicLanding } from './components/PublicLanding';
import { WorkspaceShell } from './components/WorkspaceShell';
import { AuthProvider, useAuth } from './context/AuthContext';

function AppContent() {
  const {
    firebaseUser,
    userAccount,
    authReady,
    loading,
    logout,
  } = useAuth();

  const [authViewMode, setAuthViewMode] = useState<AuthMode | null>(null);

  if (!authReady || loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-xl px-8 py-6 text-center space-y-2">
          <div className="w-6 h-6 border-2 border-slate-900 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-slate-700">
            Iniciando sesión segura...
          </p>
        </div>
      </div>
    );
  }

  // Usuario bloqueado o dado de baja lógica (revocación de acceso)
  if (firebaseUser && userAccount && userAccount.status !== 'active') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 space-y-4">
          <div className="flex items-center gap-3 text-red-700">
            {userAccount.status === 'blocked' ? (
              <Lock className="w-6 h-6 shrink-0" />
            ) : (
              <ShieldAlert className="w-6 h-6 shrink-0" />
            )}
            <h1 className="text-xl font-bold text-slate-900">
              Acceso suspendido o inactivo
            </h1>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Esta cuenta se encuentra actualmente en estado{' '}
            <strong>
              {userAccount.status === 'blocked' ? 'Bloqueado' : 'Inactivo'}
            </strong>
            . Para consultas o rehabilitación, escriba a{' '}
            <span className="font-medium text-slate-900">
              afectadosgrupovazquez@gmail.com
            </span>
            .
          </p>
          <button
            type="button"
            onClick={logout}
            className="w-full px-4 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  if (firebaseUser && userAccount) {
    return <WorkspaceShell />;
  }

  if (authViewMode) {
    return (
      <AuthView
        initialMode={authViewMode}
        onBack={() => setAuthViewMode(null)}
      />
    );
  }

  return <PublicLanding onNavigateAuth={(mode) => setAuthViewMode(mode)} />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ErrorBoundary>
  );
}
