import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import {
  CONSENT_TYPE_OPTIONS,
  MARITAL_LABELS,
  PROCESS_STATUS_OPTIONS,
  SEX_LABELS,
  SITUATION_LABELS,
  CONSENT_TYPE_LABELS,
  formatDate,
  formatDateTime,
  labelOf,
} from '../constants';
import { errorMessage } from '../geo';
import type { Agent, Consent, Process } from '../types';
import type { Citizen } from '../types';
import { Alert, Empty, InfoRow, Modal, Spinner } from './ui';
import { ProcessPanel } from './ProcessPanel';

interface Props {
  citizenId: string;
  onClose: () => void;
  onEdit?: (citizen: Citizen) => void;
  onDeleted: () => void;
  onRefresh: () => void;
  can: (permission: string) => boolean;
}

export function CitizenDetailModal({ citizenId, onClose, onEdit, onDeleted, onRefresh, can }: Props) {
  const [citizen, setCitizen] = useState<Citizen | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Novo processo
  const [showProcessForm, setShowProcessForm] = useState(false);
  const [procStatus, setProcStatus] = useState('necessita_orientacao');
  const [procNotes, setProcNotes] = useState('');
  const [procDiligences, setProcDiligences] = useState('');
  const [procAgent, setProcAgent] = useState('');
  const [agents, setAgents] = useState<Agent[]>([]);

  // Novo consentimento
  const [showConsentForm, setShowConsentForm] = useState(false);
  const [consentType, setConsentType] = useState('data_processing');
  const [consentPurpose, setConsentPurpose] = useState('');
  const [consentActive, setConsentActive] = useState(true);

  // Eliminação
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api.get<{ success: boolean; citizen: Citizen }>(`/citizens/${citizenId}`);
      setCitizen(data.citizen);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [citizenId]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    if (!showProcessForm) return;
    let alive = true;
    api.get<{ success: boolean; agents: Agent[] }>('/geography/agents')
      .then((data) => { if (alive) setAgents(data.agents.filter((a) => a.is_active)); })
      .catch(() => { if (alive) setAgents([]); });
    return () => { alive = false; };
  }, [showProcessForm]);

  const createProcess = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      await api.post('/processes', {
        citizen_id: citizenId,
        status: procStatus,
        ...(procNotes.trim() ? { notes_text: procNotes.trim() } : {}),
        ...(procDiligences.trim() ? { diligences_text: procDiligences.trim() } : {}),
        ...(procAgent ? { start_agent_id: procAgent } : {}),
      });
      setShowProcessForm(false);
      setProcNotes('');
      setProcDiligences('');
      setProcAgent('');
      setProcStatus('necessita_orientacao');
      setSuccess('Processo de BI criado com sucesso.');
      await load();
      onRefresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const createConsent = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!consentPurpose.trim()) {
      setError('Indique a finalidade do consentimento.');
      return;
    }
    setBusy(true);
    try {
      await api.post(`/citizens/${citizenId}/consents`, {
        consent_type: consentType,
        purpose: consentPurpose.trim(),
        is_active: consentActive,
      });
      setShowConsentForm(false);
      setConsentPurpose('');
      setConsentActive(true);
      setSuccess('Consentimento registado.');
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const doDelete = async () => {
    setError(null);
    setBusy(true);
    try {
      await api.del(`/citizens/${citizenId}`);
      onDeleted();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  const processes: Process[] = citizen?.processes || [];
  const consents: Consent[] = citizen?.consents || [];

  return (
    <Modal title={citizen ? `${citizen.full_name} · ${citizen.internal_id}` : 'Detalhe do cidadão'} onClose={onClose} wide>
      {loading && !citizen ? (
        <Spinner label="A carregar ficha do cidadão..." />
      ) : error && !citizen ? (
        <Alert tone="error">{error}</Alert>
      ) : citizen ? (
        <div className="stack">
          {error && <Alert tone="error">{error}</Alert>}
          {success && <Alert tone="success">{success}</Alert>}

          <div className="row">
            {can('citizen:update') && onEdit && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => onEdit(citizen)}>Editar dados</button>
            )}
            {can('citizen:delete') && !confirmDelete && (
              <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(true)}>Eliminar cidadão</button>
            )}
            <div className="spacer" />
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>↻ Atualizar</button>
          </div>

          {confirmDelete && (
            <Alert tone="warning">
              <strong>Confirmar eliminação definitiva?</strong> Serão eliminados o cidadão, os seus processos, atividades e consentimentos.
              Esta ação fica registada na auditoria.
              <div className="row mt-8">
                <button type="button" className="btn btn-danger btn-sm" onClick={() => void doDelete()} disabled={busy}>
                  {busy ? 'A eliminar...' : 'Sim, eliminar definitivamente'}
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmDelete(false)} disabled={busy}>Cancelar</button>
              </div>
            </Alert>
          )}

          {citizen.is_duplicate_detected && (
            <div className="dup-box">
              <strong>Possível duplicado sinalizado.</strong> Este registo coincide (nome + data de nascimento ou telefone) com outro(s) registo(s):
              {' '}
              {(citizen.duplicate_candidates || []).length > 0
                ? (citizen.duplicate_candidates || []).map((id) => <span className="tag mono" key={id} style={{ marginRight: 6 }}>{id}</span>)
                : 'verifique a lista de cidadãos.'}
              {' '}Não houve eliminação automática — a decisão é manual.
            </div>
          )}

          <div className="row">
            <span className="badge badge-info">{labelOf(SEX_LABELS, citizen.sex)}</span>
            <span className="badge badge-neutral">{citizen.calculated_age ?? '—'} anos</span>
            <span className="badge badge-neutral">{labelOf(SITUATION_LABELS, citizen.documentary_situation)}</span>
            {citizen.vulnerability_status && <span className="badge badge-warning">Vulnerabilidade</span>}
            {citizen.is_duplicate_detected && <span className="badge badge-warning">Possível duplicado</span>}
          </div>

          <hr className="divider" />
          <div className="subhead">Identificação e registo</div>
          <dl className="kv-grid">
            <InfoRow label="Nº interno" value={<span className="mono">{citizen.internal_id}</span>} />
            <InfoRow label="Nome completo" value={citizen.full_name} />
            <InfoRow label="Nome conhecido" value={citizen.known_as} />
            <InfoRow label="Data de nascimento" value={formatDate(citizen.date_of_birth)} />
            <InfoRow label="Idade calculada" value={`${citizen.calculated_age ?? '—'} anos`} />
            <InfoRow label="Estado civil" value={labelOf(MARITAL_LABELS, citizen.marital_status)} />
            <InfoRow label="Nacionalidade" value={citizen.nationality} />
            <InfoRow label="Nº de dependentes" value={citizen.dependents_count ?? 0} />
            <InfoRow label="Agente de registo" value={citizen.registered_by} />
            <InfoRow label="Registado por (utilizador)" value={citizen.registered_by_user} />
            <InfoRow label="Data de registo" value={formatDate(citizen.registration_date)} />
            <InfoRow label="Última atualização" value={formatDateTime(citizen.updated_at)} />
            <InfoRow label="Observações administrativas" value={citizen.administrative_notes} />
          </dl>

          <hr className="divider" />
          <div className="subhead">Filiação e naturalidade</div>
          <dl className="kv-grid">
            <InfoRow label="Nome do pai" value={citizen.father_name} />
            <InfoRow label="Nome da mãe" value={citizen.mother_name} />
            <InfoRow label="Nome do cônjuge" value={citizen.spouse_name} />
            <InfoRow label="Naturalidade" value={citizen.naturality} />
            <InfoRow label="Província de nascimento" value={citizen.birth_province} />
            <InfoRow label="Município de nascimento" value={citizen.birth_municipality} />
            <InfoRow label="Comuna de nascimento" value={citizen.birth_commune} />
          </dl>

          <hr className="divider" />
          <div className="subhead">Residência atual</div>
          <dl className="kv-grid">
            <InfoRow label="Província" value={citizen.current_province} />
            <InfoRow label="Município" value={citizen.current_municipality} />
            <InfoRow label="Comuna" value={citizen.current_commune} />
            <InfoRow label="Bairro" value={citizen.current_neighborhood} />
            <InfoRow label="Endereço" value={citizen.street_address} />
            <InfoRow label="Referência" value={citizen.location_reference} />
            <InfoRow label="Tipo de residência" value={citizen.residence_type} />
          </dl>

          <hr className="divider" />
          <div className="subhead">Contactos e dados socioeconómicos</div>
          <dl className="kv-grid">
            <InfoRow label="Telefone principal" value={citizen.phone_contact} />
            <InfoRow label="Telefone alternativo" value={citizen.alt_phone_contact} />
            <InfoRow label="Profissão / ocupação" value={citizen.profession} />
            <InfoRow label="Escolaridade" value={citizen.education_level} />
          </dl>

          <hr className="divider" />
          <div className="row">
            <div className="subhead" style={{ marginBottom: 0 }}>Processos de BI ({processes.length})</div>
            <div className="spacer" />
            {can('process:create') && !showProcessForm && (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => { setShowProcessForm(true); setError(null); setSuccess(null); }}>
                + Novo processo
              </button>
            )}
          </div>

          {showProcessForm && (
            <form className="process-form" onSubmit={createProcess}>
              <div className="form-grid">
                <div className="field">
                  <label>Estado inicial</label>
                  <select className="select" value={procStatus} onChange={(e) => setProcStatus(e.target.value)}>
                    {PROCESS_STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                  <span className="hint">Só é permitido um processo ativo por cidadão.</span>
                </div>
                <div className="field">
                  <label>Agente responsável (opcional)</label>
                  <select className="select" value={procAgent} onChange={(e) => setProcAgent(e.target.value)}>
                    <option value="">— Nenhum —</option>
                    {agents.map((a) => <option key={a.id} value={a.id}>{a.full_name}</option>)}
                  </select>
                </div>
                <div className="field span-2">
                  <label>Notas iniciais</label>
                  <textarea className="textarea" value={procNotes} maxLength={2000} onChange={(e) => setProcNotes(e.target.value)} />
                </div>
                <div className="field span-2">
                  <label>Diligências</label>
                  <textarea className="textarea" value={procDiligences} maxLength={2000} onChange={(e) => setProcDiligences(e.target.value)} />
                </div>
              </div>
              <div className="row">
                <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'A criar...' : 'Criar processo'}</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowProcessForm(false)} disabled={busy}>Cancelar</button>
              </div>
            </form>
          )}

          {processes.length === 0 ? (
            <Empty>Este cidadão ainda não tem processos de BI registados.</Empty>
          ) : (
            <div className="stack">
              {processes.map((p) => (
                <ProcessPanel
                  key={p.id}
                  process={p}
                  canUpdate={can('process:update')}
                  onChanged={() => { void load(); onRefresh(); }}
                />
              ))}
            </div>
          )}

          <hr className="divider" />
          <div className="row">
            <div className="subhead" style={{ marginBottom: 0 }}>Consentimentos ({consents.length})</div>
            <div className="spacer" />
            {can('citizen:consent') && !showConsentForm && (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => { setShowConsentForm(true); setError(null); setSuccess(null); }}>
                + Registar consentimento
              </button>
            )}
          </div>

          {showConsentForm && (
            <form className="process-form" onSubmit={createConsent}>
              <div className="form-grid">
                <div className="field">
                  <label>Tipo de consentimento</label>
                  <select className="select" value={consentType} onChange={(e) => setConsentType(e.target.value)}>
                    {CONSENT_TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="checkbox-row" style={{ paddingTop: 24 }}>
                    <input type="checkbox" checked={consentActive} onChange={(e) => setConsentActive(e.target.checked)} />
                    Consentimento ativo
                  </label>
                </div>
                <div className="field span-2">
                  <label>Finalidade<span className="req">*</span></label>
                  <input className="input" value={consentPurpose} maxLength={300} onChange={(e) => setConsentPurpose(e.target.value)} placeholder="Ex.: Registo e acompanhamento no âmbito do SIRABI" />
                </div>
              </div>
              <div className="row">
                <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'A registar...' : 'Registar consentimento'}</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowConsentForm(false)} disabled={busy}>Cancelar</button>
              </div>
            </form>
          )}

          {consents.length === 0 ? (
            <Empty>Sem consentimentos registados para este cidadão.</Empty>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Tipo</th>
                    <th>Finalidade</th>
                    <th>Data</th>
                    <th>Recolhido por</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {consents.map((c) => (
                    <tr key={c.id}>
                      <td>{labelOf(CONSENT_TYPE_LABELS, c.consent_type)}</td>
                      <td>{c.purpose}</td>
                      <td>{formatDate(c.consent_date)}</td>
                      <td>{c.obtained_by || '—'}</td>
                      <td>
                        <span className={`badge ${c.is_active ? 'badge-success' : 'badge-neutral'}`}>{c.is_active ? 'Ativo' : 'Inativo'}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}
    </Modal>
  );
}
