import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { ROLE_LABELS, formatDateTime } from '../constants';
import { errorMessage } from '../geo';
import type { RoleInfo, User } from '../types';
import { Alert, Empty, Modal, SectionCard, Spinner } from '../components/ui';

interface UserForm {
  full_name: string;
  email: string;
  role: string;
  password: string;
  is_active: boolean;
}

const EMPTY_USER: UserForm = { full_name: '', email: '', role: 'agent', password: '', is_active: true };

export function UsersPage() {
  const { can, user: currentUser } = useAuth();
  const canManage = can('user:manage');

  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<RoleInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [form, setForm] = useState<UserForm>(EMPTY_USER);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [usersData, rolesData] = await Promise.all([
        api.get<{ success: boolean; users: User[] }>('/users'),
        api.get<{ success: boolean; roles: RoleInfo[] }>('/users/meta/roles').catch(() => ({ success: true, roles: [] as RoleInfo[] })),
      ]);
      setUsers(usersData.users);
      setRoles(rolesData.roles);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  const openNew = () => {
    setEditing(null);
    setForm({ ...EMPTY_USER, role: roles.some((r) => r.name === 'agent') ? 'agent' : (roles[0]?.name || 'agent') });
    setFormError(null);
    setNotice(null);
    setModalOpen(true);
  };

  const openEdit = (u: User) => {
    setEditing(u);
    setForm({ full_name: u.full_name, email: u.email, role: u.role, password: '', is_active: Boolean(u.is_active) });
    setFormError(null);
    setNotice(null);
    setModalOpen(true);
  };

  const validatePassword = (pwd: string): string | null => {
    if (pwd.length < 8 || pwd.length > 128) return 'A palavra-passe deve ter entre 8 e 128 caracteres.';
    if (!/[A-Za-z]/.test(pwd) || !/\d/.test(pwd)) return 'A palavra-passe deve conter pelo menos uma letra e um número.';
    return null;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (form.full_name.trim().length < 3) { setFormError('Indique o nome completo do utilizador.'); return; }
    if (!editing && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setFormError('Indique um email válido.');
      return;
    }
    if (!editing) {
      const pwdErr = validatePassword(form.password);
      if (pwdErr) { setFormError(pwdErr); return; }
    } else if (form.password !== '') {
      const pwdErr = validatePassword(form.password);
      if (pwdErr) { setFormError(pwdErr); return; }
    }
    setBusy(true);
    try {
      if (editing) {
        const payload: Record<string, unknown> = {
          full_name: form.full_name.trim(),
          role: form.role,
          is_active: form.is_active,
        };
        if (form.password) payload.password = form.password;
        await api.put(`/users/${editing.id}`, payload);
        setNotice(`Utilizador ${editing.email} atualizado.`);
      } else {
        await api.post('/users', {
          full_name: form.full_name.trim(),
          email: form.email.trim(),
          role: form.role,
          password: form.password,
        });
        setNotice(`Utilizador ${form.email.trim().toLowerCase()} criado.`);
      }
      setModalOpen(false);
      setEditing(null);
      await load();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const isSelf = Boolean(editing && currentUser && editing.id === currentUser.id);

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Utilizadores e papéis</h1>
          <p>Gestão de contas de acesso e papéis (RBAC). O registo público não está disponível: as contas são criadas por administradores.</p>
        </div>
        {canManage && <button type="button" className="btn btn-primary" onClick={openNew}>+ Novo utilizador</button>}
      </div>

      {notice && <Alert tone="success">{notice}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      <SectionCard
        title={`Utilizadores (${users.length})`}
        actions={<button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()} disabled={loading}>↻ Atualizar</button>}
      >
        {loading && users.length === 0 ? (
          <Spinner label="A carregar utilizadores..." />
        ) : users.length === 0 ? (
          <Empty>Sem utilizadores.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Nome completo</th>
                  <th>Email</th>
                  <th>Papel</th>
                  <th>Estado</th>
                  <th>Último acesso</th>
                  <th>Criado em</th>
                  {canManage && <th>Ações</th>}
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="strong">
                      {u.full_name}
                      {currentUser && u.id === currentUser.id && <span className="tag" style={{ marginLeft: 6 }}>Você</span>}
                    </td>
                    <td>{u.email}</td>
                    <td>{ROLE_LABELS[u.role] || u.role}</td>
                    <td><span className={`badge ${u.is_active ? 'badge-success' : 'badge-neutral'}`}>{u.is_active ? 'Ativo' : 'Desativado'}</span></td>
                    <td>{formatDateTime(u.last_login)}</td>
                    <td>{formatDateTime(u.created_at)}</td>
                    {canManage && (
                      <td><button type="button" className="btn btn-ghost btn-sm" onClick={() => openEdit(u)}>Editar</button></td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {roles.length > 0 && (
        <SectionCard title="Papéis e permissões" subtitle="Permissões efetivas por papel, carregadas da base de dados (o superadministrador tem acesso total).">
          <div className="grid grid-2">
            {roles.map((r) => (
              <div className="process-card" key={r.name}>
                <div className="row">
                  <strong>{ROLE_LABELS[r.name] || r.name}</strong>
                  <span className="tag mono">{r.name}</span>
                </div>
                <p className="muted small">{r.description}</p>
                <div className="row">
                  {r.permissions.map((p) => <span className="tag mono" key={p}>{p}</span>)}
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {modalOpen && (
        <Modal
          title={editing ? `Editar utilizador · ${editing.email}` : 'Novo utilizador'}
          onClose={() => { if (!busy) setModalOpen(false); }}
          footer={(
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)} disabled={busy}>Cancelar</button>
              <button type="submit" form="user-form" className="btn btn-primary" disabled={busy}>
                {busy ? 'A guardar...' : editing ? 'Guardar alterações' : 'Criar utilizador'}
              </button>
            </>
          )}
        >
          {formError && <Alert tone="error">{formError}</Alert>}
          <form id="user-form" onSubmit={submit}>
            <div className="form-grid">
              <div className="field span-2">
                <label>Nome completo<span className="req">*</span></label>
                <input className="input" value={form.full_name} maxLength={150} onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))} />
              </div>
              <div className="field">
                <label>Email<span className="req">*</span></label>
                <input
                  type="email"
                  className="input"
                  value={form.email}
                  maxLength={150}
                  disabled={Boolean(editing)}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                />
                {editing && <span className="hint">O email não pode ser alterado.</span>}
              </div>
              <div className="field">
                <label>Papel<span className="req">*</span></label>
                <select
                  className="select"
                  value={form.role}
                  disabled={isSelf}
                  onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                >
                  {roles.length > 0
                    ? roles.map((r) => <option key={r.name} value={r.name}>{ROLE_LABELS[r.name] || r.name}</option>)
                    : Object.entries(ROLE_LABELS).map(([name, label]) => <option key={name} value={name}>{label}</option>)}
                </select>
                {isSelf && <span className="hint">Não pode alterar o seu próprio papel.</span>}
              </div>
              <div className="field span-2">
                <label>{editing ? 'Nova palavra-passe' : 'Palavra-passe'}{!editing && <span className="req">*</span>}</label>
                <input
                  type="password"
                  className="input"
                  value={form.password}
                  autoComplete="new-password"
                  onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder={editing ? 'Deixar vazio para manter a atual' : 'Mínimo 8 caracteres, com letras e números'}
                />
                <span className="hint">Entre 8 e 128 caracteres, com pelo menos uma letra e um número.</span>
              </div>
              {editing && (
                <div className="field span-2">
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={form.is_active}
                      disabled={isSelf}
                      onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
                    />
                    Conta ativa {isSelf && '(não pode desativar a sua própria conta)'}
                  </label>
                </div>
              )}
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
