import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import {
  ACTIVITY_TYPE_OPTIONS,
  PROCESS_STATUS_OPTIONS,
  formatDate,
  formatDateTime,
  labelOf,
  ACTIVITY_TYPE_LABELS,
} from '../constants';
import { errorMessage } from '../geo';
import type { Activity, Agent, Process } from '../types';
import { Alert, InfoRow, Spinner, StatusBadge } from './ui';

interface ProcessPanelProps {
  process: Process;
  canUpdate: boolean;
  onChanged: () => void;
  defaultOpen?: boolean;
}

function dateInputValue(iso: string | null | undefined): string {
  return iso ? iso.slice(0, 10) : '';
}

/** Cartão de processo com detalhe, atualização de estado e atividades de acompanhamento. */
export function ProcessPanel({ process, canUpdate, onChanged, defaultOpen = false }: ProcessPanelProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [detail, setDetail] = useState<Process | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Formulário de atualização
  const [status, setStatus] = useState(process.status);
  const [currentStep, setCurrentStep] = useState(process.current_step || '');
  const [notesText, setNotesText] = useState(process.notes_text || '');
  const [diligencesText, setDiligencesText] = useState(process.diligences_text || '');
  const [endReason, setEndReason] = useState(process.process_end_reason || '');
  const [completionDate, setCompletionDate] = useState(dateInputValue(process.completion_date));
  const [biIssuedDate, setBiIssuedDate] = useState(dateInputValue(process.bi_issued_date));
  const [activityType, setActivityType] = useState('note');
  const [activityDescription, setActivityDescription] = useState('');
  const [activityAgent, setActivityAgent] = useState('');
  const [agents, setAgents] = useState<Agent[]>([]);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<{ success: boolean; process: Process }>(`/processes/${process.id}`);
      setDetail(data.process);
      setAgents(data.process.start_agent ? [] : []);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [process.id]);

  useEffect(() => {
    const timer = setTimeout(() => void loadDetail(), 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!open || !canUpdate) return;
    let active = true;
    (async () => {
      await Promise.resolve();
      if (!active) return;
      try {
        const data = await api.get<{ success: boolean; agents: Agent[] }>('/geography/agents');
        if (active) setAgents(data.agents.filter((a) => a.is_active));
      } catch {
        if (active) setAgents([]);
      }
    })();
    return () => { active = false; };
  }, [open, canUpdate]);

  const displayed = detail || process;

  const submitUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (status === 'encerrado' && !endReason.trim()) {
      setError('Para encerrar o processo indique o motivo de encerramento.');
      return;
    }
    setBusy(true);
    try {
      const payload: Record<string, unknown> = {
        status,
        current_step: currentStep.trim() || status,
        notes_text: notesText,
        diligences_text: diligencesText,
      };
      if (endReason.trim()) payload.process_end_reason = endReason.trim();
      if (completionDate) payload.completion_date = completionDate;
      if (biIssuedDate) payload.bi_issued_date = biIssuedDate;
      const data = await api.put<{ success: boolean; process: Process }>(`/processes/${process.id}`, payload);
      setDetail(data.process);
      setStatus(data.process.status);
      setCurrentStep(data.process.current_step || '');
      setNotesText(data.process.notes_text || '');
      setDiligencesText(data.process.diligences_text || '');
      setEndReason(data.process.process_end_reason || '');
      setCompletionDate(dateInputValue(data.process.completion_date));
      setBiIssuedDate(dateInputValue(data.process.bi_issued_date));
      setSuccess('Processo atualizado com sucesso.');
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const submitActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (activityDescription.trim().length === 0) {
      setError('Descreva a atividade de acompanhamento.');
      return;
    }
    setBusy(true);
    try {
      await api.post(`/processes/${process.id}/activities`, {
        activity_type: activityType,
        description: activityDescription.trim(),
        ...(activityAgent ? { agent_id: activityAgent } : {}),
      });
      setActivityDescription('');
      setSuccess('Atividade registada.');
      await loadDetail();
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="process-card">
      <div className="process-head">
        <StatusBadge status={displayed.status} />
        <strong>{displayed.citizen_name || 'Cidadão'}</strong>
        {displayed.citizen_internal_id && <span className="tag mono">{displayed.citizen_internal_id}</span>}
        <span className="muted small">Início: {formatDate(displayed.start_date)}</span>
        <div className="spacer" />
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen((v) => !v)}>
          {open ? 'Ocultar' : canUpdate ? 'Gerir processo' : 'Ver detalhes'}
        </button>
      </div>

      {open && (
        <>
          {error && <Alert tone="error">{error}</Alert>}
          {success && <Alert tone="success">{success}</Alert>}
          {loading && !detail ? (
            <Spinner label="A carregar processo..." />
          ) : (
            <>
              <dl className="kv-grid">
                <InfoRow label="Etapa atual" value={displayed.current_step} />
                <InfoRow label="Agente responsável" value={displayed.start_agent} />
                <InfoRow label="Registado por" value={displayed.created_by} />
                <InfoRow label="Criado em" value={formatDateTime(displayed.created_at)} />
                <InfoRow label="Data de conclusão" value={formatDate(displayed.completion_date)} />
                <InfoRow label="Data de emissão do BI" value={formatDate(displayed.bi_issued_date)} />
                <InfoRow label="Data de encerramento" value={formatDate(displayed.process_end_date)} />
                <InfoRow label="Motivo de encerramento" value={displayed.process_end_reason} />
                <InfoRow label="Notas" value={displayed.notes_text} />
                <InfoRow label="Diligências" value={displayed.diligences_text} />
              </dl>

              <div>
                <div className="subhead">Atividades de acompanhamento ({detail?.activities?.length ?? 0})</div>
                {detail && detail.activities && detail.activities.length > 0 ? (
                  <ul className="activity-list">
                    {detail.activities.map((a: Activity) => (
                      <li key={a.id}>
                        <span className="tag">{labelOf(ACTIVITY_TYPE_LABELS, a.activity_type)}</span>{' '}
                        <span className="muted small">{formatDate(a.activity_date)} · {a.created_by || '—'}</span>
                        <div>{a.description}</div>
                        {a.agent && <div className="muted small">Agente: {a.agent}</div>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted small">Sem atividades registadas.</p>
                )}
              </div>

              {canUpdate && (
                <div className="process-actions">
                  <form className="process-form" onSubmit={submitUpdate}>
                    <div className="subhead">Atualizar estado do processo</div>
                    <div className="form-grid">
                      <div className="field">
                        <label>Estado</label>
                        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
                          {PROCESS_STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </div>
                      <div className="field">
                        <label>Etapa atual</label>
                        <input
                          className="input"
                          value={currentStep}
                          maxLength={120}
                          onChange={(e) => setCurrentStep(e.target.value)}
                          placeholder="Ex.: Recolha de documentação"
                        />
                      </div>
                      {status === 'encerrado' && (
                        <div className="field span-2">
                          <label>Motivo de encerramento<span className="req">*</span></label>
                          <input className="input" value={endReason} maxLength={500} onChange={(e) => setEndReason(e.target.value)} />
                        </div>
                      )}
                      {(status === 'bi_obtido' || displayed.status === 'bi_obtido') && (
                        <>
                          <div className="field">
                            <label>Data de conclusão</label>
                            <input type="date" className="input" value={completionDate} onChange={(e) => setCompletionDate(e.target.value)} />
                          </div>
                          <div className="field">
                            <label>Data de emissão do BI</label>
                            <input type="date" className="input" value={biIssuedDate} onChange={(e) => setBiIssuedDate(e.target.value)} />
                          </div>
                        </>
                      )}
                      <div className="field span-2">
                        <label>Notas</label>
                        <textarea className="textarea" value={notesText} maxLength={2000} onChange={(e) => setNotesText(e.target.value)} />
                      </div>
                      <div className="field span-2">
                        <label>Diligências</label>
                        <textarea className="textarea" value={diligencesText} maxLength={2000} onChange={(e) => setDiligencesText(e.target.value)} />
                      </div>
                    </div>
                    <div className="row">
                      <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                        {busy ? 'A guardar...' : 'Guardar estado'}
                      </button>
                      <span className="muted small">Ao marcar «BI obtido», a situação documental do cidadão é atualizada.</span>
                    </div>
                  </form>

                  <form className="process-form" onSubmit={submitActivity}>
                    <div className="subhead">Registar atividade de acompanhamento</div>
                    <div className="field">
                      <label>Tipo de atividade</label>
                      <select className="select" value={activityType} onChange={(e) => setActivityType(e.target.value)}>
                        {ACTIVITY_TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    </div>
                    <div className="field">
                      <label>Descrição<span className="req">*</span></label>
                      <textarea
                        className="textarea"
                        value={activityDescription}
                        maxLength={2000}
                        onChange={(e) => setActivityDescription(e.target.value)}
                        placeholder="Ex.: Contacto telefónico para recolha de documentos"
                      />
                    </div>
                    {agents.length > 0 && (
                      <div className="field">
                        <label>Agente (opcional)</label>
                        <select className="select" value={activityAgent} onChange={(e) => setActivityAgent(e.target.value)}>
                          <option value="">— Nenhum —</option>
                          {agents.filter((a) => a.is_active).map((a) => (
                            <option key={a.id} value={a.id}>{a.full_name}</option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div>
                      <button type="submit" className="btn btn-secondary btn-sm" disabled={busy}>
                        {busy ? 'A registar...' : 'Registar atividade'}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}