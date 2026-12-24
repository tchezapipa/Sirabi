import { useCallback, useEffect, useState } from 'react';
import { api, buildQuery } from '../api';
import { formatDateTime } from '../constants';
import { errorMessage } from '../geo';
import type { AuditLog, Pagination as PaginationMeta } from '../types';
import { Alert, Empty, Pagination, SectionCard, Spinner } from '../components/ui';

const LIMIT = 20;
const ACTIONS = ['CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT', 'LOGIN_FAILED', 'EXPORT', 'SEARCH', 'ERROR'];

interface AuditFilters {
  action: string;
  resource: string;
  user_id: string;
  date_from: string;
  date_to: string;
}

const EMPTY: AuditFilters = { action: '', resource: '', user_id: '', date_from: '', date_to: '' };

function actionTone(action: string): string {
  if (action === 'DELETE' || action === 'ERROR' || action === 'LOGIN_FAILED') return 'badge-danger';
  if (action === 'CREATE') return 'badge-success';
  if (action === 'UPDATE') return 'badge-info';
  if (action === 'EXPORT') return 'badge-warning';
  return 'badge-neutral';
}

export function AuditPage() {
  const [filters, setFilters] = useState<AuditFilters>(EMPTY);
  const [applied, setApplied] = useState<AuditFilters>(EMPTY);
  const [page, setPage] = useState(1);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, limit: LIMIT, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api.get<{ success: boolean; logs: AuditLog[]; pagination: PaginationMeta }>(`/audit${buildQuery({
        page,
        limit: LIMIT,
        action: applied.action,
        resource: applied.resource.trim(),
        user_id: applied.user_id.trim(),
        date_from: applied.date_from,
        date_to: applied.date_to,
      })}`);
      setLogs(data.logs);
      setPagination(data.pagination);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, applied]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  const apply = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setApplied(filters);
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Auditoria</h1>
          <p>Registo cronológico de operações sensíveis: inícios de sessão, criação/alteração/eliminação de registos, exportações e pesquisas.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => void load()} disabled={loading}>↻ Atualizar</button>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      <SectionCard title="Filtros" subtitle="Refine os registos de auditoria por ação, recurso, utilizador e intervalo de datas.">
        <form className="filters" onSubmit={apply}>
          <div className="field">
            <label>Ação</label>
            <select className="select" value={filters.action} onChange={(e) => setFilters((f) => ({ ...f, action: e.target.value }))}>
              <option value="">Todas</option>
              {ACTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Recurso</label>
            <input className="input" value={filters.resource} maxLength={60} onChange={(e) => setFilters((f) => ({ ...f, resource: e.target.value }))} placeholder="citizens, users, auth..." />
          </div>
          <div className="field">
            <label>ID do utilizador</label>
            <input className="input mono" value={filters.user_id} onChange={(e) => setFilters((f) => ({ ...f, user_id: e.target.value }))} />
          </div>
          <div className="field">
            <label>Data inicial</label>
            <input type="date" className="input" value={filters.date_from} onChange={(e) => setFilters((f) => ({ ...f, date_from: e.target.value }))} />
          </div>
          <div className="field">
            <label>Data final</label>
            <input type="date" className="input" value={filters.date_to} onChange={(e) => setFilters((f) => ({ ...f, date_to: e.target.value }))} />
          </div>
          <div className="field">
            <label>&nbsp;</label>
            <div className="row">
              <button type="submit" className="btn btn-primary">Filtrar</button>
              <button type="button" className="btn btn-secondary" onClick={() => { setFilters(EMPTY); setApplied(EMPTY); setPage(1); }}>Limpar</button>
            </div>
          </div>
        </form>
      </SectionCard>

      <SectionCard title={`Registos (${pagination.total})`}>
        {loading && logs.length === 0 ? (
          <Spinner label="A carregar auditoria..." />
        ) : logs.length === 0 ? (
          <Empty>Sem registos de auditoria para os filtros selecionados.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Data / hora</th>
                  <th>Utilizador</th>
                  <th>Ação</th>
                  <th>Recurso</th>
                  <th>ID recurso</th>
                  <th>IP</th>
                  <th>Detalhes</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="nowrap">{formatDateTime(l.timestamp)}</td>
                    <td>
                      {l.user_email || '—'}
                      {l.user_role && <div className="sub">{l.user_role}</div>}
                    </td>
                    <td><span className={`badge ${actionTone(l.action)}`}>{l.action}</span></td>
                    <td>{l.resource}</td>
                    <td className="mono">{l.resource_id || '—'}</td>
                    <td className="mono small">{l.ip_address || '—'}</td>
                    <td className="small" style={{ maxWidth: 340 }}>
                      {l.details ? (
                        <code style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }} title={JSON.stringify(l.details)}>
                          {JSON.stringify(l.details).slice(0, 160)}{JSON.stringify(l.details).length > 160 ? '…' : ''}
                        </code>
                      ) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={pagination.page} pages={pagination.pages} total={pagination.total} onChange={setPage} />
      </SectionCard>
    </div>
  );
}
