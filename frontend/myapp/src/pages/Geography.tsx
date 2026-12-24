import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { errorMessage, fetchCommunes, fetchMunicipalities, fetchNeighborhoods, fetchProvinces } from '../geo';
import type { Agent, GeoItem, User } from '../types';
import { Alert, Empty, Modal, SectionCard, Spinner } from '../components/ui';
import { GeoPicker } from '../components/GeoPicker';
import { EMPTY_GEO } from '../components/geoTypes';
import type { GeoSelection } from '../components/geoTypes';

// URL do mapa externo de Angola (MIREX/Turquia)
const EXTERNAL_MAP_URL = 'https://turquia.mirex.gov.ao/web/mapa-de-angola';

interface AgentFormState {
  full_name: string;
  registration_number: string;
  phone_contact: string;
  is_active: boolean;
  user_id: string;
  geo: GeoSelection;
}

const EMPTY_AGENT: AgentFormState = {
  full_name: '',
  registration_number: '',
  phone_contact: '',
  is_active: true,
  user_id: '',
  geo: EMPTY_GEO,
};

function agentToForm(a: Agent): AgentFormState {
  return {
    full_name: a.full_name || '',
    registration_number: a.registration_number || '',
    phone_contact: a.phone_contact || '',
    is_active: Boolean(a.is_active),
    user_id: a.user_id || '',
    geo: {
      province_id: a.province_id || '',
      municipality_id: a.municipality_id || '',
      commune_id: a.commune_id || '',
      neighborhood_id: a.neighborhood_id || '',
    },
  };
}

