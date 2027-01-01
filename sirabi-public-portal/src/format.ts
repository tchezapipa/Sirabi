import type { PreRegistrationStatus } from './types';

export const SEX_OPTIONS = [
  { value: 'M', label: 'Masculino' },
  { value: 'F', label: 'Feminino' },
] as const;

export const DOCUMENTARY_SITUATIONS = [
  { value: 'never_had_bi', label: 'Nunca teve Bilhete de Identidade' },
  { value: 'never_requested', label: 'Nunca solicitou Bilhete de Identidade' },
  { value: 'lost_bi', label: 'Perdeu o Bilhete de Identidade' },
  { value: 'damaged_bi', label: 'Bilhete de Identidade danificado' },
  { value: 'expired_bi', label: 'Bilhete de Identidade expirado' },
  { value: 'other', label: 'Outra situação' },
] as const;

export function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: 'long', year: 'numeric' }).format(d);
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatNumber(value?: number | null): string {
  if (typeof value !== 'number' || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('pt-PT').format(value);
}

export function statusBadgeClass(status: PreRegistrationStatus | string): string {
  switch (status) {
    case 'recebido':
      return 'bg-sky-100 text-sky-800 ring-1 ring-inset ring-sky-200';
    case 'em_analise':
      return 'bg-amber-100 text-amber-800 ring-1 ring-inset ring-amber-200';
    case 'encaminhado':
      return 'bg-indigo-100 text-indigo-800 ring-1 ring-inset ring-indigo-200';
    case 'concluido':
      return 'bg-emerald-100 text-emerald-800 ring-1 ring-inset ring-emerald-200';
    case 'rejeitado':
      return 'bg-red-100 text-red-800 ring-1 ring-inset ring-red-200';
    default:
      return 'bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200';
  }
}

export function calculateAge(dateOfBirth: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) return null;
  const [year, month, day] = dateOfBirth.split('-').map(Number);
  const dob = new Date(year, month - 1, day);
  if (
    Number.isNaN(dob.getTime()) ||
    dob.getFullYear() !== year ||
    dob.getMonth() !== month - 1 ||
    dob.getDate() !== day
  ) {
    return null;
  }
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age -= 1;
  return age;
}

export function isValidPhone(value: string): boolean {
  const digits = value.replace(/[\s\-()]/g, '');
  return /^(\+244)?\d{9}$/.test(digits);
}
