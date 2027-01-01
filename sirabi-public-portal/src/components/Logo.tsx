interface LogoProps {
  variant?: 'dark' | 'light';
  compact?: boolean;
}

export default function Logo({ variant = 'dark', compact = false }: LogoProps) {
  const textColor = variant === 'light' ? 'text-white' : 'text-brand-950';
  const subColor = variant === 'light' ? 'text-brand-100/80' : 'text-slate-500';
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 64 64" className="h-10 w-10 shrink-0" aria-hidden="true">
        <rect width="64" height="64" rx="14" fill="#0f2442" />
        <path d="M14 46c8-24 28-24 36 0" fill="none" stroke="#f59e0b" strokeWidth="5" strokeLinecap="round" />
        <rect x="23" y="18" width="18" height="24" rx="3" fill="#ffffff" />
        <path d="M27 25h10M27 30h10M27 35h6" stroke="#19335c" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <span className="flex flex-col leading-tight">
        <span className={`text-lg font-extrabold tracking-wide ${textColor}`}>SIRABI</span>
        {!compact && (
          <span className={`hidden text-[11px] font-medium sm:block ${subColor}`}>
            Registo e Acompanhamento de Adultos sem BI
          </span>
        )}
      </span>
    </span>
  );
}
