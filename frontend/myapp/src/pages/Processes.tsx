import { useCallback, useEffect, useState } from 'react';
import { api, buildQuery } from '../api';
import { useAuth } from '../auth';
import {
  PROCESS_STATUS_LABELS,
  PROCESS_STATUS_OPTIONS,
  SEX_LABELS,
  formatDate,
  labelOf,
} from '../constants';
import { errorMessage } from '../geo';
import type { Citizen, CitizenListResponse, Pagination as PaginationMeta, Process } from '../types';
import { Alert, Empty, InfoRow, Modal, Pagination, SectionCard, Spinner, StatusBadge } from '../components/ui';
import { ProcessPanel } from '../components/ProcessPanel';

const LIMIT = 15;

export function ProcessesPage() {
  const { can } = useAuth();
  const [status, setStatus] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('');
  const [page, setPage] = useState(1);
  const [processes, setProcesses] = useState<Process[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, limit: LIMIT, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Process | null>(null);

  // Novo processo
  const [newOpen, setNewOpen] = useState(false);
  const [citizenQuery, setCitizenQuery] = useState('');
  const [citizenResults, setCitizenResults] = useState<Citizen[] | null>(null);
  const [citizenSearching, setCitizenSearching] = useState(false);
  const [chosenCitizen, setChosenCitizen] = useState<Citizen | null>(null);
  const [newStatus, setNewStatus] = useState('necessita_orientacao');
  const [newNotes, setNewNotes] = useState('');
  const [newDiligences, setNewDiligences] = useState('');
  const [newError, setNewError] = useState<string | null>(null);
  const [newBusy, setNewBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api.get<{ success: boolean; processes: Process[]; pagination: PaginationMeta }>(`/processes${buildQuery({
        page,
        limit: LIMIT,
        status: appliedStatus,
      })}`);
      setProcesses(data.processes);
      setPagination(data.pagination);
      setSelected((prev) => (prev ? data.processes.find((p) => p.id === prev.id) || prev : prev));
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, appliedStatus]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  const searchCitizens = async () => {
    setCitizenSearching(true);
    setNewError(null);
    try {
      const data = await api.get<CitizenListResponse>(`/citizens${buildQuery({ search: citizenQuery.trim(), limit: 10, page: 1 })}`);
      setCitizenResults(data.citizens);
    } catch (err) {
      setNewError(errorMessage(err));
    } finally {
      setCitizenSearching(false);
    }
  };

  const createProcess = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewError(null);
    if (!chosenCitizen) {
      setNewError('Selecione o cidadão para o novo processo.');
      return;
    }
    setNewBusy(true);
    try {
      const data = await api.post<{ success: boolean; process: Process }>('/processes', {
        citizen_id: chosenCitizen.id,
        status: newStatus,
        ...(newNotes.trim() ? { notes_text: newNotes.trim() } : {}),
        ...(newDiligences.trim() ? { diligences_text: newDiligences.trim() } : {}),
      });
      setNewOpen(false);
      setChosenCitizen(null);
      setCitizenResults(null);
      setCitizenQuery('');
      setNewNotes('');
      setNewDiligences('');
      setNewStatus('necessita_orientacao');
      setSelected(data.process);
      void load();
    } catch (err) {
      setNewError(errorMessage(err));
    } finally {
      setNewBusy(false);
    }
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Processos de BI</h1>
          <p>Acompanhamento dos processos de obtenção de Bilhete de Identidade nos 8 estados: sem processo, necessita de orientação, documentação preparatória, processo iniciado, em acompanhamento, BI obtido, suspenso e encerrado.</p>
        </div>
        {can('process:create') && (
          <button type="button" className="btn btn-primary" onClick={() => { setNewOpen(true); setNewError(null); }}>+ Novo processo</button>
        )}
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      <SectionCard
        title={`Processos (${pagination.total})`}
        actions={(
          <>
            <select className="select" style={{ width: 220 }} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Todos os estados</option>
              {PROCESS_STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => { setPage(1); setAppliedStatus(status); }}>Filtrar</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()} disabled={loading}>↻ Atualizar</button>
          </>
        )}
      >
        {loading && processes.length === 0 ? (
          <Spinner label="A carregar processos..." />
        ) : processes.length === 0 ? (
          <Empty>Nenhum processo encontrado.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Cidadão</th>
                  <th>Estado</th>
                  <th>Etapa atual</th>
                  <th>Início</th>
                  <th>Agente responsável</th>
                  <th>Conclusão</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {processes.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="strong">{p.citizen_name || '—'}</div>
                      <div className="sub mono">{p.citizen_internal_id || '—'}</div>
                    </td>
                    <td><StatusBadge status={p.status} /></td>
                    <td>{labelOf(PROCESS_STATUS_LABELS, p.current_step)}</td>
                    <td className="nowrap">{formatDate(p.start_date)}</td>
                    <td>{p.start_agent || '—'}</td>
                    <td className="nowrap">{formatDate(p.completion_date)}</td>
                    <td>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelected(p)}>
                        {can('process:update') ? 'Gerir' : 'Ver detalhes'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={pagination.page} pages={pagination.pages} total={pagination.total} onChange={setPage} />
      </SectionCard>

      {selected && (
        <Modal title={`Processo de ${selected.citizen_name || 'cidadão'}`} onClose={() => setSelected(null)} wide>
          <div className="stack">
            <dl className="kv-grid">
              <InfoRow label="Cidadão" value={selected.citizen_name} />
              <InfoRow label="Nº interno do cidadão" value={<span className="mono">{selected.citizen_internal_id}</span>} />
              <InfoRow label="Estado atual" value={<StatusBadge status={selected.status} />} />
              <InfoRow label="Início do processo" value={formatDate(selected.start_date)} />
            </dl>
            <ProcessPanel
              process={selected}
              canUpdate={can('process:update')}
              defaultOpen
              onChanged={() => { void load(); }}
            />
          </div>
        </Modal>
      )}

      {newOpen && (
        <Modal
          title="Novo processo de BI"
          onClose={() => { if (!newBusy) setNewOpen(false); }}
          wide
          footer={(
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setNewOpen(false)} disabled={newBusy}>Cancelar</button>
              <button type="submit" form="new-process-form" className="btn btn-primary" disabled={newBusy || !chosenCitizen}>
                {newBusy ? 'A criar...' : 'Criar processo'}
              </button>
            </>
          )}
        >
          {newError && <Alert tone="error">{newError}</Alert>}
          <form id="new-process-form" onSubmit={createProcess}>
            <div className="field mb-12">
              <label>1. Selecionar cidadão<span className="req">*</span></label>
              <div className="row">
                <input
                  className="input"
                  style={{ flex: 1, minWidth: 200 }}
                  value={citizenQuery}
                  onChange={(e) => setCitizenQuery(e.target.value)}
                  placeholder="Nome, nº interno ou telefone"
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void searchCitizens(); } }}
                />
                <button type="button" className="btn btn-secondary" onClick={() => void searchCitizens()} disabled={citizenSearching}>
                  {citizenSearching ? 'A pesquisar...' : 'Pesquisar'}
                </button>
              </div>
              {chosenCitizen && (
                <span className="hint" style={{ color: 'var(--accent-strong)' }}>
                  Selecionado: {chosenCitizen.full_name} · {chosenCitizen.internal_id} · {labelOf(SEX_LABELS, chosenCitizen.sex)} · {chosenCitizen.calculated_age ?? '—'} anos
                </span>
              )}
            </div>

            {citizenResults && (
              <div className="table-wrap mb-12" style={{ maxHeight: 220, overflowY: 'auto' }}>
                {citizenResults.length === 0 ? (
                  <div className="empty" style={{ padding: 16 }}>Nenhum cidadão encontrado.</div>
                ) : (
                  <table className="table">
                    <thead>
                      <tr><th>Nº Interno</th><th>Nome</th><th>Idade</th><th>Província</th><th></th></tr>
                    </thead>
                    <tbody>
                      {citizenResults.map((c) => (
                        <tr key={c.id}>
                          <td className="mono">{c.internal_id}</td>
                          <td>{c.full_name}</td>
                          <td>{c.calculated_age ?? '—'}</td>
                          <td>{c.current_province || '—'}</td>
                          <td>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setChosenCitizen(c)}>
                              {chosenCitizen?.id === c.id ? '✓ Selecionado' : 'Selecionar'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            <div className="form-grid">
              <div className="field">
                <label>2. Estado inicial</label>
                <select className="select" value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
                  {PROCESS_STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                <span className="hint">Só é permitido um processo ativo (não terminal) por cidadão.</span>
              </div>
              <div className="field">
                <label>Diligências iniciais</label>
                <input className="input" value={newDiligences} maxLength={2000} onChange={(e) => setNewDiligences(e.target.value)} />
              </div>
              <div className="field span-2">
                <label>Notas iniciais</label>
                <textarea className="textarea" value={newNotes} maxLength={2000} onChange={(e) => setNewNotes(e.target.value)} />
              </div>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
