import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import {
  SEX_LABELS,
  SITUATION_LABELS,
  SITUATION_OPTIONS,
  formatDate,
  labelOf,
} from '../constants';
import { errorMessage, fetchCommunes, fetchMunicipalities, fetchProvinces } from '../geo';
import type { Citizen, DuplicateCandidate, DuplicateCheckResponse, GeoItem } from '../types';
import { Alert, Empty, SectionCard, Spinner } from '../components/ui';
import { CitizenDetailModal } from '../components/CitizenDetailModal';

interface SearchForm {
  name: string;
  internal_id: string;
  date_of_birth: string;
  phone: string;
  province_id: string;
  municipality_id: string;
  commune_id: string;
  documentary_situation: string;
}

const EMPTY_SEARCH: SearchForm = {
  name: '', internal_id: '', date_of_birth: '', phone: '', province_id: '', municipality_id: '', commune_id: '', documentary_situation: '',
};

export function SearchPage() {
  const { can } = useAuth();
  const [form, setForm] = useState<SearchForm>(EMPTY_SEARCH);
  const [provinces, setProvinces] = useState<GeoItem[]>([]);
  const [municipalities, setMunicipalities] = useState<GeoItem[]>([]);
  const [communes, setCommunes] = useState<GeoItem[]>([]);
  const [results, setResults] = useState<Citizen[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  const [dupForm, setDupForm] = useState({ full_name: '', date_of_birth: '', phone_contact: '', exclude_id: '' });
  const [dupResult, setDupResult] = useState<DuplicateCheckResponse | null>(null);
  const [dupError, setDupError] = useState<string | null>(null);
  const [dupBusy, setDupBusy] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetchProvinces().then((l) => { if (alive) setProvinces(l); }).catch(() => { if (alive) setProvinces([]); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await Promise.resolve();
      if (!active) return;
      if (!form.province_id) {
        setMunicipalities([]);
        setCommunes([]);
        return;
      }
      try {
        const l = await fetchMunicipalities(form.province_id);
        if (active) setMunicipalities(l);
      } catch {
        if (active) setMunicipalities([]);
      }
    })();
    return () => { active = false; };
  }, [form.province_id]);

  useEffect(() => {
    let active = true;
    (async () => {
      await Promise.resolve();
      if (!active) return;
      if (!form.municipality_id) {
        setCommunes([]);
        return;
      }
      try {
        const l = await fetchCommunes(form.municipality_id);
        if (active) setCommunes(l);
      } catch {
        if (active) setCommunes([]);
      }
    })();
    return () => { active = false; };
  }, [form.municipality_id]);

  const set = (key: keyof SearchForm, value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  const runSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearchError(null);
    setSearching(true);
    try {
      const payload: Record<string, string> = {};
      for (const [k, v] of Object.entries(form)) {
        if (v.trim() !== '') payload[k] = v.trim();
      }
      if (Object.keys(payload).length === 0) {
        setSearchError('Indique pelo menos um critério de pesquisa.');
        return;
      }
      const data = await api.post<{ success: boolean; total: number; results: Citizen[] }>('/citizens/search', payload);
      setResults(data.results);
    } catch (err) {
      setSearchError(errorMessage(err));
    } finally {
      setSearching(false);
    }
  };

  const runDuplicateCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    setDupError(null);
    setDupResult(null);
    if (!dupForm.full_name.trim() || !dupForm.date_of_birth) {
      setDupError('Nome completo e data de nascimento são obrigatórios para verificar duplicados.');
      return;
    }
    setDupBusy(true);
    try {
      const payload: Record<string, string> = {
        full_name: dupForm.full_name.trim(),
        date_of_birth: dupForm.date_of_birth,
      };
      if (dupForm.phone_contact.trim()) payload.phone_contact = dupForm.phone_contact.trim();
      if (dupForm.exclude_id.trim()) payload.exclude_id = dupForm.exclude_id.trim();
      const data = await api.post<DuplicateCheckResponse>('/citizens/check-duplicates', payload);
      setDupResult(data);
    } catch (err) {
      setDupError(errorMessage(err));
    } finally {
      setDupBusy(false);
    }
  };

  const renderDup = (d: DuplicateCandidate, keyPrefix: string) => (
    <tr key={`${keyPrefix}-${d.id}`}>
      <td className="mono">{d.internal_id}</td>
      <td className="strong">{d.full_name}</td>
      <td>{d.date_of_birth ? formatDate(d.date_of_birth) : '—'}</td>
      <td>{d.calculated_age ?? '—'}</td>
      <td>{d.phone_contact || '—'}</td>
      <td>{labelOf(SITUATION_LABELS, d.documentary_situation)}</td>
      <td><button type="button" className="btn btn-secondary btn-sm" onClick={() => setDetailId(d.id)}>Ver ficha</button></td>
    </tr>
  );

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Pesquisa e deteção de duplicados</h1>
          <p>Pesquisa avançada de cidadãos e verificação de possíveis duplicados. A deteção é apenas um alerta: nunca elimina nem bloqueia registos automaticamente.</p>
        </div>
      </div>

      <SectionCard title="Pesquisa avançada" subtitle="Combine os critérios pretendidos (pelo menos um obrigatório).">
        {searchError && <Alert tone="error">{searchError}</Alert>}
        <form onSubmit={runSearch}>
          <div className="form-grid form-grid-3">
            <div className="field">
              <label>Nome completo (contém)</label>
              <input className="input" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={100} />
            </div>
            <div className="field">
              <label>Nº interno (contém)</label>
              <input className="input mono" value={form.internal_id} onChange={(e) => set('internal_id', e.target.value)} maxLength={60} placeholder="SIRABI-..." />
            </div>
            <div className="field">
              <label>Data de nascimento</label>
              <input type="date" className="input" value={form.date_of_birth} onChange={(e) => set('date_of_birth', e.target.value)} />
            </div>
            <div className="field">
              <label>Telefone (contém)</label>
              <input className="input" value={form.phone} onChange={(e) => set('phone', e.target.value)} maxLength={30} />
            </div>
            <div className="field">
              <label>Situação documental</label>
              <select className="select" value={form.documentary_situation} onChange={(e) => set('documentary_situation', e.target.value)}>
                <option value="">Todas</option>
                {SITUATION_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Província</label>
              <select className="select" value={form.province_id} onChange={(e) => setForm((p) => ({ ...p, province_id: e.target.value, municipality_id: '', commune_id: '' }))}>
                <option value="">Todas</option>
                {provinces.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Município</label>
              <select className="select" value={form.municipality_id} disabled={!form.province_id || municipalities.length === 0} onChange={(e) => setForm((p) => ({ ...p, municipality_id: e.target.value, commune_id: '' }))}>
                <option value="">Todos</option>
                {municipalities.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Comuna</label>
              <select className="select" value={form.commune_id} disabled={!form.municipality_id || communes.length === 0} onChange={(e) => set('commune_id', e.target.value)}>
                <option value="">Todas</option>
                {communes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label>&nbsp;</label>
              <div className="row">
                <button type="submit" className="btn btn-primary" disabled={searching}>{searching ? 'A pesquisar...' : 'Pesquisar'}</button>
                <button type="button" className="btn btn-secondary" onClick={() => { setForm(EMPTY_SEARCH); setResults(null); setSearchError(null); }}>Limpar</button>
              </div>
            </div>
          </div>
        </form>

        <div className="mt-16">
          {results === null ? (
            <p className="muted small">Os resultados da pesquisa aparecem aqui (máximo 100 registos).</p>
          ) : results.length === 0 ? (
            <Empty>Nenhum cidadão corresponde aos critérios indicados.</Empty>
          ) : (
            <>
              <div className="subhead">Resultados ({results.length})</div>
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
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((c) => (
                      <tr key={c.id}>
                        <td className="mono nowrap">
                          {c.internal_id}
                          {c.is_duplicate_detected && <div><span className="badge badge-warning">Duplicado?</span></div>}
                        </td>
                        <td className="strong">{c.full_name}</td>
                        <td>{labelOf(SEX_LABELS, c.sex)}</td>
                        <td>{c.calculated_age ?? '—'}</td>
                        <td>{labelOf(SITUATION_LABELS, c.documentary_situation)}</td>
                        <td>{c.current_province || '—'}{c.current_municipality ? ` · ${c.current_municipality}` : ''}</td>
                        <td>{c.phone_contact || '—'}</td>
                        <td><button type="button" className="btn btn-secondary btn-sm" onClick={() => setDetailId(c.id)}>Ver ficha</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {searching && <Spinner label="A pesquisar..." />}
        </div>
      </SectionCard>

      <SectionCard
        title="Deteção de duplicados"
        subtitle="Coincidência por nome + data de nascimento ou por telefone. Os resultados são indicativos e exigem verificação manual."
      >
        {dupError && <Alert tone="error">{dupError}</Alert>}
        <form onSubmit={runDuplicateCheck}>
          <div className="form-grid">
            <div className="field">
              <label>Nome completo<span className="req">*</span></label>
              <input className="input" value={dupForm.full_name} maxLength={150} onChange={(e) => setDupForm((p) => ({ ...p, full_name: e.target.value }))} />
            </div>
            <div className="field">
              <label>Data de nascimento<span className="req">*</span></label>
              <input type="date" className="input" value={dupForm.date_of_birth} onChange={(e) => setDupForm((p) => ({ ...p, date_of_birth: e.target.value }))} />
            </div>
            <div className="field">
              <label>Telefone (opcional)</label>
              <input className="input" value={dupForm.phone_contact} maxLength={20} onChange={(e) => setDupForm((p) => ({ ...p, phone_contact: e.target.value }))} placeholder="923456789" />
            </div>
            <div className="field">
              <label>Excluir cidadão (ID, opcional)</label>
              <input className="input mono" value={dupForm.exclude_id} onChange={(e) => setDupForm((p) => ({ ...p, exclude_id: e.target.value }))} placeholder="ID do próprio registo" />
            </div>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => { setDupForm({ full_name: '', date_of_birth: '', phone_contact: '', exclude_id: '' }); setDupResult(null); setDupError(null); }}>Limpar</button>
            <button type="submit" className="btn btn-primary" disabled={dupBusy}>{dupBusy ? 'A verificar...' : 'Verificar duplicados'}</button>
          </div>
        </form>

        {dupResult && (
          <div className="mt-16">
            {dupResult.has_duplicates ? (
              <>
                <Alert tone="warning">
                  Foram encontrados <strong>{dupResult.total}</strong> registo(s) potencialmente coincidente(s). Não foi efetuada qualquer eliminação automática.
                </Alert>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Nº Interno</th>
                        <th>Nome completo</th>
                        <th>Nascimento</th>
                        <th>Idade</th>
                        <th>Telefone</th>
                        <th>Situação documental</th>
                        <th>Ações</th>
                      </tr>
                    </thead>
                    <tbody>{dupResult.duplicates.map((d) => renderDup(d, 'main'))}</tbody>
                  </table>
                </div>
              </>
            ) : (
              <Alert tone="success">Não foram encontrados registos coincidentes.</Alert>
            )}
          </div>
        )}
      </SectionCard>

      {detailId && (
        <CitizenDetailModal
          citizenId={detailId}
          can={can}
          onClose={() => setDetailId(null)}
          onDeleted={() => setDetailId(null)}
          onRefresh={() => { /* a pesquisa é reexecutada manualmente */ }}
        />
      )}
    </div>
  );
}
