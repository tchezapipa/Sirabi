import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ApiError,
  getErrorMessage,
  getFormToken,
  getProvinces,
  getPublicConfig,
  newIdempotencyKey,
  submitPreRegistration,
} from '../api';
import type { PreRegistrationPayload, PreRegistrationResult, Province, PublicConfig } from '../types';
import {
  DOCUMENTARY_SITUATIONS,
  SEX_OPTIONS,
  calculateAge,
  formatDateTime,
  isValidPhone,
} from '../format';
import { Alert, PageHeader, Spinner, StatusBadge } from '../components/ui';

interface FormState {
  full_name: string;
  sex: string;
  date_of_birth: string;
  phone_contact: string;
  email: string;
  province_id: string;
  municipality_id: string;
  commune_id: string;
  documentary_situation: string;
  notes: string;
  consent_terms: boolean;
  website: string;
}

const EMPTY_FORM: FormState = {
  full_name: '',
  sex: '',
  date_of_birth: '',
  phone_contact: '',
  email: '',
  province_id: '',
  municipality_id: '',
  commune_id: '',
  documentary_situation: '',
  notes: '',
  consent_terms: false,
  website: '',
};

function localTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function validate(form: FormState): Partial<Record<keyof FormState, string>> {
  const errors: Partial<Record<keyof FormState, string>> = {};
  const today = localTodayIso();

  if (form.full_name.trim().length < 3) errors.full_name = 'Indique o nome completo (mínimo 3 caracteres).';
  if (!form.sex) errors.sex = 'Selecione o sexo.';

  if (!form.date_of_birth) {
    errors.date_of_birth = 'Indique a data de nascimento.';
  } else if (form.date_of_birth > today) {
    errors.date_of_birth = 'A data de nascimento não pode ser futura.';
  } else {
    const age = calculateAge(form.date_of_birth);
    if (age === null) errors.date_of_birth = 'Data de nascimento inválida.';
    else if (age < 18) errors.date_of_birth = 'O pré-registo destina-se apenas a adultos (18 anos ou mais).';
  }

  if (!form.phone_contact.trim()) {
    errors.phone_contact = 'Indique o número de telefone.';
  } else if (!isValidPhone(form.phone_contact.trim())) {
    errors.phone_contact = 'Telefone inválido. Use 9 dígitos (ex.: 923456789) ou +244923456789.';
  }

  if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    errors.email = 'Formato de email inválido.';
  }

  if (!form.province_id) errors.province_id = 'Selecione a província de residência.';
  if (form.commune_id && !form.municipality_id) errors.municipality_id = 'Selecione o município antes da comuna.';
  if (!form.documentary_situation) errors.documentary_situation = 'Selecione a situação documental.';
  if (form.notes.length > 1000) errors.notes = 'As observações não podem exceder 1000 caracteres.';
  if (!form.consent_terms) errors.consent_terms = 'É necessário aceitar os termos e a política de privacidade.';

  return errors;
}

