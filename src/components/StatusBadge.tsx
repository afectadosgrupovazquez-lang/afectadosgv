import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  Lock,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  CompanyStatus,
  InvoiceStatus,
  UserRole,
  UserStatus,
} from '../types/domain';

export function InvoiceStatusLabel({ status }: { status: InvoiceStatus }) {
  switch (status) {
    case 'Verificada':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
          Verificada
        </span>
      );
    case 'En verificación':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md bg-blue-50 text-blue-800 border border-blue-200 whitespace-nowrap">
          <Eye className="w-3.5 h-3.5 text-blue-700 shrink-0" />
          En verificación
        </span>
      );
    case 'Observada':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
          <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
          Observada
        </span>
      );
    case 'Rechazada':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md bg-red-50 text-red-800 border border-red-200 whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 text-red-700 shrink-0" />
          Rechazada
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md bg-slate-100 text-slate-800 border border-slate-200 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 text-slate-600 shrink-0" />
          Pendiente de revisión
        </span>
      );
  }
}

export function UserStatusLabel({ status }: { status: UserStatus }) {
  if (status === 'active') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
        <CheckCircle2 className="w-3 h-3" />
        Activo
      </span>
    );
  }
  if (status === 'blocked') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded-md bg-red-50 text-red-800 border border-red-200 whitespace-nowrap">
        <Lock className="w-3 h-3" />
        Bloqueado
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded-md bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
      <XCircle className="w-3 h-3" />
      Inactivo
    </span>
  );
}

export function CompanyStatusLabel({ status }: { status: CompanyStatus }) {
  return status === 'active' ? (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
      <CheckCircle2 className="w-3 h-3" />
      Activo
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded-md bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
      <XCircle className="w-3 h-3" />
      Inactivo
    </span>
  );
}

export function RoleLabel({ role }: { role: UserRole }) {
  const labels: Record<UserRole, string> = {
    superadmin: 'Superadministrador',
    admin: 'Administrador',
    verifier: 'Verificador',
    user: 'Usuario registrado',
  };
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded-md bg-slate-100 text-slate-800 border border-slate-200 whitespace-nowrap">
      <ShieldCheck className="w-3 h-3 text-slate-600" />
      {labels[role]}
    </span>
  );
}
