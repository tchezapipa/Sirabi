import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './auth';
import { ROLE_LABELS } from './constants';
import { errorMessage } from './geo';
import { Alert, Spinner } from './components/ui';
import { DashboardPage } from './pages/Dashboard';
import { CitizensPage } from './pages/Citizens';
import { PreRegistrationsPage } from './pages/PreRegistrations';
import { SearchPage } from './pages/Search';
import { ProcessesPage } from './pages/Processes';
import { GeographyPage } from './pages/Geography';
import { UsersPage } from './pages/Users';
import { AuditPage } from './pages/Audit';
import { ReportsPage } from './pages/Reports';

type PageKey = 'dashboard' | 'citizens' | 'pre_registrations' | 'search' | 'processes' | 'geography' | 'users' | 'audit' | 'reports';

interface NavItem {
  key: PageKey;
  label: string;
  icon: string;
  section: string;
  perms: string[];
}

const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'Painel', icon: '◈', section: 'Visão geral', perms: ['dashboard:read'] },
  { key: 'citizens', label: 'Cidadãos', icon: '👥', section: 'Registo', perms: ['citizen:read'] },
  { key: 'pre_registrations', label: 'Pré-registos públicos', icon: '📝', section: 'Registo', perms: ['citizen:read'] },
  { key: 'search', label: 'Pesquisa e duplicados', icon: '🔎', section: 'Registo', perms: ['citizen:read'] },
  { key: 'processes', label: 'Processos de BI', icon: '📁', section: 'Registo', perms: ['process:read'] },
  { key: 'geography', label: 'Geografia e agentes', icon: '🗺', section: 'Administração', perms: ['geography:read'] },
  { key: 'users', label: 'Utilizadores', icon: '👤', section: 'Administração', perms: ['user:read'] },
  { key: 'audit', label: 'Auditoria', icon: '📜', section: 'Administração', perms: ['audit:read'] },
  { key: 'reports', label: 'Relatórios', icon: '📄', section: 'Administração', perms: ['report:read', 'citizen:export'] },
];

function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Indique o email e a palavra-passe.');
      return;
    }
    setBusy(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <div className="brand-mark" aria-hidden="true">S</div>
          <div>
            <div className="login-title">SIRABI</div>
            <div className="login-sub">Registo e Acompanhamento de Adultos sem Bilhete de Identidade</div>
          </div>
        </div>

        <form onSubmit={submit} noValidate>
          {error && <Alert tone="error">{error}</Alert>}
          <div className="field mb-12">
            <label htmlFor="login-email">Email institucional</label>
            <input
              id="login-email"
              type="email"
              className="input"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@sirabi.ao"
              autoFocus
            />
          </div>
          <div className="field mb-12">
            <label htmlFor="login-password">Palavra-passe</label>
            <input
              id="login-password"
              type="password"
              className="input"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'A autenticar...' : 'Iniciar sessão'}
          </button>
        </form>

        <div className="login-footer">
          Acesso restrito. Não existe registo público — as contas são criadas por um administrador.
          <br />República de Angola · Dados protegidos e ações registadas em auditoria.
        </div>
      </div>
    </div>
  );
}

function Shell() {
  const { user, loading, logout, can } = useAuth();
  const [pageKey, setPageKey] = useState<PageKey>('dashboard');
  const [menuOpen, setMenuOpen] = useState(false);
  const [online, setOnline] = useState<boolean>(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (loading) {
    return (
      <div className="login-page">
        <Spinner label="A verificar sessão..." />
      </div>
    );
  }

  if (!user) return <LoginScreen />;

  const visibleNav = NAV_ITEMS.filter((item) => item.perms.some((p) => can(p)));
  const activeItem = visibleNav.find((item) => item.key === pageKey) || visibleNav[0];
  const activeKey: PageKey | undefined = activeItem?.key;

  const renderPage = () => {
    switch (activeKey) {
      case 'dashboard': return <DashboardPage />;
      case 'citizens': return <CitizensPage />;
      case 'pre_registrations': return <PreRegistrationsPage />;
      case 'search': return <SearchPage />;
      case 'processes': return <ProcessesPage />;
      case 'geography': return <GeographyPage />;
      case 'users': return <UsersPage />;
      case 'audit': return <AuditPage />;
      case 'reports': return <ReportsPage />;
      default: return null;
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
      setMenuOpen(false);
    }
  };

  return (
    <div className="layout">
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`} aria-label="Navegação principal">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">S</div>
          <div>
            <div className="brand-name">SIRABI</div>
            <div className="brand-sub">Adultos sem BI · Angola</div>
          </div>
        </div>
        <nav className="nav">
          {visibleNav.map((item, index) => {
            const previousSection = index > 0 ? visibleNav[index - 1].section : null;
            const header = item.section !== previousSection ? item.section : null;
            return (
              <div key={item.key}>
                {header && <div className="nav-section">{header}</div>}
                <button
                  type="button"
                  className={`nav-item ${activeKey === item.key ? 'active' : ''}`}
                  onClick={() => { setPageKey(item.key); setMenuOpen(false); }}
                >
                  <span className="nav-icon" aria-hidden="true">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              </div>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          SIRABI v1.0.0 · SurrealDB<br />
          {online ? 'Ligação ativa' : 'Sem ligação à rede'}
        </div>
      </aside>

      {menuOpen && <div className="sidebar-overlay" onClick={() => setMenuOpen(false)} aria-hidden="true" />}

      <div className="main">
        <header className="topbar">
          <button type="button" className="menu-btn" onClick={() => setMenuOpen((v) => !v)} aria-label="Abrir menu">☰</button>
          <div className="topbar-title">{activeItem?.label || 'SIRABI'}</div>
          <div className="topbar-right">
            {!online && <span className="offline-pill" title="Sem ligação à Internet. Os dados são obtidos apenas quando a ligação é restabelecida.">● Sem ligação</span>}
            <div className="user-chip">
              <strong>{user.full_name}</strong>
              <span>{ROLE_LABELS[user.role] || user.role} · {user.email}</span>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleLogout()} disabled={loggingOut}>
              {loggingOut ? 'A sair...' : 'Terminar sessão'}
            </button>
          </div>
        </header>

        <main className="content">
          {renderPage() || (
            <Alert tone="warning">O seu papel não tem acesso a nenhum módulo do SIRABI. Contacte o administrador.</Alert>
          )}

          <footer className="footer-note">
            <span>SIRABI · Sistema de Registo e Acompanhamento de Adultos sem Bilhete de Identidade · República de Angola</span>
            <span>Apenas dados de adultos ≥ 18 anos · Sem dados biométricos · Ações registadas em auditoria</span>
          </footer>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}
