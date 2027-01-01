import type { ReactNode } from 'react';
import type { PreRegistrationStatus } from '../types';
import { statusBadgeClass } from '../format';

export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg className={`spinner ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

interface AlertProps {
  type?: 'error' | 'success' | 'info' | 'warning';
  children: ReactNode;
  className?: string;
}

export function Alert({ type = 'info', children, className = '' }: AlertProps) {
  const icon = {
    error: (
      <path d="M12 8v5m0 3h.01M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" strokeLinecap="round" strokeLinejoin="round" />
    ),
    success: <path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />,
    info: <path d="M12 11v6m0-10h.01" strokeLinecap="round" strokeLinejoin="round" />,
    warning: <path d="M12 9v4m0 4h.01M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" strokeLinecap="round" strokeLinejoin="round" />,
  }[type];

  return (
    <div role={type === 'error' ? 'alert' : 'status'} className={`alert alert-${type} ${className}`}>
      <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        {icon}
      </svg>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function StatusBadge({ status, label }: { status: PreRegistrationStatus | string; label: string }) {
  return <span className={`badge ${statusBadgeClass(status)}`}>{label}</span>;
}

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  children?: ReactNode;
}

export function PageHeader({ eyebrow, title, description, children }: PageHeaderProps) {
  return (
    <section className="relative overflow-hidden bg-brand-900 text-white">
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background:
            'radial-gradient(900px circle at 85% -10%, rgba(245,158,11,0.28), transparent 55%), radial-gradient(700px circle at 0% 110%, rgba(53,101,170,0.55), transparent 55%)',
        }}
        aria-hidden="true"
      />
      <div className="container-page relative py-12 sm:py-16">
        {eyebrow && <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-gold-300">{eyebrow}</p>}
        <h1 className="max-w-3xl text-3xl font-extrabold tracking-tight text-white sm:text-4xl">{title}</h1>
        {description && <p className="mt-4 max-w-2xl text-base leading-relaxed text-brand-100/90">{description}</p>}
        {children && <div className="mt-6">{children}</div>}
      </div>
    </section>
  );
}

export function LoadingBlock({ label = 'A carregar...' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-12 text-sm text-slate-500">
      <Spinner />
      <span>{label}</span>
    </div>
  );
}
