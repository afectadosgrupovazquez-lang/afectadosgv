export type UserRole = 'superadmin' | 'admin' | 'verifier' | 'user';
export type UserStatus = 'active' | 'inactive' | 'blocked';
export type AffectedType =
  | 'Trabajador'
  | 'Tercerizado'
  | 'Prestador de servicios'
  | 'Empresa'
  | 'Otro';

export type InvoiceStatus =
  | 'Pendiente de revisión'
  | 'En verificación'
  | 'Verificada'
  | 'Observada'
  | 'Rechazada';

export type CompanyStatus = 'active' | 'inactive';

export interface Department {
  code: string;
  name: string;
}

export interface District {
  code: string;
  departmentCode: string;
  name: string;
}

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  profileCompleted: boolean;
  mfaEnrolled?: boolean;
  createdAt?: unknown;
  lastLoginAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkerProfile {
  uid: string;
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
  email: string;
  affectedType: AffectedType;
  employerId: string;
  employerName: string;
  observations?: string;
  privacyAccepted: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Company {
  id: string;
  name: string;
  normalizedName: string;
  businessName?: string;
  ruc?: string;
  status: CompanyStatus;
  observations?: string;
  responsibleAdminUid: string;
  responsibleAdminEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Invoice {
  id: string;
  uid: string;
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
  attachmentName?: string;
  attachmentType?: string;
  attachmentSize?: number;
  attachmentUrl?: string;
  attachmentPath?: string;
  status: InvoiceStatus;
  statusReason?: string;
  modificationAuthorized: boolean;
  reviewedByUid?: string;
  reviewedByEmail?: string;
  reviewedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetCollection: string;
  targetId: string;
  details: string;
  createdAt?: unknown;
}

export interface NotificationItem {
  id: string;
  targetUid: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  read: boolean;
  createdByUid: string;
  createdAt?: unknown;
}

export interface SystemSettings {
  id: string;
  systemName?: string;
  supportEmail?: string;
  maxAttachmentSizeMb?: number;
  retentionPolicyDays?: number;
  allowNewRegistrations?: boolean;
  institutionalNotice?: string;
  bootstrapped?: boolean;
  updatedByUid?: string;
  updatedAt?: unknown;
}

export interface ReportRecord {
  id: string;
  reportCode: string;
  reportType: 'individual' | 'consolidado' | 'especifico';
  format: 'PDF' | 'EXCEL';
  generatedByUid: string;
  generatedByEmail: string;
  filtersSummary?: string;
  totalInvoices: number;
  totalAmount: number;
  createdAt?: unknown;
}
