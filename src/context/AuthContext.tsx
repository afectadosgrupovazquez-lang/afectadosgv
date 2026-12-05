import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  User,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import {
  bootstrapInitialCatalogIfNeeded,
  ensureUserAccount,
  getWorkerProfile,
} from '../services/firestoreService';
import { UserAccount, WorkerProfile } from '../types/domain';

interface AuthContextValue {
  firebaseUser: User | null;
  userAccount: UserAccount | null;
  profile: WorkerProfile | null;
  authReady: boolean;
  loading: boolean;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string, fullName: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshSessionData: () => Promise<void>;
  setProfileDirect: (profile: WorkerProfile) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Correo electrónico o contraseña incorrectos.';
    case 'auth/email-already-in-use':
      return 'Ya existe una cuenta registrada con este correo electrónico.';
    case 'auth/weak-password':
      return 'La contraseña no cumple con los requisitos mínimos de seguridad.';
    case 'auth/too-many-requests':
      return 'Demasiados intentos fallidos. Por seguridad, espere unos minutos antes de reintentar.';
    case 'auth/popup-closed-by-user':
      return 'La ventana de inicio de sesión con Google fue cerrada antes de finalizar.';
    case 'auth/operation-not-allowed':
      return 'El proveedor Correo/Contraseña debe habilitarse en Firebase Console (Authentication -> Sign-in method -> Correo electrónico/contraseña). Puede ingresar ahora usando Google.';
    case 'auth/requires-recent-login':
      return 'Por seguridad, vuelva a iniciar sesión antes de realizar este cambio.';
    default:
      return err instanceof Error ? err.message : 'Error de autenticación.';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [profile, setProfile] = useState<WorkerProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<number>(0);

  const registerInProgressRef = useRef(false);

  const loadUserRecords = useCallback(
    async (user: User | null, displayNameOverride?: string) => {
      if (!user) {
        setUserAccount(null);
        setProfile(null);
        return;
      }
      const account = await ensureUserAccount(user, displayNameOverride);
      setUserAccount(account);
      if (account.role === 'superadmin' || account.role === 'admin') {
        await bootstrapInitialCatalogIfNeeded(account);
      }
      const prof = await getWorkerProfile(user.uid);
      setProfile(prof);
    },
    []
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (registerInProgressRef.current) {
        setFirebaseUser(user);
        return;
      }
      setLoading(true);
      setFirebaseUser(user);
      try {
        await loadUserRecords(user);
      } catch (err) {
        console.error('Error al cargar sesión:', err);
      } finally {
        setAuthReady(true);
        setLoading(false);
      }
    });
    return unsub;
  }, [loadUserRecords]);

  const assertNotRateLimited = () => {
    const now = Date.now();
    if (lockedUntil > now) {
      const secs = Math.ceil((lockedUntil - now) / 1000);
      throw new Error(
        `Protección contra accesos automatizados activa. Intente nuevamente en ${secs} segundos.`
      );
    }
  };

  const loginWithGoogle = async () => {
    assertNotRateLimited();
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
      setFailedAttempts(0);
    } catch (err) {
      throw new Error(mapAuthError(err));
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    assertNotRateLimited();
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setFailedAttempts(0);
    } catch (err) {
      const next = failedAttempts + 1;
      setFailedAttempts(next);
      if (next >= 5) {
        setLockedUntil(Date.now() + 30_000);
        setFailedAttempts(0);
      }
      throw new Error(mapAuthError(err));
    }
  };

  const registerWithEmail = async (
    email: string,
    password: string,
    fullName: string
  ) => {
    assertNotRateLimited();
    registerInProgressRef.current = true;
    try {
      const cleanName = fullName.trim();
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: cleanName });
      setFirebaseUser(cred.user);
      await loadUserRecords(cred.user, cleanName);
    } catch (err) {
      throw new Error(mapAuthError(err));
    } finally {
      registerInProgressRef.current = false;
      setAuthReady(true);
      setLoading(false);
    }
  };

  const sendPasswordReset = async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      throw new Error(mapAuthError(err));
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    const user = auth.currentUser;
    if (!user || !user.email) {
      throw new Error('Sesión no válida.');
    }
    try {
      const hasPasswordProvider = user.providerData.some(
        (p) => p.providerId === 'password'
      );
      if (!hasPasswordProvider) {
        throw new Error(
          'Tu sesión utiliza acceso con Google. La contraseña se administra desde tu cuenta de Google.'
        );
      }
      const cred = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, cred);
      await updatePassword(user, newPassword);
    } catch (err) {
      throw new Error(mapAuthError(err));
    }
  };

  const logout = async () => {
    await signOut(auth);
    setUserAccount(null);
    setProfile(null);
  };

  const refreshSessionData = async () => {
    if (auth.currentUser) {
      await loadUserRecords(auth.currentUser);
    }
  };

  const setProfileDirect = (prof: WorkerProfile) => {
    setProfile(prof);
    if (userAccount) {
      setUserAccount({ ...userAccount, profileCompleted: true });
    }
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        userAccount,
        profile,
        authReady,
        loading,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        sendPasswordReset,
        changePassword,
        logout,
        refreshSessionData,
        setProfileDirect,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe utilizarse dentro de AuthProvider.');
  return ctx;
}