export default function PreRegistrationPage() {
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [provinces, setProvinces] = useState<Province[] | null>(null);
  const [provincesError, setProvincesError] = useState('');
  const [loadingProvinces, setLoadingProvinces] = useState(true);

  const [formToken, setFormToken] = useState<string | null>(null);
  const [acquiringToken, setAcquiringToken] = useState(false);
  const [tokenError, setTokenError] = useState('');

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<PreRegistrationResult | null>(null);
  const [copied, setCopied] = useState(false);

  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const turnstileContainerRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetId = useRef<string | null>(null);
  const idemRef = useRef<{ signature: string; key: string } | null>(null);

  const today = localTodayIso();

  const acquireToken = useCallback(async () => {
    setAcquiringToken(true);
    setTokenError('');
    try {
      const response = await getFormToken();
      setFormToken(response.form_token);
    } catch (err) {
      setFormToken(null);
      setTokenError(getErrorMessage(err));
    } finally {
      setAcquiringToken(false);
    }
  }, []);

  const loadProvinces = useCallback(async () => {
    setLoadingProvinces(true);
    setProvincesError('');
    try {
      setProvinces(await getProvinces());
    } catch (err) {
      setProvincesError(getErrorMessage(err));
    } finally {
      setLoadingProvinces(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getPublicConfig()
      .then((cfg) => {
        if (active) setConfig(cfg);
      })
      .catch(() => {
        if (active) setConfig(null);
      });
    void loadProvinces();
    void acquireToken();
    return () => {
      active = false;
    };
  }, [loadProvinces, acquireToken]);

  // Cloudflare Turnstile (opcional): apenas carregado quando o gateway indica uma site key.
  useEffect(() => {
    const siteKey = config?.turnstile_site_key;
    if (!siteKey || result) return;
    let cancelled = false;

    const renderWidget = () => {
      if (cancelled || !window.turnstile || !turnstileContainerRef.current) return;
      if (turnstileWidgetId.current) {
        try {
          window.turnstile.remove(turnstileWidgetId.current);
        } catch {
          /* ignore */
        }
      }
      turnstileWidgetId.current = window.turnstile.render(turnstileContainerRef.current, {
        sitekey: siteKey,
        callback: (token: string) => setTurnstileToken(token),
        'expired-callback': () => setTurnstileToken(null),
        'error-callback': () => setTurnstileToken(null),
        theme: 'light',
        language: 'pt',
      });
    };

    const existing = document.querySelector<HTMLScriptElement>('script[data-sirabi-turnstile]');
    if (window.turnstile) {
      renderWidget();
    } else if (existing) {
      existing.addEventListener('load', renderWidget);
    } else {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.dataset.sirabiTurnstile = 'true';
      script.addEventListener('load', renderWidget);
      document.head.appendChild(script);
    }

    return () => {
      cancelled = true;
      if (existing) existing.removeEventListener('load', renderWidget);
      if (turnstileWidgetId.current && window.turnstile) {
        try {
          window.turnstile.remove(turnstileWidgetId.current);
        } catch {
          /* ignore */
        }
      }
      turnstileWidgetId.current = null;
    };
  }, [config?.turnstile_site_key, result]);

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function handleProvinceChange(value: string) {
    setForm((prev) => ({ ...prev, province_id: value, municipality_id: '', commune_id: '' }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next.province_id;
      delete next.municipality_id;
      delete next.commune_id;
      return next;
    });
  }

  function handleMunicipalityChange(value: string) {
    setForm((prev) => ({ ...prev, municipality_id: value, commune_id: '' }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next.municipality_id;
      delete next.commune_id;
      return next;
    });
  }

  const selectedProvince = provinces?.find((p) => p.id === form.province_id) || null;
  const municipalities = selectedProvince?.municipalities || [];
  const selectedMunicipality = municipalities.find((m) => m.id === form.municipality_id) || null;
  const communes = selectedMunicipality?.communes || [];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitError('');

    const clientErrors = validate(form);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) {
      setSubmitError('Verifique os campos assinalados antes de submeter.');
      return;
    }

    if (config?.turnstile_site_key && !turnstileToken) {
      setSubmitError('Conclua a verificação de segurança antes de submeter.');
      return;
    }

    let token = formToken;
    if (!token) {
      try {
        const issued = await getFormToken();
        token = issued.form_token;
        setFormToken(token);
        setTokenError('');
      } catch (err) {
        setSubmitError(getErrorMessage(err));
        return;
      }
    }

    const payload: PreRegistrationPayload = {
      full_name: form.full_name.trim(),
      sex: form.sex as 'M' | 'F',
      date_of_birth: form.date_of_birth,
      phone_contact: form.phone_contact.trim(),
      province_id: form.province_id,
      documentary_situation: form.documentary_situation,
      consent_terms: true,
      form_token: token,
      website: form.website,
    };
    if (form.email.trim()) payload.email = form.email.trim();
    if (form.municipality_id) payload.municipality_id = form.municipality_id;
    if (form.commune_id) payload.commune_id = form.commune_id;
    if (form.notes.trim()) payload.notes = form.notes.trim();
    if (turnstileToken) payload.turnstile_token = turnstileToken;

    const signature = JSON.stringify({
      full_name: payload.full_name,
      sex: payload.sex,
      date_of_birth: payload.date_of_birth,
      phone_contact: payload.phone_contact,
      email: payload.email || null,
      province_id: payload.province_id,
      municipality_id: payload.municipality_id || null,
      commune_id: payload.commune_id || null,
      documentary_situation: payload.documentary_situation,
      notes: payload.notes || null,
    });
    if (!idemRef.current || idemRef.current.signature !== signature) {
      idemRef.current = { signature, key: newIdempotencyKey() };
    }

    setSubmitting(true);
    try {
      const response = await submitPreRegistration(payload, idemRef.current.key);
      setResult(response);
      idemRef.current = null;
      setForm(EMPTY_FORM);
      setErrors({});
      setSubmitError('');
      setTurnstileToken(null);
      setCopied(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fields?.length) {
          const mapped: Partial<Record<keyof FormState, string>> = {};
          for (const fieldError of err.fields) {
            if (fieldError.field in EMPTY_FORM) {
              mapped[fieldError.field as keyof FormState] = fieldError.message;
            }
          }
          if (Object.keys(mapped).length > 0) setErrors(mapped);
        }
        if (err.status === 409) {
          // Conflito de idempotência: a próxima tentativa deve usar uma nova chave.
          idemRef.current = null;
        }
        setSubmitError(err.message);
      } else {
        setSubmitError('Ocorreu um erro inesperado. Tente novamente.');
      }

      // O token do formulário pode ter sido consumido na tentativa; obter um novo.
      void acquireToken();

      if (config?.turnstile_site_key && window.turnstile && turnstileWidgetId.current) {
        try {
          window.turnstile.reset(turnstileWidgetId.current);
        } catch {
          /* ignore */
        }
        setTurnstileToken(null);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function copyReference() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.reference);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  function startNew() {
    setResult(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setSubmitError('');
    setTokenError('');
    setTurnstileToken(null);
    idemRef.current = null;
    void acquireToken();
  }

  return (
    <>
      <PageHeader
        eyebrow="Pré-registo"
        title="Submeta o seu pré-registo"
        description="Preencha os dados essenciais para dar início ao processo. É gratuito, destinado a adultos (18 anos ou mais) e não aprova automaticamente o pedido."
      />

      <section className="container-page py-12 sm:py-16">
        {result ? (
          <div className="mx-auto max-w-3xl">
            <div className="card p-6 sm:p-10">
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                    <path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <div>
                  <h2 className="text-2xl font-extrabold">Pré-registo submetido com sucesso</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {result.replayed
                      ? 'Esta submissão já tinha sido registada anteriormente. A referência mantém-se a mesma.'
                      : 'Guarde a referência abaixo em local seguro. É necessária para acompanhar o pedido.'}
                  </p>
                </div>
              </div>

              <div className="mt-7 rounded-xl border-2 border-dashed border-brand-200 bg-brand-50 p-5 text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-700">Sua referência de acompanhamento</p>
                <p className="mt-2 select-all break-all font-mono text-2xl font-extrabold tracking-wider text-brand-950 sm:text-3xl">
                  {result.reference}
                </p>
                <button type="button" className="btn btn-outline btn-sm mt-4" onClick={() => void copyReference()}>
                  {copied ? 'Referência copiada' : 'Copiar referência'}
                </button>
              </div>

              <dl className="mt-6 grid gap-4 rounded-xl bg-slate-50 p-5 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Estado</dt>
                  <dd className="mt-1.5">
                    <StatusBadge status={result.status} label={result.status_label} />
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Submetido em</dt>
                  <dd className="mt-1 font-medium text-slate-800">{formatDateTime(result.submitted_at)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Próximo passo</dt>
                  <dd className="mt-1 font-medium text-slate-800">Aguardar análise e acompanhar o estado</dd>
                </div>
              </dl>

              <div className="mt-6">
                <Alert type="warning">
                  <strong>Não perca a sua referência.</strong> Por segurança, ela não pode ser recuperada através do portal.
                  Não a partilhe com terceiros e nunca efetue pagamentos em nome do SIRABI.
                </Alert>
              </div>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link to="/acompanhar" className="btn btn-primary">
                  Acompanhar pedido
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                    <path d="M5 12h14m-6-6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
                <button type="button" className="btn btn-outline" onClick={startNew}>
                  Submeter outro pré-registo
                </button>
              </div>
            </div>

            <div className="card mt-6 p-6">
              <h3 className="text-base font-bold">O que acontece a seguir</h3>
              <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-600">
                <li>1. Os serviços competentes analisam a submissão e atualizam o estado do pedido.</li>
                <li>2. Quando o estado indicar encaminhamento, dirija-se ao centro de atendimento indicado com os documentos necessários.</li>
                <li>3. A validação de identidade e a decisão final são sempre realizadas presencialmente pelos serviços competentes.</li>
              </ol>
            </div>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1.55fr_0.85fr]">
            <div className="card p-6 sm:p-8">
              <form onSubmit={handleSubmit} noValidate className="space-y-9">
                {submitError && <Alert type="error">{submitError}</Alert>}
                {tokenError && (
                  <Alert type="warning">
                    {tokenError}{' '}
                    <button type="button" className="font-semibold underline" onClick={() => void acquireToken()}>
                      Tentar novamente
                    </button>
                  </Alert>
                )}

                {/* Dados pessoais */}
                <fieldset>
                  <legend className="text-base font-bold text-brand-950">1. Dados pessoais</legend>
                  <div className="mt-4 grid gap-5 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label htmlFor="full_name" className="label">
                        Nome completo <span className="text-red-500" aria-hidden="true">*</span>
                      </label>
                      <input
                        id="full_name"
                        name="full_name"
                        type="text"
                        className="input"
                        value={form.full_name}
                        onChange={(event) => updateField('full_name', event.target.value)}
                        autoComplete="name"
                        maxLength={150}
                        placeholder="Ex.: Maria Antónia dos Santos"
                        aria-invalid={Boolean(errors.full_name)}
                        aria-describedby={errors.full_name ? 'full_name-error' : undefined}
                        required
                      />
                      {errors.full_name && <p id="full_name-error" className="field-error">{errors.full_name}</p>}
                    </div>

                    <div>
                      <label htmlFor="sex" className="label">
                        Sexo <span className="text-red-500" aria-hidden="true">*</span>
                      </label>
                      <select
                        id="sex"
                        name="sex"
                        className="input"
                        value={form.sex}
                        onChange={(event) => updateField('sex', event.target.value)}
                        aria-invalid={Boolean(errors.sex)}
                        aria-describedby={errors.sex ? 'sex-error' : undefined}
                        required
                      >
                        <option value="">Selecionar...</option>
                        {SEX_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                      </select>
                      {errors.sex && <p id="sex-error" className="field-error">{errors.sex}</p>}
                    </div>

                    <div>
                      <label htmlFor="date_of_birth" className="label">
                        Data de nascimento <span className="text-red-500" aria-hidden="true">*</span>
                      </label>
                      <input
                        id="date_of_birth"
                        name="date_of_birth"
                        type="date"
                        className="input"
                        value={form.date_of_birth}
                        onChange={(event) => updateField('date_of_birth', event.target.value)}
                        max={today}
                        autoComplete="bday"
                        aria-invalid={Boolean(errors.date_of_birth)}
                        aria-describedby={errors.date_of_birth ? 'date_of_birth-error' : 'date_of_birth-hint'}
                        required
                      />
                      {errors.date_of_birth ? (
                        <p id="date_of_birth-error" className="field-error">{errors.date_of_birth}</p>
                      ) : (
                        <p id="date_of_birth-hint" className="field-hint">Apenas para adultos com 18 anos ou mais.</p>
                      )}
                    </div>
                  </div>
                </fieldset>

                {/* Contacto */}
                <fieldset className="border-t border-slate-100 pt-8">
                  <legend className="text-base font-bold text-brand-950">2. Contacto</legend>
                  <div className="mt-4 grid gap-5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="phone_contact" className="label">
                        Número de telefone <span className="text-red-500" aria-hidden="true">*</span>
                      </label>
                      <input
                        id="phone_contact"
                        name="phone_contact"
                        type="tel"
                        className="input"
                        value={form.phone_contact}
                        onChange={(event) => updateField('phone_contact', event.target.value)}
                        autoComplete="tel"
                        inputMode="tel"
                        maxLength={30}
                        placeholder="923456789"
                        aria-invalid={Boolean(errors.phone_contact)}
                        aria-describedby={errors.phone_contact ? 'phone_contact-error' : 'phone_contact-hint'}
                        required
                      />
                      {errors.phone_contact ? (
                        <p id="phone_contact-error" className="field-error">{errors.phone_contact}</p>
                      ) : (
                        <p id="phone_contact-hint" className="field-hint">9 dígitos (ex.: 923456789) ou +244923456789. Será necessário para acompanhar o pedido.</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="email" className="label">Email <span className="text-xs font-normal text-slate-500">(opcional)</span></label>
                      <input
                        id="email"
                        name="email"
                        type="email"
                        className="input"
                        value={form.email}
                        onChange={(event) => updateField('email', event.target.value)}
                        autoComplete="email"
                        maxLength={150}
                        placeholder="nome@exemplo.ao"
                        aria-invalid={Boolean(errors.email)}
                        aria-describedby={errors.email ? 'email-error' : undefined}
                      />
                      {errors.email && <p id="email-error" className="field-error">{errors.email}</p>}
                    </div>
                  </div>
                </fieldset>

                {/* Residência */}
                <fieldset className="border-t border-slate-100 pt-8">
                  <legend className="text-base font-bold text-brand-950">3. Residência</legend>
                  <div className="mt-4 grid gap-5 sm:grid-cols-3">
                    <div>
                      <label htmlFor="province_id" className="label">
                        Província <span className="text-red-500" aria-hidden="true">*</span>
                      </label>
                      <select
                        id="province_id"
                        name="province_id"
                        className="input"
                        value={form.province_id}
                        onChange={(event) => handleProvinceChange(event.target.value)}
                        disabled={loadingProvinces || Boolean(provincesError)}
                        aria-invalid={Boolean(errors.province_id)}
                        aria-describedby={errors.province_id ? 'province_id-error' : undefined}
                        required
                      >
                        <option value="">{loadingProvinces ? 'A carregar...' : 'Selecionar...'}</option>
                        {(provinces || []).map((province) => (
                          <option key={province.id} value={province.id}>{province.name}</option>
                        ))}
                      </select>
                      {errors.province_id && <p id="province_id-error" className="field-error">{errors.province_id}</p>}
                    </div>

                    <div>
                      <label htmlFor="municipality_id" className="label">
                        Município <span className="text-xs font-normal text-slate-500">(opcional)</span>
                      </label>
                      <select
                        id="municipality_id"
                        name="municipality_id"
                        className="input"
                        value={form.municipality_id}
                        onChange={(event) => handleMunicipalityChange(event.target.value)}
                        disabled={!selectedProvince || municipalities.length === 0}
                        aria-invalid={Boolean(errors.municipality_id)}
                        aria-describedby={errors.municipality_id ? 'municipality_id-error' : 'municipality_id-hint'}
                      >
                        <option value="">
                          {!selectedProvince
                            ? 'Selecione a província'
                            : municipalities.length === 0
                              ? 'Sem municípios disponíveis'
                              : 'Selecionar...'}
                        </option>
                        {municipalities.map((municipality) => (
                          <option key={municipality.id} value={municipality.id}>{municipality.name}</option>
                        ))}
                      </select>
                      {errors.municipality_id ? (
                        <p id="municipality_id-error" className="field-error">{errors.municipality_id}</p>
                      ) : (
                        <p id="municipality_id-hint" className="field-hint">Pode deixar em branco se não constar da lista.</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="commune_id" className="label">
                        Comuna <span className="text-xs font-normal text-slate-500">(opcional)</span>
                      </label>
                      <select
                        id="commune_id"
                        name="commune_id"
                        className="input"
                        value={form.commune_id}
                        onChange={(event) => updateField('commune_id', event.target.value)}
                        disabled={!selectedMunicipality || communes.length === 0}
                        aria-invalid={Boolean(errors.commune_id)}
                      >
                        <option value="">
                          {!selectedMunicipality
                            ? 'Selecione o município'
                            : communes.length === 0
                              ? 'Sem comunas disponíveis'
                              : 'Selecionar...'}
                        </option>
                        {communes.map((commune) => (
                          <option key={commune.id} value={commune.id}>{commune.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {provincesError && (
                    <div className="mt-4">
                      <Alert type="error">
                        {provincesError}{' '}
                        <button type="button" className="font-semibold underline" onClick={() => void loadProvinces()}>
                          Tentar novamente
                        </button>
                      </Alert>
                    </div>
                  )}
                </fieldset>

                {/* Situação documental */}
                <fieldset className="border-t border-slate-100 pt-8">
                  <legend className="text-base font-bold text-brand-950">4. Situação documental</legend>
                  <div className="mt-4 grid gap-5">
                    <div>
                      <label htmlFor="documentary_situation" className="label">
                        Qual é a sua situação em relação ao Bilhete de Identidade? <span className="text-red-500" aria-hidden="true">*</span>
                      </label>
                      <select
                        id="documentary_situation"
                        name="documentary_situation"
                        className="input"
                        value={form.documentary_situation}
                        onChange={(event) => updateField('documentary_situation', event.target.value)}
                        aria-invalid={Boolean(errors.documentary_situation)}
                        aria-describedby={errors.documentary_situation ? 'documentary_situation-error' : undefined}
                        required
                      >
                        <option value="">Selecionar...</option>
                        {DOCUMENTARY_SITUATIONS.map((option) => (
                          <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                      </select>
                      {errors.documentary_situation && (
                        <p id="documentary_situation-error" className="field-error">{errors.documentary_situation}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="notes" className="label">Observações <span className="text-xs font-normal text-slate-500">(opcional)</span></label>
                      <textarea
                        id="notes"
                        name="notes"
                        className="input min-h-[96px] resize-y"
                        value={form.notes}
                        onChange={(event) => updateField('notes', event.target.value)}
                        maxLength={1000}
                        rows={3}
                        placeholder="Informações adicionais que considere relevantes (não inclua dados sensíveis)."
                        aria-invalid={Boolean(errors.notes)}
                        aria-describedby={errors.notes ? 'notes-error' : 'notes-hint'}
                      />
                      {errors.notes ? (
                        <p id="notes-error" className="field-error">{errors.notes}</p>
                      ) : (
                        <p id="notes-hint" className="field-hint">{form.notes.length}/1000 caracteres</p>
                      )}
                    </div>
                  </div>
                </fieldset>

                {/* Verificação e consentimento */}
                <fieldset className="border-t border-slate-100 pt-8">
                  <legend className="text-base font-bold text-brand-950">5. Confirmação</legend>

                  <div className="mt-4 space-y-5">
                    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        name="consent_terms"
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-500"
                        checked={form.consent_terms}
                        onChange={(event) => updateField('consent_terms', event.target.checked)}
                        aria-invalid={Boolean(errors.consent_terms)}
                        aria-describedby={errors.consent_terms ? 'consent_terms-error' : undefined}
                      />
                      <span>
                        Declaro que os dados fornecidos são verdadeiros e aceito os{' '}
                        <Link to="/termos" target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-700 underline">
                          Termos de Utilização
                        </Link>{' '}
                        e a{' '}
                        <Link to="/privacidade" target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-700 underline">
                          Política de Privacidade
                        </Link>.
                      </span>
                    </label>
                    {errors.consent_terms && <p id="consent_terms-error" className="field-error -mt-2">{errors.consent_terms}</p>}

                    {/* Honeypot anti-bot: invisível para pessoas, ignorado por leitores de ecrã */}
                    <div className="hidden" aria-hidden="true">
                      <label htmlFor="website">Website</label>
                      <input
                        id="website"
                        name="website"
                        type="text"
                        tabIndex={-1}
                        autoComplete="off"
                        value={form.website}
                        onChange={(event) => updateField('website', event.target.value)}
                      />
                    </div>

                    {config?.turnstile_site_key && (
                      <div>
                        <p className="label">Verificação de segurança</p>
                        <div ref={turnstileContainerRef} className="min-h-[65px]" />
                        <p className="field-hint">Se a verificação não aparecer, atualize a página.</p>
                      </div>
                    )}
                  </div>
                </fieldset>

                <div className="border-t border-slate-100 pt-7">
                  <button type="submit" className="btn btn-primary w-full py-3 text-base sm:w-auto sm:px-8" disabled={submitting}>
                    {submitting && <Spinner className="h-4 w-4" />}
                    {submitting ? 'A submeter...' : 'Submeter pré-registo'}
                  </button>
                  <p className="mt-3 text-xs text-slate-500">
                    A submissão é gratuita e segura. Receberá uma referência única no final.
                    {acquiringToken && !formToken ? ' A preparar sessão segura...' : ''}
                  </p>
                </div>
              </form>
            </div>

            <aside className="space-y-5">
              <div className="card p-6">
                <h2 className="text-base font-bold">Antes de começar</h2>
                <ul className="mt-3 space-y-2.5 text-sm text-slate-600">
                  {[
                    'O pré-registo destina-se a adultos com 18 anos ou mais.',
                    'É gratuito e não substitui o atendimento presencial.',
                    'Nenhum pedido é aprovado automaticamente.',
                    'Guarde a referência recebida em local seguro.',
                  ].map((item) => (
                    <li key={item} className="flex gap-2.5">
                      <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Alert type="info">
                <strong>Privacidade:</strong> os seus dados são utilizados apenas para as finalidades do SIRABI. A consulta do
                estado exige sempre a referência e o número de telefone indicado, impedindo o acesso de terceiros.
              </Alert>

              <Alert type="warning">
                <strong>Sem pagamentos:</strong> o SIRABI nunca solicita pagamentos, códigos ou dados pessoais através de
                terceiros.
              </Alert>

              <div className="card p-6">
                <h2 className="text-base font-bold">Precisa de ajuda?</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Consulte os centros de atendimento disponíveis ou os canais de contacto institucionais.
                </p>
                <div className="mt-4 flex flex-col gap-2">
                  <Link to="/centros" className="btn btn-outline btn-sm">Ver centros</Link>
                  <Link to="/contactos" className="btn btn-outline btn-sm">Contactos</Link>
                </div>
              </div>
            </aside>
          </div>
        )}
      </section>
    </>
  );
}
