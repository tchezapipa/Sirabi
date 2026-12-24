import { useCallback, useEffect, useState } from 'react';
import { api, buildQuery } from '../api';
import { useAuth } from '../auth';
import {
  SEX_LABELS,
  SEX_OPTIONS,
  SITUATION_LABELS,
  SITUATION_OPTIONS,
  formatDate,
  labelOf,
} from '../constants';
import { errorMessage, fetchProvinces } from '../geo';
import type { Citizen, CitizenListResponse, GeoItem, Pagination as PaginationMeta } from '../types';
import { Alert, Empty, Modal, Pagination, SectionCard, Spinner } from '../components/ui';
import { CitizenFormModal } from '../components/CitizenFormModal';
import { CitizenDetailModal } from '../components/CitizenDetailModal';

const LIMIT = 15;

interface Filters {
  search: string;
  sex: string;
  documentary_situation: string;
  province: string;
}

const EMPTY_FILTERS: Filters = { search: '', sex: '', documentary_situation: '', province: '' };

export function CitizensPage() {
  const { can } = useAuth();
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [citizens, setCitizens] = useState<Citizen[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, limit: LIMIT, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [provinces, setProvinces] = useState<GeoItem[]>([]);

  const [formOpen, setFormOpen] = useState(false);
  const [formCitizen, setFormCitizen] = useState<Citizen | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Citizen | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchProvinces().then((list) => { if (alive) setProvinces(list); }).catch(() => { if (alive) setProvinces([]); });
    return () => { alive = false; };
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await api.get<CitizenListResponse>(`/citizens${buildQuery({
        page,
        limit: LIMIT,
        search: applied.search,
        sex: applied.sex,
        documentary_situation: applied.documentary_situation,
        province: applied.province,
      })}`);
      setCitizens(data.citizens);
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

  const applyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setApplied({ ...filters, search: filters.search.trim() });
  };

  const clearFilters = () => {
    setFilters(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setPage(1);
  };

  const openNew = () => {
    setNotice(null);
    setFormCitizen(null);
    setFormOpen(true);
  };

  const openEdit = (c: Citizen) => {
    setNotice(null);
    setDetailId(null);
    setFormCitizen(c);
    setFormOpen(true);
  };

  const handleSaved = (saved: Citizen, warning: string | null) => {
    setFormOpen(false);
    setFormCitizen(null);
    setNotice(
      warning
        ? `Cidadão ${saved.internal_id} guardado. Aviso: ${warning}`
        : `Cidadão ${saved.internal_id} guardado com sucesso.`,
    );
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    setError(null);
    try {
      await api.del(`/citizens/${deleteTarget.id}`);
      setNotice(`Cidadão ${deleteTarget.internal_id} eliminado. Operação registada na auditoria.`);
      setDeleteTarget(null);
      setDetailId(null);
      void load();
    } catch (err) {
      setError(errorMessage(err));
      setDeleteTarget(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Cidadãos</h1>
          <p>Registo e gestão de adultos (18 anos ou mais) sem Bilhete de Identidade. O número interno é gerado automaticamente.</p>
        </div>
        {can('citizen:create') && (
          <button type="button" className="btn btn-primary" onClick={openNew}>+ Registar cidadão</button>
        )}
      </div>

      {notice && <Alert tone={notice.includes('Aviso') ? 'warning' : 'success'}>{notice}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      <SectionCard title="Pesquisa e filtros" subtitle="Filtre por nome, número interno ou telefone, sexo, situação documental e província.">
        <form className="filters" onSubmit={applyFilters}>
          <div className="field">
            <label>Pesquisar</label>
            <input
              className="input"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              placeholder="Nome, nº interno ou telefone"
            />
          </div>
          <div className="field">
            <label>Sexo</label>
            <select className="select" value={filters.sex} onChange={(e) => setFilters((f) => ({ ...f, sex: e.target.value }))}>
              <option value="">Todos</option>
              {SEX_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Situação documental</label>
            <select className="select" value={filters.documentary_situation} onChange={(e) => setFilters((f) => ({ ...f, documentary_situation: e.target.value }))}>
              <option value="">Todas</option>
              {SITUATION_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Província</label>
            <select className="select" value={filters.province} onChange={(e) => setFilters((f) => ({ ...f, province: e.target.value }))}>
              <option value="">Todas</option>
              {provinces.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label>&nbsp;</label>
            <div className="row">
              <button type="submit" className="btn btn-primary">Pesquisar</button>
              <button type="button" className="btn btn-secondary" onClick={clearFilters}>Limpar</button>
            </div>
          </div>
        </form>
      </SectionCard>

      <SectionCard
        title={`Resultados (${pagination.total})`}
        subtitle="Clique em «Ver ficha» para consultar detalhes, processos de BI e consentimentos."
        actions={<button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()} disabled={loading}>↻ Atualizar</button>}
      >
        {loading && citizens.length === 0 ? (
          <Spinner label="A carregar cidadãos..." />
        ) : citizens.length === 0 ? (
          <Empty>Nenhum cidadão encontrado com os critérios selecionados.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Nº Interno</th>
                  <th>Nome completo</th>
                  <th>Sexo</th>
                  <th>Idade</th>
                  <th>Situação documental</th>
                  <th>Residência</th>
                  <th>Telefone</th>
                  <th>Registo</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {citizens.map((c) => (
                  <tr key={c.id}>
                    <td className="mono nowrap">
                      {c.internal_id}
                      {c.is_duplicate_detected && <div><span className="badge badge-warning">Duplicado?</span></div>}
                    </td>
                    <td>
                      <div className="strong">{c.full_name}</div>
                      {c.known_as && <div className="sub">Conhecido por: {c.known_as}</div>}
                      {c.vulnerability_status && <span className="badge badge-warning">Vulnerável</span>}
                    </td>
                    <td>{labelOf(SEX_LABELS, c.sex)}</td>
                    <td>{c.calculated_age ?? '—'}</td>
                    <td>{labelOf(SITUATION_LABELS, c.documentary_situation)}</td>
                    <td>
                      {c.current_province || '—'}
                      {c.current_municipality && <div className="sub">{c.current_municipality}</div>}
                    </td>
                    <td className="nowrap">{c.phone_contact || '—'}</td>
                    <td className="nowrap">{formatDate(c.registration_date)}</td>
                    <td>
                      <div className="actions">
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setNotice(null); setDetailId(c.id); }}>Ver ficha</button>
                        {can('citizen:update') && (
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => openEdit(c)}>Editar</button>
                        )}
                        {can('citizen:delete') && (
                          <button type="button" className="btn btn-danger btn-sm" onClick={() => setDeleteTarget(c)}>Eliminar</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={pagination.page} pages={pagination.pages} total={pagination.total} onChange={setPage} />
      </SectionCard>

      {formOpen && (
        <CitizenFormModal
          citizen={formCitizen}
          onClose={() => { setFormOpen(false); setFormCitizen(null); }}
          onSaved={handleSaved}
        />
      )}

      {detailId && (
        <CitizenDetailModal
          citizenId={detailId}
          can={can}
          onClose={() => setDetailId(null)}
          onEdit={openEdit}
          onDeleted={() => { setNotice('Cidadão eliminado. Operação registada na auditoria.'); setDetailId(null); void load(); }}
          onRefresh={() => void load()}
        />
      )}

      {deleteTarget && (
        <Modal
          title="Eliminar cidadão"
          onClose={() => { if (!deleteBusy) setDeleteTarget(null); }}
          footer={(
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setDeleteTarget(null)} disabled={deleteBusy}>Cancelar</button>
              <button type="button" className="btn btn-danger" onClick={() => void confirmDelete()} disabled={deleteBusy}>
                {deleteBusy ? 'A eliminar...' : 'Eliminar definitivamente'}
              </button>
            </>
          )}
        >
          <p>
            Tem a certeza de que pretende eliminar <strong>{deleteTarget.full_name}</strong> ({deleteTarget.internal_id})?
          </p>
          <p className="muted small mt-8">
            Serão eliminados também os processos de BI, atividades de acompanhamento e consentimentos associados.
            A eliminação é registada na auditoria e não pode ser revertida.
          </p>
        </Modal>
      )}
    </div>
  );
}
