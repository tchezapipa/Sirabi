import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import {
  MARITAL_OPTIONS,
  SEX_OPTIONS,
  SITUATION_OPTIONS,
  ageFromDate,
  formatDate,
  labelOf,
  SEX_LABELS,
  SITUATION_LABELS,
} from '../constants';
import { errorMessage } from '../geo';
import type { Agent, Citizen, CitizenResponse, DuplicateCandidate, DuplicateCheckResponse } from '../types';
import { Alert, Modal, Spinner } from './ui';
import { GeoPicker } from './GeoPicker';
import { EMPTY_GEO } from './geoTypes';
import type { GeoSelection } from './geoTypes';

// Data de hoje como YYYY-MM-DD para o atributo max do input de data de nascimento.
const MAX_DATE = new Date().toISOString().slice(0, 10);

interface FormState {
  full_name: string;
  known_as: string;
  sex: string;
  date_of_birth: string;
  marital_status: string;
  nationality: string;
  documentary_situation: string;
  dependents_count: string;
  vulnerability_status: boolean;
  father_name: string;
  mother_name: string;
  spouse_name: string;
  naturality: string;
  phone_contact: string;
  alt_phone_contact: string;
  street_address: string;
  location_reference: string;
  residence_type: string;
  profession: string;
  education_level: string;
  administrative_notes: string;
  registered_by: string;
  currentGeo: GeoSelection;
  birthGeo: GeoSelection;
}

const EMPTY_FORM: FormState = {
  full_name: '',
  known_as: '',
  sex: '',
  date_of_birth: '',
  marital_status: 'solteiro',
  nationality: 'Angolana',
  documentary_situation: 'never_had_bi',
  dependents_count: '0',
  vulnerability_status: false,
  father_name: '',
  mother_name: '',
  spouse_name: '',
  naturality: '',
  phone_contact: '',
  alt_phone_contact: '',
  street_address: '',
  location_reference: '',
  residence_type: '',
  profession: '',
  education_level: '',
  administrative_notes: '',
  registered_by: '',
  currentGeo: EMPTY_GEO,
  birthGeo: EMPTY_GEO,
};

function formFromCitizen(c: Citizen): FormState {
  return {
    full_name: c.full_name || '',
    known_as: c.known_as || '',
    sex: c.sex || '',
    date_of_birth: c.date_of_birth || '',
    marital_status: c.marital_status || 'solteiro',
    nationality: c.nationality || 'Angolana',
    documentary_situation: c.documentary_situation || 'never_had_bi',
    dependents_count: String(c.dependents_count ?? 0),
    vulnerability_status: Boolean(c.vulnerability_status),
    father_name: c.father_name || '',
    mother_name: c.mother_name || '',
    spouse_name: c.spouse_name || '',
    naturality: c.naturality || '',
    phone_contact: c.phone_contact || '',
    alt_phone_contact: c.alt_phone_contact || '',
    street_address: c.street_address || '',
    location_reference: c.location_reference || '',
    residence_type: c.residence_type || '',
    profession: c.profession || '',
    education_level: c.education_level || '',
    administrative_notes: c.administrative_notes || '',
    registered_by: c.registered_by_id || '',
    currentGeo: {
      province_id: c.current_province_id || '',
      municipality_id: c.current_municipality_id || '',
      commune_id: c.current_commune_id || '',
      neighborhood_id: c.current_neighborhood_id || '',
    },
    birthGeo: {
      province_id: c.birth_province_id || '',
      municipality_id: c.birth_municipality_id || '',
      commune_id: c.birth_commune_id || '',
      neighborhood_id: '',
    },
  };
}

interface Props {
  citizen: Citizen | null;
  onClose: () => void;
  onSaved: (citizen: Citizen, warning: string | null) => void;
}

