import { useCallback, useEffect, useState } from 'react';
import { api, buildQuery } from '../api';
import { useAuth } from '../auth';
import { SEX_LABELS, formatDateTime } from '../constants';
import { errorMessage } from '../geo';
import type { Pagination as PaginationMeta, PreRegistration } from '../types';
import { Alert, Empty, InfoRow, Modal, Pagination, SectionCard, Spinner } from '../components/ui';

const LIMIT = 20;
const FINAL_STATUSES = ['concluido', 'rejeitado'];

interface StatusOption {
  value: string;
  label: string;
}

function statusTone(status: string): string {
  switch (status) {
    case 'recebido':
      return 'info';
    case 'em_analise':
      return 'warning';
    case 'encaminhado':
      return 'info';
    case 'concluido':
      return 'success';
    case 'rejeitado':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function PreRegistrationsPage() {
  const { can } = useAuth();
  const canUpdate = can('citizen:update');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [applied, setApplied] = useState({ search: '', status: '' });
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<PreRegistration[]>([]);
  const [statuses, setStatuses] = useState<StatusOption[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, limit: LIMIT, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [selected, setSelected] = useState<PreRegistration | null>(null);
  const [editStatus, setEditStatus] = useState('');
  const [editNote, setEditNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<{
        success: boolean;
        pre_registrations: PreRegistration[];
        pagination: PaginationMeta;
        statuses: StatusOption[];
      }>(`/pre-registrations${buildQuery({
        page,
        limit: LIMIT,
        search: applied.search.trim(),
        status: applied.status,
      })}`);
      setItems(data.pre_registrations);
      setPagination(data.pagination);
      setStatuses(data.statuses || []);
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

  const applyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setPage(1);
    setApplied({ search, status });
  };

  const clearFilters = () => {
    setSearch('');
    setStatus('');
    setPage(1);
    setApplied({ search: '', status: '' });
  };

  const openModal = (item: PreRegistration) => {
    setSelected(item);
    setEditStatus(item.status);
    setEditNote('');
    setModalError(null);
    setNotice(null);
  };

  const saveStatus = async () => {
    if (!selected) return;
    if (!editStatus) {
      setModalError('Selecione um estado.');
      return;
    }
    if (FINAL_STATUSES.includes(selected.status)) {
      setModalError('Este pré-registo já se encontra num estado final.');
      return;
    }
    if (editStatus === selected.status && !editNote.trim()) {
      setModalError('Indique um novo estado ou uma nota interna.');
      return;
    }
    setSaving(true);
    setModalError(null);
    try {
      const reference = selected.reference;
      await api.put(`/pre-registrations/${encodeURIComponent(selected.id)}/status`, {
        status: editStatus,
        note: editNote.trim() || undefined,
      });
      setSelected(null);
      setNotice(`Estado do pré-registo ${reference} atualizado. Nenhum cidadão ou processo foi criado automaticamente.`);
      await load();
    } catch (err) {
      setModalError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Pré-registos do portal público</h1>
          <p>
            Submissões recebidas através do Portal Público. A análise e a atualização do estado de acompanhamento são feitas
            aqui. Nenhum pré-registo cria automaticamente cidadãos, processos ou aprovações — o registo oficial é efetuado nos
            módulos próprios após validação presencial.
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => void load()} disabled={loading}>
          ↻ Atualizar
        </button>
      </div>

      {notice && <Alert tone="success">{notice}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      <SectionCard title="Filtros" subtitle="Pesquise por referência, nome ou telefone e filtre por estado.">
        <form className="form-grid" style={{ alignItems: 'end' }} onSubmit={applyFilters}>
          <div className="field">
            <label htmlFor="pre-reg-search">Pesquisa</label>
            <input
              id="pre-reg-search"
              className="input"
              value={search}
              maxLength={100}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Referência (SIR-...), nome ou telefone"
            />
          </div>
          <div className="field">
            <label htmlFor="pre-reg-filter-status">Estado</label>
            <select
              id="pre-reg-filter-status"
              className="select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">Todos</option>
              {statuses.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <div className="row">
              <button type="submit" className="btn btn-primary">Filtrar</button>
              <button type="button" className="btn btn-secondary" onClick={clearFilters}>Limpar</button>
            </div>
          </div>
        </form>
      </SectionCard>

      <SectionCard
        title={`Pré-registos (${pagination.total})`}
        subtitle="Dados pessoais visíveis apenas na plataforma privada; todas as operações são registadas em auditoria."
      >
        {loading && items.length === 0 ? (
          <Spinner label="A carregar pré-registos..." />
        ) : items.length === 0 ? (
          <Empty>Sem pré-registos para os filtros selecionados.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Submetido</th>
                  <th>Referência</th>
                  <th>Nome</th>
                  <th>Contacto</th>
                  <th>Residência</th>
                  <th>Situação documental</th>
                  <th>Estado</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.id}>
                    <td className="nowrap">{formatDateTime(r.created_at)}</td>
                    <td className="mono">{r.reference}</td>
                    <td>
                      {r.full_name}
                      <div className="sub">
                        {SEX_LABELS[r.sex] || r.sex} · {r.calculated_age} anos
                      </div>
                    </td>
                    <td>
                      {r.phone_contact}
                      {r.email && <div className="sub">{r.email}</div>}
                    </td>
                    <td>{[r.province, r.municipality, r.commune].filter(Boolean).join(' · ') || '—'}</td>
                    <td className="small">{r.documentary_situation_label}</td>
                    <td>
                      <span className={`badge badge-${statusTone(r.status)}`}>{r.status_label}</span>
                    </td>
                    <td>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => openModal(r)}>
                        {canUpdate && !FINAL_STATUSES.includes(r.status) ? 'Ver / atualizar' : 'Ver detalhes'}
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
        <Modal
          title={`Pré-registo ${selected.reference}`}
          onClose={() => setSelected(null)}
          wide
          footer={
            !FINAL_STATUSES.includes(selected.status) && canUpdate ? (
              <>
                <button type="button" className="btn btn-secondary" onClick={() => setSelected(null)} disabled={saving}>
                  Cancelar
                </button>
                <button type="button" className="btn btn-primary" onClick={() => void saveStatus()} disabled={saving}>
                  {saving ? 'A guardar...' : 'Guardar estado'}
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-secondary" onClick={() => setSelected(null)}>
                Fechar
              </button>
            )
          }
        >
          <div className="stack">
            <dl className="kv-grid">
              <InfoRow label="Referência" value={<span className="mono">{selected.reference}</span>} />
              <InfoRow
                label="Estado atual"
                value={<span className={`badge badge-${statusTone(selected.status)}`}>{selected.status_label}</span>}
              />
              <InfoRow label="Nome completo" value={selected.full_name} />
              <InfoRow
                label="Sexo / idade"
                value={`${SEX_LABELS[selected.sex] || selected.sex} · ${selected.calculated_age} anos`}
              />
              <InfoRow label="Data de nascimento" value={selected.date_of_birth || '—'} />
              <InfoRow label="Telefone" value={selected.phone_contact} />
              <InfoRow label="Email" value={selected.email || '—'} />
              <InfoRow label="Província" value={selected.province || '—'} />
              <InfoRow label="Município" value={selected.municipality || '—'} />
              <InfoRow label="Comuna" value={selected.commune || '—'} />
              <InfoRow label="Situação documental" value={selected.documentary_situation_label} />
              <InfoRow label="Origem" value={selected.source} />
              <InfoRow label="Submetido em" value={formatDateTime(selected.created_at)} />
              <InfoRow label="Atualizado em" value={formatDateTime(selected.updated_at)} />
              <InfoRow label="Observações do cidadão" value={selected.notes || '—'} />
              <InfoRow label="Nota interna" value={selected.status_note || '—'} />
              <InfoRow label="Consentimento" value={selected.consent_terms ? 'Aceite' : 'Não'} />
            </dl>

            {modalError && <Alert tone="error">{modalError}</Alert>}

            {FINAL_STATUSES.includes(selected.status) ? (
              <Alert tone="info">Este pré-registo encontra-se num estado final e não pode ser alterado.</Alert>
            ) : canUpdate ? (
              <div className="stack">
                <Alert tone="warning">
                  A atualização de estado é apenas de acompanhamento público. Não cria cidadão nem processo e não altera
                  registos oficiais. Após validação presencial de identidade, registe o cidadão e o processo nos módulos
                  próprios.
                </Alert>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="pre-reg-status">Novo estado</label>
                    <select
                      id="pre-reg-status"
                      className="select"
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value)}
                    >
                      {statuses.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="pre-reg-note">Nota interna (opcional)</label>
                    <textarea
                      id="pre-reg-note"
                      className="textarea"
                      maxLength={500}
                      value={editNote}
                      onChange={(e) => setEditNote(e.target.value)}
                      placeholder="Visível apenas na plataforma privada"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <Alert tone="info">O seu perfil não tem permissão para atualizar o estado deste pré-registo.</Alert>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
