import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import Logo from './Logo';

const NAV_ITEMS = [
  { to: '/', label: 'Início', end: true },
  { to: '/sobre', label: 'Sobre' },
  { to: '/servicos', label: 'Serviços' },
  { to: '/pre-registo', label: 'Pré-registo' },
  { to: '/acompanhar', label: 'Acompanhar' },
  { to: '/centros', label: 'Centros' },
  { to: '/noticias', label: 'Notícias' },
  { to: '/contactos', label: 'Contactos' },
];

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return [
    'rounded-md px-3 py-2 text-sm font-medium transition-colors',
    isActive ? 'bg-brand-50 text-brand-900' : 'text-slate-600 hover:bg-slate-100 hover:text-brand-900',
  ].join(' ');
}

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const year = new Date().getFullYear();

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#conteudo" className="skip-link">
        Saltar para o conteúdo principal
      </a>

      <div className="bg-brand-950 text-white">
        <div className="container-page flex h-9 items-center justify-between gap-4 text-[11px] sm:text-xs">
          <p className="truncate text-brand-100/90">
            SIRABI — Sistema de Registo e Acompanhamento de Adultos sem Bilhete de Identidade
          </p>
          <p className="hidden shrink-0 font-medium text-gold-300 sm:block">Portal Público · Acesso livre</p>
        </div>
      </div>

      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Link to="/" aria-label="SIRABI — Página inicial" className="rounded-md">
            <Logo />
          </Link>

          <nav aria-label="Navegação principal" className="hidden items-center gap-0.5 lg:flex">
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={navLinkClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <button
            type="button"
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 p-2 text-slate-700 transition hover:bg-slate-50 lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="menu-mobile"
            aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              </svg>
            )}
          </button>
        </div>

        {menuOpen && (
          <nav id="menu-mobile" aria-label="Navegação móvel" className="border-t border-slate-200 bg-white lg:hidden">
            <div className="container-page grid gap-1 py-3">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    [
                      'rounded-lg px-3 py-2.5 text-sm font-medium',
                      isActive ? 'bg-brand-50 text-brand-900' : 'text-slate-700 hover:bg-slate-50',
                    ].join(' ')
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </div>
          </nav>
        )}
      </header>

      <main id="conteudo" className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-brand-950 text-brand-100/85">
        <div className="container-page grid gap-10 py-12 md:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <Logo variant="light" />
            <p className="mt-4 max-w-md text-sm leading-relaxed">
              Plataforma de apoio ao registo e acompanhamento de cidadãos adultos sem Bilhete de Identidade. Este portal
              permite submeter um pré-registo, acompanhar o estado do pedido e consultar informação institucional.
            </p>
            <p className="mt-3 max-w-md text-xs leading-relaxed text-brand-200/70">
              O pré-registo é gratuito e não substitui o atendimento presencial nem aprova automaticamente qualquer pedido.
            </p>
          </div>

          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gold-300">Navegação</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link className="hover:text-white hover:underline" to="/sobre">Sobre o SIRABI</Link></li>
              <li><Link className="hover:text-white hover:underline" to="/servicos">Serviços</Link></li>
              <li><Link className="hover:text-white hover:underline" to="/pre-registo">Pré-registo</Link></li>
              <li><Link className="hover:text-white hover:underline" to="/acompanhar">Acompanhar pedido</Link></li>
              <li><Link className="hover:text-white hover:underline" to="/centros">Centros de atendimento</Link></li>
              <li><Link className="hover:text-white hover:underline" to="/noticias">Notícias</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gold-300">Contactos</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>Luanda, Angola</li>
              <li>
                <a className="hover:text-white hover:underline" href="mailto:geral@sirabi.ao">geral@sirabi.ao</a>
              </li>
              <li>Dias úteis, 08h00–15h30</li>
              <li><Link className="hover:text-white hover:underline" to="/contactos">Ver todos os contactos</Link></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="container-page flex flex-col items-start justify-between gap-3 py-5 text-xs text-brand-200/75 sm:flex-row sm:items-center">
            <p>© {year} SIRABI. Todos os direitos reservados.</p>
            <div className="flex items-center gap-5">
              <Link className="hover:text-white hover:underline" to="/privacidade">Política de Privacidade</Link>
              <Link className="hover:text-white hover:underline" to="/termos">Termos de Utilização</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