export function CitizenFormModal({ citizen, onClose, onSaved }: Props) {
  const isEdit = Boolean(citizen);
  const [form, setForm] = useState<FormState>(() => (citizen ? formFromCitizen(citizen) : EMPTY_FORM));
  const [agents, setAgents] = useState<Agent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dupResult, setDupResult] = useState<DuplicateCandidate[] | null>(null);
  const [dupChecked, setDupChecked] = useState(false);
  const [dupBusy, setDupBusy] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(isEdit);

  useEffect(() => {
    let alive = true;
    api.get<{ success: boolean; agents: Agent[] }>('/geography/agents')
      .then((data) => { if (alive) setAgents(data.agents.filter((a) => a.is_active)); })
      .catch(() => { if (alive) setAgents([]); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!citizen) return;
    let active = true;
    (async () => {
      await Promise.resolve();
      if (!active) return;
      setLoadingDetail(true);
      try {
        const data = await api.get<{ success: boolean; citizen: Citizen }>(`/citizens/${citizen.id}`);
        if (active) setForm(formFromCitizen(data.citizen));
      } catch (err) {
        if (active) setError(errorMessage(err));
      } finally {
        if (active) setLoadingDetail(false);
      }
    })();
    return () => { active = false; };
  }, [citizen]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const agePreview = useMemo(() => {
    if (!form.date_of_birth) return null;
    const age = ageFromDate(form.date_of_birth);
    return age;
  }, [form.date_of_birth]);

  const underage = agePreview !== null && agePreview < 18;

  const runDuplicateCheck = async () => {
    setError(null);
    if (!form.full_name.trim() || !form.date_of_birth) {
      setError('Preencha o nome completo e a data de nascimento para verificar duplicados.');
      return;
    }
    setDupBusy(true);
    try {
      const data = await api.post<DuplicateCheckResponse>('/citizens/check-duplicates', {
        full_name: form.full_name.trim(),
        date_of_birth: form.date_of_birth,
        phone_contact: form.phone_contact.trim(),
        ...(citizen ? { exclude_id: citizen.id } : {}),
      });
      setDupResult(data.duplicates);
      setDupChecked(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setDupBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (form.full_name.trim().length < 3) {
      setError('Indique o nome completo do cidadão (mínimo 3 caracteres).');
      return;
    }
    if (!form.sex) {
      setError('Selecione o sexo.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date_of_birth)) {
      setError('Indique uma data de nascimento válida.');
      return;
    }
    if (agePreview === null || agePreview < 0) {
      setError('Data de nascimento inválida.');
      return;
    }
    if (agePreview < 18) {
      setError(`Registo bloqueado: idade calculada de ${agePreview} anos. Apenas cidadãos com 18 anos ou mais podem ser registados no SIRABI.`);
      return;
    }
    if (!form.documentary_situation) {
      setError('Selecione a situação documental.');
      return;
    }
    if (!form.currentGeo.province_id) {
      setError('Selecione a província de residência.');
      return;
    }
    const dep = form.dependents_count.trim() === '' ? 0 : Number(form.dependents_count);
    if (!Number.isInteger(dep) || dep < 0 || dep > 30) {
      setError('O número de dependentes deve ser um número inteiro entre 0 e 30.');
      return;
    }

    const payload: Record<string, unknown> = {
      full_name: form.full_name.trim(),
      known_as: form.known_as.trim(),
      sex: form.sex,
      date_of_birth: form.date_of_birth,
      marital_status: form.marital_status,
      nationality: form.nationality.trim(),
      documentary_situation: form.documentary_situation,
      dependents_count: dep,
      vulnerability_status: form.vulnerability_status,
      father_name: form.father_name.trim(),
      mother_name: form.mother_name.trim(),
      spouse_name: form.spouse_name.trim(),
      naturality: form.naturality.trim(),
      phone_contact: form.phone_contact.trim(),
      alt_phone_contact: form.alt_phone_contact.trim(),
      street_address: form.street_address.trim(),
      location_reference: form.location_reference.trim(),
      residence_type: form.residence_type.trim(),
      profession: form.profession.trim(),
      education_level: form.education_level.trim(),
      administrative_notes: form.administrative_notes.trim(),
      registered_by: form.registered_by,
      current_province: form.currentGeo.province_id,
      current_municipality: form.currentGeo.municipality_id,
      current_commune: form.currentGeo.commune_id,
      current_neighborhood: form.currentGeo.neighborhood_id,
      birth_province: form.birthGeo.province_id,
      birth_municipality: form.birthGeo.municipality_id,
      birth_commune: form.birthGeo.commune_id,
    };

    setBusy(true);
    try {
      const data = isEdit && citizen
        ? await api.put<CitizenResponse>(`/citizens/${citizen.id}`, payload)
        : await api.post<CitizenResponse>('/citizens', payload);
      onSaved(data.citizen, data.duplicate_warning || null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={isEdit ? `Editar cidadão · ${citizen?.internal_id}` : 'Registar novo cidadão'} onClose={onClose} wide>
      {loadingDetail ? (
        <Spinner label="A carregar dados do cidadão..." />
      ) : (
        <>
      {error && <Alert tone="error">{error}</Alert>}
      {underage && (
        <Alert tone="warning">
          Idade calculada: {agePreview} anos. O registo é bloqueado — apenas adultos com 18 anos ou mais podem constar no SIRABI.
        </Alert>
      )}
      {dupChecked && dupResult && dupResult.length > 0 && (
        <div className="dup-box">
          <strong>Possível duplicado detetado ({dupResult.length}).</strong> O registo não é bloqueado nem eliminado automaticamente;
          os registos coincidentes ficam sinalizados para verificação manual:
          <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
            {dupResult.map((d) => (
              <li key={d.id}>
                {d.full_name} · {d.internal_id} · nascimento {d.date_of_birth ? formatDate(d.date_of_birth) : '—'} · {d.phone_contact || 'sem telefone'}
              </li>
            ))}
          </ul>
        </div>
      )}
      {dupChecked && dupResult && dupResult.length === 0 && (
        <Alert tone="success">Não foram encontrados registos coincidentes por nome + data de nascimento ou telefone.</Alert>
      )}

      <form onSubmit={submit} noValidate>
        <div className="form-grid">
          <div className="form-section-title">Identificação</div>
          <div className="field span-2">
            <label>Nome completo<span className="req">*</span></label>
            <input className="input" value={form.full_name} maxLength={150} onChange={(e) => set('full_name', e.target.value)} placeholder="Ex.: Maria Domingos Sebastião" />
          </div>
          <div className="field">
            <label>Nome conhecido / alcunha</label>
            <input className="input" value={form.known_as} maxLength={100} onChange={(e) => set('known_as', e.target.value)} />
          </div>
          <div className="field">
            <label>Sexo<span className="req">*</span></label>
            <select className="select" value={form.sex} onChange={(e) => set('sex', e.target.value)}>
              <option value="">— Selecionar —</option>
              {SEX_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Data de nascimento<span className="req">*</span></label>
            <input
              type="date"
              className="input"
              value={form.date_of_birth}
              max={MAX_DATE}
              onChange={(e) => { set('date_of_birth', e.target.value); setDupChecked(false); }}
            />
            <span className="hint">
              {agePreview !== null && agePreview >= 0 ? `Idade calculada: ${agePreview} anos${underage ? ' — menor de idade (bloqueado)' : ''}` : 'Apenas cidadãos com 18 anos ou mais.'}
            </span>
          </div>
          <div className="field">
            <label>Estado civil</label>
            <select className="select" value={form.marital_status} onChange={(e) => set('marital_status', e.target.value)}>
              {MARITAL_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Situação documental<span className="req">*</span></label>
            <select className="select" value={form.documentary_situation} onChange={(e) => set('documentary_situation', e.target.value)}>
              {SITUATION_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Nacionalidade</label>
            <input className="input" value={form.nationality} maxLength={80} onChange={(e) => set('nationality', e.target.value)} />
          </div>
          <div className="field">
            <label>Nº de dependentes</label>
            <input type="number" min={0} max={30} step={1} className="input" value={form.dependents_count} onChange={(e) => set('dependents_count', e.target.value)} />
          </div>
          <div className="field">
            <label className="checkbox-row" style={{ paddingTop: 26 }}>
              <input type="checkbox" checked={form.vulnerability_status} onChange={(e) => set('vulnerability_status', e.target.checked)} />
              Em situação de vulnerabilidade
            </label>
          </div>

          <div className="form-section-title">Filiação e naturalidade</div>
          <div className="field">
            <label>Nome do pai</label>
            <input className="input" value={form.father_name} maxLength={150} onChange={(e) => set('father_name', e.target.value)} />
          </div>
          <div className="field">
            <label>Nome da mãe</label>
            <input className="input" value={form.mother_name} maxLength={150} onChange={(e) => set('mother_name', e.target.value)} />
          </div>
          <div className="field">
            <label>Nome do cônjuge</label>
            <input className="input" value={form.spouse_name} maxLength={150} onChange={(e) => set('spouse_name', e.target.value)} />
          </div>
          <div className="field">
            <label>Naturalidade</label>
            <input className="input" value={form.naturality} maxLength={100} onChange={(e) => set('naturality', e.target.value)} placeholder="Localidade de nascimento" />
          </div>
          <div className="field span-2">
            <span className="muted small" style={{ marginBottom: 2 }}>Local de nascimento (opcional)</span>
          </div>
          <GeoPicker value={form.birthGeo} onChange={(g) => set('birthGeo', g)} includeNeighborhood={false} />

          <div className="form-section-title">Residência atual</div>
          <GeoPicker value={form.currentGeo} onChange={(g) => set('currentGeo', g)} includeNeighborhood required />
          <div className="field span-2">
            <label>Endereço / rua</label>
            <input className="input" value={form.street_address} maxLength={250} onChange={(e) => set('street_address', e.target.value)} />
          </div>
          <div className="field">
            <label>Referência de localização</label>
            <input className="input" value={form.location_reference} maxLength={250} onChange={(e) => set('location_reference', e.target.value)} placeholder="Ex.: próximo ao mercado" />
          </div>
          <div className="field">
            <label>Tipo de residência</label>
            <input className="input" value={form.residence_type} maxLength={100} onChange={(e) => set('residence_type', e.target.value)} placeholder="Ex.: Casa própria, arrendada" />
          </div>

          <div className="form-section-title">Contactos e dados socioeconómicos</div>
          <div className="field">
            <label>Telefone principal</label>
            <input className="input" value={form.phone_contact} maxLength={20} onChange={(e) => set('phone_contact', e.target.value)} placeholder="923456789" />
            <span className="hint">9 dígitos ou +244 seguido de 9 dígitos.</span>
          </div>
          <div className="field">
            <label>Telefone alternativo</label>
            <input className="input" value={form.alt_phone_contact} maxLength={20} onChange={(e) => set('alt_phone_contact', e.target.value)} />
          </div>
          <div className="field">
            <label>Profissão / ocupação</label>
            <input className="input" value={form.profession} maxLength={100} onChange={(e) => set('profession', e.target.value)} />
          </div>
          <div className="field">
            <label>Escolaridade</label>
            <input className="input" value={form.education_level} maxLength={100} onChange={(e) => set('education_level', e.target.value)} />
          </div>
          <div className="field">
            <label>Agente de registo</label>
            <select className="select" value={form.registered_by} onChange={(e) => set('registered_by', e.target.value)}>
              <option value="">— Nenhum —</option>
              {agents.map((a) => <option key={a.id} value={a.id}>{a.full_name} ({a.registration_number})</option>)}
            </select>
          </div>
          <div className="field span-2">
            <label>Observações administrativas</label>
            <textarea className="textarea" value={form.administrative_notes} maxLength={1000} onChange={(e) => set('administrative_notes', e.target.value)} />
          </div>
        </div>

        <div className="form-actions">
          <button type="button" className="btn btn-secondary" onClick={() => void runDuplicateCheck()} disabled={dupBusy}>
            {dupBusy ? 'A verificar...' : 'Verificar duplicados'}
          </button>
          <div className="spacer" />
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancelar</button>
          <button type="submit" className="btn btn-primary" disabled={busy || underage || loadingDetail}>
            {busy ? 'A guardar...' : isEdit ? 'Guardar alterações' : 'Registar cidadão'}
          </button>
        </div>
      </form>
      <p className="muted small mt-12">
        {isEdit
          ? `Registo criado em ${formatDate(citizen?.registration_date)} · ${labelOf(SEX_LABELS, citizen?.sex)} · ${labelOf(SITUATION_LABELS, citizen?.documentary_situation)}`
          : 'Os campos assinalados com * são obrigatórios. O número interno SIRABI-XXXXXXXX é atribuído automaticamente.'}
      </p>
        </>
      )}
    </Modal>
  );
}
