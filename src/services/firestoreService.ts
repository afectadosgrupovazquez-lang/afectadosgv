import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { multiFactor, User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { PARAGUAY_DEPARTMENTS, PARAGUAY_DISTRICTS } from '../data/paraguayGeography';
import {
  AffectedType,
  AuditLog,
  Company,
  CompanyStatus,
  Invoice,
  InvoiceStatus,
  NotificationItem,
  ReportRecord,
  SystemSettings,
  UserAccount,
  UserRole,
  UserStatus,
  WorkerProfile,
} from '../types/domain';
import {
  generateId,
  normalizeCI,
  normalizeCompanyName,
  normalizePhone,
} from '../utils/formatters';

export const BOOTSTRAP_SUPERADMIN_EMAIL = 'afectadosgrupovazquez@gmail.com';

function cleanOptional(value?: string): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export async function recordAuditLog(params: {
  actorUid: string;
  actorEmail: string;
  action: string;
  targetCollection: string;
  targetId: string;
  details: string;
}): Promise<void> {
  const id = generateId('log');
  const path = `audit_logs/${id}`;
  try {
    await setDoc(doc(db, 'audit_logs', id), {
      id,
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: params.action.slice(0, 100),
      targetCollection: params.targetCollection.slice(0, 60),
      targetId: params.targetId.slice(0, 128),
      details: params.details.slice(0, 800),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('No se pudo registrar auditoría:', error, path);
  }
}

export async function createNotification(params: {
  targetUid: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  createdByUid: string;
}): Promise<void> {
  const id = generateId('notif');
  try {
    await setDoc(doc(db, 'notifications', id), {
      id,
      targetUid: params.targetUid,
      title: params.title.slice(0, 140),
      message: params.message.slice(0, 600),
      type: params.type,
      read: false,
      createdByUid: params.createdByUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('No se pudo crear notificación:', error);
  }
}

const inFlightEnsureAccount = new Map<string, Promise<UserAccount>>();

export function ensureUserAccount(
  firebaseUser: User,
  displayNameOverride?: string
): Promise<UserAccount> {
  const uid = firebaseUser.uid;
  const existingPromise = inFlightEnsureAccount.get(uid);
  if (existingPromise) {
    return existingPromise;
  }

  const run = (async () => {
    const userRef = doc(db, 'users', uid);
    const path = `users/${uid}`;

    try {
      const email = firebaseUser.email?.trim() || `${uid}@usuario.local`;
      const mfaEnrolled = multiFactor(firebaseUser).enrolledFactors.length > 0;
      const isBootstrapAdmin =
        email.toLowerCase() === BOOTSTRAP_SUPERADMIN_EMAIL &&
        firebaseUser.emailVerified;

      const txResult = await runTransaction(db, async (tx) => {
        const snap = await tx.get(userRef);

        if (!snap.exists()) {
          const role: UserRole = isBootstrapAdmin ? 'superadmin' : 'user';
          const resolvedName =
            displayNameOverride?.trim() ||
            firebaseUser.displayName?.trim() ||
            email.split('@')[0] ||
            'Usuario';

          const payload = {
            uid,
            email: email.slice(0, 160),
            displayName: resolvedName.slice(0, 140),
            role,
            status: 'active' as UserStatus,
            profileCompleted: false,
            mfaEnrolled,
            createdAt: serverTimestamp(),
            lastLoginAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          tx.set(userRef, payload);
          return { created: true, role, account: null as UserAccount | null };
        }

        const existing = snap.data() as UserAccount;
        if (existing.status === 'active') {
          const updateData: Record<string, unknown> = {
            lastLoginAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            mfaEnrolled,
          };
          if (
            displayNameOverride?.trim() &&
            !existing.profileCompleted &&
            existing.displayName !== displayNameOverride.trim().slice(0, 140)
          ) {
            updateData.displayName = displayNameOverride.trim().slice(0, 140);
          }
          tx.update(userRef, updateData);
        }
        return {
          created: false,
          role: existing.role,
          account: { ...existing, mfaEnrolled },
        };
      });

      if (txResult.created) {
        await recordAuditLog({
          actorUid: uid,
          actorEmail: email,
          action: 'USER_ACCOUNT_CREATED',
          targetCollection: 'users',
          targetId: uid,
          details: `Cuenta creada con rol inicial ${txResult.role}.`,
        });
        const createdSnap = await getDoc(userRef);
        return createdSnap.data() as UserAccount;
      }

      return txResult.account as UserAccount;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    } finally {
      inFlightEnsureAccount.delete(uid);
    }
  })();

  inFlightEnsureAccount.set(uid, run);
  return run;
}

export async function bootstrapInitialCatalogIfNeeded(
  adminUser: UserAccount
): Promise<boolean> {
  if (adminUser.role !== 'superadmin' && adminUser.role !== 'admin') {
    return false;
  }
  const bootstrapRef = doc(db, 'settings', 'bootstrap');
  try {
    const bootSnap = await getDoc(bootstrapRef);
    if (bootSnap.exists() && bootSnap.data()?.bootstrapped === true) {
      return false;
    }

    const initialCompanies = [
      {
        id: 'monchis',
        name: 'MONCHIS',
        normalizedName: normalizeCompanyName('MONCHIS'),
        businessName: 'MONCHIS S.A.',
        observations: 'Empresa inicial del catálogo dinámico.',
      },
      {
        id: 'muv',
        name: 'MUV',
        normalizedName: normalizeCompanyName('MUV'),
        businessName: 'MUV S.A.',
        observations: 'Empresa inicial del catálogo dinámico.',
      },
    ];

    for (const co of initialCompanies) {
      const coRef = doc(db, 'companies', co.id);
      const coSnap = await getDoc(coRef);
      if (!coSnap.exists()) {
        await setDoc(coRef, {
          id: co.id,
          name: co.name,
          normalizedName: co.normalizedName,
          businessName: co.businessName,
          status: 'active',
          observations: co.observations,
          responsibleAdminUid: adminUser.uid,
          responsibleAdminEmail: adminUser.email,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    const generalRef = doc(db, 'settings', 'general');
    const generalSnap = await getDoc(generalRef);
    if (!generalSnap.exists()) {
      await setDoc(generalRef, {
        id: 'general',
        systemName: 'Registro de Trabajadores/Tercerizados Ex Grupo Vázquez',
        supportEmail: BOOTSTRAP_SUPERADMIN_EMAIL,
        maxAttachmentSizeMb: 5,
        retentionPolicyDays: 1825,
        allowNewRegistrations: true,
        institutionalNotice:
          'Registro documental habilitado para trabajadores, tercerizados, prestadores de servicios y empresas vinculadas al ex Grupo Vázquez / UENO BANK.',
        updatedByUid: adminUser.uid,
        updatedAt: serverTimestamp(),
      });
    }

    await setDoc(bootstrapRef, {
      id: 'bootstrap',
      bootstrapped: true,
      updatedByUid: adminUser.uid,
      updatedAt: serverTimestamp(),
    });

    await recordAuditLog({
      actorUid: adminUser.uid,
      actorEmail: adminUser.email,
      action: 'INITIAL_CATALOG_BOOTSTRAPPED',
      targetCollection: 'companies',
      targetId: 'monchis,muv',
      details: 'Inicialización de empresas base MONCHIS y MUV y parámetros del sistema.',
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/bootstrap');
  }
}

export async function syncParaguayGeographyToFirestore(
  adminUser: UserAccount
): Promise<{ departments: number; districts: number }> {
  try {
    const batch1 = writeBatch(db);
    for (const dept of PARAGUAY_DEPARTMENTS) {
      batch1.set(doc(db, 'departments', dept.code), {
        code: dept.code,
        name: dept.name,
        updatedAt: serverTimestamp(),
      });
    }
    await batch1.commit();

    const chunkSize = 350;
    for (let i = 0; i < PARAGUAY_DISTRICTS.length; i += chunkSize) {
      const chunk = PARAGUAY_DISTRICTS.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const dist of chunk) {
        batch.set(doc(db, 'districts', dist.code), {
          code: dist.code,
          departmentCode: dist.departmentCode,
          name: dist.name,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    await recordAuditLog({
      actorUid: adminUser.uid,
      actorEmail: adminUser.email,
      action: 'SYNC_GEOGRAPHY_CATALOG',
      targetCollection: 'departments',
      targetId: 'all',
      details: `Sincronizados ${PARAGUAY_DEPARTMENTS.length} departamentos (codificación ANR) y ${PARAGUAY_DISTRICTS.length} distritos.`,
    });

    return {
      departments: PARAGUAY_DEPARTMENTS.length,
      districts: PARAGUAY_DISTRICTS.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'departments');
  }
}

export async function getActiveCompanies(): Promise<Company[]> {
  const path = 'companies';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'active'),
      limit(200)
    );
    let snap = await getDocs(q);

    if (snap.empty && auth.currentUser) {
      try {
        const bootSnap = await getDoc(doc(db, 'settings', 'bootstrap'));
        if (!bootSnap.exists() || bootSnap.data()?.bootstrapped !== true) {
          const baseCompanies = [
            {
              id: 'monchis',
              name: 'MONCHIS',
              normalizedName: 'monchis',
              businessName: 'MONCHIS S.A.',
            },
            {
              id: 'muv',
              name: 'MUV',
              normalizedName: 'muv',
              businessName: 'MUV S.A.',
            },
          ];
          for (const co of baseCompanies) {
            const coRef = doc(db, 'companies', co.id);
            const coSnap = await getDoc(coRef);
            if (!coSnap.exists()) {
              await setDoc(coRef, {
                id: co.id,
                name: co.name,
                normalizedName: co.normalizedName,
                businessName: co.businessName,
                status: 'active',
                observations: 'Empresa inicial del catálogo dinámico.',
                responsibleAdminUid: auth.currentUser.uid,
                responsibleAdminEmail: auth.currentUser.email || 'usuario@sistema.local',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          }
          snap = await getDocs(q);
        }
      } catch (seedErr) {
        console.warn('Inicialización diferida de empresas base:', seedErr);
      }
    }

    return snap.docs
      .map((d) => d.data() as Company)
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getAllCompanies(): Promise<Company[]> {
  const path = 'companies';
  try {
    const q = query(collection(db, path), limit(300));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Company)
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCompany(
  input: {
    name: string;
    businessName?: string;
    ruc?: string;
    observations?: string;
  },
  admin: UserAccount
): Promise<Company> {
  const trimmedName = input.name.trim();
  const normalizedName = normalizeCompanyName(trimmedName);
  if (trimmedName.length < 2) {
    throw new Error('El nombre comercial de la empresa debe tener al menos 2 caracteres.');
  }

  const existing = await getAllCompanies();
  if (existing.some((c) => c.normalizedName === normalizedName)) {
    throw new Error(`Ya existe una empresa registrada con el nombre "${trimmedName}".`);
  }

  const id = generateId('emp');
  const path = `companies/${id}`;
  try {
    const payload: Record<string, unknown> = {
      id,
      name: trimmedName.slice(0, 140),
      normalizedName: normalizedName.slice(0, 140),
      status: 'active',
      responsibleAdminUid: admin.uid,
      responsibleAdminEmail: admin.email,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const bn = cleanOptional(input.businessName);
    if (bn) payload.businessName = bn.slice(0, 180);
    const ruc = cleanOptional(input.ruc);
    if (ruc) payload.ruc = ruc.slice(0, 20);
    const obs = cleanOptional(input.observations);
    if (obs) payload.observations = obs.slice(0, 600);

    await setDoc(doc(db, 'companies', id), payload);
    await recordAuditLog({
      actorUid: admin.uid,
      actorEmail: admin.email,
      action: 'COMPANY_CREATED',
      targetCollection: 'companies',
      targetId: id,
      details: `Alta de empresa/empleador: ${trimmedName}.`,
    });
    const snap = await getDoc(doc(db, 'companies', id));
    return snap.data() as Company;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCompany(
  companyId: string,
  input: {
    name: string;
    businessName?: string;
    ruc?: string;
    observations?: string;
    status: CompanyStatus;
  },
  admin: UserAccount
): Promise<void> {
  const trimmedName = input.name.trim();
  const normalizedName = normalizeCompanyName(trimmedName);
  const existing = await getAllCompanies();
  if (existing.some((c) => c.id !== companyId && c.normalizedName === normalizedName)) {
    throw new Error(`Ya existe otra empresa con el nombre "${trimmedName}".`);
  }

  const path = `companies/${companyId}`;
  try {
    const targetRef = doc(db, 'companies', companyId);
    const currentSnap = await getDoc(targetRef);
    if (!currentSnap.exists()) {
      throw new Error('Empresa no encontrada.');
    }
    const prev = currentSnap.data() as Company;
    const payload: Record<string, unknown> = {
      id: prev.id,
      name: trimmedName.slice(0, 140),
      normalizedName: normalizedName.slice(0, 140),
      status: input.status,
      responsibleAdminUid: admin.uid,
      responsibleAdminEmail: admin.email,
      createdAt: prev.createdAt,
      updatedAt: serverTimestamp(),
    };
    const bn = cleanOptional(input.businessName);
    if (bn) payload.businessName = bn.slice(0, 180);
    const ruc = cleanOptional(input.ruc);
    if (ruc) payload.ruc = ruc.slice(0, 20);
    const obs = cleanOptional(input.observations);
    if (obs) payload.observations = obs.slice(0, 600);

    await setDoc(targetRef, payload);
    await recordAuditLog({
      actorUid: admin.uid,
      actorEmail: admin.email,
      action: 'COMPANY_UPDATED',
      targetCollection: 'companies',
      targetId: companyId,
      details: `Actualización de empresa ${trimmedName} (estado: ${input.status}).`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getWorkerProfile(uid: string): Promise<WorkerProfile | null> {
  const path = `profiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'profiles', uid));
    return snap.exists() ? (snap.data() as WorkerProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveWorkerProfile(
  uid: string,
  email: string,
  input: {
    firstName: string;
    lastName: string;
    ci: string;
    departmentCode: string;
    departmentName: string;
    districtCode: string;
    districtName: string;
    ruc?: string;
    businessName?: string;
    phone: string;
    affectedType: AffectedType;
    employerId: string;
    employerName: string;
    observations?: string;
    privacyAccepted: boolean;
  },
  isAdminEdit = false
): Promise<WorkerProfile> {
  const cleanCI = normalizeCI(input.ci);
  const cleanPhone = normalizePhone(input.phone);
  const profileRef = doc(db, 'profiles', uid);
  const userRef = doc(db, 'users', uid);
  const identityRef = doc(db, 'identity_registry', cleanCI);

  try {
    await runTransaction(db, async (tx) => {
      const existingProfileSnap = await tx.get(profileRef);
      const identitySnap = await tx.get(identityRef);

      if (!existingProfileSnap.exists()) {
        if (identitySnap.exists() && identitySnap.data()?.uid !== uid) {
          throw new Error(
            `La Cédula de Identidad N° ${cleanCI} ya se encuentra registrada en otra cuenta del sistema.`
          );
        }
        tx.set(identityRef, {
          ci: cleanCI,
          uid,
          createdAt: serverTimestamp(),
        });

        const payload: Record<string, unknown> = {
          uid,
          firstName: input.firstName.trim().slice(0, 100),
          lastName: input.lastName.trim().slice(0, 100),
          ci: cleanCI,
          departmentCode: input.departmentCode,
          departmentName: input.departmentName.slice(0, 80),
          districtCode: input.districtCode,
          districtName: input.districtName.slice(0, 100),
          phone: cleanPhone,
          email,
          affectedType: input.affectedType,
          employerId: input.employerId,
          employerName: input.employerName.slice(0, 140),
          privacyAccepted: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        const ruc = cleanOptional(input.ruc);
        if (ruc) payload.ruc = ruc.slice(0, 20);
        const bn = cleanOptional(input.businessName);
        if (bn) payload.businessName = bn.slice(0, 160);
        const obs = cleanOptional(input.observations);
        if (obs) payload.observations = obs.slice(0, 600);

        tx.set(profileRef, payload);
        tx.update(userRef, {
          displayName: `${input.firstName.trim()} ${input.lastName.trim()}`.slice(0, 140),
          profileCompleted: true,
          updatedAt: serverTimestamp(),
        });
      } else {
        const prev = existingProfileSnap.data() as WorkerProfile;
        if (!isAdminEdit && prev.ci !== cleanCI) {
          throw new Error(
            'El número de cédula no puede modificarse directamente. Solicite asistencia administrativa.'
          );
        }

        const payload: Record<string, unknown> = {
          uid,
          firstName: input.firstName.trim().slice(0, 100),
          lastName: input.lastName.trim().slice(0, 100),
          ci: isAdminEdit ? cleanCI : prev.ci,
          departmentCode: input.departmentCode,
          departmentName: input.departmentName.slice(0, 80),
          districtCode: input.districtCode,
          districtName: input.districtName.slice(0, 100),
          phone: cleanPhone,
          email: prev.email,
          affectedType: input.affectedType,
          employerId: input.employerId,
          employerName: input.employerName.slice(0, 140),
          privacyAccepted: true,
          createdAt: prev.createdAt,
          updatedAt: serverTimestamp(),
        };
        const ruc = cleanOptional(input.ruc);
        if (ruc) payload.ruc = ruc.slice(0, 20);
        const bn = cleanOptional(input.businessName);
        if (bn) payload.businessName = bn.slice(0, 160);
        const obs = cleanOptional(input.observations);
        if (obs) payload.observations = obs.slice(0, 600);

        tx.set(profileRef, payload);
        tx.update(userRef, {
          displayName: `${input.firstName.trim()} ${input.lastName.trim()}`.slice(0, 140),
          profileCompleted: true,
          updatedAt: serverTimestamp(),
        });
      }
    });

    await recordAuditLog({
      actorUid: uid,
      actorEmail: email,
      action: 'PROFILE_SAVED',
      targetCollection: 'profiles',
      targetId: uid,
      details: `Ficha personal guardada. Empresa/Empleador: ${input.employerName}.`,
    });

    await createNotification({
      targetUid: uid,
      title: 'Datos personales cargados satisfactoriamente',
      message: `Todos sus datos personales fueron guardados correctamente (${input.employerName}).`,
      type: 'success',
      createdByUid: uid,
    });

    const saved = await getDoc(profileRef);
    return saved.data() as WorkerProfile;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Cédula') || error.message.includes('cédula'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `profiles/${uid}`);
  }
}

export async function sendRegistrationConfirmationEmail(params: {
  fullName: string;
  ci: string;
  employerName: string;
  departmentName?: string;
  districtName?: string;
  eventType: 'profile' | 'invoice';
  invoiceNumber?: string;
  amountFormatted?: string;
}): Promise<{ sent: boolean; configured?: boolean }> {
  try {
    const token = await auth.currentUser?.getIdToken();
    if (!token) return { sent: false };
    const resp = await fetch('/api/send-confirmation-email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(params),
    });
    if (!resp.ok) return { sent: false };
    const data = (await resp.json()) as { sent?: boolean; configured?: boolean };
    return { sent: Boolean(data.sent), configured: data.configured };
  } catch {
    return { sent: false };
  }
}

export async function getUserInvoices(uid: string): Promise<Invoice[]> {
  const path = 'invoices';
  try {
    const q = query(
      collection(db, path),
      where('uid', '==', uid),
      limit(500)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Invoice);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getAllInvoices(): Promise<Invoice[]> {
  const path = 'invoices';
  try {
    const q = query(collection(db, path), limit(1000));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Invoice);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createInvoice(
  uid: string,
  userEmail: string,
  input: {
    invoiceNumber: string;
    amount: number;
    periodStart: string;
    periodEnd: string;
    issueDate?: string;
    companyId: string;
    companyName: string;
    concept?: string;
    timbrado?: string;
    observations?: string;
  }
): Promise<Invoice> {
  const id = generateId('inv');
  const path = `invoices/${id}`;
  const intAmount = Math.round(Number(input.amount));

  if (!Number.isFinite(intAmount) || intAmount <= 0) {
    throw new Error('El monto de la factura debe ser mayor a cero en Guaraníes.');
  }
  if (input.periodEnd < input.periodStart) {
    throw new Error('La fecha final del periodo no puede ser anterior a la fecha inicial.');
  }

  try {
    const payload: Record<string, unknown> = {
      id,
      uid,
      invoiceNumber: input.invoiceNumber.trim().slice(0, 40),
      amount: intAmount,
      periodStart: input.periodStart,
      periodEnd: input.periodEnd,
      companyId: input.companyId,
      companyName: input.companyName.slice(0, 140),
      status: 'Pendiente de revisión' as InvoiceStatus,
      modificationAuthorized: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const issue = cleanOptional(input.issueDate);
    if (issue) payload.issueDate = issue.slice(0, 10);
    const concept = cleanOptional(input.concept);
    if (concept) payload.concept = concept.slice(0, 300);
    const timbrado = cleanOptional(input.timbrado);
    if (timbrado) payload.timbrado = timbrado.slice(0, 20);
    const obs = cleanOptional(input.observations);
    if (obs) payload.observations = obs.slice(0, 600);

    await setDoc(doc(db, 'invoices', id), payload);
    await recordAuditLog({
      actorUid: uid,
      actorEmail: userEmail,
      action: 'INVOICE_CREATED',
      targetCollection: 'invoices',
      targetId: id,
      details: `Factura ${payload.invoiceNumber} registrada por Gs. ${intAmount} (${input.companyName}).`,
    });
    await createNotification({
      targetUid: uid,
      title: 'Factura registrada correctamente',
      message: `La factura N° ${payload.invoiceNumber} (${input.companyName}) ingresó en estado Pendiente de revisión.`,
      type: 'success',
      createdByUid: uid,
    });

    const snap = await getDoc(doc(db, 'invoices', id));
    return snap.data() as Invoice;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateInvoiceByOwner(
  invoice: Invoice,
  userEmail: string,
  input: {
    invoiceNumber: string;
    amount: number;
    periodStart: string;
    periodEnd: string;
    issueDate?: string;
    companyId: string;
    companyName: string;
    concept?: string;
    timbrado?: string;
    observations?: string;
  }
): Promise<void> {
  const path = `invoices/${invoice.id}`;
  const intAmount = Math.round(Number(input.amount));

  if (!Number.isFinite(intAmount) || intAmount <= 0) {
    throw new Error('El monto debe ser mayor a cero.');
  }
  if (input.periodEnd < input.periodStart) {
    throw new Error('La fecha final no puede ser anterior a la fecha inicial.');
  }

  try {
    const updatePayload: Record<string, unknown> = {
      invoiceNumber: input.invoiceNumber.trim().slice(0, 40),
      amount: intAmount,
      periodStart: input.periodStart,
      periodEnd: input.periodEnd,
      companyId: input.companyId,
      companyName: input.companyName.slice(0, 140),
      status: 'Pendiente de revisión',
      modificationAuthorized: false,
      updatedAt: serverTimestamp(),
    };

    const issue = cleanOptional(input.issueDate);
    if (issue) updatePayload.issueDate = issue.slice(0, 10);
    const concept = cleanOptional(input.concept);
    if (concept) updatePayload.concept = concept.slice(0, 300);
    const timbrado = cleanOptional(input.timbrado);
    if (timbrado) updatePayload.timbrado = timbrado.slice(0, 20);
    const obs = cleanOptional(input.observations);
    if (obs) updatePayload.observations = obs.slice(0, 600);

    await updateDoc(doc(db, 'invoices', invoice.id), updatePayload);
    await recordAuditLog({
      actorUid: invoice.uid,
      actorEmail: userEmail,
      action: 'INVOICE_UPDATED_BY_OWNER',
      targetCollection: 'invoices',
      targetId: invoice.id,
      details: `Factura ${updatePayload.invoiceNumber} actualizada por el titular.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInvoiceById(
  invoice: Invoice,
  actorUid: string,
  actorEmail: string
): Promise<void> {
  const path = `invoices/${invoice.id}`;
  try {
    await deleteDoc(doc(db, 'invoices', invoice.id));
    await recordAuditLog({
      actorUid,
      actorEmail,
      action: 'INVOICE_DELETED',
      targetCollection: 'invoices',
      targetId: invoice.id,
      details: `Eliminación de factura ${invoice.invoiceNumber} (${invoice.companyName}).`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function reviewInvoiceByStaff(
  invoice: Invoice,
  newStatus: InvoiceStatus,
  reason: string,
  modificationAuthorized: boolean,
  reviewer: UserAccount
): Promise<void> {
  const path = `invoices/${invoice.id}`;
  try {
    const payload: Record<string, unknown> = {
      status: newStatus,
      modificationAuthorized,
      reviewedByUid: reviewer.uid,
      reviewedByEmail: reviewer.email,
      reviewedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const trimmedReason = reason.trim();
    if (trimmedReason) {
      payload.statusReason = trimmedReason.slice(0, 500);
    }

    await updateDoc(doc(db, 'invoices', invoice.id), payload);

    await recordAuditLog({
      actorUid: reviewer.uid,
      actorEmail: reviewer.email,
      action: 'INVOICE_REVIEWED',
      targetCollection: 'invoices',
      targetId: invoice.id,
      details: `Factura ${invoice.invoiceNumber} pasó a ${newStatus}.${trimmedReason ? ` Motivo: ${trimmedReason}` : ''}`,
    });

    const notifType =
      newStatus === 'Verificada'
        ? 'success'
        : newStatus === 'Rechazada'
          ? 'error'
          : 'warning';

    await createNotification({
      targetUid: invoice.uid,
      title: `Factura ${invoice.invoiceNumber}: ${newStatus}`,
      message: trimmedReason
        ? `Estado actualizado a "${newStatus}". Detalle: ${trimmedReason}`
        : `El equipo de verificación actualizó el estado de tu factura a "${newStatus}".`,
      type: notifType,
      createdByUid: reviewer.uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getAllUsers(): Promise<UserAccount[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, path), limit(500)));
    return snap.docs.map((d) => d.data() as UserAccount);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getAllProfiles(): Promise<WorkerProfile[]> {
  const path = 'profiles';
  try {
    const snap = await getDocs(query(collection(db, path), limit(500)));
    return snap.docs.map((d) => d.data() as WorkerProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateUserAccount(
  targetUid: string,
  updates: { role?: UserRole; status?: UserStatus; displayName?: string },
  actor: UserAccount
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'ADMIN_USER_UPDATED',
      targetCollection: 'users',
      targetId: targetUid,
      details: `Actualización de usuario: ${JSON.stringify(updates)}`,
    });
    if (updates.status === 'active') {
      await createNotification({
        targetUid,
        title: 'Cuenta activada',
        message: 'Tu cuenta se encuentra activa y habilitada en la plataforma.',
        type: 'success',
        createdByUid: actor.uid,
      });
    } else if (updates.status === 'blocked') {
      await createNotification({
        targetUid,
        title: 'Cuenta suspendida',
        message: 'Tu acceso ha sido restringido temporalmente por la administración.',
        type: 'error',
        createdByUid: actor.uid,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getAuditLogs(): Promise<AuditLog[]> {
  const path = 'audit_logs';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AuditLog);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getNotificationsForUser(uid: string): Promise<NotificationItem[]> {
  const path = 'notifications';
  try {
    const qOwn = query(
      collection(db, path),
      where('targetUid', '==', uid),
      limit(40)
    );
    const qAll = query(
      collection(db, path),
      where('targetUid', '==', 'ALL'),
      limit(20)
    );
    const [ownSnap, allSnap] = await Promise.all([getDocs(qOwn), getDocs(qAll)]);
    const items = [
      ...ownSnap.docs.map((d) => d.data() as NotificationItem),
      ...allSnap.docs.map((d) => d.data() as NotificationItem),
    ];
    return items.sort((a, b) => {
      const ta = (a.createdAt as { seconds?: number })?.seconds ?? 0;
      const tb = (b.createdAt as { seconds?: number })?.seconds ?? 0;
      return tb - ta;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function markNotificationAsRead(id: string): Promise<void> {
  const path = `notifications/${id}`;
  try {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getSystemSettings(): Promise<SystemSettings | null> {
  const path = 'settings/general';
  try {
    const snap = await getDoc(doc(db, 'settings', 'general'));
    return snap.exists() ? (snap.data() as SystemSettings) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateSystemSettings(
  patch: Partial<SystemSettings>,
  actor: UserAccount
): Promise<void> {
  const path = 'settings/general';
  try {
    await setDoc(
      doc(db, 'settings', 'general'),
      {
        ...patch,
        id: 'general',
        updatedByUid: actor.uid,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'SETTINGS_UPDATED',
      targetCollection: 'settings',
      targetId: 'general',
      details: 'Actualización de parámetros institucionales del sistema.',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function recordReportGeneration(params: {
  reportCode: string;
  reportType: 'individual' | 'consolidado' | 'especifico';
  format: 'PDF' | 'EXCEL';
  generatedByUid: string;
  generatedByEmail: string;
  filtersSummary?: string;
  totalInvoices: number;
  totalAmount: number;
}): Promise<void> {
  const id = generateId('rep');
  try {
    await setDoc(doc(db, 'reports', id), {
      id,
      reportCode: params.reportCode,
      reportType: params.reportType,
      format: params.format,
      generatedByUid: params.generatedByUid,
      generatedByEmail: params.generatedByEmail,
      filtersSummary: (params.filtersSummary || 'Sin filtros').slice(0, 400),
      totalInvoices: Math.round(params.totalInvoices),
      totalAmount: Math.round(params.totalAmount),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('No se pudo registrar historial del reporte:', error);
  }
}

export async function getReportHistory(
  uid: string,
  isAdminUser: boolean
): Promise<ReportRecord[]> {
  const path = 'reports';
  try {
    const q = isAdminUser
      ? query(collection(db, path), limit(100))
      : query(collection(db, path), where('generatedByUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as ReportRecord)
      .sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number })?.seconds ?? 0;
        const tb = (b.createdAt as { seconds?: number })?.seconds ?? 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
