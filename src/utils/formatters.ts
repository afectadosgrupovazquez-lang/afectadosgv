import { Timestamp } from 'firebase/firestore';

export const ASUNCION_TZ = 'America/Asuncion';

export function formatPYG(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Gs. ${new Intl.NumberFormat('es-PY', {
    maximumFractionDigits: 0,
  }).format(safe)}`;
}

export function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (value instanceof Timestamp) return value.toDate();
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate();
  }
  if (typeof value === 'string') {
    const isoDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
    if (isoDateOnly) {
      const [y, m, d] = value.split('-').map(Number);
      return new Date(y, m - 1, d);
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

export function formatDatePY(value: unknown): string {
  if (!value) return '—';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-');
    return `${d}/${m}/${y}`;
  }
  const date = toDate(value);
  if (!date) return '—';
  return new Intl.DateTimeFormat('es-PY', {
    timeZone: ASUNCION_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function formatDateTimePY(value: unknown): string {
  const date = toDate(value);
  if (!date) return '—';
  return new Intl.DateTimeFormat('es-PY', {
    timeZone: ASUNCION_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function normalizeCI(ci: string): string {
  return ci.replace(/\D/g, '').trim();
}

export function validateCI(ci: string): boolean {
  const clean = normalizeCI(ci);
  return /^[0-9]{5,12}$/.test(clean);
}

export function validateRUC(ruc: string): boolean {
  const clean = ruc.trim();
  if (!clean) return true;
  return /^[0-9]{5,10}-[0-9]$/.test(clean);
}

export function normalizePhone(phone: string): string {
  const stripped = phone.replace(/[\s\-()]/g, '').trim();
  return stripped;
}

export function validateParaguayPhone(phone: string): boolean {
  const clean = normalizePhone(phone);
  return /^(\+?595|0)?9[0-9]{8}$/.test(clean);
}

export interface PasswordStrength {
  valid: boolean;
  score: number;
  checks: {
    length: boolean;
    upper: boolean;
    lower: boolean;
    number: boolean;
    special: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  const checks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };
  const score = Object.values(checks).filter(Boolean).length;
  return {
    valid: score === 5,
    score,
    checks,
  };
}

export function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function generateReportCode(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `INF-GV-${y}${m}${d}-${suffix}`;
}

export function normalizeCompanyName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}