export function GeographyPage() {
  const { can } = useAuth();
  const canManage = can('geography:manage');

  const [provinces, setProvinces] = useState<GeoItem[]>([]);
  const [municipalities, setMunicipalities] = useState<GeoItem[]>([]);
  const [communes, setCommunes] = useState<GeoItem[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<GeoItem[]>([]);
  const [selectedProvince, setSelectedProvince] = useState('');
  const [selectedMunicipality, setSelectedMunicipality] = useState('');
  const [selectedCommune, setSelectedCommune] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Formulários de adição
  const [provName, setProvName] = useState('');
  const [provCode, setProvCode] = useState('');
  const [munName, setMunName] = useState('');
  const [munCode, setMunCode] = useState('');
  const [comName, setComName] = useState('');
  const [neiName, setNeiName] = useState('');
  const [addBusy, setAddBusy] = useState(false);

  // Agentes
  const [agents, setAgents] = useState<Agent[]>([]);
  const [agentsLoading, setAgentsLoading] = useState(true);
  const [agentModalOpen, setAgentModalOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<Agent | null>(null);
  const [agentForm, setAgentForm] = useState<AgentFormState>(EMPTY_AGENT);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [agentBusy, setAgentBusy] = useState(false);
  const [users, setUsers] = useState<User[]>([]);

  const loadProvinces = useCallback(async () => {
    try {
      const list = await fetchProvinces();
      setProvinces(list);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAgents = useCallback(async () => {
    try {
      const data = await api.get<{ success: boolean; agents: Agent[] }>('/geography/agents');
      setAgents(data.agents);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setAgentsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer1 = setTimeout(() => void loadProvinces(), 0);
    const timer2 = setTimeout(() => void loadAgents(), 0);
    return () => { clearTimeout(timer1); clearTimeout(timer2); };
  }, [loadProvinces, loadAgents]);

  useEffect(() => {
    let active = true;
    (async () => {
      await Promise.resolve();
      if (!active) return;
      setSelectedMunicipality('');
      setSelectedCommune('');
      if (!selectedProvince) {
        setMunicipalities([]);
        setCommunes([]);
        setNeighborhoods([]);
        return;
      }
      try {
        const l = await fetchMunicipalities(selectedProvince);
        if (active) setMunicipalities(l);
      } catch {
        if (active) setMunicipalities([]);
      }
    })();
    return () => { active = false; };
  }, [selectedProvince]);

  useEffect(() => {
    let active = true;
    (async () => {
      await Promise.resolve();
      if (!active) return;
      setSelectedCommune('');
      if (!selectedMunicipality) {
        setCommunes([]);
        setNeighborhoods([]);
        return;
      }
      try {
        const l = await fetchCommunes(selectedMunicipality);
        if (active) setCommunes(l);
      } catch {
        if (active) setCommunes([]);
      }
    })();
    return () => { active = false; };
  }, [selectedMunicipality]);

  useEffect(() => {
    let active = true;
    (async () => {
      await Promise.resolve();
      if (!active) return;
      if (!selectedCommune) {
        setNeighborhoods([]);
        return;
      }
      try {
        const l = await fetchNeighborhoods(selectedCommune);
        if (active) setNeighborhoods(l);
      } catch {
        if (active) setNeighborhoods([]);
      }
    })();
    return () => { active = false; };
  }, [selectedCommune]);

  const addProvince = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null); setNotice(null);
    if (!provName.trim() || !provCode.trim()) { setError('Indique o nome e o código da província (2 a 6 caracteres).'); return; }
    setAddBusy(true);
    try {
      const data = await api.post<{ success: boolean; province: GeoItem }>('/geography/provinces', { name: provName.trim(), code: provCode.trim() });
      setProvName(''); setProvCode('');
      setNotice(`Província «${data.province.name}» adicionada.`);
      await loadProvinces();
      setSelectedProvince(data.province.id);
    } catch (err) { setError(errorMessage(err)); } finally { setAddBusy(false); }
  };

  const addMunicipality = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null); setNotice(null);
    if (!selectedProvince) { setError('Selecione primeiro a província.'); return; }
    if (!munName.trim()) { setError('Indique o nome do município.'); return; }
    setAddBusy(true);
    try {
      const data = await api.post<{ success: boolean; municipality: GeoItem }>('/geography/municipalities', {
        name: munName.trim(), province_id: selectedProvince, ...(munCode.trim() ? { code: munCode.trim() } : {}),
      });
      setMunName(''); setMunCode('');
      setNotice(`Município «${data.municipality.name}» adicionado.`);
      const list = await fetchMunicipalities(selectedProvince);
      setMunicipalities(list);
    } catch (err) { setError(errorMessage(err)); } finally { setAddBusy(false); }
  };

  const addCommune = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null); setNotice(null);
    if (!selectedMunicipality) { setError('Selecione primeiro o município.'); return; }
    if (!comName.trim()) { setError('Indique o nome da comuna.'); return; }
    setAddBusy(true);
    try {
      const data = await api.post<{ success: boolean; commune: GeoItem }>('/geography/communes', { name: comName.trim(), municipality_id: selectedMunicipality });
      setComName('');
      setNotice(`Comuna «${data.commune.name}» adicionada.`);
      const list = await fetchCommunes(selectedMunicipality);
      setCommunes(list);
    } catch (err) { setError(errorMessage(err)); } finally { setAddBusy(false); }
  };

  const addNeighborhood = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null); setNotice(null);
    if (!selectedCommune) { setError('Selecione primeiro a comuna.'); return; }
    if (!neiName.trim()) { setError('Indique o nome do bairro.'); return; }
    setAddBusy(true);
    try {
      const data = await api.post<{ success: boolean; neighborhood: GeoItem }>('/geography/neighborhoods', { name: neiName.trim(), commune_id: selectedCommune });
      setNeiName('');
      setNotice(`Bairro «${data.neighborhood.name}» adicionado.`);
      const list = await fetchNeighborhoods(selectedCommune);
      setNeighborhoods(list);
    } catch (err) { setError(errorMessage(err)); } finally { setAddBusy(false); }
  };

  const openNewAgent = () => {
    setEditingAgent(null);
    setAgentForm(EMPTY_AGENT);
    setAgentError(null);
    setAgentModalOpen(true);
    if (can('user:read')) {
      api.get<{ success: boolean; users: User[] }>('/users')
        .then((d) => setUsers(d.users.filter((u) => u.is_active)))
        .catch(() => setUsers([]));
    }
  };

  const openEditAgent = (a: Agent) => {
    setEditingAgent(a);
    setAgentForm(agentToForm(a));
    setAgentError(null);
    setAgentModalOpen(true);
    if (can('user:read')) {
      api.get<{ success: boolean; users: User[] }>('/users')
        .then((d) => setUsers(d.users.filter((u) => u.is_active)))
        .catch(() => setUsers([]));
    }
  };

  const saveAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    setAgentError(null);
    if (agentForm.full_name.trim().length < 3) { setAgentError('Indique o nome completo do agente.'); return; }
    setAgentBusy(true);
    try {
      const payload: Record<string, unknown> = {
        full_name: agentForm.full_name.trim(),
        phone_contact: agentForm.phone_contact.trim(),
        is_active: agentForm.is_active,
        user_id: agentForm.user_id,
        province_id: agentForm.geo.province_id,
        municipality_id: agentForm.geo.municipality_id,
        commune_id: agentForm.geo.commune_id,
        neighborhood_id: agentForm.geo.neighborhood_id,
      };
      if (agentForm.registration_number.trim()) payload.registration_number = agentForm.registration_number.trim();
      else if (editingAgent) payload.registration_number = editingAgent.registration_number;
      if (editingAgent) {
        await api.put(`/geography/agents/${editingAgent.id}`, payload);
        setNotice('Agente de registo atualizado.');
      } else {
        await api.post('/geography/agents', payload);
        setNotice('Agente de registo criado.');
      }
      setAgentModalOpen(false);
      setEditingAgent(null);
      await loadAgents();
    } catch (err) {
      setAgentError(errorMessage(err));
    } finally {
      setAgentBusy(false);
    }
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Geografia e agentes</h1>
          <p>Estrutura geográfica de Angola (províncias → municípios → comunas → bairros) e agentes de registo. As 18 províncias são carregadas nas migrações; municípios, comunas e bairros são geridos aqui.</p>
          {canManage && (
            <button type="button" className="btn btn-link" onClick={() => window.open(EXTERNAL_MAP_URL, '_blank')}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-3 3A5 5 0 0 0 10 13z" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l3-3A5 5 0 0 0 14 11z" />
              </svg>
              Ver mapa externo
            </button>
          )}
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => { void loadProvinces(); void loadAgents(); }}>↻ Atualizar</button>
      </div>

      {error && <Alert tone="error">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      <SectionCard
        title="Hierarquia geográfica"
        subtitle={canManage ? 'Selecione cada nível para consultar e adicionar os níveis inferiores.' : 'Consulte a estrutura geográfica disponível (a edição requer permissão de gestão geográfica).'}
      >
        {loading && provinces.length === 0 ? (
          <Spinner label="A carregar geografia..." />
        ) : (
          <div className="grid grid-4">
            <div>
              <div className="subhead">Províncias ({provinces.length})</div>
              <ul className="geo-list">
                {provinces.map((p) => (
                  <li key={p.id}>
                    <button type="button" className={`geo-item ${selectedProvince === p.id ? 'active' : ''}`} onClick={() => setSelectedProvince(p.id)}>
                      <span>{p.name}</span>
                      <span className="mono muted">{p.code}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {canManage && (
                <form className="geo-add" onSubmit={addProvince}>
                  <input className="input" value={provName} maxLength={100} onChange={(e) => setProvName(e.target.value)} placeholder="Nova província" />
                  <input className="input" style={{ maxWidth: 90 }} value={provCode} maxLength={6} onChange={(e) => setProvCode(e.target.value.toUpperCase())} placeholder="Cód." />
                  <button type="submit" className="btn btn-primary btn-sm" disabled={addBusy}>Adicionar</button>
                </form>
              )}
            </div>

            <div>
              <div className="subhead">Municípios {selectedProvince ? `(${municipalities.length})` : ''}</div>
              {!selectedProvince ? (
                <Empty>Selecione uma província.</Empty>
              ) : municipalities.length === 0 ? (
                <Empty>Sem municípios registados nesta província.</Empty>
              ) : (
                <ul className="geo-list">
                  {municipalities.map((m) => (
                    <li key={m.id}>
                      <button type="button" className={`geo-item ${selectedMunicipality === m.id ? 'active' : ''}`} onClick={() => setSelectedMunicipality(m.id)}>
                        <span>{m.name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {canManage && selectedProvince && (
                <form className="geo-add" onSubmit={addMunicipality}>
                  <input className="input" value={munName} maxLength={100} onChange={(e) => setMunName(e.target.value)} placeholder="Novo município" />
                  <input className="input" style={{ maxWidth: 90 }} value={munCode} maxLength={20} onChange={(e) => setMunCode(e.target.value)} placeholder="Cód." />
                  <button type="submit" className="btn btn-primary btn-sm" disabled={addBusy}>Adicionar</button>
                </form>
              )}
            </div>

            <div>
              <div className="subhead">Comunas {selectedMunicipality ? `(${communes.length})` : ''}</div>
              {!selectedMunicipality ? (
                <Empty>Selecione um município.</Empty>
              ) : communes.length === 0 ? (
                <Empty>Sem comunas registadas neste município.</Empty>
              ) : (
                <ul className="geo-list">
                  {communes.map((c) => (
                    <li key={c.id}>
                      <button type="button" className={`geo-item ${selectedCommune === c.id ? 'active' : ''}`} onClick={() => setSelectedCommune(c.id)}>
                        <span>{c.name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {canManage && selectedMunicipality && (
                <form className="geo-add" onSubmit={addCommune}>
                  <input className="input" value={comName} maxLength={100} onChange={(e) => setComName(e.target.value)} placeholder="Nova comuna" />
                  <button type="submit" className="btn btn-primary btn-sm" disabled={addBusy}>Adicionar</button>
                </form>
              )}
            </div>

            <div>
              <div className="subhead">Bairros {selectedCommune ? `(${neighborhoods.length})` : ''}</div>
              {!selectedCommune ? (
                <Empty>Selecione uma comuna.</Empty>
              ) : neighborhoods.length === 0 ? (
                <Empty>Sem bairros registados nesta comuna.</Empty>
              ) : (
                <ul className="geo-list">
                  {neighborhoods.map((n) => (
                    <li key={n.id}>
                      <div className="geo-item"><span>{n.name}</span></div>
                    </li>
                  ))}
                </ul>
              )}
              {canManage && selectedCommune && (
                <form className="geo-add" onSubmit={addNeighborhood}>
                  <input className="input" value={neiName} maxLength={100} onChange={(e) => setNeiName(e.target.value)} placeholder="Novo bairro" />
                  <button type="submit" className="btn btn-primary btn-sm" disabled={addBusy}>Adicionar</button>
                </form>
              )}
            </div>
          </div>
        )}
      </SectionCard>

      <SectionCard
        title={`Agentes de registo (${agents.length})`}
        subtitle="Agentes responsáveis pelo acompanhamento dos processos e registos de cidadãos."
        actions={canManage ? <button type="button" className="btn btn-primary btn-sm" onClick={openNewAgent}>+ Novo agente</button> : undefined}
      >
        {agentsLoading ? (
          <Spinner label="A carregar agentes..." />
        ) : agents.length === 0 ? (
          <Empty>Ainda não existem agentes de registo. {canManage ? 'Crie o primeiro agente.' : 'Um administrador pode criar agentes.'}</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Nº de registo</th>
                  <th>Nome completo</th>
                  <th>Contacto</th>
                  <th>Localização</th>
                  <th>Utilizador associado</th>
                  <th>Estado</th>
                  {canManage && <th>Ações</th>}
                </tr>
              </thead>
              <tbody>
                {agents.map((a) => (
                  <tr key={a.id}>
                    <td className="mono">{a.registration_number}</td>
                    <td className="strong">{a.full_name}</td>
                    <td>{a.phone_contact || '—'}</td>
                    <td>
                      {[a.province, a.municipality, a.commune, a.neighborhood].filter(Boolean).join(' · ') || '—'}
                    </td>
                    <td>{a.user_email || '—'}</td>
                    <td><span className={`badge ${a.is_active ? 'badge-success' : 'badge-neutral'}`}>{a.is_active ? 'Ativo' : 'Inativo'}</span></td>
                    {canManage && (
                      <td>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => openEditAgent(a)}>Editar</button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {agentModalOpen && (
        <Modal
          title={editingAgent ? `Editar agente · ${editingAgent.registration_number}` : 'Novo agente de registo'}
          onClose={() => { if (!agentBusy) setAgentModalOpen(false); }}
          footer={(
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setAgentModalOpen(false)} disabled={agentBusy}>Cancelar</button>
              <button type="submit" form="agent-form" className="btn btn-primary" disabled={agentBusy}>
                {agentBusy ? 'A guardar...' : editingAgent ? 'Guardar alterações' : 'Criar agente'}
              </button>
            </>
          )}
        >
          {agentError && <Alert tone="error">{agentError}</Alert>}
          <form id="agent-form" onSubmit={saveAgent}>
            <div className="form-grid">
              <div className="field span-2">
                <label>Nome completo<span className="req">*</span></label>
                <input className="input" value={agentForm.full_name} maxLength={150} onChange={(e) => setAgentForm((p) => ({ ...p, full_name: e.target.value }))} />
              </div>
              <div className="field">
                <label>Nº de registo</label>
                <input
                  className="input"
                  value={agentForm.registration_number}
                  maxLength={40}
                  onChange={(e) => setAgentForm((p) => ({ ...p, registration_number: e.target.value }))}
                  placeholder="Gerado automaticamente se vazio"
                />
                <span className="hint">Ex.: AG-1A2B3C. Deixe vazio para gerar automaticamente.</span>
              </div>
              <div className="field">
                <label>Telefone</label>
                <input className="input" value={agentForm.phone_contact} maxLength={20} onChange={(e) => setAgentForm((p) => ({ ...p, phone_contact: e.target.value }))} placeholder="923456789" />
              </div>
              <div className="field span-2">
                <label>Utilizador associado (opcional)</label>
                <select className="select" value={agentForm.user_id} onChange={(e) => setAgentForm((p) => ({ ...p, user_id: e.target.value }))}>
                  <option value="">— Nenhum —</option>
                  {users.map((u) => <option key={u.id} value={u.id}>{u.full_name} ({u.email})</option>)}
                </select>
              </div>
              <div className="form-section-title">Localização de atuação (opcional)</div>
              <GeoPicker value={agentForm.geo} onChange={(g) => setAgentForm((p) => ({ ...p, geo: g }))} />
              <div className="field">
                <label className="checkbox-row">
                  <input type="checkbox" checked={agentForm.is_active} onChange={(e) => setAgentForm((p) => ({ ...p, is_active: e.target.checked }))} />
                  Agente ativo
                </label>
              </div>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
